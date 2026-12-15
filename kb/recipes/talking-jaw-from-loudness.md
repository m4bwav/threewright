---
title: Talking jaw from voice loudness
slug: talking-jaw-from-loudness
kind: recipe
summary: Open a character's jaw from a loudness curve baked per voice clip: normalized per clip, read 20 ms ahead of the clip's clock, opened fast and closed slower, with a syllable mime when there is no clip.
tags: [lip sync, jaw, talking character, voice, loudness, envelope, procedural animation, audio, npc, dialogue]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-14
sources: [https://github.com/SJRussell/realms-underfoot]
related: [procedural-game-audio, stateless-gait-cycle, fixed-timestep-loop]
---

<!-- harvestwright: realms-underfoot-goblin https://github.com/SJRussell/realms-underfoot tier - 2026-12-14 -->

# Talking jaw from voice loudness

## Goal

Make a character's mouth move with its recorded lines when visemes are more than the job needs: a mascot, a goblin, a robot, a crowd of NPCs. One number per clip slice drives one jaw bone. The curve is baked ahead of time, so the jaw moves before the clip has loaded, with sound off, and on the clip's own clock when it plays. Method seen in SJRussell/realms-underfoot (a game's web page with talking goblins; no licence file, so method only), written fresh and changed where the measurements below said so.

Why bake instead of reading an `AnalyserNode` each frame: an analyser only hears the past (a 2048-sample window lags about 21 ms at 48 kHz, more after smoothing), needs a Web Audio graph around the `<audio>` element (a cross-origin clip without CORS feeds it silence), and gives nothing when sound is off. A baked curve can be read ahead, works with a plain `HTMLAudioElement`, and gives the same result on every run, which captures need.

Two changes from the source, both measured: each clip is normalized at bake time (room tone to 0, its loud syllables to 1), because thresholds tuned on one voice left a quieter voice's jaw nearly shut; and the close is faster (`release` 0.05 s instead of 0.11 s), because the slower close left the jaw ajar into pauses.

For full lip sync with visemes (jaw, lips and tongue on their own springs, a forced closure on p, b and m), see the threewright-games RESEARCH note of 2026-11-28; this recipe is the cheap rung below it.

## Code

Pure: numbers in, numbers out, no `three` import.

```js
// jaw.mjs: a talking jaw driven by the loudness of the line (no GL, no visemes).
// Bake: loudness every `step` seconds per clip, packed as bytes. Play: read the curve
// a little ahead of the clip's clock, gate and shape it, open fast and close slower.

// Loudness (RMS of the samples) of each `step`-second slice of a mono clip.
export function bakeLoudness(samples, sampleRate, step = 0.025) {
  const per = Math.max(1, Math.round(step * sampleRate));
  const n = Math.ceil(samples.length / per);
  const out = new Float32Array(n);
  for (let k = 0; k < n; k++) {
    let sum = 0, count = 0;
    for (let i = k * per; i < Math.min(samples.length, (k + 1) * per); i++) { sum += samples[i] * samples[i]; count++; }
    out[k] = count ? Math.sqrt(sum / count) : 0;
  }
  return out;
}

// Rescale one clip so its room tone reads 0 and its loud syllables 1. Without this, fixed
// thresholds tuned on one voice leave a quieter voice's jaw nearly shut. The floor is the
// quietest tenth of the clip, capped at a quarter of the loud level for clips with no pauses.
export function normalizeLoudness(levels, { loud = 0.95, quiet = 0.1 } = {}) {
  const sorted = Float32Array.from(levels).sort();
  const pick = (q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] ?? 0;
  const peak = pick(loud), floor = Math.min(pick(quiet), 0.25 * peak);
  const span = peak - floor || 1;
  return levels.map((v) => Math.min(1, Math.max(0, (v - floor) / span)));
}

// One byte per slice, 255 meaning `top`; base64 so a whole cast fits one small JSON file.
export function packLoudness(levels, top) {
  let s = '';
  for (const v of levels) s += String.fromCharCode(Math.round(255 * Math.min(1, Math.max(0, v / top))));
  return btoa(s);
}
export function unpackLoudness(text, top) {
  const s = atob(text), out = new Float32Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = (s.charCodeAt(i) / 255) * top;
  return out;
}

// Loudness at `t` seconds into the line, linear between slices, silent outside the clip.
export function loudnessAt(levels, step, t) {
  const x = t / step - 0.5; // each value belongs to the middle of its slice
  if (x < 0) return t >= 0 ? levels[0] ?? 0 : 0;
  const i = Math.floor(x);
  if (i >= levels.length - 1) return t <= levels.length * step ? levels[levels.length - 1] ?? 0 : 0;
  const f = x - i;
  return levels[i] * (1 - f) + levels[i + 1] * f;
}

// Starting numbers, on normalized loudness: shut below `gate`, wide open at `full`, a `shape`
// below 1 opens quiet syllables further, `attack` and `release` are time constants in seconds,
// `lead` reads the curve ahead so the mouth is opening as the sound arrives.
export const JAW = { maxDeg: 14, gate: 0.08, full: 0.85, shape: 0.75, attack: 0.035, release: 0.05, lead: 0.02 };

// How far open (0 to 1) the jaw wants to be for one loudness value.
export function jawTarget(level, o = JAW) {
  const u = Math.min(1, Math.max(0, (level - o.gate) / (o.full - o.gate)));
  return u ** o.shape;
}

// One frame: move toward the target, quickly when opening and slowly when closing.
export function jawFollow(open, target, dt, o = JAW) {
  const tau = target > open ? o.attack : o.release;
  const next = open + (target - open) * (1 - Math.exp(-dt / tau));
  return next < 1e-3 && target === 0 ? 0 : next;
}

// A stand-in curve, already normalized, for a line with no recording: one swell per vowel
// group, a short gap between words, a longer one after punctuation.
export function mimeLoudness(text, step = 0.025, { syllable = 0.17, word = 0.04, pause = 0.28, level = 0.7 } = {}) {
  const out = [];
  const push = (seconds, peak) => {
    const n = Math.max(1, Math.round(seconds / step));
    for (let i = 0; i < n; i++) out.push(peak * Math.sin((Math.PI * (i + 0.5)) / n));
  };
  push(0.1, 0);
  const words = String(text).split(/\s+/).filter(Boolean);
  words.forEach((w, wi) => {
    const beats = Math.max(1, (w.match(/[aeiouy]+/gi) || []).length);
    for (let b = 0; b < beats; b++) push(syllable, level * (0.85 + 0.15 * ((b + wi) % 3)));
    push(/[.,;:!?]$/.test(w) ? pause : word, 0);
  });
  out.push(0);
  return Float32Array.from(out);
}

// Which clock a line runs on: the clip's own time while it plays, else the time since the words
// appeared (sound off still moves the jaw). Returns -1 when the clip is paused or done.
export function lineTime(line, nowMs) {
  if (line.audio) return line.audio.paused || line.audio.ended ? -1 : line.audio.currentTime;
  return (nowMs - line.shownAt) / 1000;
}
```

Bake once, in a build step or a dev page, and ship one JSON file for the cast (`{ step, clips: { id: base64 } }`; about 40 bytes per second of speech before base64):

```js
import { bakeLoudness, normalizeLoudness, packLoudness } from './jaw.mjs';

const ctx = new OfflineAudioContext(1, 1, 44100); // only used to decode
export async function bakeClip(url, step = 0.025) {
  const buf = await ctx.decodeAudioData(await (await fetch(url)).arrayBuffer());
  const mono = new Float32Array(buf.length);
  for (let c = 0; c < buf.numberOfChannels; c++) {
    const ch = buf.getChannelData(c);
    for (let i = 0; i < ch.length; i++) mono[i] += ch[i] / buf.numberOfChannels;
  }
  return packLoudness(normalizeLoudness(bakeLoudness(mono, buf.sampleRate, step)), 1);
}
```

Drive the jaw bone each frame. The jaw needs a bone whose pivot is the hinge; an auto-rigged mesh often has none, so add one under the head bone at the hinge and skin the lower face to it.

```js
import * as THREE from 'three';
import { unpackLoudness, loudnessAt, jawTarget, jawFollow, mimeLoudness, lineTime, JAW } from './jaw.mjs';

const curves = await (await fetch('audio/jaw-curves.json')).json();
const jawBone = character.getObjectByName('jaw');
const rest = jawBone.quaternion.clone();
const hinge = new THREE.Vector3(1, 0, 0); // the bone's local opening axis: check it once on the model
const turn = new THREE.Quaternion();
let line = null, open = 0;

// audio: an HTMLAudioElement already playing, or null when sound is off.
export function say(id, text, audio) {
  const packed = curves.clips[id];
  line = { levels: packed ? unpackLoudness(packed, 1) : mimeLoudness(text, curves.step), audio, shownAt: performance.now() };
}

export function updateJaw(dt, reducedMotion) {
  let target = 0;
  if (line) {
    const t = lineTime(line, performance.now());
    if (t >= 0) target = jawTarget(loudnessAt(line.levels, curves.step, t + JAW.lead));
  }
  open = reducedMotion ? 0 : jawFollow(open, target, dt);
  turn.setFromAxisAngle(hinge, THREE.MathUtils.degToRad(open * JAW.maxDeg));
  jawBone.quaternion.copy(rest).multiply(turn); // after any other pose on the head
}
```

## Verify

`node --test tests/jaw-recipe.test.mjs` runs the first fence in Node on synthetic speech (harmonic syllables with a 10 ms loudness wobble, room tone, pauses) at 60 frames a second, against an analyser-style baseline (RMS of the last 43 ms, divided by 0.24, eased by 0.35 a frame). Tuned on two voice families, measured once on a third held out (five clips each): syllables whose jaw opens at least 0.35 rose from 0.49 to 0.77, the jaw's peak sits 4 ms from the syllable's loudness peak against 39 ms late, and 0.95 of pause frames are shut (jaw under 0.05 from 80 ms after the last syllable) against 0.94. The source's own thresholds on raw loudness opened 0.60 of syllables there and shut 0.66 of pause frames; on the quiet tuning voice they opened 0.09. The test also checks that a clip played at a quarter of the gain gives the same curve, that the byte packing loses under half a step, and that the jaw never overshoots its target.

## Notes

- 2026-12-14: Normalizing per clip makes every line equally wide. When one character should shout and another mutter, scale `maxDeg` per line or per character, not the thresholds.
- 2026-12-14: Slice step 0.025 s and a 0.02 s lead suit 60 fps. A long `release` leaves the jaw open into pauses: on the first tuning voice with the source's raw-loudness thresholds, 0.11 s shut 0.67 of pause frames, 0.07 s 0.94 and 0.05 s 0.99. Below 0.05 s was not tried.
- 2026-12-14: Auto-rigged skeletons (bones named `bone_0`, `bone_1`, ...) often have local axes that mean nothing. To pose them from code, give each rotation in the model's own axes and convert once per bone with its parent's rest world rotation `P`: local = `P^-1 * R * P * rest`. Seen in the same source; not yet checked in a page here.
- 2026-12-14: The mime curve (no clip) makes one swell per vowel group: 3.1 and 3.8 swells a second on two test sentences, so it reads as slow, careful speech. Raise the pace by shortening `syllable`.
