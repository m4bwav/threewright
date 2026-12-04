---
title: Stateless gait cycle
slug: stateless-gait-cycle
kind: recipe
summary: Walk a many-legged rig as a pure function of time: a duty-factor cycle whose stance speed equals the body speed, so planted feet never slide, any frame renders in any order, and footfalls drive dust and camera shake.
tags: [procedural animation, walk cycle, gait, duty factor, legs, two-bone ik, mech, deterministic, film, footfall]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/walking-block]
related: [film-timeline-director, capture-stills-and-video, fixed-timestep-loop]
---

<!-- harvestwright: walking-block https://github.com/Leonxlnx/walking-block tier - 2026-12-04 -->

# Stateless gait cycle

## Goal

Make a creature or machine with many legs walk in a straight line (a film shot, a menu backdrop, a boss entrance) without walk clips and without per-frame state. Every foot, the body bob and every footfall come from `t` alone, so a capture can seek, render frames out of order or in parallel, and get the same pixels. Method after Leonxlnx/walking-block (MIT), written fresh.

The reactive alternative (feet re-step when they drift too far from home, the body fits the planted feet) is in the threewright-games reference `legged-locomotion.md`. Use that one on uneven ground or under player control; use this one when the path is known ahead and the clock is the film's.

The rule that keeps feet planted: during stance a foot moves backward relative to the body by one stride in `duty * period` seconds, so the body must move forward at exactly `speed = stride / (duty * period)`. Then the stance foot's world position is constant. A sinusoidal leg swing at any speed slides on the ground.

## Code

Pure: numbers in, numbers out, no `three` import.

```js
// gait.mjs: stateless duty-factor walk cycle and two-bone knee (no GL).
const frac = (x) => x - Math.floor(x);

// legs: [{ hip: [x, y, z], home: [x, z], phase }] in body space; phase in [0, 1).
export function makeGait({ period, duty, stride, lift, legs }) {
  if (!(duty > 0 && duty < 1)) throw new Error('duty must be in (0, 1)');
  return { period, duty, stride, lift, legs, speed: stride / (duty * period) };
}

// Phases for two alternating groups (a tetrapod or tripod style gait): neighbours
// on one side and opposite legs across the body sit half a cycle apart. A small
// ripple per leg keeps a group from landing on one frame.
export function alternatingPhases(perSide, ripple = 0.03) {
  const out = [];
  for (const side of [0, 1]) for (let k = 0; k < perSide; k++) out.push(frac(((k + side) % 2) * 0.5 + k * ripple));
  return out;
}

// World-space foot of leg i at time t; the body walks along +x from x = 0.
export function foot(g, i, t) {
  const leg = g.legs[i];
  const u = frac(t / g.period + leg.phase);
  const base = g.speed * t + leg.home[0];
  if (u < g.duty) {
    const along = g.stride * (0.5 - u / g.duty); // slides back exactly as fast as the body moves
    const plantedFor = u * g.period;
    return { x: base + along, y: 0, z: leg.home[1], planted: true, plantedFor, swing: 0 };
  }
  const s = (u - g.duty) / (1 - g.duty);
  const ease = s * s * (3 - 2 * s); // leaves and lands with zero horizontal speed
  const rise = Math.min(1, s / 0.35), drop = Math.max(0, (s - 0.65) / 0.35);
  const y = g.lift * Math.max(0, 1 - (1 - rise) ** 2 - drop ** 3); // quick lift, hang, heavy drop
  return { x: base + g.stride * (ease - 0.5), y, z: leg.home[1], planted: false, plantedFor: -1, swing: s };
}

// Body height and surge: one dip per group touchdown, plus a damped shudder.
export function body(g, t, { ride = 0, bob = 0.05, shudder = 0.02 } = {}) {
  const groups = 2, ph = frac((t / g.period) * groups);
  const since = ph * (g.period / groups);
  const y = ride - bob * Math.cos(2 * Math.PI * ph) + shudder * Math.exp(-3 * since) * Math.sin(14 * since);
  return { x: g.speed * t, y, z: 0 };
}

// Feet that touched down less than `window` seconds ago, for dust, decals and shake.
export function footfalls(g, t, window = 1) {
  const hits = [];
  for (let i = 0; i < g.legs.length; i++) {
    const f = foot(g, i, t);
    if (f.planted && f.plantedFor < window) hits.push({ leg: i, x: f.x, z: f.z, age: f.plantedFor });
  }
  return hits;
}

// Knee of a two-bone leg (thigh a, shin b) reaching from hip to footPos; the knee
// bends toward `pole`. Out-of-reach targets clamp to a nearly straight leg.
export function knee(hip, footPos, pole, a, b) {
  const d = [footPos[0] - hip[0], footPos[1] - hip[1], footPos[2] - hip[2]];
  const len = Math.hypot(...d) || 1e-9;
  const n = d.map((v) => v / len);
  const reach = Math.min(a + b - 1e-6, Math.max(Math.abs(a - b) + 1e-6, len));
  const along = (a * a - b * b + reach * reach) / (2 * reach); // law of cosines
  const up = Math.sqrt(Math.max(0, a * a - along * along));
  const dot = pole[0] * n[0] + pole[1] * n[1] + pole[2] * n[2];
  const side = [pole[0] - dot * n[0], pole[1] - dot * n[1], pole[2] - dot * n[2]];
  const sl = Math.hypot(...side) || 1;
  return [0, 1, 2].map((k) => hip[k] + n[k] * along + (side[k] / sl) * up);
}
```

Drive a rig from it. Each frame needs only `t`:

```js
import { makeGait, alternatingPhases, foot, body, knee, footfalls } from './gait.mjs';

const perSide = 4, xs = [-18, -6, 6, 18];
const phases = alternatingPhases(perSide);
const legs = phases.map((phase, i) => {
  const side = i < perSide ? 1 : -1, x = xs[i % perSide];
  return { hip: [x, 0, side * 8], home: [x, side * 16], phase };
});
const gait = makeGait({ period: 6, duty: 0.7, stride: 12, lift: 4, legs });

function pose(t) {
  const b = body(gait, t, { ride: 20, bob: 0.3, shudder: 0.07 });
  walker.position.set(b.x, b.y, b.z);
  legs.forEach((leg, i) => {
    const f = foot(gait, i, t);
    const hip = [b.x + leg.hip[0], b.y + leg.hip[1], b.z + leg.hip[2]];
    const k = knee(hip, [f.x, f.y + 1, f.z], [0, 1, Math.sign(leg.hip[2])], 14, 14);
    setBone(thighs[i], hip, k); setBone(shins[i], k, [f.x, f.y + 1, f.z]);
  });
  for (const hit of footfalls(gait, t, 0.6)) spawnDust(hit); // seeded by (leg, plant time), not by frame
}
```

`setBone` places a cylinder between two points; `spawnDust` must also be a function of `t` and the hit (seed from leg index and plant time) so out-of-order frames agree.

## Verify

`node --test tests/gait-recipe.test.mjs` runs the first fence in Node. On 8 legs (period 6, duty 0.7, stride 12) the planted feet drift 0 m (floating point only) where a sinusoidal swing slides 2.49 m per stance, at least 4 feet are down at every sample, the foot path is continuous, the knee keeps both bone lengths, and shuffled sample order gives identical poses. Held out: a 6-leg tripod (period 1.2, duty 0.6, stride 0.5).

## Notes

- Keep `duty` above 0.5 with two groups or there are moments with one group only half down; the test reports the minimum support.
- Turning: rotate the whole path frame (feet and body) by a heading that is itself a function of `t`; a sharp turn still slides the outside feet unless stride scales with turn radius.
- Uneven ground: add the ground height under `(x, z)` to `y` at plant time, read once per plant (from `t - plantedFor`) so the foot does not ride the terrain while planted.
- Footfall camera shake: sum a decaying sine per recent footfall weighted by `1 / (1 + distance / falloff)`; it stays deterministic because footfalls are.
