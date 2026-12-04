// harvestwright: paper-fox https://github.com/Leonxlnx/paper-fox tier - 2026-12-04
// Runs the layout fence of kb/recipes/multiplane-paper-diorama.md in Node: at rest every layer
// matches its layout box at any depth, the drop shadow keeps one on-screen length at every depth,
// and a pan gives parallax inversely proportional to depth. Baseline: one fixed pixel size.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'multiplane-paper-diorama.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-diorama-')), 'diorama.mjs');
writeFileSync(file, fence);
const { makeStage, unitsPerPx, layerTransform, castOffset, project, parallaxPx, byDepth } = await import(pathToFileURL(file).href);

const REST = { x: 0, y: 0, z: 0 };

// Corners of a unit plane under a transform -> screen pixels at rest; error against the layout box.
function boxError(st, box, tf) {
  let err = 0;
  for (const [sx, sy] of [[-0.5, 0.5], [0.5, 0.5], [-0.5, -0.5], [0.5, -0.5]]) {
    const p = [tf.position[0] + sx * tf.scale[0], tf.position[1] + sy * tf.scale[1], tf.position[2]];
    const s = project(st, REST, p);
    const want = [box.x + (sx + 0.5) * box.w, box.y + (0.5 - sy) * box.h];
    err = Math.max(err, Math.hypot(s[0] - want[0], s[1] - want[1]));
  }
  return err;
}

// Baseline: every plane sized with the pixel size that is right only at `ref`.
function naiveTransform(st, ref, { dist, x, y, w, h }) {
  const u = unitsPerPx(st, ref);
  return { position: [(x + w / 2 - st.width / 2) * u, (st.height / 2 - y - h / 2) * u, -dist], scale: [w * u, h * u, 1] };
}

function shadowPx(st, dist, off) {
  const a = project(st, REST, [0, 0, -dist]);
  const b = project(st, REST, [off[0], off[1], -dist + off[2]]);
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

function report(name, { width, height, fovY, dists, ref, lengthPx, light }) {
  const st = makeStage({ width, height, fovY });
  const layers = dists.map((dist, i) => ({ dist, x: 0.05 * width + i * 0.1 * width, y: 0.1 * height, w: 0.5 * width, h: 0.8 * height }));
  layers.push({ dist: dists[dists.length - 1], x: 0, y: 0, w: width, h: height }); // a full-frame backdrop
  let ours = 0, naive = 0;
  for (const L of layers) {
    ours = Math.max(ours, boxError(st, L, layerTransform(st, L)));
    naive = Math.max(naive, boxError(st, L, naiveTransform(st, ref, L)));
  }
  const fixed = castOffset(st, ref, light, lengthPx);
  const shadowOurs = dists.map((d) => shadowPx(st, d, castOffset(st, d, light, lengthPx)));
  const shadowFixed = dists.map((d) => shadowPx(st, d, [fixed[0], fixed[1], -0.002 * d]));
  const pan = 0.1;
  const parallax = dists.map((d) => {
    const p = [0.3, 0.2, -d];
    const a = project(st, REST, p), b = project(st, { x: pan, y: 0, z: 0 }, p);
    return Math.abs(a[0] - b[0]) / parallaxPx(st, d, pan);
  });
  const r = { name, restErrPx: ours, naiveRestErrPx: naive,
    shadowPx: [Math.min(...shadowOurs), Math.max(...shadowOurs)],
    fixedShadowPx: [Math.min(...shadowFixed), Math.max(...shadowFixed)],
    parallaxRatio: [Math.min(...parallax), Math.max(...parallax)] };
  console.log(`[diorama] ${JSON.stringify(r)}`);
  return { r, st, layers };
}

test('tuning: 1920x1080, fov 50, layers 0.5 to 4 m', () => {
  const { r } = report('tuning', { width: 1920, height: 1080, fovY: 50, dists: [0.5, 1, 2, 4], ref: 1, lengthPx: 9, light: [0.4, 0.9] });
  assert.ok(r.restErrPx < 1e-6, `rest error ${r.restErrPx}`);
  assert.ok(r.naiveRestErrPx > 100, 'baseline should miss the layout');
  assert.ok(Math.abs(r.shadowPx[0] - 9) < 0.05 && Math.abs(r.shadowPx[1] - 9) < 0.05);
  assert.ok(r.fixedShadowPx[1] / r.fixedShadowPx[0] > 4);
  assert.ok(Math.abs(r.parallaxRatio[0] - 1) < 1e-9 && Math.abs(r.parallaxRatio[1] - 1) < 1e-9);
});

test('held-out: portrait 1080x1920, fov 35, layers 0.3 to 9 m', () => {
  const { r } = report('heldout', { width: 1080, height: 1920, fovY: 35, dists: [0.3, 0.8, 2.5, 9], ref: 0.8, lengthPx: 12, light: [-0.7, 0.5] });
  assert.ok(r.restErrPx < 1e-6);
  assert.ok(Math.abs(r.shadowPx[0] - 12) < 0.1 && Math.abs(r.shadowPx[1] - 12) < 0.1);
  assert.ok(Math.abs(r.parallaxRatio[0] - 1) < 1e-9);
});

test('draw order, culling and bad fov', () => {
  const st = makeStage({ width: 100, height: 100, fovY: 45 });
  assert.deepEqual(byDepth([{ dist: 1 }, { dist: 5 }, { dist: 2 }]).map((l) => l.dist), [5, 2, 1]);
  assert.equal(project(st, { x: 0, y: 0, z: -1 }, [0, 0, -1]), null, 'a pushed-past layer is culled');
  assert.throws(() => makeStage({ width: 1, height: 1, fovY: 0 }));
});
