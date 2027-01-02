---
title: Lighting and shadows
slug: lighting-and-shadows
kind: topic
summary: Physical light types and units, shadow map setup on both renderers, and SunLight for large outdoor scenes.
tags: [lights, shadows, shadowmap, sunlight, csm, pcf, decay, intensity]
applies_to: ">=r165"
status: current
renderer: both
last_verified: 2026-12-21
sources: [ai-docs/research/2026-12-21-r187-r188.md, ai-docs/research/2026-09-26-core-r160-r186.md, ai-docs/research/2026-09-26-direction.md, ai-docs/research/2026-09-26-games.md]
related: [color-management, materials, environment-lighting, performance]
template: html-importmap
---

# Lighting and shadows

## Essentials

- Only physical lighting exists since r165 (`useLegacyLights` removed). `AmbientLight`, `HemisphereLight`, `DirectionalLight` and `RectAreaLight` intensity is in lux-like relative units; `PointLight` and `SpotLight` intensity is candela with `decay` defaulting to 2 (inverse-square, since r147). Lit materials (`MeshStandardMaterial` and friends) render black with no light and no `scene.environment` at all; see `environment-lighting`.
- Since r188 `AmbientLight` and `HemisphereLight` also reflect off `MeshStandardMaterial` and `MeshPhysicalMaterial`; before, they lit only the diffuse part. Metals are no longer black under ambient light alone, and matte surfaces look paler, most at grazing angles. Measured on a matte green ground under a `HemisphereLight` of 2.5: `#526d44` on r186, `#637a5e` on r188. For the old look, give matte ground, foliage and far water a `MeshLambertMaterial` (`#557047` on r188) or lower the light. Next to an environment map keep the ambient fill low, since both now add reflections.
- Shadows: `renderer.shadowMap.enabled = true`, then per light `light.castShadow = true` and per mesh `mesh.castShadow` / `mesh.receiveShadow`. `renderer.shadowMap.type` defaults to `PCFShadowMap`, which is soft since r182 (Vogel disk sampling with interleaved gradient noise). `PCFSoftShadowMap` is deprecated (WebGL, r182) and its code path is fully gone in both renderers in r186: setting it logs a warning and the renderer switches to `PCFShadowMap`. `VSMShadowMap` remains for soft area shadows that need blur control.
- Fit the shadow camera tightly to what needs a shadow: a `DirectionalLight`'s `shadow.camera` is an orthographic box you must size (`light.shadow.camera.left/right/top/bottom`) and its `shadow.mapSize` (default 512, commonly raised to 1024 or 2048) trades resolution for memory. A shadow camera that is much bigger than the scene gives blocky, low-resolution shadows.
- Large outdoor scenes: `SunLight` (`three/addons/lights/SunLight.js`, new in r186) gives a directional sun with two cascaded shadow maps out of the box, no `target` (it shines from its position toward the origin), 1024x1024 per cascade by default, cascades fitted to the view frustum with a 10% blend. It works directly in `WebGLRenderer`; on `WebGPURenderer` call `SunLight.registerNode( SunLightNode )` once before the first frame (since r187; `SunLightNode` from `SunLightNode.js`; r186 used `renderer.library.addLight( SunLightNode, SunLight )`). The older `CSM` addon (WebGL) and `CSMShadowNode` (WebGPU) remain for more than two cascades.
- Every shadow-casting light adds depth passes (six for a point light), so budget one primary shadow-casting light (a sun or a key light) per scene rather than shadows on every light. For a static level, set `renderer.shadowMap.autoUpdate = false` and flag `light.shadow.map` for update only when something that casts a shadow moves.
- WebGPURenderer-only lighting features: `ClusteredLighting` (replaces the removed `TiledLighting`, r185) for many lights, `VXGINode` for voxel global illumination, `LightMapper` (r187) to bake indirect light into light maps from a `RayTracedRadiosity`, and the WebGPU `LightProbeGrid` (the WebGL equivalent was renamed `LightProbeGridWebGL` in r186, alongside `LightProbeGridHelperWebGL`).
- `LightProbe`, `LightProbeGenerator` and `LightProbeHelper` light nothing since r188. Use `scene.environment` for the whole scene or a probe grid for local light.
- Several shadow lights on a budget, as one shipped game does it (read from MIT code 2026-11-28, not rebuilt here). <!-- harvestwright: 1y66rh1-render https://github.com/kevintngo/cinderwatch tier - 2026-11-28 --> Rotate the updates: with `shadowMap.autoUpdate = false`, set `light.shadow.needsUpdate = true` for a different group each frame (frame 1 the sun and one spot, frame 2 the point light, frame 3 the other spots) and skip lights at zero intensity. Keep the light count fixed by creating every light up front at intensity 0, so shaders never recompile; hand a small pool of shadow spots to the emitters nearest the camera every 0.4 s with a fade. Use a shadow proxy: static terrain pieces do not cast; one position-only merged mesh does (triangles below the ground plane and swaying foliage left out, 60,555 of 75,178 kept), drawn only in the shadow pass. Measured there with 33 characters at 1920x1080: 201 draw calls against 423 and 336k triangles against 946k per frame, but under 0.5 ms saved on a desktop GPU; the gain on a phone was not measured.

## Pitfalls

- Porting pre-r155 light intensities unchanged: they read as roughly 3x too dark (the removed PI factor) and, for point/spot lights, fall off much faster than before (decay 2 vs the old default of 1). Multiply legacy ambient/hemisphere/directional/point/spot intensities by `Math.PI` as a starting point, then retune point and spot lights further for the decay change (see `recipes/upgrade-an-old-project`).
- Setting `renderer.shadowMap.type = THREE.PCFSoftShadowMap` and expecting a visibly different (softer) shadow than `PCFShadowMap`: since r182 they render the same way, and r186 logs "PCFSoftShadowMap has been removed. Using PCFShadowMap instead." Use `PCFShadowMap` directly.
- Forgetting `mesh.receiveShadow` on the floor: the classic "the shadow-casting mesh looks fine but nothing shows the shadow" bug. `tw check`'s runtime warnings flag `a light casts shadows but renderer.shadowMap.enabled is false`, but a missing `receiveShadow` on one mesh is not a message you get in text; check the scene graph or a screenshot.
- An undersized or misaligned shadow camera: shadows disappear past its bounds, or look pixelated because the box is too large for the map size. Compute the box from the scene's `Box3` rather than guessing numbers.
- Striped self-shadowing on lit surfaces (shadow acne), or shadows that start a gap away from the object that casts them (peter-panning): the shadow map's texels are too coarse for the surface's angle. Shrink the shadow camera box first (shadow texel size is the box width divided by `shadow.mapSize`), then try a small negative `light.shadow.bias` (around -0.0001 to -0.001) or a small `light.shadow.normalBias` (around 0.01 to 0.05, helps large terrain at grazing light; both default to 0). Too much bias produces the peter-panning gap; the numbers are starting points, tune per scene.
- The shadow has another shape than the mesh: `onBeforeCompile` or a `ShaderMaterial` moves vertices, and the shadow pass draws the mesh with its own depth material. Give `mesh.customDepthMaterial` (and `customDistanceMaterial` for point lights) the same patch; code in threewright-shaders `references/lighting-and-transparency.md`. Before r182 the depth material wants `depthPacking: THREE.RGBADepthPacking`, or a directional shadow vanishes. TSL's `positionNode` needs nothing.
- Blocky shadows near the camera while distant ones look fine: perspective aliasing, one shadow texel covering many screen pixels close up. Split the view into cascades (`SunLight`, `CSM`, `CSMShadowNode`) or tighten the near split; a bigger `mapSize` alone fixes it poorly. When tuning bias, try `normalBias` before the constant `bias`, and look at contact points (feet, table legs) for light leaking under them (RTR 4e §7.4, pp. 238-244).
- Adding `SunLight` to `WebGPURenderer` without registering `SunLightNode` first: the light does nothing at all, and the console says `LightsNode.setupNodeLights: Light node not found for SunLight` (r188).

## Verify

- `tw check <page>` reports `CHECK a light casts shadows but renderer.shadowMap.enabled is false` when shadows are half-wired, and the `pixels:` line's brightness catches an unlit (black) scene.
- `tw scene <page>` shows `castShadow`/`receiveShadow` state per mesh in the tree so you can spot a floor that never got `receiveShadow = true`.
- `tw lint <dir>` flags `PCFSoftShadowMap` (rule `pcf-soft-shadow-map`) with the fix to `PCFShadowMap`, and flags `useLegacyLights`/`physicallyCorrectLights` if either survives in old code.

## Notes

- 2026-09-26: written from the core r160-r186 research (sections 1, 3, 4, 6) and the direction research (section 4.2), checked against `node_modules/three/src/renderers/webgl/WebGLShadowMap.js`, `WebGLLights.js` and `examples/jsm/lights/SunLight.js` in the installed 0.186.1.
- 2026-10-25: shadow acne and peter-panning pitfall (Gambetta, round 2 books track); `bias` and `normalBias` checked in three 0.186.1 `LightShadow.js` (both default 0); the ranges are starting points.
- 2026-11-19: perspective aliasing and bias order from Real-Time Rendering 4e §7.4 (round 6 books track).
- 2026-12-21: r187 and r188 changes (ambient reflections, `registerNode`, light probes, `LightMapper`); the colours are measured on the same page with both releases.
- 2027-01-01: moved vertices and their shadow, rendered on three 0.188.0 with both renderers.
