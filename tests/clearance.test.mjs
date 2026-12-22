// tw clearance: boxes with known answers, the verdict rules, then a page with planted faults and its mended twin.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { hullDistance, summarise, surfaces } from '../scripts/lib/clearance.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(ROOT, 'tests/fixtures/pages/clearance/index.html');
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set' : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)' : false;

const FACES = [0, 1, 3, 0, 3, 2, 4, 6, 7, 4, 7, 5, 0, 4, 5, 0, 5, 1, 2, 3, 7, 2, 7, 6, 0, 2, 6, 0, 6, 4, 1, 5, 7, 1, 7, 3].map((i) => i * 3);
function box(c, h, turn = 0) { // centre, half sizes, turned about y and z around the world origin
  const v = [], b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], C = Math.cos(turn), S = Math.sin(turn);
  for (let i = 0; i < 8; i++) {
    const [x, y, z] = [0, 1, 2].map((k) => c[k] + (i >> k & 1 ? h[k] : -h[k])), a = C * x + S * z;
    const p = [C * a - S * y, S * a + C * y, C * z - S * x];
    p.forEach((q, k) => { b[k] = Math.min(b[k], q); b[k + 3] = Math.max(b[k + 3], q); });
    v.push(...p);
  }
  return { v: Float64Array.from(v), tri: FACES, box: b };
}

test('hullDistance matches the exact distance of 400 box pairs, turned or not', () => {
  let seed = 11;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  for (let n = 0; n < 400; n++) {
    const [c, d] = [0, 1].map(() => [0, 1, 2].map(() => rnd() * 6 - 3)), [g, h] = [0, 1].map(() => [0, 1, 2].map(() => 0.1 + rnd()));
    const want = Math.hypot(...[0, 1, 2].map((k) => Math.max(0, Math.abs(c[k] - d[k]) - g[k] - h[k]))), turn = n % 2 ? rnd() * 3 : 0;
    const got = hullDistance(box(c, g, turn).v, box(d, h, turn).v);
    assert.ok(Math.abs(got - want) < 1e-5, `pair ${n}: ${got}, want ${want}`);
  }
});

test('surfaces: touching is free, crossing and swallowed are told apart, a shift frees', () => {
  const a = box([0, 0, 0], [1, 1, 1]);
  assert.equal(surfaces(a, box([2, 0, 0], [1, 1, 1])), null);
  assert.equal(surfaces(a, box([1.5, 0.3, 0.2], [1, 1, 1])), 'cross');
  assert.equal(surfaces(box([1.5, 0.3, 0.2], [1, 1, 1]), a, [0.6, 0, 0]), null);
  assert.equal(surfaces(a, box([0.1, 0, 0], [0.2, 0.2, 0.2])), 'inside');
  assert.equal(surfaces({ ...a, tri: FACES.slice(0, 24) }, box([0.1, 0, 0], [0.2, 0.2, 0.2])), null); // an open tube holds nothing
});

test('summarise: gap and step limits, allowed pairs, rooms, a step too long for the sampling', () => {
  const body = (x) => ({ c: [x, 0, 0], size: 1 }), frames = [0, 1, 2].map((i) => ({ bodies: { a: body(i * 0.6), b: body(9) }, pairs: [{ a: 'a', b: 'b', gap: 3 - i, depth: 0 }], rest: [{ a: 'a', b: 'room', gap: 0, depth: 5, inside: true }, { a: 'a', b: 'block', gap: 0, depth: i === 1 ? 0.2 : 0 }] }));
  const r = summarise(frames, { fps: 10, gap: 1.5, maxStep: 0.5 });
  assert.equal(r.fail.length, 3);
  assert.match(r.fail.join(), /a and b come within 1.*a overlaps block by 0.200 at 0.2 s \(not a listed pair\).*a jumps 0.600/);
  assert.match(r.notes.join(), /room and not judged: a and room/);
  assert.match(summarise(frames, { fps: 10, allow: ['block+a'] }).notes.join(), /raise --fps/);
});

const run = (page, ...args) => spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'clearance', page, '--size', '320x180', ...args], { encoding: 'utf8', timeout: 120000 });
const pair = (r, a, b) => JSON.parse(r.stdout).pairs.find((p) => p.a === a && p.b === b);
const BODIES = ['--body', 'frog', '--body', 'a=find("duck-a")', '--body', 'b=find("duck-b")', '--body', 'c=find("duck-c")', '--seconds', '4'];

test('tw clearance finds the planted faults, two in pairs nobody listed', { skip, timeout: 130000 }, () => {
  const r = run(PAGE, ...BODIES, '--max-step', '1', '--json'), j = JSON.parse(r.stdout);
  assert.equal(r.status, 1);
  assert.equal(j.fail.length, 4, j.fail.join('\n'));
  assert.ok(Math.abs(pair(r, 'frog', 'hinge').depth - 0.15) < 0.005 && !pair(r, 'frog', 'hinge').listed);
  assert.equal(pair(r, 'frog', 'hinge').frames, 5); // also while the hoop's filled hull is hit first
  assert.ok(Math.abs(pair(r, 'c', 'gate').depth - 0.1) < 0.002); // a geometry swapped in mid-run
  assert.ok(Math.abs(pair(r, 'a', 'b').depthAt - 2.5) < 0.05 && pair(r, 'a', 'b').depth > 0.33);
  assert.ok(Math.abs(pair(r, 'a', 'c').gap - 0.3) < 1e-4);
  assert.ok(Math.abs(j.steps.frog.step - 2) < 0.01 && Math.abs(j.steps.frog.at - 3) < 0.05);
  assert.equal(pair(r, 'frog', 'ground').depth, 0);
});

test('tw clearance passes the mended page, fails it on a wider --gap, and refuses bad flags', { skip, timeout: 130000 }, () => {
  const ok = run(PAGE + '?clean', ...BODIES, '--json');
  assert.equal(ok.status, 0);
  assert.ok(Math.abs(pair(ok, 'c', 'gate').gap - 0.3) < 1e-4); // read again once its morph is back at 0
  assert.match(run(PAGE + '?batched', ...BODIES).stderr, /crowd is a BatchedMesh.*--allow crowd/);
  assert.equal(run(PAGE + '?batched&clean', ...BODIES, '--allow', 'crowd').status, 0);
  assert.match(run(PAGE + '?clean', ...BODIES, '--gap', '0.35').stdout, /FAIL a and c come within 0\.300/);
  for (const [args, want] of [[['--body', 'nobody'], /no object for nobody; named objects: room, ground/], [['--body', 'frog', '--fps', '0'], /--fps takes/], [['--body', 'frog', '--gap', 'x'], /--gap takes/], [[], /usage/], [['--body', 'frog', '--body', 'frog'], /share a name/]]) {
    assert.match(run(PAGE, ...args).stderr, want);
  }
});
