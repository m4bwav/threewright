---
title: Water pushed by a moving body, live or baked for film
slug: body-pushed-water
kind: recipe
summary: Water that a hull, creature or rock pushes aside: bow waves, rings, run-up. Live in a game, or baked so a film reads frames in any order. Long waves only; beside a wading leg they stand too high.
tags: [water, wake, splash, shallow water, simulation, bake]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-23
sources: [https://github.com/RezAIT00/the-city-stands-up]
related: [fft-ocean, fixed-timestep-loop, subframe-motion-blur]
---

<!-- harvestwright: rezait00-the-city-stands-up https://github.com/RezAIT00/the-city-stands-up tier - 2026-12-23 -->

# Water pushed by a moving body, live or baked for film

## Goal

`fft-ocean` floats a boat on waves but the boat leaves no mark. Here the water reacts: each grid column holds a depth of water, and the body takes room in it. The idea (a sea whose moving floor is the creature's own body, baked for the film and live in the game) is from RezAIT00/the-city-stands-up, which has no licence; the code is written fresh.

- The body is a list of spheres `[x, y, z, radius]`, for a character a few per bone, moved by the bone's `matrixWorld` (legs on the bed, fast feet and cuts have limits: see Notes). What they fill of a column below the still level is added to that column, so the surface bulges and runs off, and it is taken out again as they leave. Overlaps count once, in any order; an arm above the water does nothing.
- A cell never gives away more water than it holds and dry ground is a wall, so no water is made, lost or pushed under a beach.
- A simulation remembers, so a film cannot ask it for frame 200 first. `bakeSheet` runs it once at a fixed step, stores the surface, and returns a function of time that a stepped capture, a scrub bar or `subframe-motion-blur` can call in any order.

## Code

```js
// water-sheet.js: units are metres and seconds; cell (i, k) has its centre at ((i + 0.5) * dx, (k + 0.5) * dx).
export function makeSheet({ nx, nz, dx, bed, level = 0, g = 9.81, drag = 0.05, soften = 1, rim = 0, lag = 0.1 }) {
  const n = nx * nz, row = nx + 1, F = (size) => new Float32Array(size), DRY = 1e-3;
  const h = F(n), eta = F(n), solid = F(n), want = F(n), keep = F(n); // h: bed to surface, with `solid` metres of body in it
  const u = F(row * nz), v = F(nx * (nz + 1)), qu = F(row * nz), qv = F(nx * (nz + 1)); // speeds and flows at the cell faces
  function displace(spheres) { // metres of body in each column below the still level: 4 x 4 samples a cell, overlaps count once
    const cuts = new Map(), m = nx * 4, q = dx / 4; want.fill(0);
    for (const [x, y, z, r] of spheres) {
      const i1 = Math.min(m - 1, Math.floor((x + r) / q)), k1 = Math.min(nz * 4 - 1, Math.floor((z + r) / q));
      for (let k = Math.max(0, Math.floor((z - r) / q)); k <= k1; k++) for (let i = Math.max(0, Math.floor((x - r) / q)); i <= i1; i++) {
        const half = Math.sqrt(Math.max(0, r * r - ((i + 0.5) * q - x) ** 2 - ((k + 0.5) * q - z) ** 2)), at = k * m + i;
        if (half > 0 && y - half < level) cuts.has(at) ? cuts.get(at).push([y - half, y + half]) : cuts.set(at, [[y - half, y + half]]);
      }
    }
    for (const [at, cut] of cuts) { // up through one sample, from the lowest cut
      const c = Math.floor(at / m / 4) * nx + Math.floor(at % m / 4); let reach = bed[c];
      for (const [low, top] of cut.sort((a, b) => a[0] - b[0])) { want[c] += Math.max(0, Math.min(top, level) - Math.max(low, reach)) / 16; reach = Math.max(reach, top); }
    }
  }
  function face(speed, flow, f, a, b, dt) { // water crossing one face, taken from the cell it leaves
    let w = 0, even = 0;
    if (!((h[a] < DRY && eta[b] <= bed[a]) || (h[b] < DRY && eta[a] <= bed[b]))) {
      w = Math.max(-0.5 * dx / dt, Math.min(0.5 * dx / dt, (speed[f] - g * dt / dx * (eta[b] - eta[a])) / (1 + drag * dt)));
      if (h[a] > DRY && h[b] > DRY) even = Math.min(0.2, soften * dt) * (eta[a] - eta[b]); // calms one-cell ripples
    }
    speed[f] = w; flow[f] = w * (w > 0 ? h[a] : h[b]) * dt / dx + even;
  }
  function substep(dt, follow) {
    for (let c = 0; c < n; c++) { const d = Math.max(-h[c], (want[c] - solid[c]) * follow); solid[c] += d; h[c] += d; eta[c] = bed[c] + h[c]; }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { const c = k * nx + i; if (i) face(u, qu, k * row + i, c - 1, c, dt); if (k) face(v, qv, c, c - nx, c, dt); }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { // a cell cannot give more than it holds
      const c = k * nx + i, f = k * row + i, out = Math.max(0, -qu[f]) + Math.max(0, qu[f + 1]) + Math.max(0, -qv[c]) + Math.max(0, qv[c + nx]);
      keep[c] = out > h[c] ? h[c] / out : 1;
    }
    const got = (q, from, to) => (q ? q * keep[q > 0 ? from : to] : 0);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const c = k * nx + i, f = k * row + i, edge = Math.min(i, k, nx - 1 - i, nz - 1 - k);
      h[c] = Math.max(0, h[c] + got(qu[f], c - 1, c) - got(qu[f + 1], c, c + 1) + got(qv[c], c - nx, c) - got(qv[c + nx], c, c + nx));
      if (edge < rim) h[c] = Math.max(0, h[c] + (level - bed[c] - h[c]) * (1 - edge / rim) ** 2 * Math.min(1, 5 * dt)); // open sea
      eta[c] = bed[c] + h[c];
    }
  }
  return {
    nx, nz, dx, level, h, eta, solid, u, v,
    place(spheres = []) { // flat water with the body already in it: no splash at the start
      displace(spheres); solid.set(want); u.fill(0); v.fill(0);
      for (let c = 0; c < n; c++) { h[c] = Math.max(0, level - bed[c]); eta[c] = bed[c] + h[c]; }
      return this;
    },
    step(dt, spheres = []) {
      if (!(dt > 0)) return;
      displace(spheres); let deep = 0; for (const d of h) if (d > deep) deep = d;
      const parts = Math.max(1, Math.ceil(dt * Math.sqrt(g * deep) / (0.5 * dx))); // a wave may cross half a cell per step
      for (let p = 0; p < parts; p++) substep(dt / parts, Math.min(1, dt / parts / lag)); // the water makes way within about `lag` seconds
    },
    surface(out) { // a dry cell carries its wet neighbour's level on under the ground: no staircase at the shore
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const c = k * nx + i; let near = -Infinity;
        if (h[c] > DRY) { out[c] = eta[c]; continue; }
        for (const o of [i ? c - 1 : c, i < nx - 1 ? c + 1 : c, k ? c - nx : c, k < nz - 1 ? c + nx : c]) if (h[o] > DRY) near = Math.max(near, eta[o]);
        out[c] = Math.min(near > -Infinity ? near : bed[c] - 0.3, bed[c] - 0.01);
      }
      return out;
    },
  }.place();
}

// Run once, then read any time in any order. `body(t)` must depend on t alone. `range`: highest wave it can store.
export function bakeSheet(sheet, { seconds, body, fps = 30, rate = 60, range = 32 }) {
  const n = sheet.nx * sheet.nz, last = Math.ceil(seconds * fps), steps = Math.max(1, Math.round(rate / fps));
  const now = new Float32Array(n), keys = new Int16Array((last + 1) * n); sheet.place(body(0));
  for (let f = 0; f <= last; f++) {
    for (let s = 1; f && s <= steps; s++) sheet.step(1 / fps / steps, body((f - 1 + s / steps) / fps));
    sheet.surface(now);
    for (let c = 0; c < n; c++) keys[f * n + c] = Math.round(Math.max(-1, Math.min(1, (now[c] - sheet.level) / range)) * 32767);
  }
  return (t, out = now) => { // Catmull-Rom between four stored frames
    const x = Math.max(0, Math.min(last, t * fps)), i = Math.min(last - 1, Math.floor(x)), p = x - i;
    const [a, b, c, d] = [i - 1, i, i + 1, i + 2].map((f) => Math.max(0, Math.min(last, f)) * n);
    const w = [(-p + 2 * p * p - p ** 3) / 2, (2 - 5 * p * p + 3 * p ** 3) / 2, (p + 4 * p * p - 3 * p ** 3) / 2, (p ** 3 - p * p) / 2];
    for (let j = 0; j < n; j++) out[j] = (keys[a + j] * w[0] + keys[b + j] * w[1] + keys[c + j] * w[2] + keys[d + j] * w[3]) * range / 32767 + sheet.level;
    return out;
  };
}
```

```js
const geometry = new THREE.PlaneGeometry(1, 1, nx - 1, nz - 1), heights = new Float32Array(nx * nz);
function show(surface) { // one vertex per cell
  const p = geometry.attributes.position;
  for (let c = 0; c < nx * nz; c++) p.setXYZ(c, (c % nx + 0.5) * dx, surface[c], (Math.floor(c / nx) + 0.5) * dx);
  p.needsUpdate = true; geometry.computeVertexNormals();
}
// Game: sheet.place(spheresNow()) once, then sheet.step(1 / 60, spheresNow()) in the fixed-step loop, then show(sheet.surface(heights)).
// Film: const at = bakeSheet(sheet, { seconds: 12, body: spheresAt }); then show(at(t)) in renderFrame.
```

## Verify

- `node --test tests/body-pushed-water.test.mjs` runs the first fence in Node; `node tests/body-pushed-water.test.mjs --report` prints these numbers. Water at rest keeps speed 0. Waves over a reef change the volume by less than one part in a million. A crest takes 6.72 s for 60 m in 8 m of water and 8.08 s up a slope from 8 to 2 m; `sqrt(g * depth)` gives 6.77 and 8.20 s. 241 baked frames read in shuffled order equal the same frames read forward, and are at worst 0.005 m off a run stored at 60 a second. In the page, `tw check` is `result: OK`; on a `tw video` strip look for the ring, the V behind the hull and a smooth line on the beach.

## Notes

- 2026-12-23: written from RezAIT00/the-city-stands-up at b301e25, whose creature is about 500 m tall. Left out: its torn skin of water over the rising body, the falls, the foam and the boats.
- Long waves only: they do not curl over, and short ripples run as fast as long ones. Short waves also depend on the cell size, since `soften` works per cell: after about 1.75 s, 19 % is left of a wave 4 cells long, 60 % at 8 cells and 87 % at 16. A surfacing submarine 6 m thick made nearly the same crest on cells of 2, 1 and 0.5 m (0.134, 0.142, 0.146 m); a swimming serpent 2.2 m thick did not on 1, 0.5 and 0.25 m (0.037, 0.060, 0.074 m). Spray and foam are yours to add where `u` and `v` are high. `rim: 6` is open sea (in a 48 m square, 0.15 m of a ring came back to its middle); 0 is a closed basin (0.61 m).
- The water beside a leg that stands on the bed comes out too high. Up to 2.5 m/s (legs of 0.8 to 3.5 m radius, 2 to 14 m of water) it stood 0.1 to 0.8 m up typically and 1.3 m at worst, with holes to 0.9 m; a real leg piles up `v * v / (2 * g)`, 0.05 to 0.3 m. The top speed of a swinging foot counts: at 4.5 m/s it threw the water 2.3 m up, at 9 m/s 6 m, and finer cells made it higher. A higher `lag` lowers this, and a hull's bow wave with it: 0.40 to 0.21 m at 6 m/s from `lag` 0 to 0.5, with the crest at most 0.4 m further back.
- The body pushes water but does not stop it: waves run on through it, so a pier or a rock that stands still belongs in `bed`. Where the body jumps or the scene cuts, call `place()` with the new spheres, and bake each shot on its own. Stepped across a jump, a ball of 4 m radius left a crest of 5.4 m and a hole of 6.5 m.
- A sphere pushes its true volume within 1 % at four cells across and 3 % at two. A step with `dt` of 0 or less and a sphere with a NaN in it are skipped; a NaN in `bed` is not caught. Cost, on the CPU: one part grows with the number of cells, the other with the number of spheres times the square of their width in cells, or faster. A hull of 9 spheres 5 cells across took roughly 1, 3 and 10 ms a step on 64 x 64, 128 x 128 and 256 x 256 cells. On 64 x 64, a creature of 50 spheres took 2 to 3 times the hull's step, and 40 spheres 16 cells across 50 to 80 times. A bake holds 2 bytes per cell and stored frame: 128 x 128 cells at 30 a second is 1 MB per second of film. Debris, cloth and crowds need the same treatment: run once, store, read by time.
