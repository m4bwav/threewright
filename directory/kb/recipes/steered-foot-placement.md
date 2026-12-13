---
title: Steered foot placement
slug: steered-foot-placement
kind: recipe
summary: Player-driven legged walk where each foot lands where its home point will be mid-stance, from speed and turn; diagonal pairs, idle re-planting, rate-limited joint damping.
tags: [procedural animation, gait, legs, quadruped, walker, mech, foot placement, steering, two-bone ik, damping]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-13
sources: [https://patch.gg/blendi/the-wandering-house]
related: [stateless-gait-cycle, fixed-timestep-loop]
---

<!-- harvestwright: patch-wandering-house https://patch.gg/blendi/the-wandering-house tier B 2026-12-13 -->

# Steered foot placement

## Goal

A walking house, mech or animal the player drives: it speeds up, slows, turns on the spot and stops, over uneven ground. Feet must stay planted and legs must not overstretch. Method studied in "The Wandering House" by blendi on patch.gg (Patch licence: read, not copied), written fresh and measured here.

Use this when the path is not known ahead. For a fixed path rendered frame-exact use `stateless-gait-cycle`; for many legs on walls use the threewright-games reference `legged-locomotion.md`.

The rule that keeps legs short: a foot that lands where its home point is *now* spends the whole stance behind the hip, and the leg stretches by a full stride. Land it where the home point will be halfway through the coming stance, predicted from the body's velocity and turn rate, and the stance is centred under the hip.

## Code

Pure: numbers in, numbers out, no `three` import.

```js
// stepper.mjs: steered foot placement for a legged body (no GL).
const smooth = (s) => s * s * (3 - 2 * s);

// Exponential approach that does not depend on frame rate, capped at maxSpeed per second.
// Use it for joint angles that would snap or flip on a tight turn.
export function approach(cur, target, dt, rate = 25, maxSpeed = Infinity) {
  const d = (target - cur) * -Math.expm1(-rate * dt);
  const lim = maxSpeed * dt;
  return cur + Math.max(-lim, Math.min(lim, d));
}

// Body pose {x, z, yaw}; home [forward, side] in body space -> world [x, z].
export function worldHome(b, home) {
  const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
  return [b.x + home[0] * c - home[1] * s, b.z + home[0] * s + home[1] * c];
}

// Where the home point will be `ahead` seconds from now, if velocity [vx, vz] and turn rate hold.
export function leadTarget(b, vel, omega, home, ahead) {
  return worldHome({ x: b.x + vel[0] * ahead, z: b.z + vel[1] * ahead, yaw: b.yaw + omega * ahead }, home);
}

// legs: [{ home: [forward, side], group: 0 | 1 }]. Diagonal pairs share a group.
export function makeStepper({ legs, swingTime = 0.4, lift = 1, period = 1.2, lead = true,
  window = 0.35, idleSlack = 1, minSpeed = 0.05 }) {
  return { swingTime, lift, period, lead, window, idleSlack, minSpeed, clock: 0,
    legs: legs.map((l) => ({ ...l, foot: null, swing: -1, from: null, to: null })) };
}

// Advance one tick. b = body pose, vel = [vx, vz], omega = turn rate, ground(x, z) -> height.
// Returns touchdowns [{ leg, x, y, z }] for dust, sound and camera shake.
export function step(st, b, vel, omega, dt, ground = () => 0) {
  const reach = Math.max(...st.legs.map((l) => Math.hypot(...l.home)));
  const moving = Math.hypot(vel[0], vel[1]) + Math.abs(omega) * reach > st.minSpeed;
  if (moving) st.clock += dt / st.period;
  // Land so the stance that follows is centred: half a stance after the swing ends.
  const ahead = st.lead ? st.swingTime + 0.5 * Math.max(0, st.period - st.swingTime) : 0;
  const hits = [];
  st.legs.forEach((L, i) => {
    const home = worldHome(b, L.home);
    if (!L.foot) L.foot = [home[0], ground(...home), home[1]];
    if (L.swing >= 0) {
      L.swing = Math.min(1, L.swing + dt / st.swingTime);
      const e = smooth(L.swing);
      const x = L.from[0] + (L.to[0] - L.from[0]) * e, z = L.from[2] + (L.to[2] - L.from[2]) * e;
      const base = L.from[1] + (L.to[1] - L.from[1]) * e;
      L.foot = [x, base + Math.sin(Math.PI * L.swing) * L.lift, z];
      if (L.swing >= 1) { L.swing = -1; L.foot = [...L.to]; hits.push({ leg: i, x: L.to[0], y: L.to[1], z: L.to[2] }); }
      return;
    }
    const phase = (st.clock + L.group * 0.5) % 1;
    const far = Math.hypot(L.foot[0] - home[0], L.foot[2] - home[1]);
    if (moving && phase < st.window) {
      // The phase window opens once per cycle per group, so a diagonal pair always stands.
      if (L.lastCycle === Math.floor(st.clock + L.group * 0.5)) return;
      L.lastCycle = Math.floor(st.clock + L.group * 0.5);
      const t = leadTarget(b, vel, omega, L.home, ahead);
      L.from = [...L.foot]; L.to = [t[0], ground(t[0], t[1]), t[1]]; L.lift = st.lift; L.swing = 0;
    } else if (!moving && far > st.idleSlack && !st.legs.some((o) => o.group !== L.group && o.swing >= 0)) {
      // Stopped with a foot left behind: one low step back under the hip, one diagonal pair at a time.
      L.from = [...L.foot]; L.to = [home[0], ground(...home), home[1]]; L.lift = st.lift * 0.5; L.swing = 0;
    }
  });
  return hits;
}

// Largest horizontal distance from each planted foot to its home point: the leg stretch to keep small.
export function stretch(st, b) {
  let worst = 0;
  for (const L of st.legs) if (L.swing < 0 && L.foot) {
    const h = worldHome(b, L.home);
    worst = Math.max(worst, Math.hypot(L.foot[0] - h[0], L.foot[2] - h[1]));
  }
  return worst;
}
```

Drive a four-legged body from it, in the fixed tick:

```js
import { makeStepper, step, approach } from './stepper.mjs';

const st = makeStepper({ legs: [
  { home: [4, 5.5], group: 0 }, { home: [-4, -5.5], group: 0 },  // one diagonal pair
  { home: [4, -5.5], group: 1 }, { home: [-4, 5.5], group: 1 },  // the other
], swingTime: 0.4, period: 1.1, lift: 1.3 });

function tick(dt) {
  const hits = step(st, body, [vx, vz], turnRate, dt, terrainHeight);
  for (const h of hits) puffDust(h), shake(0.1);
  st.legs.forEach((L, i) => solveLeg(i, L.foot));                    // two-bone IK, see stateless-gait-cycle `knee`
  shinTwist[i] = approach(shinTwist[i], wantedTwist[i], dt, 25, 16); // no snap when a foot passes under the knee
}
```

## Verify

`tests/steered-gait-recipe.test.mjs` runs the fence in Node. On a straight walk at 3 units/s the worst planted-leg stretch drops from the no-lead baseline to the lead version (3.30 to 1.05 units, 2026-12-13), and on a held-out turning, accelerating walk over bumps with a stop at the end lead cuts it from 7.94 to 3.15, a diagonal pair is always planted, and every foot returns home after the stop.

## Notes

- Set body height from the average ground under the four home points, then raise it so every planted foot stays within the leg's reach; then clamp each foot down to that reach. On a slope the uphill feet decide the height.
- Pitch and roll from the ground sampled a few units ahead, behind and to each side of the body, clamped (about 8 degrees) and damped; add a small sway on the gait phase while moving.
- Clamp the hip's swing angle to its mechanical stops and solve that angle in the body's frame, so the stops stay put when the body banks.
- When a swing starts, its time already includes this frame; do not add `dt` again or a step finishes early and a second one fires on the same beat.
