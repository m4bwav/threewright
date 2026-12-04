// harvestwright: sakura-realm https://github.com/Leonxlnx/sakura-realm tier - 2026-12-03
// Runs the generator fence of kb/recipes/procedural-tree-skeleton.md in Node and checks its laws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'procedural-tree-skeleton.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-tree-')), 'grow-tree.mjs');
writeFileSync(file, fence);
const { growTree, skylight } = await import(pathToFileURL(file).href);

function measure(seed) {
  const t = growTree({ seed });
  const byParent = new Map();
  for (const b of t.branches) if (b.parent >= 0) (byParent.get(b.parent) ?? byParent.set(b.parent, []).get(b.parent)).push(b);
  let pipeErr = 0;
  for (const [pid, kids] of byParent) {
    const r = t.branches[pid].radius;
    pipeErr = Math.max(pipeErr, Math.abs(kids.reduce((s, k) => s + k.radius ** 2, 0) - r * r) / (r * r));
  }
  let alloErr = 0;
  for (const b of t.branches) {
    let len = 0;
    for (let i = 1; i < b.points.length; i++) {
      const [p, q] = [b.points[i - 1], b.points[i]];
      len += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    }
    const want = t.options.allometryA * b.radius ** t.options.allometryBeta;
    alloErr = Math.max(alloErr, Math.abs(len - want) / want);
  }
  const light = skylight(t.tips);
  const order = t.tips.map((tp, i) => [tp.position[1], light[i]]).sort((a, b) => a[0] - b[0]);
  const q = Math.max(1, Math.floor(order.length / 4));
  const mean = (xs) => xs.reduce((s, x) => s + x[1], 0) / xs.length;
  return { branches: t.branches.length, tips: t.tips.length, forks: byParent.size, pipeErr, alloErr,
    lightTop: mean(order.slice(-q)), lightBottom: mean(order.slice(0, q)) };
}

test('tree recipe: pipe model, allometry, determinism, skylight (tuning seed 1, held-out seed 7)', () => {
  for (const seed of [1, 7]) {
    const m = measure(seed);
    console.log(`tree seed ${seed}: branches ${m.branches}, tips ${m.tips}, forks ${m.forks}, pipe max rel err ${m.pipeErr.toExponential(2)}, allometry max rel err ${m.alloErr.toExponential(2)}, skylight top quartile ${m.lightTop.toFixed(3)} bottom quartile ${m.lightBottom.toFixed(3)}`);
    assert.ok(m.branches > 50 && m.tips > 20);
    assert.ok(m.pipeErr < 1e-9);
    assert.ok(m.alloErr < 1e-9);
    assert.ok(m.lightTop > m.lightBottom);
    assert.deepEqual(growTree({ seed }).branches, growTree({ seed }).branches);
  }
});
