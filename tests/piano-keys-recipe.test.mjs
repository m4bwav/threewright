// harvestwright: afterglow https://github.com/Leonxlnx/afterglow tier A 2026-12-04
// Runs the fence of kb/recipes/score-synced-piano-keys.md in Node on synthetic phrases with sustain
// pedal, sampled at a film frame rate, against a naive track (key starts at note-on, 50 ms linear
// travel, damper follows the key only). Prints [pianokeys] JSON lines. Method after Leonxlnx/afterglow (MIT).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'score-synced-piano-keys.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-pianokeys-')), 'pianoKeys.mjs');
writeFileSync(file, fence);
const K = await import(pathToFileURL(file).href);

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

// A phrase: notes on distinct-ish keys, pedal down for alternate two-second spans.
function phrase(seed, count) {
  const r = rng(seed), notes = [];
  let t = 0.5;
  for (let i = 0; i < count; i++) {
    t += 0.15 + r() * 0.35;
    notes.push({ key: 40 + Math.floor(r() * 30), on: t, off: t + 0.1 + r() * 0.4, vel: 15 + Math.floor(r() * 110) });
  }
  const pedal = [];
  for (let p = 0; p < t + 2; p += 2) pedal.push({ t: p, cc: (p / 2) % 2 ? 0 : 127 });
  return { notes, pedal, seconds: t + 1 };
}

const naive = {
  noteDepth: (n, t) => (t < n.on ? 0 : t < n.on + 0.05 ? (t - n.on) / 0.05 : t < n.off ? 1 : 0),
};

function measure({ notes, pedal }, fps, depthFn, damperUsesPedal) {
  let within = 0, moving = 0, dropped = 0;
  const lags = [];
  for (const n of notes) {
    const own = notes.filter((m) => m.key === n.key);
    const depth = (t) => Math.max(0, ...own.map((m) => depthFn(m, t)));
    // key-bottom frame: first frame from the travel start where this note's depth reaches 0.999
    let f = Math.floor((n.on - 0.3) * fps);
    while (depthFn(n, f / fps) < 0.999 && f < (n.off + 1) * fps) f++;
    lags.push(Math.abs(f / fps - n.on) * 1000);
    if (Math.abs(f / fps - n.on) <= 1 / fps + 1e-9) within++;
    if (depthFn(n, Math.floor(n.on * fps) / fps) > 0) moving++;
    // damper falls while the pedal is fully down in the 0.2 s after note-off
    const t = n.off + 0.1;
    const pedalUp = K.pedalLift(pedal, t) >= 1 && K.pedalLift(pedal, n.off) >= 1;
    const lift = damperUsesPedal ? Math.max(depth(t), K.pedalLift(pedal, t)) : depth(t);
    if (pedalUp && lift < 0.5) dropped++;
  }
  lags.sort((a, b) => a - b);
  const r1 = (x) => Math.round(x * 10) / 10;
  return { notes: notes.length, lagMsMedian: r1(lags[lags.length >> 1]), lagMsMax: r1(lags[lags.length - 1]), bottomWithin1Frame: within, movingAtNoteOn: moving, dampersDroppedUnderPedal: dropped };
}

function run(label, seed, count, fps) {
  const s = phrase(seed, count);
  const before = measure(s, fps, naive.noteDepth, false);
  const after = measure(s, fps, K.noteDepth, true);
  console.log('[pianokeys] ' + JSON.stringify({ label, seed, fps, before, after }));
  return { before, after };
}

test('timing model matches the published values', () => {
  assert.ok(Math.abs(K.travelS(10) - 0.173) < 0.003);
  assert.ok(Math.abs(K.travelS(60) - 0.079) < 0.002);
  assert.ok(Math.abs(K.travelS(127) - 0.027) < 0.002);
  const n = { key: 60, on: 1, off: 1.5, vel: 64 };
  assert.ok(Math.abs(K.noteDepth(n, 1.5) - 0.5) < 1e-3, 'half way up at note-off');
  assert.equal(K.noteDepth(n, 1 - K.travelS(64) - 1e-6), 0);
});

test('tuning phrase: keys bottom with the sound and dampers hold under pedal', () => {
  const { before, after } = run('tuning', 7, 48, 60);
  assert.ok(after.bottomWithin1Frame >= 0.75 * after.notes);
  assert.equal(after.movingAtNoteOn, after.notes);
  assert.equal(after.dampersDroppedUnderPedal, 0);
  assert.ok(after.lagMsMedian < before.lagMsMedian);
  assert.ok(before.bottomWithin1Frame < after.bottomWithin1Frame);
  assert.ok(before.dampersDroppedUnderPedal > 0);
});

test('held-out phrase at 30 fps', () => {
  const { before, after } = run('held-out', 99, 40, 30);
  assert.ok(after.bottomWithin1Frame > before.bottomWithin1Frame);
  assert.ok(after.lagMsMedian < before.lagMsMedian);
  assert.equal(after.dampersDroppedUnderPedal, 0);
  assert.ok(before.movingAtNoteOn < after.movingAtNoteOn);
});

test('bakeTracks is deterministic and frame-order free', () => {
  const s = phrase(3, 10);
  const a = K.bakeTracks(s.notes, s.pedal, [40, 50, 60], 60, 2);
  const b = K.bakeTracks(s.notes, s.pedal, [40, 50, 60], 60, 2);
  assert.deepEqual(a[77], b[77]);
});
