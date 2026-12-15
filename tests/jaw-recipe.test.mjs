// harvestwright: realms-underfoot-goblin https://github.com/SJRussell/realms-underfoot tier - 2026-12-14
// Runs the jaw fence of kb/recipes/talking-jaw-from-loudness.md in Node on synthetic speech:
// against an analyser-style baseline the jaw opens more syllables, peaks on time and shuts in pauses;
// the curve does not depend on the clip's gain; packing is near lossless; the follower never overshoots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'talking-jaw-from-loudness.md'), 'utf8').replace(/\r\n/g, '\n');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-jaw-')), 'jaw.mjs');
writeFileSync(file, fence);
const { bakeLoudness, normalizeLoudness, packLoudness, unpackLoudness, loudnessAt, jawTarget, jawFollow, mimeLoudness, lineTime, JAW } =
  await import(pathToFileURL(file).href);

const SR = 16000, FPS = 60, STEP = 0.025;
function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Voice families: A and B were used to choose the numbers, C was fixed first and run once.
const FAMILIES = {
  A: { f0: [105, 140], syl: [0.14, 0.22], gap: [0.03, 0.07], pause: [0.18, 0.4], peak: [0.06, 0.26], room: 0.004, perWord: [1, 3], words: 14 },
  B: { f0: [200, 260], syl: [0.1, 0.16], gap: [0.02, 0.05], pause: [0.15, 0.3], peak: [0.035, 0.15], room: 0.011, perWord: [1, 4], words: 16 },
  C: { f0: [150, 190], syl: [0.12, 0.2], gap: [0.025, 0.06], pause: [0.16, 0.35], peak: [0.02, 0.3], room: 0.007, perWord: [1, 3], words: 15 },
};

// Harmonic syllables with a raised-sine envelope, a random loudness wobble every 10 ms, room noise.
function speech(family, seed) {
  const r = rng(seed), F = FAMILIES[family], span = ([a, b]) => a + (b - a) * r();
  const segs = [];
  let t = 0.12;
  for (let w = 0; w < F.words; w++) {
    const n = Math.round(span(F.perWord));
    for (let s = 0; s < n; s++) { const d = span(F.syl); segs.push({ on: t, off: t + d, peak: span(F.peak), f0: span(F.f0) }); t += d + span(F.gap); }
    t += r() < 0.3 ? span(F.pause) : 0.02;
  }
  const len = Math.ceil((t + 0.2) * SR), x = new Float32Array(len);
  for (let i = 0; i < len; i++) x[i] = (r() * 2 - 1) * F.room * Math.sqrt(3);
  const knots = Array.from({ length: Math.ceil(len / (SR * 0.01)) + 2 }, () => 0.6 + 0.4 * r());
  const wobble = (i) => { const p = i / (SR * 0.01), j = Math.floor(p), f = p - j; return knots[j] * (1 - f) + knots[j + 1] * f; };
  for (const g of segs) {
    const a = Math.floor(g.on * SR), b = Math.floor(g.off * SR);
    for (let i = a; i < b; i++) {
      const u = (i - a) / (b - a), env = Math.sin(Math.PI * u) ** 1.5, tt = i / SR;
      let v = 0;
      for (let h = 1; h <= 6; h++) v += Math.sin(2 * Math.PI * g.f0 * h * tt) / h;
      x[i] += g.peak * env * v * wobble(i);
    }
  }
  return { x, segs, seconds: len / SR };
}

// Baseline: what a per-frame AnalyserNode loop does (RMS of the last 2048 samples at 48 kHz), eased 0.35 a frame.
function baseline(clip) {
  const n = Math.floor(clip.seconds * FPS), jaw = new Float32Array(n), win = Math.floor(0.0427 * SR);
  let open = 0;
  for (let k = 0; k < n; k++) {
    const b = Math.min(clip.x.length, Math.floor((k / FPS) * SR)), a = Math.max(0, b - win);
    let s = 0;
    for (let i = a; i < b; i++) s += clip.x[i] * clip.x[i];
    const want = Math.min(1, (b > a ? Math.sqrt(s / (b - a)) : 0) / 0.24);
    jaw[k] = open += (want - open) * 0.35;
  }
  return jaw;
}
function recipe(clip) {
  const levels = unpackLoudness(packLoudness(normalizeLoudness(bakeLoudness(clip.x, SR, STEP)), 1), 1);
  const n = Math.floor(clip.seconds * FPS), jaw = new Float32Array(n);
  let open = 0;
  for (let k = 0; k < n; k++) jaw[k] = open = jawFollow(open, jawTarget(loudnessAt(levels, STEP, k / FPS + JAW.lead)), 1 / FPS);
  return jaw;
}

// opened: share of syllables whose jaw reaches 0.35; shut: share of pause frames (gaps of 150 ms or more,
// from 80 ms after the syllable) with the jaw under 0.05; lagMs: median jaw peak minus syllable middle.
function score(clip, jaw) {
  const n = jaw.length;
  let pause = 0, shut = 0, opened = 0;
  const lags = [];
  for (let i = 0; i + 1 < clip.segs.length; i++) {
    const a = clip.segs[i].off, b = clip.segs[i + 1].on;
    if (b - a < 0.15) continue;
    for (let k = Math.ceil((a + 0.08) * FPS); k < b * FPS; k++) { pause++; if (jaw[k] < 0.05) shut++; }
  }
  for (const g of clip.segs) {
    let pk = 0, best = -1, at = 0;
    for (let k = Math.ceil(g.on * FPS); k < g.off * FPS && k < n; k++) pk = Math.max(pk, jaw[k]);
    if (pk >= 0.35) opened++;
    for (let k = Math.max(0, Math.ceil((g.on - 0.05) * FPS)); k < (g.off + 0.1) * FPS && k < n; k++) if (jaw[k] > best) { best = jaw[k]; at = k; }
    lags.push(at / FPS - (g.on + g.off) / 2);
  }
  lags.sort((p, q) => p - q);
  return { opened: opened / clip.segs.length, shut: shut / Math.max(1, pause), lagMs: lags[lags.length >> 1] * 1000 };
}
function family(name, seeds) {
  const sum = { base: { opened: 0, shut: 0, lagMs: 0 }, jaw: { opened: 0, shut: 0, lagMs: 0 } };
  for (const seed of seeds) {
    const clip = speech(name, seed);
    for (const [k, jaw] of [['base', baseline(clip)], ['jaw', recipe(clip)]]) {
      const s = score(clip, jaw);
      for (const m of Object.keys(s)) sum[k][m] += s[m] / seeds.length;
    }
  }
  return sum;
}

test('held-out voice family C: more syllables open, on time, shut in pauses', () => {
  const r = family('C', [201, 202, 203, 204, 205]);
  console.log('held-out C', JSON.stringify(r));
  assert.ok(r.jaw.opened > r.base.opened + 0.2, `opened ${r.jaw.opened} vs ${r.base.opened}`);
  assert.ok(Math.abs(r.jaw.lagMs) < 10 && r.base.lagMs > 30, `lag ${r.jaw.lagMs} vs ${r.base.lagMs}`);
  assert.ok(r.jaw.shut >= 0.9, `shut ${r.jaw.shut}`);
});

test('tuning families A and B: the quiet voice B still opens', () => {
  const a = family('A', [1, 2, 3, 4, 5]), b = family('B', [101, 102, 103, 104, 105]);
  console.log('tuning A', JSON.stringify(a), 'B', JSON.stringify(b));
  assert.ok(a.jaw.opened > 0.9 && b.jaw.opened > 0.85, `A ${a.jaw.opened}, B ${b.jaw.opened}`);
  assert.ok(b.base.opened < 0.1, `baseline B ${b.base.opened}`);
});

test('normalized curve does not depend on the clip gain', () => {
  const clip = speech('A', 7), quiet = clip.x.map((v) => v * 0.25);
  const loud = normalizeLoudness(bakeLoudness(clip.x, SR, STEP)), soft = normalizeLoudness(bakeLoudness(quiet, SR, STEP));
  let worst = 0;
  for (let i = 0; i < loud.length; i++) worst = Math.max(worst, Math.abs(loud[i] - soft[i]));
  assert.ok(worst < 1e-4, `worst ${worst}`);
});

test('byte packing loses under half a step of 1/255', () => {
  const levels = Float32Array.from({ length: 400 }, (_, i) => (Math.sin(i * 0.37) + 1) / 2);
  const back = unpackLoudness(packLoudness(levels, 1), 1);
  let worst = 0;
  for (let i = 0; i < levels.length; i++) worst = Math.max(worst, Math.abs(levels[i] - back[i]));
  assert.ok(worst <= 0.5 / 255 + 1e-7, `worst ${worst}`);
});

test('follower approaches without overshoot and shuts to exactly 0', () => {
  let open = 0;
  for (let k = 0; k < 30; k++) { open = jawFollow(open, 0.8, 1 / FPS); assert.ok(open <= 0.8); }
  assert.ok(open > 0.79);
  for (let k = 0; k < 120; k++) { const next = jawFollow(open, 0, 1 / FPS); assert.ok(next <= open && next >= 0); open = next; }
  assert.equal(open, 0);
  assert.equal(jawTarget(JAW.gate), 0);
  assert.equal(jawTarget(1), 1);
});

test('mime curve, clocks and edges', () => {
  const m = mimeLoudness('Hello there, friend.', STEP);
  let swells = 0;
  for (let i = 1; i + 1 < m.length; i++) if (m[i] > m[i - 1] && m[i] >= m[i + 1]) swells++;
  assert.equal(swells, 5); // vowel groups: hEllO, thErE, frIEnd
  assert.equal(m[m.length - 1], 0);
  assert.equal(loudnessAt(m, STEP, -0.1), 0);
  assert.equal(loudnessAt(m, STEP, m.length * STEP + 1), 0);
  assert.equal(lineTime({ audio: { paused: false, ended: false, currentTime: 1.25 } }, 0), 1.25);
  assert.equal(lineTime({ audio: { paused: true, ended: false, currentTime: 1.25 } }, 0), -1);
  assert.equal(lineTime({ audio: null, shownAt: 1000 }, 2500), 1.5);
});
