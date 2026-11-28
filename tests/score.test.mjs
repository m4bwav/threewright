// tw score tiers and contradictions, and the bloom-8bit lint rule. No browser.
// harvestwright: mm-visual-scorecard-anchors, mm-vfx-anticipation-impact-aftermath (majidmanzarpour, MIT) - 2026-11-28
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CATEGORIES, scoreCard, findLook } from '../scripts/lib/score.mjs';
import { loadRules, lintText } from '../scripts/lib/lint.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TW = join(ROOT, 'scripts/tw.mjs');
const tw = (...args) => spawnSync(process.execPath, [TW, ...args], { encoding: 'utf8' });

// A card from ten scores in CATEGORIES order.
const card = (scores, extra = {}) => ({ categories: Object.fromEntries(CATEGORIES.map((k, i) => [k, scores[i]])), ...extra });
const GOOD_LOOK = { entropy: 4.2, dominant: 0.3, edges: 0.09, contrast: 120 };

test('score: premium needs every category at 2 and a mean of 2.3', () => {
  // mean 2.29 is not premium; 2.3 is
  assert.equal(scoreCard(card([2, 2, 2, 2, 2, 2, 2.9, 3, 3, 2]), GOOD_LOOK).tier, 'below-premium');
  assert.equal(scoreCard(card([2, 2, 2, 2, 2, 2, 3, 3, 3, 2]), GOOD_LOOK).tier, 'premium');
  const low = scoreCard(card([3, 3, 3, 3, 3, 3, 3, 3, 3, 1.5]));
  assert.equal(low.tier, 'below-premium');
  assert.deepEqual(low.blocking, ['performance 1.5 < 2']);
});

test('score: showcase needs six threes, a mean of 2.7 and before/after numbers', () => {
  const five = scoreCard(card([3, 3, 3, 3, 3, 2.9, 2.9, 2.9, 2.9, 2.9], { performanceBeforeAfter: true }));
  assert.equal(five.tier, 'premium');
  assert.match(five.blocking[0], /5 categories at 3, showcase needs 6/);
  const six = card([3, 3, 3, 3, 3, 3, 2, 2, 2.5, 2.5], { performanceBeforeAfter: true });
  assert.equal(scoreCard(six).tier, 'showcase');
  assert.equal(scoreCard({ ...six, performanceBeforeAfter: false }).tier, 'premium');
  assert.equal(scoreCard(card([3, 3, 3, 3, 3, 3, 2, 2, 2, 2], { performanceBeforeAfter: true })).tier, 'premium', 'mean 2.6');
});

test('score: an automatic failure overrides any scores', () => {
  const r = scoreCard(card([3, 3, 3, 3, 3, 3, 3, 3, 3, 3], { performanceBeforeAfter: true, failures: ['debug-hud'] }));
  assert.equal(r.tier, 'below-premium');
  assert.match(r.blocking[0], /automatic failure: debug-hud/);
  assert.ok(scoreCard(card([3, 3, 3, 3, 3, 3, 3, 3, 3, 3], { failures: ['made-up'] })).errors);
  assert.ok(scoreCard({ categories: { hero: 2 } }).errors, 'missing categories');
});

test('score: look numbers contradict scores above 2 in the categories they speak to', () => {
  const c = card([2, 3, 2, 2, 2.5, 3, 3, 2, 2, 2]);
  const only = (look) => scoreCard(c, look).contradicted.map((x) => x.category);
  assert.deepEqual(only(GOOD_LOOK), []);
  assert.deepEqual(only({ ...GOOD_LOOK, entropy: 2.8 }), ['world', 'materials']);
  assert.deepEqual(only({ ...GOOD_LOOK, dominant: 0.7 }), ['world', 'materials']);
  assert.deepEqual(only({ ...GOOD_LOOK, edges: 0.03 }), ['world', 'hero']);
  assert.deepEqual(only({ ...GOOD_LOOK, contrast: 50 }), ['lighting']);
  // a score of exactly 2 is never contradicted
  assert.deepEqual(scoreCard(card([2, 2, 2, 2, 2, 2, 2, 2, 2, 2]), { entropy: 1, dominant: 0.9, edges: 0, contrast: 5 }).contradicted, []);
  assert.deepEqual(findLook({ pixels: {}, look: GOOD_LOOK }), GOOD_LOOK);
});

test('score CLI: --min sets the exit code, --look reads tw shot JSON', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-score-'));
  try {
    const f = join(dir, 'scores.json'), shot = join(dir, 'shot.json');
    writeFileSync(f, JSON.stringify(card([2, 2, 2, 2, 3, 2, 2, 2, 3, 2])));
    writeFileSync(shot, JSON.stringify({ file: 'x.png', look: { ...GOOD_LOOK, edges: 0.01 } }));
    let r = tw('score', f, '--min', 'premium');
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /tier: below-premium · mean 2.2/);
    r = tw('score', f, '--look', shot);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /CHECK world 3 is contradicted by edge density 0.01/);
    assert.equal(tw('score', f, '--min', 'gold').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('lint bloom-8bit: only an own target without a float type, and only with bloom', () => {
  const rule = loadRules().rules.find((r) => r.id === 'bloom-8bit');
  const BLOOM = "import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';\n";
  const hits = (src) => lintText(src, { rules: [rule], release: 186 }).length;
  assert.equal(hits(BLOOM + 'const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h));'), 1, 'own 8-bit target');
  assert.equal(hits(BLOOM + 'const rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType });\nconst c = new EffectComposer(renderer, rt);'), 0, 'HalfFloat target');
  assert.equal(hits(BLOOM + 'const c = new EffectComposer(renderer);'), 0, 'r186 default target is HalfFloat');
  assert.equal(hits('const c = new EffectComposer(renderer, new THREE.WebGLRenderTarget(w, h));'), 0, 'no bloom');
});
