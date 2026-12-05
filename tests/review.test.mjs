// tw review: disjoint briefs and the verdict gate.
// harvestwright: viz-split-verifiers https://github.com/Aaryan1524/Visualize tier A 2026-12-05
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { checkReview, findShots, makeBrief } from '../scripts/lib/review.mjs';

const TW = join(resolve(dirname(fileURLToPath(import.meta.url)), '..'), 'scripts/tw.mjs');

function fixture() {
  const d = mkdtempSync(join(tmpdir(), 'twrev-'));
  for (const v of ['step0-light', 'step0-dark', 'mid-focus', 'final-step']) writeFileSync(join(d, v + '.png'), 'png ' + v);
  writeFileSync(join(d, 'engine.js'), 'export const pistons = 4;');
  writeFileSync(join(d, 'config.json'), '{"rpm": 3000}');
  return d;
}
const good = () => ({
  concept: { pass: true, facts: ['a', 'b', 'c'], blockers: [], nits: ['tint'] },
  visual: { pass: true, blockers: [], nits: [] },
});

test('findShots maps the four view words and reports missing ones', () => {
  const d = fixture();
  const { shots, missing } = findShots(d);
  assert.deepEqual(missing, []);
  assert.match(shots.mid, /mid-focus\.png$/);
  writeFileSync(join(d, 'x.png'), '');
  assert.equal(findShots(mkdtempSync(join(tmpdir(), 'twrev-'))).missing.length, 4);
});

test('the visual brief carries no code and no subject; concept gets code and two shots', () => {
  const d = fixture();
  const b = makeBrief({ shotsDir: d, code: [join(d, 'engine.js'), join(d, 'config.json')], subject: 'V8 engine cutaway' });
  assert.ok(!b.visual.includes('engine.js') && !b.visual.includes('config.json') && !b.visual.includes('V8'));
  assert.ok(b.visual.includes('step0-dark.png') && b.visual.includes('final-step.png'));
  assert.ok(b.concept.includes('engine.js') && b.concept.includes('mid-focus.png'));
  assert.ok(!b.concept.includes('step0-dark.png') && !b.concept.includes('final-step.png'));
  assert.match(b.concept, /3 to 5 non-negotiable real-world facts/);
});

test('checkReview: OK, FIX, STOP and the invalid cases', () => {
  const d = fixture();
  const { review } = makeBrief({ shotsDir: d, code: [join(d, 'engine.js')] });
  assert.equal(checkReview({ ...review, ...good() }).status, 'OK');
  const blocked = good(); blocked.visual = { pass: false, blockers: [{ issue: 'wheel floats' }], nits: [] };
  assert.equal(checkReview({ ...review, ...blocked }).status, 'FIX');
  assert.equal(checkReview({ ...review, ...blocked, round: 2 }).status, 'STOP');
  const lying = good(); lying.concept.blockers = [{ issue: 'x' }];
  assert.match(checkReview({ ...review, ...lying }).problems.join(), /pass with 1 blocker/);
  const fewFacts = good(); fewFacts.concept.facts = ['a', 'b'];
  assert.match(checkReview({ ...review, ...fewFacts }).problems.join(), /3 to 5 facts, has 2/);
  const peeked = good(); peeked.visual.facts = ['a'];
  assert.equal(checkReview({ ...review, ...peeked }).status, 'INVALID');
  assert.equal(checkReview({ ...review, concept: null, visual: good().visual }).status, 'INVALID');
  writeFileSync(join(d, 'mid-focus.png'), 'reshot');
  assert.match(checkReview({ ...review, ...good() }).problems.join(), /shot changed since the brief/);
});

test('checkReview rejects malformed blockers, non-string facts and rounds past the maximum', () => {
  const d = fixture();
  const { review } = makeBrief({ shotsDir: d, code: [join(d, 'engine.js')] });
  const objBlockers = good(); objBlockers.visual.blockers = {};
  assert.match(checkReview({ ...review, ...objBlockers }).problems.join(), /visual\.blockers must be a list/);
  for (const bad of [42, null, [], {}, { issue: '' }, { issue: 'x', fix: 3 }]) {
    const g = good(); g.visual = { pass: false, blockers: [bad], nits: [] };
    const r = checkReview({ ...review, ...g });
    assert.equal(r.status, 'INVALID', JSON.stringify(bad));
    assert.match(r.problems.join(), /visual\.blockers\[0\] must be a string or \{issue, where, fix\}/);
  }
  const strBlocker = good(); strBlocker.visual = { pass: false, blockers: ['wheel floats'], nits: [] };
  assert.equal(checkReview({ ...review, ...strBlocker }).status, 'FIX');
  const badNit = good(); badNit.concept.nits = [7];
  assert.match(checkReview({ ...review, ...badNit }).problems.join(), /concept\.nits\[0\] must be a string/);
  const badFacts = good(); badFacts.concept.facts = ['a', 'b', 'c', 4, { f: 'd' }];
  const rf = checkReview({ ...review, ...badFacts });
  assert.equal(rf.status, 'INVALID');
  assert.match(rf.problems.join(), /concept\.facts\[3\] must be a non-empty string/);
  assert.match(rf.problems.join(), /concept\.facts\[4\] must be a non-empty string/);
  const factsObj = good(); factsObj.concept.facts = { a: 1 };
  assert.match(checkReview({ ...review, ...factsObj }).problems.join(), /concept\.facts must be a list/);
  const r3 = checkReview({ ...review, ...good(), round: 3 });
  assert.equal(r3.status, 'INVALID');
  assert.match(r3.problems.join(), /round must be an integer from 1 to 2/);
});

test('CLI: brief writes three files; check exits 1 until verdicts are in, 0 after', () => {
  const d = fixture();
  const out = join(d, 'rev');
  const r1 = spawnSync(process.execPath, [TW, 'review', 'brief', d, '--code', join(d, 'engine.js'), '--out', out], { encoding: 'utf8' });
  assert.equal(r1.status, 0, r1.stderr);
  const f = join(out, 'review.json');
  let r2 = spawnSync(process.execPath, [TW, 'review', 'check', f], { encoding: 'utf8' });
  assert.equal(r2.status, 1);
  assert.match(r2.stdout, /result: INVALID/);
  writeFileSync(f, JSON.stringify({ ...JSON.parse(readFileSync(f, 'utf8')), ...good() }));
  r2 = spawnSync(process.execPath, [TW, 'review', 'check', f], { encoding: 'utf8' });
  assert.equal(r2.status, 0, r2.stdout);
  assert.match(r2.stdout, /result: OK/);
});
