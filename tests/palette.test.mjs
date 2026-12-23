// tw palette: colour lock (grey structure, saturated colour only for focus and forces). node --test tests/palette.test.mjs
// harvestwright: viz-colour-lock https://github.com/Aaryan1524/Visualize tier - 2026-12-05
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { colourLock, paletteFamilies } from '../scripts/lib/palette.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TW = join(ROOT, 'scripts/tw.mjs');
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set' : !findChrome() ? 'no Chrome found' : false;

// a 100x100 image of vertical stripes: [hex, width in px] pairs, the rest paper
function stripes(spec) {
  const w = 100, h = 100, data = Buffer.alloc(w * h * 4);
  const cols = [];
  for (const [hex, n] of spec) for (let i = 0; i < n; i++) cols.push(hex);
  while (cols.length < w) cols.push('#f6f5f0');
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const v = parseInt(cols[x].slice(1), 16), i = (y * w + x) * 4;
    data[i] = v >> 16; data[i + 1] = (v >> 8) & 255; data[i + 2] = v & 255; data[i + 3] = 255;
  }
  return { width: w, height: h, data };
}
const GREYS = [['#f1f0ea', 20], ['#d6d4cc', 20], ['#9b9991', 15], ['#4b4e54', 10]];

test('grey structure has no saturated family; one focus colour passes', () => {
  assert.equal(paletteFamilies(stripes(GREYS)).families.length, 0);
  const r = colourLock(stripes([...GREYS, ['#e05a1e', 8]]));
  assert.equal(r.families.length, 1);
  assert.equal(r.result, 'OK');
});

test('focus plus a force passes at budget 2; a third accent family fails', () => {
  assert.equal(colourLock(stripes([...GREYS, ['#e05a1e', 8], ['#2563eb', 4]])).result, 'OK');
  const r = colourLock(stripes([...GREYS, ['#e05a1e', 8], ['#2563eb', 4], ['#0d9488', 6]]));
  assert.deepEqual(r.problems.map((p) => p.problem), ['too-many-accents']);
  assert.equal(colourLock(stripes([...GREYS, ['#e05a1e', 8], ['#2563eb', 4], ['#0d9488', 6]]), { accents: 3 }).result, 'OK');
});

test('neighbouring hues fold into one family; colour over the structure fails on share', () => {
  assert.equal(paletteFamilies(stripes([['#e05a1e', 8], ['#ef4444', 8]])).families.length, 1);
  const r = colourLock(stripes([['#e05a1e', 40]]));
  assert.deepEqual(r.problems.map((p) => p.problem), ['saturated-structure']);
});

// three r188 gives HemisphereLight a white reflection, which moved an amber rod from hue 76 to 75: across the
// edge of 15-degree bins, where the orange beside it swallowed it.
test('a faint accent beside a strong one keeps its own family wherever its hue falls', () => {
  const r = paletteFamilies(stripes([...GREYS, ['#e05a1e', 8], ['#b5812f', 2], ['#e9a639', 1]]));
  assert.deepEqual(r.families.map((f) => f.share), [0.08, 0.03]);
});

test('specks under --min-share are ignored', () => {
  assert.equal(colourLock(stripes([...GREYS, ['#e05a1e', 8], ['#2563eb', 1], ['#0d9488', 1], ['#9b4dca', 1]]), { minShare: 0.02 }).result, 'OK');
});

test('--max-share, --min-share and --accents reach the check', { skip }, () => {
  const run = (...args) => spawnSync(process.execPath, [TW, 'palette', join(ROOT, 'tests/fixtures/pages/colour-heldout-locked'), '--json', ...args], { encoding: 'utf8', timeout: 120000 });
  const strict = run('--max-share', '0.001'); // the page has 1.3% of colour
  assert.equal(strict.status, 1, strict.stdout + strict.stderr);
  assert.deepEqual(JSON.parse(strict.stdout).problems, [{ problem: 'saturated-structure', share: JSON.parse(strict.stdout).saturatedShare, max: 0.001 }]);
  assert.equal(JSON.parse(run('--min-share', '0.5').stdout).families.length, 0);
});

test('held-out pages: locked passes, rainbow and four-accent pages fail', { skip }, () => {
  const run = (p) => spawnSync(process.execPath, [TW, 'palette', join(ROOT, 'tests/fixtures/pages', p), '--json'], { encoding: 'utf8', timeout: 120000 });
  const ok = run('colour-heldout-locked');
  assert.equal(ok.status, 0, ok.stdout + ok.stderr);
  for (const p of ['colour-heldout-rainbow', 'colour-heldout-tinted']) {
    const r = run(p);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.ok(JSON.parse(r.stdout).problems.some((x) => x.problem === 'too-many-accents'));
  }
});
