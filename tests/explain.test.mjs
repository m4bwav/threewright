// tw explain: readouts against the model, callout budget, overlap and viewport. node --test tests/explain.test.mjs
// harvestwright: viz-sim-single-source https://github.com/Aaryan1524/Visualize tier - 2026-12-05
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { checkCallouts, compareReadouts, parseReadout, relaxCallouts } from '../scripts/lib/explain.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TW = join(ROOT, 'scripts/tw.mjs');
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set' : !findChrome() ? 'no Chrome found' : false;
const VIEW = { width: 960, height: 540 };

test('parseReadout reads the first number and its decimals', () => {
  assert.deepEqual(parseReadout('1,024 items'), { value: 1024, decimals: 0 });
  assert.deepEqual(parseReadout('\u22123.50 m/s'), { value: -3.5, decimals: 2 });
  assert.deepEqual(parseReadout('hit rate .75'), { value: 0.75, decimals: 2 });
  assert.equal(parseReadout('none yet'), null);
});

test('compareReadouts accepts honest rounding and flags drift, missing model keys and text', () => {
  const model = { period: 2.837006706885775, hits: 3 };
  assert.deepEqual(compareReadouts(model, [{ key: 'period', text: '2.84 s' }, { key: 'period', text: '2.8 s' }, { key: 'hits', text: '3' }]), []);
  const p = compareReadouts(model, [{ key: 'period', text: '2.01 s' }, { key: 'misses', text: '1' }, { key: 'hits', text: 'three' }]);
  assert.deepEqual(p.map((x) => x.problem), ['drift', 'no-model', 'no-number']);
  assert.equal(compareReadouts(model, [{ key: 'period', text: '2.9 s' }], { rel: 0.05 }).length, 0);
  assert.equal(compareReadouts(null, [{ key: 'period', text: '1' }])[0].problem, 'no-model');
});

test('checkCallouts: budget, overlap with pad, off-screen', () => {
  const a = { id: 'a', x: 10, y: 10, w: 50, h: 20 }, b = { id: 'b', x: 70, y: 10, w: 50, h: 20 };
  assert.deepEqual(checkCallouts([a, b], VIEW), []);
  assert.equal(checkCallouts([a, b], VIEW, { pad: 12 })[0].problem, 'overlap');
  const c = { id: 'c', x: 930, y: 10, w: 50, h: 20 };
  assert.deepEqual(checkCallouts([a, b, c], VIEW).map((x) => x.problem), ['over-budget', 'off-screen']);
});

test('relaxCallouts separates and clamps deterministically', () => {
  const boxes = [{ id: 'a', x: 900, y: 100, w: 80, h: 20 }, { id: 'b', x: 905, y: 105, w: 80, h: 20 }, { id: 'c', x: 910, y: 520, w: 80, h: 30 }];
  const r1 = relaxCallouts(boxes, VIEW), r2 = relaxCallouts(boxes, VIEW);
  assert.deepEqual(r1, r2);
  assert.deepEqual(checkCallouts(r1, VIEW, { max: 3 }), []);
  assert.equal(boxes[0].x, 900, 'input untouched');
});

const tw = (...args) => spawnSync(process.execPath, [TW, ...args], { encoding: 'utf8', timeout: 120000 });

test('tw explain passes the clean pendulum fixture', { skip }, () => {
  const r = tw('explain', join(ROOT, 'tests/fixtures/pages/explain-clean'), '--json');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.result, 'OK');
  assert.equal(j.readouts, 3);
});

test('tw explain finds drift, over-budget and overlap in the drift fixture', { skip }, () => {
  const r = tw('explain', join(ROOT, 'tests/fixtures/pages/explain-drift'), '--json');
  assert.equal(r.status, 1);
  const kinds = JSON.parse(r.stdout).problems.map((p) => `${p.step}:${p.problem}`).sort();
  assert.deepEqual(kinds, ['1:over-budget', '1:overlap', '2:drift']);
  const three = tw('explain', join(ROOT, 'tests/fixtures/pages/explain-drift'), '--json', '--max-callouts', '3');
  assert.deepEqual(JSON.parse(three.stdout).problems.map((p) => p.problem).sort(), ['drift', 'overlap']);
});

test('tw explain walks variants: held-out projectile fixture', { skip }, () => {
  const r = tw('explain', join(ROOT, 'tests/fixtures/pages/explain-heldout'), '--json');
  assert.equal(r.status, 1);
  const j = JSON.parse(r.stdout);
  assert.equal(j.checked, 6);
  assert.equal(j.problems.filter((p) => p.problem === 'drift' && p.variant === 'moon').length, 3);
  assert.equal(j.problems.filter((p) => p.problem === 'off-screen').length, 2);
  assert.equal(j.problems.filter((p) => p.variant === 'earth').length, 0);
});
