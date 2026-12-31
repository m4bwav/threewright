// harvestwright: nicoptere-flat-smoke https://barradeau.com/2026/smoke/ tier - 2026-12-31
// Runs the page of kb/recipes/ground-smoke-from-flat-fluid.md in headless Chrome: the light through even smoke
// follows the formula, a pillar stands before, behind and in the smoke as it should, fading does not depend on the
// frame rate and hardly how much smoke there is, the pressure does its work, a mover can clear a lane in mist, bad
// movers do no harm, and a minute of the demo stays calm. An edited copy that walks on
// past the scene's depth fails the order check.
// `node tests/ground-smoke-recipe.test.mjs --report` prints the numbers quoted in the entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(ROOT, 'kb/recipes/ground-smoke-from-flat-fluid.md'), 'utf8').match(/```html\r?\n([\s\S]*?)```/)[1];
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set'
  : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)'
    : !['node_modules', 'dev/node_modules'].some((d) => existsSync(join(ROOT, d, 'three/package.json'))) ? 'three is not installed (npm install in dev/)' : false;

const past = () => {
  const from = 'min(hi.z, far)';
  assert.ok(page.includes(from), 'the recipe still stops at the scene');
  return page.replace(from, 'hi.z');
};

// Runs in the page. Black smoke before white things turns pixels into the share of light that comes through.
function probe(quick) {
  const { THREE, renderer, smoke, step, draw } = window.demo, gl = renderer.getContext();
  renderer.setAnimationLoop(null);
  const u = smoke.show.uniforms, out = {}, W = 320, H = 180;
  const float = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType, depthBuffer: false });
  const read = (t, w = t.width, h = t.height) => { const b = new Float32Array(w * h * 4); renderer.readRenderTargetPixels(t, 0, 0, w, h, b); return b; };
  const half = (t) => { if (t.texture.type === THREE.FloatType) return read(t); const b = new Uint16Array(t.width * t.height * 4); renderer.readRenderTargetPixels(t, 0, 0, t.width, t.height, b); return Float32Array.from(b, THREE.DataUtils.fromHalfFloat); };
  const fill = (fn) => { // smoke by a function of x and z, no motion
    const n = smoke.cells, float32 = smoke.state.texture.type === THREE.FloatType, d = new (float32 ? Float32Array : Uint16Array)(n * n * 4), pack = float32 ? (v) => v : THREE.DataUtils.toHalfFloat;
    for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) d[(k * n + i) * 4 + 2] = pack(fn(((i + 0.5) / n - 0.5) * smoke.size, ((k + 0.5) / n - 0.5) * smoke.size));
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, smoke.state.texture.type); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true;
    smoke.clear(); renderer.initTexture(t); renderer.copyTextureToTexture(t, smoke.state.texture); t.dispose();
  };
  // White things and black smoke: the picture is the share of light that comes through.
  const white = new THREE.MeshBasicMaterial({ color: 0xffffff }), scene = new THREE.Scene(); scene.background = new THREE.Color(1, 1, 1);
  const pole = new THREE.Mesh(new THREE.BoxGeometry(0.5, 3, 0.5), white); pole.position.set(0, 1.5, 0);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), white), pole);
  const keep = { ruffle: u.ruffle.value, shade: u.shade.value }; u.ruffle.value = 0; u.shade.value = 0; u.colour.value.set(0, 0, 0);
  const cam = new THREE.PerspectiveCamera(30, W / H, 0.1, 200), see = (x, y, z, tx, ty, tz, up = [0, 1, 0]) => { cam.up.set(...up); cam.position.set(x, y, z); cam.lookAt(tx, ty, tz); cam.updateMatrixWorld(); renderer.setRenderTarget(float); smoke.render(scene, cam); renderer.setRenderTarget(null); return read(float); };
  const at = (px, x, y) => px[(Math.floor(y) * W + Math.floor(x)) * 4];
  const mean = (px, x, y, r = 4) => { let s = 0, n = 0; for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { s += at(px, x + i, y + j); n++; } return s / n; };

  // Straight down through even smoke: exp(-thickness * d * 0.675 * top).
  pole.visible = false; out.column = 0;
  for (const d of [0.1, 0.3, 0.6, 0.9]) { fill(() => d); const got = mean(see(0, 12, 0, 0, 0, 0, [0, 0, -1]), W / 2, H / 2), want = Math.exp(-u.thickness.value * d * 0.675 * u.height.value * d); out.column = Math.max(out.column, Math.abs(got - want)); }

  // A pole at the middle, smoke only behind it, then only before it: 24 views round it.
  pole.visible = true; let wrong = 0, seen = 0, hidden = 1;
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), side = (sign) => (x, z) => { const q = sign * (x * c + z * s); return q > 0.7 && q < 4 ? 0.9 : 0; };
    fill(side(-1)); const back = see(9 * c, 2.2, 9 * s, 0, 1, 0), foot = [W / 2, H * 0.36]; seen++; if (mean(back, ...foot, 2) < 0.99) wrong++;
    fill(side(1)); const front = mean(see(9 * c, 2.2, 9 * s, 0, 1, 0), ...foot, 2); seen++; if (front > 0.7) wrong++; hidden = Math.min(hidden, 1 - front);
  }
  out.order = `${wrong} of ${seen}`; out.wrong = wrong; out.hidden = +hidden.toFixed(3);
  if (quick) return out;
  // The same smoke as a flat sheet on the ground, as thick from above.
  const tall = u.height.value, thick0 = u.thickness.value; u.height.value = 0.02; u.thickness.value = thick0 * tall / 0.02; let flat = 0;
  for (let k = 0; k < 24; k++) { const a = k / 24 * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a); fill((x, z) => { const q = x * c + z * s; return q > 0.7 && q < 4 ? 0.9 : 0; }); if (mean(see(9 * c, 2.2, 9 * s, 0, 1, 0), W / 2, H * 0.36, 2) > 0.7) flat++; }
  u.height.value = tall; u.thickness.value = thick0; out.flat = `${flat} of 24`;
  // Even smoke 0.96 m high: the foot of the pole is covered, its head is not.
  fill(() => 0.6); const wade = see(0, 1.6, 9, 0, 1.4, 0); out.foot = +mean(wade, W / 2, H * 0.2, 1).toFixed(3); out.head = +mean(wade, W / 2, H * 0.78, 1).toFixed(3);

  // Fading does not depend on the frame rate.
  const total = () => half(smoke.state).reduce((a, v, i) => a + (i % 4 === 2 ? v : 0), 0);
  out.fade = [30, 60, 120].map((hz) => { fill((x, z) => (Math.hypot(x, z) < 3 ? 0.8 : 0)); const before = total(); for (let i = 0; i < hz * 2; i++) smoke.update(1 / hz, []); return +(total() / before / Math.exp(-2 * smoke.fade)).toFixed(4); });

  // Speed that piles up or drains away, before and after the pressure rounds.
  const n = smoke.cells, div = (s) => { let q = 0; for (let k = 2; k < n - 2; k++) for (let i = 2; i < n - 2; i++) { const c = (k * n + i) * 4; q += (s[c + 4] - s[c - 4] + s[c + 4 * n + 1] - s[c - 4 * n + 1]) ** 2; } return Math.sqrt(q / n / n); };
  const push = (rounds) => { fill(() => 0); for (let i = 0; i < 40; i++) smoke.update(1 / 60, [{ x: i / 20 - 1, z: 0, vx: 3, vz: 0, radius: 0.7, smoke: 1 }], rounds); const s = half(smoke.state); let v = 0; for (let i = 0; i < s.length; i += 4) v += s[i] ** 2 + s[i + 1] ** 2; return [div(s), Math.sqrt(v / n / n)]; };
  out.drain = {}; const loose = push(0); for (const k of [8, 24, 80]) { const q = push(k); out.drain[k] = +((q[0] / q[1]) / (loose[0] / loose[1])).toFixed(3); }

  // A minute of the demo: nothing blows up.
  Object.assign(u.ruffle, { value: keep.ruffle }); u.shade.value = keep.shade; u.colour.value.set(0xd8dde4);
  let top = 0, thick = 0; for (let s = 0; s < 60; s++) { for (let i = 0; i < 60; i++) step(1 / 60); const b = half(smoke.state); for (let i = 0; i < b.length; i += 4) { top = Math.max(top, Math.hypot(b[i], b[i + 1])); thick = Math.max(thick, b[i + 2]); if (!Number.isFinite(b[i] + b[i + 2])) top = Infinity; } }
  out.top = +top.toFixed(2); out.thick = +thick.toFixed(2);

  // Smoke in the square after 20 s of the demo's path, over what was given off and has not faded, at several step rates.
  const ideal = (T) => 1.6 * Math.PI * 0.49 * (1 - Math.exp(-smoke.fade * T)) / smoke.fade, cell = (smoke.size / n) ** 2;
  const drive = (hz) => { smoke.clear(); const f = (t) => [4.4 * Math.sin(t * 0.7), 2.8 * Math.sin(t * 1.4)]; for (let i = 0; i < 20 * hz; i++) { const [x0, z0] = f(i / hz), [x, z] = f((i + 1) / hz); smoke.update(1 / hz, [{ x, z, vx: (x - x0) * hz, vz: (z - z0) * hz, radius: 0.7, smoke: 1.6 }]); } return +(total() * cell / ideal(20)).toFixed(2); };
  out.rate = {}; for (const hz of [20, 24, 30, 60, 120]) out.rate[hz] = drive(hz);

  // Mist that lies: a mover that takes smoke away leaves a lane, and what is beside the lane stays.
  smoke.lay(0.5); const fades = smoke.fade; smoke.fade = 0; for (let i = 0; i < 120; i++) smoke.update(1 / 60, [{ x: (i + 1) / 30 - 2, z: 0, vx: 2, vz: 0, radius: 0.6, smoke: -6 }]);
  const now = half(smoke.state), where = (x, z) => now[(Math.floor((z / smoke.size + 0.5) * n) * n + Math.floor((x / smoke.size + 0.5) * n)) * 4 + 2]; smoke.fade = fades;
  out.lane = +where(1, 0).toFixed(2); out.beside = +where(1, 2.5).toFixed(2);

  // Bad movers do no harm, and a film played again after clear() is the same.
  smoke.clear(); smoke.update(1 / 60, [{ x: 0.03125, z: 0.03125, vx: NaN, radius: 0, smoke: 1 }, { x: NaN, z: 0 }, { x: 1, z: 1 }]); out.finite = half(smoke.state).every(Number.isFinite);
  const film = () => { smoke.clear(); for (let i = 0; i < 60; i++) smoke.update(1 / 30, [{ x: i / 30, z: 0, vx: 1, radius: 0.7, smoke: 2 }]); renderer.setRenderTarget(float); smoke.render(window.demo.scene, window.demo.camera); renderer.setRenderTarget(null); return read(float); };
  const one1 = film(), two2 = film(); out.same = one1.every((v, i) => v === two2[i]);

  // The shadow on the ground does not depend on which way up the camera is.
  u.colour.value.set(0, 0, 0); u.shade.value = 0.8; const thickness = u.thickness.value; fill(() => 0.4); pole.visible = false;
  out.roll = [[0, 0, -1], [0, 0, 1], [1, 0, 0], [0.6, 0, 0.8]].map((up) => +mean(see(0, 12, 0, 0, 0, 0, up), W / 2, H / 2, 30).toFixed(3)); u.thickness.value = thickness;
  u.colour.value.set(0xd8dde4); smoke.clear(); for (let i = 0; i < 240; i++) step(1 / 60);

  // Slices: the demo picture against the same with 640 steps, in linear light.
  const view = () => { renderer.setRenderTarget(float); smoke.render(window.demo.scene, window.demo.camera); renderer.setRenderTarget(null); return read(float); }, steps = smoke.show.defines.STEPS, withSteps = (k) => { smoke.show.defines.STEPS = k; smoke.show.needsUpdate = true; return view(); };
  window.demo.camera.aspect = W / H; window.demo.camera.updateProjectionMatrix();
  const fine = withSteps(640); out.slices = {}; for (const k of [16, 32, steps, 64]) { const p = withSteps(k); let e = 0; for (let i = 0; i < p.length; i++) e += Math.abs(p[i] - fine[i]); out.slices[k] = +(e / (W * H * 3) * 255).toFixed(2); }
  withSteps(steps);

  // Cost at 1280 x 720.
  const one = new Uint8Array(4), wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one), time = (f, k = 40) => { f(); wait(); const t = performance.now(); for (let i = 0; i < k; i++) f(); wait(); return +((performance.now() - t) / k).toFixed(2); };
  renderer.setSize(1280, 720, false); out.ms = { fluid: time(() => step(1 / 60)), scene: time(() => renderer.render(window.demo.scene, window.demo.camera)), all: time(draw) };
  out.errors = gl.getError(); return out;
}

function run(html, quick) {
  const dir = mkdtempSync(join(tmpdir(), 'tw-smoke-'));
  try {
    writeFileSync(join(dir, 'index.html'), html);
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'check', dir, '--json', '--size', '480x270', '--eval', `JSON.stringify((${probe})(${quick}))`], { encoding: 'utf8', timeout: 280000 });
    const json = JSON.parse(r.stdout);
    return { ok: json.ok, json, m: JSON.parse(json.eval.value ?? json.eval) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv.includes('--report')) {
  console.log('recipe', JSON.stringify(run(page, false).m));
  console.log('past the depth', JSON.stringify(run(past(), true).m));
} else {
  test('ground smoke: optics, order, fading, pressure, a calm minute', { skip, timeout: 300000 }, () => {
    const { ok, m, json } = run(page, false);
    assert.equal(ok, true, JSON.stringify(json.logs));
    assert.equal(m.errors, 0);
    assert.ok(m.column < 0.005, `light through even smoke is off by ${m.column}`);
    assert.equal(m.wrong, 0, `order: ${m.order}`);
    assert.equal(m.flat, '24 of 24');
    assert.ok(m.foot < 0.1 && m.head > 0.99, `foot ${m.foot}, head ${m.head}`);
    for (const f of m.fade) assert.ok(Math.abs(f - 1) < 0.12, `fading: ${m.fade}`); // half floats, where full ones cannot be filtered
    assert.ok(m.drain[24] < 0.4, `pressure: ${JSON.stringify(m.drain)}`);
    for (const [hz, f] of Object.entries(m.rate)) assert.ok(f > 0.8 && f < 1.25, `smoke at ${hz} steps a second: ${JSON.stringify(m.rate)}`);
    assert.ok(m.lane < 0.1 && m.beside > 0.4, `lane ${m.lane}, beside it ${m.beside}`);
    assert.equal(m.finite, true, 'a mover without a radius or with a speed that is no number');
    assert.equal(m.same, true, 'the same film after clear()');
    for (const v of m.roll) assert.ok(v < 0.8 && Math.abs(v - m.roll[0]) < 0.03, `shadow on the ground by camera roll: ${m.roll}`);
    assert.ok(m.top < 12 && m.thick < 6, `speed ${m.top}, smoke ${m.thick}`);
    assert.ok(m.slices[40] < 2 && m.slices[64] < m.slices[16], JSON.stringify(m.slices));
  });
  test('ground smoke: walking past the scene puts smoke before everything', { skip, timeout: 300000 }, () => {
    assert.ok(run(past(), true).m.wrong >= 20);
  });
}
