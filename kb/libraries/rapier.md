---
title: Rapier
slug: rapier
kind: library
summary: WASM physics engine for three.js games; the 0.21.0 line adds soft bodies and changed several method signatures from 0.19 and 0.20.
tags: [rapier, physics, wasm, rigidbody, character controller, determinism, snapshot, destructible, breakable]
applies_to: ">=r159"
status: current
renderer: none
last_verified: 2026-12-23
sources: [https://github.com/dimforge/rapier, https://github.com/RezAIT00/Archmage, https://github.com/dimforge/rapier/blob/master/bindings/typescript/CHANGELOG.md, ai-docs/research/2026-09-26-games.md, ai-docs/research/2026-09-26-ecosystem-libraries.md]
related: [react-three-rapier, jolt-physics, games, fixed-timestep-loop, seeded-randomness]
template: game-starter
package: "@dimforge/rapier3d-compat"
version_checked: "0.21.0"
---

# Rapier

## Use it for

- The default physics engine for a three.js game: rigid bodies, colliders, joints, a kinematic character controller, and (since 0.21.0) soft bodies.
- Server-authoritative multiplayer: `@dimforge/rapier3d-compat` runs the same way in Node 22 as in the browser, so one `sim/` module can run on both sides.
- Deterministic replays on one machine: `World.takeSnapshot()` and `World.restoreSnapshot()` round-trip exactly within a single build.

## Avoid it when

- The scene has only a handful of static props with no dynamic bodies: `three-mesh-bvh`'s capsule-against-BVH example is lighter than a full physics world.
- Cross-platform bit-for-bit determinism is required (lockstep netcode, replay files shared between machines): only the `-deterministic` builds (`@dimforge/rapier3d-deterministic-compat`) promise that; the regular compat build is only locally deterministic, and a different build gives a different hash for the same scene.
- Bundle size is critical and the project can drop Node/no-bundler support: `@dimforge/rapier3d` (non-compat) saves about 300 KB brotli over `-compat` but needs a bundler that can import a `.wasm` file as an ES module.

## Setup

Versions checked 2026-12-21: `@dimforge/rapier3d-compat` 0.21.0 (2026-09-25), still the newest. WASM is inlined as base64 in the compat build, so no separate `.wasm` fetch or bundler config is needed. 0.21.0 adds soft bodies and moved low-level pipeline signatures (`PhysicsPipeline.step`, `ColliderSet.remove` and others now take the `SoftBodySet`); it cannot load snapshots taken with older versions. 0.20.0 (2026-08-08) moved the compat files into `dist/`, so deep imports and pinned CDN URLs must add `dist/`.

```sh
npm install @dimforge/rapier3d-compat@0.21.0
```

```js
import RAPIER from '@dimforge/rapier3d-compat';
await RAPIER.init(); // required once before any other call

const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
world.timestep = 1 / 60; // keep fixed; step it from an accumulator, not from wall-clock delta

const ground = world.createRigidBody(RAPIER.RigidBodyDesc.fixed());
world.createCollider(RAPIER.ColliderDesc.cuboid(5, 0.1, 5), ground);

const controller = world.createCharacterController(0.01);
controller.enableAutostep(0.5, 0.2, true);
controller.enableSnapToGround(0.2);
```

## Pitfalls

- Do not copy `examples/jsm/physics/RapierPhysics.js` from three.js itself into a game: it loads Rapier from a CDN at runtime (0.21.0 since r187) and steps the world from `setInterval` with a variable dt, both of which the three.js manual's own physics page recommends against.
- Open bugs in 0.21.0 worth knowing (dimforge/rapier issues, read 2026-12-21): `world.step()` slows down with the number of colliders, also in worlds without soft bodies (#1039, #1109: the next line switches that off); since 0.20 a change of friction or mass on a body that already touches another is ignored until the contact is rebuilt (#1091); a restored snapshot can diverge once a soft body is in contact (#1038); a ball rolling off the edge of a `Voxels` collider can crash the WASM module (#1046).
- Thousands of bodies and no soft bodies: set `world.mapNewSoftBodies = () => {}` and `world.colliders.unmapRemovedColliders = () => {}`. The first walks every body and collider in JavaScript after each step, the second every collider after each removal, only to find pieces of torn soft bodies. With 11,472 resting bodies a step fell from 9 ms to 0.02 ms; with 10,000 a removal fell from 0.8 ms to 0.01 ms. Snapshots stay byte for byte the same.
- A body switched to `Fixed` while awake stays on the active list for good and keeps costing time (#1049); `sleep()` first does not help. Remove it and create a fixed one in its place. `setSleeping(true)` in the description does not hold for stacked bodies: all were awake after the first step, so a level of sleeping bricks starts with seconds of slow frames.
- Never step physics with `1/60` per rendered frame; on a 120 Hz display that runs the simulation twice as fast. Accumulate real time and step in fixed `world.timestep` chunks, capped at a few steps per frame.
- Rapier 0.21 changed method signatures from 0.19 and 0.20; `@react-three/rapier` 2.2.0 still pins 0.19.2, so mixing the two in one project gives two incompatible copies.
- Never persist a raw `takeSnapshot()` byte array as a player save; a Rapier upgrade cannot read an older snapshot. Save gameplay state (position, health, inventory) as versioned JSON instead.
- `world.createCharacterController` returns a controller object with no body; drive a kinematic body's `setNextKinematicTranslation` with `computedMovement()` after `computeColliderMovement()`, do not call `setTranslation` directly (the official Rapier character controller example does this and skips gravity).

## Examples

### Breakable buildings, fixed until hit

One touched brick wakes every sleeping brick it is connected to, a whole city wall if need be. `src/sim/blocks.ts` in the `game-starter` template keeps bricks fixed in groups of touching bricks (a large group is cut every 14 m). A hit, or a fast body about to arrive, turns one group dynamic, and what stands on it. At rest it is fixed again, and each brick that left its place becomes a group of its own.

```js
const world = skipSoftBodyWalk(new RAPIER.World({ x: 0, y: -9.81, z: 0 }));
const town = new StaticBlocks(RAPIER, world);
const blocks = bricks.map((b) => town.add(b.half, b.position, b.rotation));
town.build(); // before anything moves
town.watched.push({ body: cannonball, radius: 0.5 });
town.step(eventQueue); // each fixed tick, in place of world.step(); then write what can have moved
for (const group of town.awake) for (const block of group) writeInstance(block);
```

Median step over the 3 s after a hit, and the most bodies awake (Node, one desktop with other work running: read the times as rough):

| scene | sleeping bodies | walk switched off | fixed until hit |
|---|---|---|---|
| wall of 2,400 bricks, one cannonball | 45 ms, 2,400 | 40 ms, 2,400 | 4 ms, 253 |
| 100 houses, 11,472 bricks, one cannonball | 12 ms, 231 | 2 ms, 231 | 3 ms, 179 |
| the houses close together, a 14 m blast | 77 ms, 3,656 | 66 ms, 3,656 | 21 ms, 1,909 |

- Small separate houses gain only at the start: the 11,472 bricks are ready in 0.4 s, sleeping ones after 8 s of settling. For those, switching the walk off is enough.
- Damage is close to that of sleeping bodies, not equal: one shot moved 24 blocks of a harbour wall against 24, 39 of an aqueduct against 39, 151 planks in a yard of plank towers against 118.
- The step budget (`targetMs`, 6 ms) caps how many bricks move. Over it, chain reactions wait and loose bricks stop meeting each other; `hit()` and the watched bodies always work. In the blast 1,776 bricks moved instead of 2,690, and the step took 21 ms instead of 71. It follows the clock, so set `targetMs = Infinity` for replays and tests.
- Keep the block, not `block.body`: the body is replaced when it freezes. Use `town.remove(block)` to put smaller pieces in its place. At rest `world.forEachActiveRigidBody` visits nothing, and never a fixed body. Bricks use collision groups 1 to 16: colliders of yours with groups of their own must include them.

## Notes

- 2026-09-26: written from the 2026-09-26 research (games, ecosystem-libraries). The 0.21.0 release is one day old at time of writing; patch releases and the determinism wording in Rapier's own docs are likely to move.
- 2026-12-23: the two JavaScript walks, the active-list fault and breakable buildings added. The groups, freezing by replacement, waking ahead and the step budget are ideas from Archmage, a browser game with about 14,000 breakable blocks (no licence: ideas only, code written fresh). It blames sleeping bodies and the engine for the cost; measured here on 0.21.0, most of it is the two walks.
