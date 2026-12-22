// harvestwright: m1ckc3s-ripple https://github.com/m1ckc3s/ripple tier - 2026-12-22
// Runs the page of kb/recipes/tap-ripple-image-transition.md in headless Chrome: both end frames are
// exact, a corner tap still sweeps to the far corner, samples never cross the tap, reduced motion is a
// plain crossfade. Two edited copies put back the half-diagonal reach and the unlimited push.
// `node tests/tap-ripple-recipe.test.mjs --report` prints the numbers quoted in the entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(ROOT, 'kb/recipes/tap-ripple-image-transition.md'), 'utf8').match(/```html\r?\n([\s\S]*?)```/)[1];
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set'
  : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)'
    : !['node_modules', 'dev/node_modules'].some((d) => existsSync(join(ROOT, d, 'three/package.json'))) ? 'three is not installed (npm install in dev/)' : false;

function edit(from, to) {
  assert.ok(page.includes(from), `the recipe still contains: ${from}`);
  return page.replace(from, to);
}
const halfDiagonal = () => edit('length(max(tap, 1.0 - tap) * square)', 'length(0.5 * square)').replace('float d = dist / reach', 'float d = min(dist / reach, 1.0)');
const freePush = () => edit('band * smoothstep(0.0, 2.0 * (push + split) + 1e-4, dist)', 'band');

// Runs in the page. Flat and ramp textures turn pixels into measurements.
function probe() {
  const { u, render, renderer } = window.ripple;
  const gl = renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight;
  const paint = (fill) => {
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H }), g = c.getContext('2d');
    const d = g.createImageData(W, H);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) d.data.set([...fill(x, H - 1 - y), 255], (y * W + x) * 4);
    g.putImageData(d, 0, 0);
    const t = new u.tFrom.value.constructor(c); // CanvasTexture
    t.generateMipmaps = false; t.minFilter = t.magFilter = 1006; t.needsUpdate = true;
    return t;
  };
  const frame = (progress, tap = [0.5, 0.5]) => {
    u.progress.value = progress; u.tap.value.set(...tap); render();
    const px = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px); return px;
  };
  const worst = (px, fill) => { let m = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) fill(x, y).forEach((v, c) => { m = Math.max(m, Math.abs(px[(y * W + x) * 4 + c] - v)); }); return m; };
  const A = (x, y) => [(x * 7) % 256, (y * 5) % 256, (x + y) % 256], B = (x, y) => [(y * 3) % 256, (x * 11) % 256, (x * y) % 256];
  const out = { ends: 0 };
  const defaults = { push: u.push.value, split: u.split.value, glow: u.glow.value, warp: u.warp.value };
  const a = paint(A), b = paint(B), black = paint(() => [0, 0, 0]), white = paint(() => [255, 255, 255]);
  u.tFrom.value = a; u.tTo.value = b;
  for (const tap of [[0.5, 0.5], [0, 0], [1, 0.5], [0.13, 0.81]]) out.ends = Math.max(out.ends, worst(frame(0, tap), A), worst(frame(1, tap), B));
  u.plain.value = 1; u.tFrom.value = black; u.tTo.value = white;
  out.plainMid = worst(frame(0.5, [0, 0]), () => [128, 128, 128]); u.plain.value = 0;

  // Mean progress at which a ring turns white, corner tap, by distance over the farthest distance.
  u.glow.value = 0; out.rings = {};
  for (const [name, tap] of [['corner', [0, 0]], ['held-out', [0.92, 0.3]]]) {
    const s = W / H, far = Math.hypot(Math.max(tap[0], 1 - tap[0]) * s, Math.max(tap[1], 1 - tap[1]));
    const when = new Float32Array(W * H).fill(-1);
    for (let i = 0; i <= 100; i++) { const px = frame(i / 100, tap); for (let k = 0; k < when.length; k++) if (when[k] < 0 && px[k * 4] > 127) when[k] = i / 100; }
    const sum = {}, n = {};
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const r = Math.min(9, Math.floor(10 * Math.hypot((x / W - tap[0]) * s, y / H - tap[1]) / far));
      sum[r] = (sum[r] || 0) + when[y * W + x]; n[r] = (n[r] || 0) + 1;
    }
    out.rings[name] = Object.keys(sum).map((r) => +(sum[r] / n[r]).toFixed(3));
  }

  // Share of pixels within 0.15 heights of the tap that show the other side of it (x ramp, centre tap).
  const ramp = paint((x) => [255 * x / (W - 1), 255 * x / (W - 1), 255 * x / (W - 1)]);
  u.tFrom.value = u.tTo.value = ramp; let crossed = 0;
  for (let i = 1; i < 60; i++) {
    const px = frame(i / 100); let bad = 0, all = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const dx = (x + 0.5) / W - 0.5;
      if (Math.hypot(dx * W / H, (y + 0.5) / H - 0.5) > 0.15 || Math.abs(dx * W) < 4) continue;
      all++; if ((px[(y * W + x) * 4 + 1] - 127.5) * dx < 0 && Math.abs(px[(y * W + x) * 4 + 1] - 127.5) > 1) bad++;
    }
    crossed = Math.max(crossed, bad / all);
  }
  out.crossed = +crossed.toFixed(4);
  for (const k in defaults) u[k].value = defaults[k];
  return out;
}

function run(html, ...flags) {
  const dir = mkdtempSync(join(tmpdir(), 'tw-ripple-'));
  try {
    writeFileSync(join(dir, 'index.html'), html);
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'check', dir, '--json', '--size', '480x270', '--eval', `JSON.stringify((${probe})())`, ...flags], { encoding: 'utf8', timeout: 240000 });
    const json = JSON.parse(r.stdout);
    return { ok: json.ok, json, m: JSON.parse(json.eval.value ?? json.eval) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv.includes('--report')) {
  for (const [name, html] of [['recipe', page], ['half-diagonal reach', halfDiagonal()], ['unlimited push', freePush()]]) console.log(name, JSON.stringify(run(html).m));
} else {
  test('tap ripple: exact ends, full sweep, no mirrored samples', { skip, timeout: 300000 }, () => {
    const { ok, m, json } = run(page);
    assert.equal(ok, true, JSON.stringify(json.logs));
    assert.equal(m.ends, 0);
    assert.ok(m.plainMid <= 1, `crossfade midpoint off by ${m.plainMid}`);
    assert.equal(m.crossed, 0);
    for (const ring of Object.values(m.rings)) assert.ok(ring[9] - ring[6] > 0.08, `the outer rings are swept in turn: ${ring}`);
  });
  test('tap ripple: the two naive versions fail those checks', { skip, timeout: 300000 }, () => {
    const ring = run(halfDiagonal()).m.rings.corner;
    assert.ok(ring[9] - ring[6] < 0.04, `half-diagonal reach: ${ring}`);
    assert.ok(run(freePush()).m.crossed > 0.05);
  });
}
