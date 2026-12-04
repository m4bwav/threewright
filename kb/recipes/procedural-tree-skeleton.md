---
title: Procedural tree skeleton
slug: procedural-tree-skeleton
kind: recipe
summary: Grow a tree in plain JavaScript with no model file: pipe-model radii at every fork, branch length from radius by one allometric law, tropisms and a crown envelope, blossoms weighted by skylight.
tags: [procedural, tree, vegetation, pipe model, allometry, instancedmesh, seeded randomness]
applies_to: ">=r162"
status: current
renderer: both
last_verified: 2026-12-03
sources: [https://github.com/Leonxlnx/sakura-realm]
related: [instanced-scatter, seeded-randomness]
---

<!-- harvestwright: sakura-realm https://github.com/Leonxlnx/sakura-realm tier - 2026-12-03 -->

# Procedural tree skeleton

## Goal

Build a believable tree from code alone, so a scene ships no model file and the tree can be measured in Node before any WebGL context exists. Two botanical laws remove the per-level constants that make hand-tuned recursive trees look wrong:

- Pipe model: at every fork the parent's cross-section area is shared among the children, `rParent^2 = sum(rChild^2)`.
- Allometry: a branch's length follows from its radius, `length = a * r^beta` (beta near 2/3). Thick limbs come out long and twigs short with no depth table.

Direction comes from competing pulls summed per step: gravity sags, light lifts, and a crown envelope (an ellipsoid) pulls stray tips back so the silhouette is decided by one shape. Flowers or leaves go on the tips, thinned where tips above them shade them, so the crown is dense on its lit shell and sparse inside.

## Code

The generator is pure: numbers in, arrays out, no `three` import.

```js
// grow-tree.mjs: pure tree skeleton generator (no GL).
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const norm = (v) => { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };

export function growTree(opts = {}) {
  const o = {
    seed: 1, trunkRadius: 0.25, minRadius: 0.012, allometryA: 6, allometryBeta: 2 / 3,
    stepsPerBranch: 4, gravity: 0.06, light: 0.12, envelopePull: 0.35,
    crown: { center: [0, 4.5, 0], radii: [3.5, 2.6, 3.5] }, maxBranches: 20000, ...opts,
  };
  const rand = mulberry32(o.seed);
  const branches = []; // { id, parent, radius, length, points: [[x,y,z], ...] }
  const tips = [];
  const queue = [{ parent: -1, start: [0, 0, 0], dir: [0, 1, 0], radius: o.trunkRadius }];
  while (queue.length && branches.length < o.maxBranches) {
    const b = queue.shift();
    const length = o.allometryA * Math.pow(b.radius, o.allometryBeta);
    const step = length / o.stepsPerBranch;
    let p = b.start, d = b.dir;
    const points = [p];
    for (let s = 0; s < o.stepsPerBranch; s++) {
      const c = o.crown;
      const q = [(p[0] - c.center[0]) / c.radii[0], (p[1] - c.center[1]) / c.radii[1], (p[2] - c.center[2]) / c.radii[2]];
      const outside = Math.max(0, Math.hypot(q[0], q[1], q[2]) - 1);
      const toCenter = norm([c.center[0] - p[0], c.center[1] - p[1], c.center[2] - p[2]]);
      const sag = o.gravity * (o.trunkRadius / b.radius) ** 0.5; // thin branches sag more
      d = norm([
        d[0] + toCenter[0] * o.envelopePull * outside,
        d[1] + o.light - sag + toCenter[1] * o.envelopePull * outside,
        d[2] + toCenter[2] * o.envelopePull * outside,
      ]);
      p = [p[0] + d[0] * step, p[1] + d[1] * step, p[2] + d[2] * step];
      points.push(p);
    }
    const id = branches.length;
    branches.push({ id, parent: b.parent, radius: b.radius, length, points });
    if (b.radius * 0.7 < o.minRadius) { tips.push({ branch: id, position: p }); continue; }
    // Fork: split the cross-section area among 2 or 3 children (pipe model).
    const n = rand() < 0.3 ? 3 : 2;
    const w = Array.from({ length: n }, (_, i) => (i === 0 ? 1.5 : 0.6 + rand()));
    const sum = w.reduce((x, y) => x + y, 0);
    const area = b.radius * b.radius;
    const spin = rand() * Math.PI * 2;
    for (let i = 0; i < n; i++) {
      const r = Math.sqrt(area * (w[i] / sum));
      const angle = i === 0 ? 0.25 : 0.55 + rand() * 0.35; // leader stays near the axis
      const az = spin + (i * Math.PI * 2) / n;
      const side = norm(Math.abs(d[1]) < 0.9 ? [-d[2], 0, d[0]] : [1, 0, 0]);
      const up = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]];
      const k = Math.sin(angle);
      const dir = norm([
        d[0] * Math.cos(angle) + (side[0] * Math.cos(az) + up[0] * Math.sin(az)) * k,
        d[1] * Math.cos(angle) + (side[1] * Math.cos(az) + up[1] * Math.sin(az)) * k,
        d[2] * Math.cos(angle) + (side[2] * Math.cos(az) + up[2] * Math.sin(az)) * k,
      ]);
      queue.push({ parent: id, start: p, dir, radius: r });
    }
  }
  return { branches, tips, options: o };
}

// Skylight weight per tip: tips above within a cone shade it. Returns 0..1.
export function skylight(tips, { coneRadius = 0.6, falloff = 0.15 } = {}) {
  return tips.map((t, i) => {
    let shade = 0;
    for (let j = 0; j < tips.length; j++) {
      if (j === i) continue;
      const dy = tips[j].position[1] - t.position[1];
      if (dy <= 0) continue;
      const dx = tips[j].position[0] - t.position[0], dz = tips[j].position[2] - t.position[2];
      if (Math.hypot(dx, dz) < coneRadius + dy * 0.3) shade++;
    }
    return Math.exp(-falloff * shade);
  });
}
```

Draw it with one `InstancedMesh` of a unit cylinder, one instance per step segment (see [instanced-scatter](instanced-scatter.md)). Blossoms go on a second `InstancedMesh`, kept where `rand() < skylight[i]`.

```js
import * as THREE from 'three';
import { growTree, skylight, mulberry32 } from './grow-tree.mjs';

const tree = growTree({ seed: 7 });
const segments = tree.branches.flatMap((b) => b.points.slice(1).map((p, i) => [b.points[i], p, b.radius]));
const bark = new THREE.InstancedMesh(
  new THREE.CylinderGeometry(1, 1, 1, 6), new THREE.MeshStandardMaterial({ color: 0x5a4636 }), segments.length);
const m = new THREE.Matrix4(), q = new THREE.Quaternion(), a = new THREE.Vector3(), b = new THREE.Vector3();
const Y = new THREE.Vector3(0, 1, 0);
segments.forEach(([p0, p1, r], i) => {
  a.fromArray(p0); b.fromArray(p1);
  const len = a.distanceTo(b);
  q.setFromUnitVectors(Y, b.clone().sub(a).normalize());
  m.compose(a.clone().add(b).multiplyScalar(0.5), q, new THREE.Vector3(r, len, r));
  bark.setMatrixAt(i, m);
});
scene.add(bark);

const light = skylight(tree.tips);
const rand = mulberry32(99);
const kept = tree.tips.filter((_, i) => rand() < light[i]);
// place blossom instances at kept[i].position
```

## Verify

- `npm test` in `dev/` runs `tests/tree-recipe.test.mjs`: it takes the first `js` fence of this entry, imports it in Node and checks the pipe model at every fork (relative error under 1e-9), the allometric law on every branch, that the same seed gives the same tree, and that skylight is higher on the top tips than the bottom ones.
- Checked 2026-12-03 in Node 22: seed 7 gives the counts and errors printed by the test (see the harvest notes for the numbers).
- The render snippet is not yet built into a page or checked with `tw check`; treat it as unverified until it is.

## Notes

- 2026-12-03: method from Leonxlnx/sakura-realm (MIT, method only, written fresh): recursive skeleton under gravity, light, crowding and an envelope; pipe-model radii; one allometric length law; blossoms by skylight through the crown. Crowding avoidance is left out here. The same project also streams grass in chunks with instance count as the LOD, drives grass, branches and petals from one shared divergence-free wind field, and raymarches clouds at reduced resolution with temporal reprojection; those are not written up yet.
