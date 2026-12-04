// harvestwright: first-bloom https://github.com/Leonxlnx/first-bloom tier - 2026-12-04
// Runs the first fence of kb/recipes/anisotropic-kuwahara-paint.md in Node on noisy synthetic stills
// and compares it with no filter, a box blur and the isotropic four-quadrant Kuwahara. Measures RMSE
// against the clean image in flat areas and in an edge band, and how far a thin diagonal stroke drifts
// from its colour. Idea from Leonxlnx/first-bloom (no licence, idea only), written fresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'anisotropic-kuwahara-paint.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-kuwahara-')), 'kuwahara.mjs');
writeFileSync(file, fence);
const { kuwaharaAnisotropic, structureTensor } = await import(pathToFileURL(file).href);

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r) => Math.sqrt(-2 * Math.log(r() + 1e-12)) * Math.cos(2 * Math.PI * r());

// region(x, y) -> palette index; stroke(x, y) -> true on the thin stroke.
function scene(w, h, palette, region, stroke, strokeColour, noise, seed) {
  const clean = new Float32Array(w * h * 3), lab = new Int32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, onStroke = stroke(x, y);
    lab[p] = onStroke ? -1 : region(x, y);
    const c = onStroke ? strokeColour : palette[lab[p]];
    clean[p * 3] = c[0]; clean[p * 3 + 1] = c[1]; clean[p * 3 + 2] = c[2];
  }
  const r = rng(seed), noisy = new Float32Array(clean.length);
  for (let i = 0; i < clean.length; i++) noisy[i] = clean[i] + noise * gauss(r);
  // Class 0: no label change within 5 px (flat). Class 1: a change within 1 px (edge band).
  const cls = new Int8Array(w * h).fill(-1);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let near = 99;
    for (let dy = -5; dy <= 5; dy++) for (let dx = -5; dx <= 5; dx++) {
      const xx = x + dx, yy = y + dy;
      if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
      if (lab[yy * w + xx] !== lab[y * w + x]) near = Math.min(near, Math.max(Math.abs(dx), Math.abs(dy)));
    }
    cls[y * w + x] = near > 5 ? 0 : near <= 1 ? 1 : -1;
  }
  return { w, h, clean, noisy, lab, cls, strokeColour };
}

function boxBlur(img, w, h, r) {
  const out = new Float32Array(img.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < 3; c++) {
    let s = 0, n = 0;
    for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) {
      const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
      s += img[(yy * w + xx) * 3 + c]; n++;
    }
    out[(y * w + x) * 3 + c] = s / n;
  }
  return out;
}

// Classic Kuwahara: four square quadrants, mean of the one with the lowest variance.
function kuwaharaIsotropic(img, w, h, r) {
  const out = new Float32Array(img.length);
  const quads = [[-r, 0, -r, 0], [0, r, -r, 0], [-r, 0, 0, r], [0, r, 0, r]];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let best = Infinity, bm = [0, 0, 0];
    for (const [x0, x1, y0, y1] of quads) {
      const m = [0, 0, 0], m2 = [0, 0, 0];
      let n = 0;
      for (let dy = y0; dy <= y1; dy++) for (let dx = x0; dx <= x1; dx++) {
        const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
        for (let c = 0; c < 3; c++) { const v = img[(yy * w + xx) * 3 + c]; m[c] += v; m2[c] += v * v; }
        n++;
      }
      let v = 0;
      for (let c = 0; c < 3; c++) { m[c] /= n; v += m2[c] / n - m[c] * m[c]; }
      if (v < best) { best = v; bm = m; }
    }
    out.set(bm, (y * w + x) * 3);
  }
  return out;
}

function measure(s, img) {
  let f = 0, fn = 0, e = 0, en = 0, st = 0, sn = 0;
  for (let p = 0; p < s.w * s.h; p++) {
    let d2 = 0;
    for (let c = 0; c < 3; c++) d2 += (img[p * 3 + c] - s.clean[p * 3 + c]) ** 2;
    if (s.cls[p] === 0) { f += d2 / 3; fn++; }
    if (s.cls[p] === 1) { e += d2 / 3; en++; }
    if (s.lab[p] === -1) {
      for (let c = 0; c < 3; c++) st += Math.abs(img[p * 3 + c] - s.strokeColour[c]) / 3;
      sn++;
    }
  }
  const r4 = (v) => Math.round(v * 1e4) / 1e4;
  return { flatRMSE: r4(Math.sqrt(f / fn)), edgeRMSE: r4(Math.sqrt(e / en)), strokeErr: r4(st / sn) };
}

function run(name, s, radius) {
  const res = {
    none: measure(s, s.noisy),
    box: measure(s, boxBlur(s.noisy, s.w, s.h, Math.round(radius / 2))),
    isotropic: measure(s, kuwaharaIsotropic(s.noisy, s.w, s.h, radius)),
    anisotropic: measure(s, kuwaharaAnisotropic(s.noisy, s.w, s.h, { radius })),
  };
  console.log(`[kuwahara] ${JSON.stringify({ case: name, w: s.w, h: s.h, radius, ...res })}`);
  return res;
}

function check(r) {
  assert.ok(r.anisotropic.flatRMSE < 0.5 * r.none.flatRMSE, 'flat grain not halved');
  assert.ok(r.anisotropic.edgeRMSE < r.box.edgeRMSE, 'edges blurred like a box');
  assert.ok(r.anisotropic.strokeErr < r.isotropic.strokeErr, 'thin stroke lost against isotropic Kuwahara');
  assert.ok(r.anisotropic.strokeErr < r.box.strokeErr, 'thin stroke lost against a box blur');
}

test('tuning: curved two-tone boundary and a thin diagonal stroke', () => {
  const s = scene(96, 96, [[0.15, 0.2, 0.55], [0.95, 0.75, 0.3]],
    (x, y) => (y > 48 + 12 * Math.sin(x / 10) ? 1 : 0),
    (x, y) => Math.abs((x - y) / Math.SQRT2) < 1.1 && y < 40,
    [0.9, 0.9, 0.95], 0.08, 7);
  check(run('tuning', s, 4));
});

test('held-out: concentric rings, a shallow-angle stroke, more noise, other seed', () => {
  const s = scene(80, 80, [[0.6, 0.1, 0.1], [0.2, 0.6, 0.3], [0.1, 0.1, 0.2]],
    (x, y) => Math.floor(Math.hypot(x - 40, y - 40) / 13) % 3,
    (x, y) => Math.abs(y - (8 + 0.35 * x)) < 1.0 && x > 4 && x < 76,
    [1, 1, 0.6], 0.12, 1234);
  check(run('held-out', s, 4));
});

test('edges: flat stays flat, tensor isotropic on flat and aligned on a vertical edge', () => {
  const w = 16, h = 16, flat = new Float32Array(w * h * 3).fill(0.5);
  for (const v of kuwaharaAnisotropic(flat, w, h, { radius: 3 })) assert.ok(Math.abs(v - 0.5) < 1e-6);
  assert.equal(structureTensor(flat, w, h)[(8 * w + 8) * 3 + 2], 0);
  const edge = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) edge.fill(1, (y * w + 8) * 3, (y * w + w) * 3);
  const E = structureTensor(edge, w, h), p = (8 * w + 8) * 3;
  assert.ok(Math.abs(E[p + 1]) > 0.99, 'edge direction should be vertical');
  assert.ok(E[p + 2] > 0.99, 'anisotropy should be near 1 on a clean edge');
});
