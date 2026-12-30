---
title: Performance budgets and techniques
slug: performance
kind: topic
summary: Draw call and triangle budgets by target device, instancing and batching, and the measurements that catch a slow scene in text.
tags: [performance, draw calls, instancedmesh, batchedmesh, budget, pixel ratio, lod]
applies_to: ">=r183"
status: current
renderer: both
last_verified: 2026-12-30
sources: [ai-docs/research/2026-09-26-games.md, ai-docs/research/2026-09-26-scenarios-xr-and-testing.md, ai-docs/research/2026-09-26-direction.md, https://github.com/mrdoob/slop-newyork]
related: [instanced-scatter, memory-and-disposal, bundle-size, renderer-choice, adaptive-quality]
template: html-importmap
---

<!-- harvestwright: mrdoob-slop-newyork https://github.com/mrdoob/slop-newyork tier - 2026-11-28 -->

# Performance budgets and techniques

## Essentials

- Budgets by target (Don McCurdy's rule for mobile, quoted by Utsubo 2026-09-11; Meta's native Quest guideline; threewright's own suggested desktop numbers, not an industry figure):

| Target | Draw calls | Geometry |
|---|---|---|
| Mid phone | under 100 | under 100k vertices in view |
| Desktop | a few hundred to low thousands | 500k to 1M triangles in view |
| Quest (native guideline; stay well under for WebXR) | 500-1000 max | 1-2M triangles/vertices max |

Cap `renderer.setPixelRatio` at 2 (1.5 or lower on low-end phones), and drop it further at runtime if frame time stays over budget (dynamic resolution): the `adaptive-quality` recipe has a tested controller with thresholds, cool-downs, an anti-flap bar and a guard for scenes that are not fill-bound.
- Repeated objects: `InstancedMesh` for one geometry and one material rendered many times in one draw call (per-instance transform and, since r162, morph targets). `BatchedMesh` for many different geometries sharing one material, with per-instance visibility and color (r183 added per-instance opacity and wireframe support; call `addInstance()` or nothing renders). `THREE.LOD` swaps detail level by camera distance for either.
- Frustum culling is on by default; a `SkinnedMesh` culls by its bounding sphere, which must be recomputed after loading or characters can pop at screen edges.
- Textures: cap at 2048px except a true hero asset, and prefer KTX2 (ETC1S for color maps, UASTC for normal maps) over raw JPEG/PNG for anything loaded at scale; see `loaders-and-assets`.
- Shader and pipeline warm-up: call `await renderer.compileAsync(scene, camera)` (non-blocking since r184) before the first visible frame, especially before a title screen or scroll reveal, to avoid a hitch on first use of a material or effect. `compileComputeAsync()` (r186) does the same for compute pipelines.
- Measure with `renderer.info` rather than guessing: `info.render.calls`, `triangles`, `points`, `lines`, `frame` for WebGLRenderer; `info.render.drawCalls`, `info.compute.calls`, `info.memory` by resource type for WebGPURenderer. Set `info.autoReset = false` and call `info.reset()` once per frame yourself when you render multiple passes and want one accurate count.
- WebGPURenderer-specific traps: it currently loses to WebGLRenderer on scenes with many unique, unbatched meshes and on first-use pipeline compile (three.js issue 33821, 2026-06-16: about 131 ms first render on WebGL versus about 2,100 ms on WebGPU for one material per mesh; about 16-36x slower material initialization has been reported in other issues). Profile before assuming WebGPU is faster; it wins specifically when work moves to the GPU (compute particles, sorting, culling), not for many small CPU-issued draws.
- Your own JavaScript per frame, measured 2026-12-30 with 3,000 plain objects in Chrome 159 on a CPU slowed 6 times (ms per frame, or per query in the last row). The shape of the data hardly matters at that size; two habits do:

| Work | As often written | Cheaper |
|---|---|---|
| move everything | `{ position: Vector3, ... }` objects: 0.09 | typed arrays: 0.03 |
| cooldowns | ask every object: 0.03 | heap of due times: 0.02 |
| heal the 2% that are hurt | ask every object: 0.03 | a list of the hurt ones: 0.003 |
| remove the 1% that died | `splice(i, 1)` in the loop: 2.7 | `filter`: 0.29; last into the gap: 0.04 |
| nearest three of 3,000 | `map` and `sort`: 5.4 per query | one pass keeping the best three: 0.04 |

  Removing without keeping the order: walk backwards, `a[i] = a[a.length - 1]; a.pop()`. At 30,000 objects typed arrays do pay (13.7 against 0.3 ms). Moving instances of one `InstancedMesh` every frame, 10,000 on a desktop CPU: an `Object3D` each 1.1 ms, one dummy with `updateMatrix` and `setMatrixAt` 0.57, writing only elements 12 to 14 of each matrix in `instanceMatrix.array` 0.03. The last one is for instances that move without turning or scaling; `instanceMatrix.needsUpdate = true` stays. However you move them, the culling sphere is made at the first draw and does not follow: instances that travel out of it vanish, and raycasts miss them. `frustumCulled = false` brings back the drawing; `computeBoundingSphere()` after moving (0.4 ms for 10,000) also the raycasts.

## Pitfalls

- Uncapped `devicePixelRatio` on a phone: a DPR of 3 renders 9x the pixels of DPR 1 for the same CSS size, which is the single most common "why is this slow on my phone" cause. Always cap it.
- One mesh, one draw call, thousands of times (a particle field, a forest, a crowd) instead of `InstancedMesh`: draw calls dominate CPU time long before triangle count does on most scenes.
- Skipping `compileAsync` and taking the shader-compile hit on the frame that reveals the scene (a scroll-triggered hero, a level transition): shows up as a visible stall exactly when the user is looking.
- Reading `renderer.info` without setting `autoReset = false` when you render more than once per frame (a shadow pass, a reflection pass): the counts reset after every `render()` call, so you see only the last pass's numbers.
- Switching LOD levels at round distances picked by eye: switch on projected size instead. An object of height `h` fills the fraction `s` of the screen height at distance `d = h / (2 * tan(fov / 2) * s)` (fov in radians, the camera's vertical field of view). Drop to the next level where the detail it removes would cover under about 2 pixels, since anything smaller only aliases. As levels shrink, move removed geometry into the normal map, then soften the normal map and raise roughness. Far repeats can become impostors (cards turning about their vertical axis), and a block of houses simplifies better as one cluster than house by house. `lod.addLevel(object, distance, hysteresis)` takes a hysteresis fraction that stops flicker at the boundary. Since r188 `lod.transition = true` turns that band into a crossfade: on `WebGPURenderer` set `material.maskNode = lodDither()` (from `three/tsl`) on the materials of both levels, or `opacityNode = lodTransition` when they are transparent. r188 also has an experimental `Impostor` with `ImpostorAtlas` (`three/addons/objects/Impostor.js`, `WebGPURenderer` only) that bakes the views of a model into a card for the last level. Neither has been run in a threewright page yet.
- Culling only meshes by distance while effects run everywhere. Particles, decals, fog volumes and animated shader effects cost fill on every pixel they cover, so give each the same projected-size test as an LOD level: hide or freeze an emitter or effect once it covers under a few pixels, and switch whole far regions to impostors rather than keeping their effects alive. In a world larger than a few kilometres, also rebase the origin around the camera from time to time and shift the previous-frame camera with it, or temporal AA smears on the jump (see `geospatial-and-globes`, Pitfalls).
- Running a ray-marched fog or volume at full resolution. It is often the most expensive pass on screen. Render it into a smaller target and upsample: `setResolutionScale(0.5)` on a TSL `pass()` does this (since r181), `GodraysNode` already defaults to `resolutionScale = 0.5`, and `BilateralBlurNode` smooths the upsample along depth edges. Measured 2026-11-22 on a 1920x1080 WebGL2 raymarch (128 steps of value noise, RTX 5060 Ti via ANGLE D3D11, headless Chrome): full resolution 3.29 ms, half resolution plus a bilinear upsample 0.71 ms, full resolution at 32 steps 0.63 ms. Cap the step count too (`VolumeNodeMaterial.steps` defaults to 25). Clipping the ray to the fog's bounding slab (empty-space skipping) saves time only when the step count shrinks with the clipped length: at a fixed 128 steps the clipped march cost 3.68 ms, about the same, it just placed the samples better.
- Optimising before finding the bottleneck. Change one thing and watch frame time: halve the pixel ratio (a large drop means fill or fragment shading is the limit), cut draw calls or hide most objects (a drop means CPU submission), simplify materials to `MeshBasicMaterial` (a drop means shading). If none moves it, the cost is in your own JavaScript. Dense tiny triangles (grass, over-tessellated meshes) also cost pixel time, since the GPU shades 2x2 pixel quads (Real-Time Rendering 4e §18.2, pp. 786-787).
- Averaging fps or adding fps costs. Fps is a reciprocal: report mean, p95 and worst frame time in ms, and add effect costs in ms (a 2 ms bloom is 2 ms at any frame rate). Measure with the vsync cap in mind, repeat runs, and compare A/B on one machine because clocks drift with heat (RTR 4e §18.3, pp. 788-789).
- Assuming WebGPURenderer is a free performance upgrade: for CPU-bound scenes with many unique draws it can be several times slower to first render than WebGLRenderer on the same hardware. See `renderer-choice`.
- An `InstancedMesh` scattered over the whole map is never frustum culled: its bounding sphere is as big as the map, so every instance is transformed in the view pass and in every shadow cascade. Split it into spatial cells (250 to 1000 m in a city), hide small props past a size-based distance (an object s metres tall is about s / d x 1100 px on a 1300 px view; floor the distance at the shadow cascade reach), and give big static shadow casters cheap position-only proxies on a layer only the cascade cameras render. `tw perf <page> --cull-report` flags meshes whose bounds span the scene or the far plane. From mrdoob/slop-newyork (MIT), 2026-11-28.

## Verify

- `tw check <page>` prints draw calls and triangle counts in its scene summary and flags "slow or janky" territory (draw calls over about 100 on phones or 1000 anywhere; triangles in the millions) with a fix hint pointing at instancing.
- A page that calls `render()` more than once per frame (the world to a target, then a quad to the canvas) gets the sum of the frame's calls in `tw check` and `tw perf` since 1.17.0, and a `post: N full-screen pass(es) per frame` line; before that it read the last pass only (draw calls 1).
- `tw check <page> --eval "renderer.info.render.calls"` (or `renderer.info.render.drawCalls` on WebGPU, where `render.calls` counts `render()` calls since start) gives the exact number to compare against the budget table.
- `tw perf <page> --seconds 5` prints frame time p50, p95, p99 and max, frames over 33 ms, draw calls and triangles per frame, and geometry, texture and heap growth. Add `--cpu-throttle 4` for a slow-device estimate. `--fly "<js using u, camera, scene>"` moves the camera along a fixed path (u runs 0 to 1), or bare `--fly` calls the page's `window.flyThrough(u)`; `--target-ms 16.7` exits 1 when p95 is over (added 1.3.0, 2026-11-14). Headless numbers are uncalibrated: compare runs on one machine, do not quote them as device fps. Headless Chrome with a GPU ran at a 60 fps vsync cap on 2026-09-26, so look at p95, p99 and max rather than fps.
- `tw perf <pageA> --ab <pageB> --rounds 4` compares two versions of a page in interleaved runs (A B, B A, A B, B A), each in a fresh browser. A drift that grows with time (a GPU heating up, another job starting) then lands on both pages alike; one run of A followed by one of B puts all of it on B. It prints each run's p95 (`--key p50|p99|max` for another column) and the two medians, then fits a steady drift across the session together with the gap, so the gap it reports has the drift taken out. The noise floor is half the 95% confidence interval of that gap, and the verdict is `B faster`, `B slower` or `within noise`. Treat a gap inside the noise floor as no gap. More rounds make the floor smaller: with 0.3 ms between runs of the same page, a real 0.5 ms gap is found in about half the comparisons at 4 rounds and in five of six at 8; 2 rounds find only gaps of several ms (changed 2026-12-23). A drift that is not steady (a fan cycle, a job that starts and stops) stays in the noise floor and makes more ties: add rounds or let the machine settle when a tie hides a gap you care about. Headless frame times snap to whole vsync intervals, so a change smaller than one interval cannot show in p95 on a page that holds the frame rate (added 2026-12-14).
- `tw check <page> --save before.json`, change the code, then `tw check <page> --against before.json` lists what moved: draw calls, triangles, geometries, textures, object types, new or gone problems, and the share and region of the frame that changed.
- `tw scene <page>` collapses repeated siblings (`Mesh x240 'bolt'`), which is the fastest way to spot "this should be an InstancedMesh" in text before touching a screenshot.

## Notes

- 2026-12-30: the table of per-frame JavaScript costs. The question came from Richard Fabian, *Data-Oriented Design* (2018), ch. 3, 6, 7; the numbers are ours: Node 24 at 200 to 100,000 objects, then Chrome 159 at 500, 3,000 and 30,000 with another seed, and three 0.188.0 for the instances. The book keeps timers in a sorted list; here that saved 0.005 ms.
- 2026-09-26: written from the games research (sections 2.1, 3) and the scenarios research (section B5), with the WebGPU-versus-WebGL performance numbers from the direction research (section 3.5, three.js issues 30560, 31055, 33821).
- 2026-11-19: bottleneck test order and ms-not-fps from Real-Time Rendering 4e §18.2-18.3 (round 6 books track); `MeshBasicMaterial` and `setPixelRatio` checked in three 0.186.1.
- 2026-10-25: LOD switching by projected size with the 2-pixel rule (CGPP 3e §25.4, round 2 books track); `LOD.addLevel` hysteresis checked in three 0.186.1.
- 2026-11-22: effect culling by projected size, origin rebase pointer, half-resolution fog with measured costs and the empty-space-skip caveat (harvest of a Reddit post on an underwater sandbox's far-field culling; numbers re-measured here, not taken from the post). `PassNode.setResolutionScale`, `GodraysNode.resolutionScale`, `BilateralBlurNode` and `VolumeNodeMaterial.steps` checked in three 0.186.1.
- 2026-12-14: `tw perf --ab` from a harvest of a Reddit post on a GPU water sandbox, whose maker compares two builds in alternating runs and distrusts gaps under the run-to-run noise. In seeded synthetic trials with frame time drifting through the session (two pages identical, or 2.5 ms apart), one run of each page gave a wrong verdict in 184 to 200 of 600 trials per drift shape, the fitted comparison in 0 to 5. With a periodic drift held out from the design it made no wrong call in 600 but found 96 of 400 real gaps, calling the rest a tie. unity-agent's `perf_ab.py` (same post, built for Unity players) fits the drift the same way. 2026-12-23: the floor was the widest spread of one page's runs until 1.46.0. In 4,000 seeded comparisons of a page with itself that named a winner 39% of the time at 2 rounds and 10% at 3, and at 8 rounds it found fewer real gaps than at 4 (a 1 ms gap in 58% against 83%), since a spread grows with every run added. The interval names a winner in 5% or fewer at any number of rounds. <!-- harvestwright: 1yg4ovc https://www.reddit.com/r/aigamedev/comments/1yg4ovc/i_built_a_coastal_sandbox_game_with_claude_code/ tier - 2026-12-14 -->
- 2026-11-28: pointer to `adaptive-quality` and the multi-pass draw-call line; technique harvest (kevintngo-voidlight, kevintngo-lumenwake, 1y66rh1-render). <!-- harvestwright: kevintngo-lumenwake https://github.com/kevintngo/lumenwake tier - 2026-11-28 -->
