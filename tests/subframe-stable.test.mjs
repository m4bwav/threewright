// harvestwright: golden-temple https://github.com/Leonxlnx/golden-temple tier - 2026-12-04
// Runs the stableJitter fence of kb/recipes/subframe-motion-blur.md in Node on a 1D soft shadow edge:
// each sample shifts the edge by the sun offset (penumbra), the AA offset and the shutter moment.
// Flicker = mean |2f(t) - f(t-1) - f(t+1)| in 0-255 luma. Baseline: the same jitter seeded by frame.
// Method after Leonxlnx/golden-temple (MIT), written fresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'subframe-motion-blur.md'), 'utf8');
const fence = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]).find((f) => f.includes('export function stableJitter'));
const file = join(mkdtempSync(join(tmpdir(), 'tw-stable-')), 'stable.mjs');
writeFileSync(file, fence);
const { stableJitter } = await import(pathToFileURL(file).href);

function hash(a, b) {
  let h = (a * 374761393 + b * 668265263) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
function frameJitter(f, k) {
  const r = Math.sqrt(hash(f, 2 * k)), a = 2 * Math.PI * hash(f, 2 * k + 1);
  return { sun: [r * Math.cos(a), r * Math.sin(a)], aa: [hash(f, 1000 + k) - 0.5, 0], shutter: hash(f, 2000 + k) - 0.5 };
}
function flicker({ W, F, spp, v, pen, mode }) {
  const fr = [];
  for (let f = 0; f < F; f++) {
    const row = new Float64Array(W);
    for (let k = 0; k < spp; k++) {
      const j = mode === 'stable' ? stableJitter(k, spp) : frameJitter(f, k);
      const e = W / 2 + v * (f + 0.5 * j.shutter) + pen * j.sun[0];
      for (let x = 0; x < W; x++) row[x] += (x + 0.5 + j.aa[0] > e ? 1 : 0) / spp;
    }
    fr.push(row);
  }
  let s = 0, c = 0;
  for (let f = 1; f < F - 1; f++) for (let x = 0; x < W; x++) { s += Math.abs(2 * fr[f][x] - fr[f - 1][x] - fr[f + 1][x]); c++; }
  return (255 * s) / c;
}

test('pattern stays in range and depends on k and n only', () => {
  for (const n of [4, 5, 8, 10, 16]) {
    const ps = new Set();
    for (let k = 0; k < n; k++) {
      const j = stableJitter(k, n);
      assert.deepEqual(j, stableJitter(k, n));
      assert.ok(Math.hypot(...j.sun) <= 1);
      for (const a of j.aa) assert.ok(a >= -0.5 && a < 0.5);
      assert.ok(j.shutter > -0.5 && j.shutter < 0.5);
      ps.add(j.shutter);
    }
    assert.equal(ps.size, n, `shutter moments are a permutation for n=${n}`);
  }
});

test('tuning: 8 samples, 200 px, 60 frames', () => {
  const still = { W: 200, F: 60, spp: 8, v: 0, pen: 8 };
  assert.equal(flicker({ ...still, mode: 'stable' }), 0);
  assert.ok(flicker({ ...still, mode: 'frame' }) > 5);
  const move = { ...still, v: 0.5 };
  const st = flicker({ ...move, mode: 'stable' }), fs = flicker({ ...move, mode: 'frame' });
  assert.ok(st < 1.4 && fs > 5 && fs / st > 3, `stable ${st} frame ${fs}`);
});

test('held out: 320 px, 90 frames, penumbra 12 px, 4 and 16 samples', () => {
  for (const [spp, v, maxStable, minFrame] of [[4, 0.7, 1.2, 6], [16, 1.3, 1.25, 3]]) {
    const c = { W: 320, F: 90, spp, v, pen: 12 };
    const st = flicker({ ...c, mode: 'stable' }), fs = flicker({ ...c, mode: 'frame' });
    assert.ok(st < maxStable && fs > minFrame && fs > 2.5 * st, `spp ${spp}: stable ${st} frame ${fs}`);
  }
});
