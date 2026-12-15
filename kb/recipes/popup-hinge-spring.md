---
title: Pop-up hinge spring
slug: popup-hinge-spring
kind: recipe
summary: A card that folds up from the page like a pop-up book, rising with about 12 % overshoot and a short quiver, then folding down with one small slap; frame-rate independent.
tags: [pop-up, hinge, spring, overshoot, paper, card, fold, storybook, animation, film]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-15
sources: [https://github.com/xikhar/papercraft]
related: [multiplane-paper-diorama, film-timeline-director, fixed-timestep-loop, capture-stills-and-video]
---

<!-- harvestwright: xikhar-papercraft https://github.com/xikhar/papercraft tier A 2026-12-15 -->

# Pop-up hinge spring

## Goal

Make a flat card stand up from a page on a hinge the way a pop-up book does: fast, past upright by a little, a short shiver, still within about a second. Then fold it back down, softer, with one small slap on the page. Use it for a storybook intro, a menu or level card, a diorama that opens piece by piece, or a reveal in a film. Method after xikhar/papercraft (MIT), written fresh.

The trap this recipe removes: one linear spring cannot do it. A spring damped for an 8 to 15 % overshoot (damping ratio 0.52 to 0.63) loses most of its motion on the first swing back: the next swing is the overshoot squared, so the card makes one or two visible reversals and stops dead. Lower the damping until it shivers four times and the overshoot jumps past 25 %, which reads as rubber. A real pop-up card is a stiff sheet stopped at upright by a taut strut, so it has two regimes:

- Rise: a soft spring (about 1.25 Hz, damping ratio about 0.32) that arrives at upright with speed.
- Latched: from the first moment it reaches upright, a stiff spring about upright (4.5 Hz for every size) with three losses. A small linear damping, an air drag that grows with speed (it eats the big first swing and spares the small ones), and a smoothed dry friction in the crease that ends the tail after two or three cycles instead of ringing.

The switch is smooth because the rise force is zero at upright. Folding down is a third spring with a constant closing pull, so the card lands with speed and bounces once (restitution 0.25).

## Code

Pure: numbers in, numbers out, no `three` import. `p` is the fold fraction: 0 flat on the page, 1 upright. The clock runs fixed 1/240 s steps (about 50 per quiver cycle) and draws an interpolated value, so the motion is the same at 30, 60 or 144 frames a second.

```js
// popup-hinge.mjs: a pop-up card's hinge spring (rise, latched quiver, fall with one slap). No GL.
export const HINGE = {
  riseK: 62, riseC: 5, bigDamp: 0.5,   // rise: soft spring; big cards are damped less, so they whip more
  quiverHz: 4.5, zeta: 0.04, drag: 3.5, // latched: stiff spring about upright, light damping, air drag
  fric: 2.2, bigFric: 1.8,             // crease friction: the tail ends after 2 or 3 cycles
  fallK: 10, fallC: 4.5, pull: 5,      // fall: soft spring plus a constant closing pull
  kick: 1.2, bounce: 0.25, minBounce: 0.5,
  eps: 0.002, veps: 0.024, rate: 240,
};

// size: card height / (3.3 x the scale figure's height); 0.3 is about one figure tall, 0.7 about 2.3.
// stiffness scales every frequency by its square root; wobble scales the quiver losses down.
export function makeHinge({ size = 0.4, up = false, wobble = 1, stiffness = 1 } = {}) {
  const C = HINGE, big = Math.min(1, Math.max(0, (size - 0.12) / 0.58));
  const stiff = Math.sqrt(Math.max(0.25, stiffness)), fs = (1.14 - 0.26 * big) * stiff;
  const w = 2 * Math.PI * C.quiverHz * stiff, loss = Math.sqrt((1 + big) * wobble); // one quiver rate for all sizes
  const x = up ? 1 : 0;
  return { x, x0: x, p: x, v: 0, target: x, latched: false, still: true, fs, startAt: -1, next: x,
    kUp: C.riseK * fs * fs, cUp: C.riseC * fs * (1 - C.bigDamp * big),
    w2: w * w, cLat: (2 * w * C.zeta) / loss, dragLat: C.drag / loss, fricLat: C.fric * fs * (1 + (C.bigFric - 1) * big),
    kDn: C.fallK * fs * fs, cDn: C.fallC * fs, gDn: C.pull * fs * fs };
}

// Start a fold toward 1 (up) or 0 (down). Never resets velocity, so a retarget mid-move is smooth.
export function foldHinge(s, target) {
  if (target === s.target) return false;
  if (target === 0 && s.still && s.x >= 1) s.v = HINGE.kick * s.fs; // unlatch: a small twitch past upright
  s.target = target; s.latched = false; s.still = false;
  return true;
}

export function stepHinge(s, h = 1 / HINGE.rate) {
  s.x0 = s.x;
  if (s.still) return;
  const av = Math.abs(s.v);
  let a;
  if (s.target === 1) {
    if (!s.latched && s.x >= 1) s.latched = true;
    a = s.latched
      ? -s.w2 * (s.x - 1) - (s.cLat + s.dragLat * av + s.fricLat / (av + 0.05)) * s.v
      : s.kUp * (1 - s.x) - s.cUp * s.v;
  } else {
    a = -s.kDn * s.x - s.cDn * s.v - s.gDn;
    if (s.v > 0) a -= s.cUp * s.v * Math.min(s.x, 1);   // told to fall while still rising: brake it
    if (s.x > 1) a -= s.w2 * (s.x - 1) + s.cLat * s.v;  // the strut still stops it past upright
  }
  s.v += a * h; s.x += s.v * h;                          // semi-implicit Euler
  if (s.x <= 0 && s.target === 0) {                      // the page: one slap, then lie still
    s.x = 0; s.v = s.v < -HINGE.minBounce * s.fs ? -s.v * HINGE.bounce : 0; s.still = s.v === 0;
  } else if (s.x < 0) { s.x = 0; if (s.v < 0) s.v = 0; }
  if (s.target === 1 && Math.abs(s.x - 1) < HINGE.eps && Math.abs(s.v) < HINGE.veps) {
    s.x = 1; s.v = 0; s.still = true;
  }
}

// Fixed-step clock: counts whole steps from total time, so any split of the same time gives the same state.
export class HingeClock {
  constructor() { this.hinges = []; this.time = 0; this.steps = 0; }
  add(s) { this.hinges.push(s); return s; }
  fold(s, target, delay = 0) { s.next = target; s.startAt = this.steps + Math.round(Math.max(0, delay) * HINGE.rate); }
  update(dt, onFold) {
    this.time += Math.min(1 / 20, Math.max(0, dt));    // a negative or huge step would run springs backwards or explode
    const due = Math.floor(this.time * HINGE.rate + 1e-6);
    for (; this.steps < due; this.steps++)
      for (const s of this.hinges) {
        if (s.startAt === this.steps) { s.startAt = -1; if (foldHinge(s, s.next) && onFold) onFold(s, s.next); }
        stepHinge(s);
      }
    const alpha = Math.min(1, Math.max(0, this.time * HINGE.rate - this.steps));
    for (const s of this.hinges) s.p = s.x0 + (s.x - s.x0) * alpha;
  }
}

// Delays for one piece's cards, listed from the top of the flat stack down: the card lying on top leaves first.
export function stackDelays(n, span = 0.34) {
  return Array.from({ length: n }, (_, i) => (n > 1 ? (span * i) / (n - 1) : 0));
}
```

Draw it. Each card hangs from a pivot on the hinge line; flat means lying back, away from the camera, face up:

```js
import * as THREE from 'three';
import { makeHinge, HingeClock, stackDelays } from './popup-hinge.mjs';

function popupCard(map, w, h, figureHeight) {
  const pivot = new THREE.Group(); // place it on the page at the hinge line
  const card = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02 * h), new THREE.MeshLambertMaterial({ map }));
  card.position.y = h / 2; // the card turns about its base edge
  pivot.add(card);
  pivot.userData.hinge = makeHinge({ size: h / (3.3 * figureHeight) });
  return pivot;
}

const clock = new HingeClock();
// Cards fold back, so the nearest lies on top of the flat stack and rises first.
const order = [...pivots].sort((a, b) => b.position.z - a.position.z);
stackDelays(order.length).forEach((delay, i) => {
  clock.add(order[i].userData.hinge);
  clock.fold(order[i].userData.hinge, 1, delay);
});

const timer = new THREE.Timer();
renderer.setAnimationLoop((time) => {
  timer.update(time);
  clock.update(timer.getDelta(), (s, up) => { /* one paper flap sound per card per fold */ });
  for (const pv of pivots) pv.rotation.x = -(Math.PI / 2) * (1 - pv.userData.hinge.p);
  renderer.render(scene, camera);
});
```

To close the piece, fold the same cards to 0 in the reverse order (the last to rise falls first). For a film or a capture, drive `clock.update` from the film's own fixed frame time, never wall time.

## Verify

`node --test tests/popup-hinge-recipe.test.mjs` runs the first fence in Node and checks it against the source's acceptance bands, on a 240 Hz trace of a 90 degree fold:

| Check | Band | Size 0.3 | Size 0.7 |
|---|---|---|---|
| Overshoot | 8 to 15 % | 12.4 % | 13.7 % |
| First upright | 0.18 to 0.32 s | 0.229 s | 0.254 s |
| Reversals of 0.5 degree or more | 4 to 6 | 6 | 6 |
| Within 1 % of upright | 0.6 to 1.1 s | 0.758 s | 0.871 s |
| Fall: still on the page, rebound | 0.4 to 0.85 s, 3 % at most | 0.708 s, 1.4 % | 0.842 s, 1.4 % |

Against one linear spring on the same clock: damped for 11 % or 15 % overshoot (ratio 0.57 or 0.52) it makes 2 reversals; to make 5 it needs ratio 0.31 and 35.7 % overshoot. An ease-out-back tween over 0.5 s overshoots 10.0 % and makes 1. The test also checks that 30, 60, 120 and 144 frames a second and a ragged frame time draw the same values at the same moments, that a fold reversed mid-rise has no jump, and that the card never dips below the page. Held out (size 0.5, stiffness 0.6, wobble 1.6, never used while writing): overshoot 13.7 %, 6 reversals, where a linear spring at 13.7 % makes 2; within 1 % at 1.108 s, slower because stiffness scales every rate by its square root. `node tests/popup-hinge-recipe.test.mjs --report` prints these numbers. The three.js snippet is not yet checked in a page with `tw shot`.

## Notes

- 2026-12-15: written from xikhar/papercraft's motion reference (MIT, a shipped browser pop-up game). Its keyframe tables at 30 and 24 frames a second carry per-card jitter; this zero-jitter version stays within 0.044 of them (rise) and 0.023 (fall).
- Vary cards with a seeded jitter of a few percent on `fs` (via `stiffness`) so a row of identical cards does not move in lockstep; see `seeded-randomness`.
- Watery or floppy slivers: `wobble: 1.6`; decks and ramps that should feel solid: `wobble: 0.6`.
- Twist sells paper over plank: while latched, turn the card about its own vertical axis by a few degrees times `(p - 1)`, alternating sign per card, and exactly 0 at rest. Unverified here; the source reports it cured "moves like a rigid board".
- A card hinged on a moving card (a flap on a box wall) needs a stiff follower spring on its parent's value and should start at least 0.02 s after it. Not in this recipe.
- Other fold angles keep `p` and every timing; only the degree amplitudes scale with the angle.
- Keep idle motion after the fold small: the source's owner cut critic-requested bob by two to three times.
