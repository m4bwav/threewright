---
title: Score-synced piano keys
slug: score-synced-piano-keys
kind: recipe
summary: Animate piano keys and dampers from a note list so each key bottoms when its note sounds: travel starts a velocity-dependent time before note-on, and dampers stay up under the pedal.
tags: [music sync, midi, piano, keys, dampers, sustain pedal, note-on, film, animation, deterministic, score]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/afterglow]
related: [film-timeline-director, capture-stills-and-video, subframe-motion-blur]
---

<!-- harvestwright: afterglow https://github.com/Leonxlnx/afterglow tier A 2026-12-04 -->

# Score-synced piano keys

## Goal

Play a piano (or any keyed instrument) on screen from a MIDI-like note list so picture and sound agree. In MIDI and in a sampler, note-on is the moment the hammer hits the string. A real key is already moving long before that: from 27 ms at velocity 127 to about 170 ms at velocity 10. A key that starts moving at note-on bottoms out frames after the sound, which reads as late. Dampers are the second tell: under the sustain pedal they stay up after the key is released.

Every value is a pure function of time and the score, so a stepped capture can render any frame in any order. Method after Leonxlnx/afterglow (MIT, docs/PERFORMANCE.md), timing fits after Goebl, Bresin and Galembo 2005 (grand piano touch and timing), written fresh.

Model:

- Hammer velocity `HV = 2^((v - 52) / 25)` m/s for MIDI velocity `v`.
- Key travel `tt = 89.16 * HV^-0.570` ms before note-on (pressed touch). Key bottom `kb = 12.106 * HV^-0.702 - 7.444` ms after note-on (negative for loud notes: the key bottoms just before the hammer lands).
- Press profile `tau^2` from the start of travel to key bottom (slow start, fast finish).
- Release starts 25 ms before note-off and is critically damped, half way up at note-off.
- Damper lift is the larger of the key's own lift and the pedal's: CC64 below 32 down, above 76 up, linear between.

## Code

Pure: numbers in, numbers out, no `three` import. Times in seconds.

```js
// pianoKeys.mjs: key depth and damper lift from a score (no GL).
export const hammerVel = (v) => Math.pow(2, (v - 52) / 25);
export const travelS = (v) => 0.08916 * Math.pow(hammerVel(v), -0.570);
export const bottomS = (v) => 0.012106 * Math.pow(hammerVel(v), -0.702) - 0.007444;
const REL_LEAD = 0.025; // release starts this long before note-off
const REL_T = REL_LEAD / 1.6783; // (1 + x) e^-x = 0.5 at x = 1.6783: half way up at note-off

// Depth of one note's key, 0 = rest, 1 = key bed.
export function noteDepth(n, t) {
  const start = n.on - travelS(n.vel), bottom = n.on + bottomS(n.vel), rel = n.off - REL_LEAD;
  if (t < start) return 0;
  let d = t >= bottom ? 1 : ((t - start) / (bottom - start)) ** 2;
  if (t > rel) { const x = (t - rel) / REL_T; d *= (1 + x) * Math.exp(-x); }
  return d;
}

// notes: [{ key, on, off, vel }]; several notes on one key keep the deepest.
export function keyDepth(notes, key, t) {
  let d = 0;
  for (const n of notes) if (n.key === key) d = Math.max(d, noteDepth(n, t));
  return d;
}

// pedal: [{ t, cc }] sorted by t, step-held. Returns damper lift from the pedal, 0..1.
export function pedalLift(pedal, t) {
  let cc = 0;
  for (const p of pedal) { if (p.t > t) break; cc = p.cc; }
  return Math.min(1, Math.max(0, (cc - 32) / (76 - 32)));
}

// A damper is up while its key is down or the pedal lifts all dampers.
export const damperLift = (notes, pedal, key, t) => Math.max(keyDepth(notes, key, t), pedalLift(pedal, t));

// Per-frame tracks for a capture: { depth: Float32Array[keys], damper: Float32Array[keys] } per frame.
export function bakeTracks(notes, pedal, keys, fps, seconds) {
  const frames = Math.ceil(seconds * fps), out = [];
  for (let f = 0; f < frames; f++) {
    const t = f / fps, depth = new Float32Array(keys.length), damper = new Float32Array(keys.length);
    keys.forEach((k, i) => { depth[i] = keyDepth(notes, k, t); damper[i] = Math.max(depth[i], pedalLift(pedal, t)); });
    out.push({ depth, damper });
  }
  return out;
}
```

Use it in `renderFrame(i, fps)`: `const t = i / fps`, then rotate each key mesh about its balance rail by `depth * maxAngle` (about 10 mm of travel at the front of a white key) and raise each damper by `damper * lift`. Shift the score and the audio by the same lead-in. For a sampled sound, make sure the sample's audible onset sits at note-on (trim each sample's pre-onset silence); otherwise the sound is late by that gap whatever the keys do.

## Verify

`tests/piano-keys-recipe.test.mjs` runs the fence in Node against a naive track (the key starts moving at note-on, 50 ms linear travel, damper follows the key only), sampled at the film frame rate. Tuning (seed 7, 48 notes, 60 fps): key bottom to sound, median 60 ms before and 10.5 ms after (max 66.5 and 32.6); key bottom within one frame of note-on 0 of 48 before, 39 of 48 after (the rest are soft notes, which really do bottom later); key already moving at the last frame before note-on 0 before, 48 after; dampers that fall while the pedal is down 22 before, 0 after. Held-out (seed 99, 40 notes, 30 fps): median lag 68.9 ms before, 17.5 ms after; within one frame 0 and 35 of 40; dampers dropped 21 and 0. Not checked in a browser.

## Notes

- Pressed touch only. A struck touch (loud, detached or from the air) starts 35 ms later with at least 20 ms of travel and a `1 - (1 - tau)^1.6` profile.
- Hands and fingers need the same rule: the fingertip lands on the key before `start`, not at note-on.
- Hammers: the hammer leaves the string right after note-on and falls back with the key; a small rebound is enough at film distances.
