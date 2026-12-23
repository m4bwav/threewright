---
title: Water pushed by a moving body, live or baked for film
slug: body-pushed-water
kind: recipe
summary: A shallow-water sheet that a hull, a creature or a falling rock really pushes aside: bow waves, rings, run-up on a beach. Live in a game, or baked once so a film reads any frame in any order.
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

- The body is a list of spheres `[x, y, z, radius]`, for a character a few per bone, moved by the bone's `matrixWorld`. What they fill of a column below the still level lifts that column's floor; overlaps count once, and an arm above the water does nothing.
- A cell never gives away more water than it holds and dry ground is a wall, so no water is made, lost or pushed under a beach.
- A simulation remembers, so a film cannot ask it for frame 200 first. `bakeSheet` runs it once at a fixed step, stores the surface, and returns a function of time that a stepped capture, a scrub bar or `subframe-motion-blur` can call in any order.

## Code

```js
// water-sheet.js: units are metres and seconds; cell (i, k) has its centre at ((i + 0.5) * dx, (k + 0.5) * dx).
export function makeSheet({ nx, nz, dx, bed, level = 0, g = 9.81, drag = 0.05, soften = 1, rim = 0 }) {
  const n = nx * nz, row = nx + 1, F = (size) => new Float32Array(size), DRY = 1e-3;
  const h = F(n), eta = F(n), floor = F(n), solid = F(n), want = F(n), reach = F(n), keep = F(n);
  const u = F(row * nz), v = F(nx * (nz + 1)), qu = F(row * nz), qv = F(nx * (nz + 1)); // speeds and flows at the cell faces
  function displace(spheres) { // thickness of the body in each column, below the still level
    want.fill(0); reach.set(bed);
    for (const [x, y, z, r] of [...spheres].sort((a, b) => a[1] - b[1])) {
      const i1 = Math.min(nx - 1, Math.floor((x + r) / dx)), k1 = Math.min(nz - 1, Math.floor((z + r) / dx));
      for (let k = Math.max(0, Math.floor((z - r) / dx)); k <= k1; k++) for (let i = Math.max(0, Math.floor((x - r) / dx)); i <= i1; i++) {
        const half = Math.sqrt(Math.max(0, r * r - ((i + 0.5) * dx - x) ** 2 - ((k + 0.5) * dx - z) ** 2)), c = k * nx + i;
        const top = Math.min(y + half, level), low = Math.max(y - half, reach[c]);
        if (half > 0 && top > low) { want[c] += top - low; reach[c] = top; }
      }
    }
  }
  function face(speed, flow, f, a, b, dt) { // water crossing one face, taken from the cell it leaves
    let w = 0, even = 0;
    if (!((h[a] < DRY && eta[b] <= floor[a]) || (h[b] < DRY && eta[a] <= floor[b]))) {
      const most = 0.5 * dx / dt;
      w = Math.max(-most, Math.min(most, (speed[f] - g * dt / dx * (eta[b] - eta[a])) / (1 + drag * dt)));
      if (h[a] > DRY && h[b] > DRY) even = Math.min(0.2, soften * dt) * (eta[a] - eta[b]); // calms one-cell ripples
    }
    speed[f] = w; flow[f] = w * (w > 0 ? h[a] : h[b]) * dt / dx + even;
  }
  function substep(dt, follow) {
    for (let c = 0; c < n; c++) { solid[c] += (want[c] - solid[c]) * follow; floor[c] = bed[c] + solid[c]; eta[c] = floor[c] + h[c]; }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const c = k * nx + i;
      if (i) face(u, qu, k * row + i, c - 1, c, dt);
      if (k) face(v, qv, c, c - nx, c, dt);
    }
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) { // a cell cannot give more than it holds
      const c = k * nx + i, f = k * row + i;
      const out = Math.max(0, -qu[f]) + Math.max(0, qu[f + 1]) + Math.max(0, -qv[c]) + Math.max(0, qv[c + nx]);
      keep[c] = out > h[c] ? h[c] / out : 1;
    }
    const got = (q, from, to) => (q ? q * keep[q > 0 ? from : to] : 0);
    for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
      const c = k * nx + i, f = k * row + i, edge = Math.min(i, k, nx - 1 - i, nz - 1 - k);
      h[c] = Math.max(0, h[c] + got(qu[f], c - 1, c) - got(qu[f + 1], c, c + 1) + got(qv[c], c - nx, c) - got(qv[c + nx], c, c + nx));
      if (edge < rim) h[c] = Math.max(0, h[c] + (level - floor[c] - h[c]) * (1 - edge / rim) ** 2 * Math.min(1, 5 * dt)); // open sea
      eta[c] = floor[c] + h[c];
    }
  }
  return {
    nx, nz, dx, level, h, eta, floor, u, v,
    place(spheres = []) { // flat water with the body already in it: no splash at the start
      displace(spheres); u.fill(0); v.fill(0);
      for (let c = 0; c < n; c++) { solid[c] = want[c]; floor[c] = bed[c] + solid[c]; h[c] = Math.max(0, level - floor[c]); eta[c] = floor[c] + h[c]; }
      return this;
    },
    step(dt, spheres = []) {
      displace(spheres);
      let deep = 0; for (const d of h) if (d > deep) deep = d;
      const parts = Math.max(1, Math.ceil(dt * Math.sqrt(g * deep) / (0.5 * dx))); // a wave may cross half a cell per step
      for (let p = 0; p < parts; p++) substep(dt / parts, 1 / (parts - p));
    },
    surface(out) { // a dry cell carries its wet neighbour's level on under the ground: no staircase at the shore
      for (let k = 0; k < nz; k++) for (let i = 0; i < nx; i++) {
        const c = k * nx + i;
        if (h[c] > DRY) { out[c] = eta[c]; continue; }
        let near = -Infinity;
        for (const o of [i ? c - 1 : c, i < nx - 1 ? c + 1 : c, k ? c - nx : c, k < nz - 1 ? c + nx : c]) if (h[o] > DRY) near = Math.max(near, eta[o]);
        out[c] = Math.min(near > -Infinity ? near : floor[c] - 0.3, floor[c] - 0.01);
      }
      return out;
    },
  }.place();
}

// Run once, then read any time in any order. `body(t)` must depend on t alone. `range`: highest wave it can store.
export function bakeSheet(sheet, { seconds, body, fps = 30, rate = 60, range = 32 }) {
  const n = sheet.nx * sheet.nz, last = Math.ceil(seconds * fps), steps = Math.max(1, Math.round(rate / fps));
  const now = new Float32Array(n), keys = new Int16Array((last + 1) * n);
  sheet.place(body(0));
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

- `node --test tests/body-pushed-water.test.mjs` runs the first fence in Node; `node tests/body-pushed-water.test.mjs --report` prints these numbers. Water at rest over bumps and an island keeps speed 0. A 6 m ball rising through 8 m of water changes the volume by less than one part in a million, and a sunk 3 m ball lifts the level by its own volume, within 5 %. A crest takes 6.73 s for 60 m in 8 m of water and 8.08 s up a slope from 8 to 2 m; `sqrt(g * depth)` gives 6.77 and 8.20 s.
- Film: 241 baked frames read in shuffled order equal the same frames read forward. Against a run stored at 60 a second they are 0.0001 m off on average and 0.21 m at worst, where the ball leaves the water.
- In the page: `tw check` is `result: OK`; on a `tw video` strip look for the ring, the V behind the hull and a smooth line on the beach.

## Notes

- 2026-12-23: written from RezAIT00/the-city-stands-up at b301e25, whose creature is about 500 m tall. Left out: its torn skin of water over the rising body, the falls, the foam and the boats.
- Shallow water means long waves only: they do not curl over, and short ripples run as fast as long ones. Spray and foam are yours to add where `u` and `v` are high. Give each sphere at least four cells across: the volume it pushes then stays within 10 % as it glides over the grid, and at two cells it swings from 0.72 to 1.35 of the true one. `rim: 6` is open sea (a ring in 8 m of water came back from the edge at 0.06 m); 0 is a closed basin (0.24 m).
- A bake holds 2 bytes per cell and stored frame: 128 x 128 cells at 30 a second is 1 MB per second of film. Debris, cloth and crowds in a film need the same treatment: run once, store, read by time.
