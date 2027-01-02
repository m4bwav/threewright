---
name: threewright-shaders
description: "Write custom materials, shaders and effects for three.js: TSL node materials (colorNode, positionNode, emissiveNode, uniforms, time), GPU compute for particles and simulations, node post-processing with RenderPipeline (bloom, SSAO, SSR, depth of field, FXAA, TRAA), GLSL ShaderMaterial and onBeforeCompile on the WebGL path, and porting GLSL or Shadertoy code to TSL with three's Transpiler. Use whenever the user asks for a shader, a custom or procedural material, a glow, dissolve, hologram, toon or water effect, post-processing, compute or GPGPU particles, TSL, WGSL or GLSL in three.js, or a shader that fails to compile; also 'refresh threewright-shaders'. Page-level debugging goes to threewright-debug; React projects add threewright-r3f."
---

# threewright-shaders

Outcome: the effect exists on the right path for its renderer (TSL on WebGPURenderer, GLSL on WebGLRenderer), compiles without errors in `tw check`, and looks as asked in one small image, with a diff against the previous look when it is a change.

Plugin root: two levels above this file. `TW` = `node "<plugin root>/scripts/tw.mjs"`. Knowledge: `TW kb show <slug> --section <name>`.

## Step 0: freshness (every use, one read)

Read `evergreen.json` next to this file. If `verify_at_use` is true, re-check the due `volatile_claims` before relying on them. If `contradiction` is set or today is on or after `next_due`, tell the user in one line, do the task with the current content, then run the refresh (`evergreen-refresh`) in the same session. If `tests.failing` is non-empty, say so in one line and run `evergreen-tune` after the task. Never block the task on a refresh unless the task depends on the stale claim.

## Step 1: choose the path

| the page uses | write | post-processing |
|---|---|---|
| WebGPURenderer (`three/webgpu`) | TSL node materials (`MeshStandardNodeMaterial` and friends with `colorNode`, `positionNode`, `emissiveNode`, `normalNode`); `Fn()` for functions; compute with `Fn(...)().compute(n)` | `RenderPipeline` with `pass(scene, camera)` and display nodes from `three/addons/tsl/display/` |
| WebGLRenderer (`three`) | `ShaderMaterial` or `onBeforeCompile` in GLSL; TSL node materials run there only through the limited r184 bridge | `EffectComposer` with `RenderPass`, the effect passes, and `OutputPass` last. Ambient occlusion and reflection passes are gone since r188: bake AO, use the `n8ao` package, or move to WebGPURenderer |

New effects default to TSL on WebGPURenderer: it compiles to WGSL or GLSL and runs on both backends. `TW kb show tsl` has the basics and the renamed functions; `TW kb show post-processing` has both pipelines; recipes `tsl-custom-material`, `bloom-webgpu`, `bloom-webgl` have working code.

## Step 2: write

- Start from `TW new html-webgpu <dir>` (TSL material plus bloom) or the project's page.
- Uniforms for anything that changes at runtime (`uniform(value)`, then `.value =`), never a rebuilt material per frame.
- Porting GLSL or Shadertoy: `three/addons/transpiler/` (`Transpiler`, `GLSLDecoder` or `ShaderToyDecoder`, `TSLEncoder`) gives a TSL starting point; read and tidy its output.
- Ambient particles moved in the vertex shader, and wind on a planet: [references/particles.md](references/particles.md).
- A clay look (fingerprint ridges in the normal, roughness 0.98) patched into `MeshStandardMaterial` with `onBeforeCompile`, when to patch a stock material instead of writing a `ShaderMaterial`, and the `customProgramCacheKey` pitfall with a versioned key: [references/clay-material.md](references/clay-material.md).
- Game hit effects in GLSL (multi-hit hex shield, world-space capsule bullet holes, depth-Laplacian outline, nested beam, black-hole disc, fbm with octave offsets): [references/hit-effects.md](references/hit-effects.md); the same six in TSL for WebGPURenderer, with shield overcharge veins: [references/hit-effects-tsl.md](references/hit-effects-tsl.md).
- A ray tracer, path tracer or ray marcher in a shader (shadow acne, stable ray/sphere, environment mip from ray spread, running-mean accumulation, delta tracking for volumes): [references/ray-tracing-in-shaders.md](references/ray-tracing-in-shaders.md); which sampler and pdf (cosine, cone, disk, triangle, environment CDF, VNDF), fireflies and three-gpu-pathtracer's `filterGlossyFactor`: [references/sampling.md](references/sampling.md).
- Rim and fresnel with normal and view in one space, Ashikhmin-Shirley hair, the `computeTangents()` requirement, converting sRGB once, clamp argument order, stencil portals (`stencil: true` on the renderer), double-sided transparent sorting (glass that crosses or nests: `TW kb show crossing-glass-depth-peeling`), dithered distance fade, and vertices moved by a patch whose shadow and normals stay behind: [references/lighting-and-transparency.md](references/lighting-and-transparency.md).
- Spell, hit and explosion effects with weight (five beats with shares, the pre-impact dip, one age-driven clock, a shape family per effect, HDR bloom targets and the `bloom-8bit` lint, depth pre-pass for soft layers): [references/vfx-beats.md](references/vfx-beats.md).
- Procedural terrain: erode the fBm heightfield before shading (stream power with multiple-flow-direction drainage, then a talus pass; fractalwright `FW terrain --erode` does it in numpy and writes a heightmap to load), and pin sea cells at height <= 0 with a coast signed distance field so shore shading and foam have one source. Unverified in three.js here (2026-12-03).
- Pencil hatching that does not swim when the camera turns (held paper axes, depth-nested stroke pitch; core measured in three.js, swim 0.06 against 0.44): [references/pencil-hatching.md](references/pencil-hatching.md).
- Dissolve one image into another behind a noisy ripple from the tap point: normalise by the farthest corner from the tap, keep the push shorter than the distance to it, make both end frames exact (`TW kb show tap-ripple-image-transition --section Code`).
- Smoke, dust or mist on the ground that things stir up and wade in: a flat 2D fluid whose thick places stand higher, drawn by a short raymarch that stops at the scene's depth (`TW kb show ground-smoke-from-flat-fluid --section Code`).
- Keep the old look reproducible: `TW shot <page> --out before.png --size 640x360` before changing a material.

## Step 3: verify

1. `TW check <page>`: `result: OK`. Shader compile errors appear as console errors; WGSL errors name the pipeline and line, and the fix hint says so. `TW lint <dir>` flags GLSL materials and EffectComposer on WebGPU pages, renamed TSL functions, and GLSL slips: a float set from a bare integer, `step` on a visible distance edge, unwrapped time in `sin`. Fragment idioms (aspect, edges, tiling, cellular search): `TW kb show tsl --section Essentials`.
2. `TW shot <page> --out after.png --size 640x360` and look once; for a change to an existing look, `TW diff before.png after.png --out diff.png` (small or zero differences outside the intended area).
3. Animated effects: two shots at different times, or `TW video` with a short frame strip.
4. Matching a material to a reference photo: judge it on fixed preview scenes (a flat plane, a sphere on a light
   background, a sphere on a dark one) against the marked region of the photo, not on the hero shot alone. Rewrite the
   node structure at most 3 times; between rewrites tune only the numbers (ShaderAgent, VAST, SIGGRAPH Asia 2026).
5. State which backend ran (`renderer:` line in `tw check`): headless machines often have no WebGPU adapter and test the WebGL 2 fallback.

## Step 4: report

Two to four lines: the path chosen and why, files changed, the check result, and what the look check showed.

## While working: capture learnings

If the user corrects you, the same error happens twice, a workaround is found (a TSL idiom, a backend difference), or an environment fact is discovered, write it to `LEARNINGS.md` now (check existing entries first). If a learning proves a claim above or in the knowledge base wrong, fix it, log it in `CHANGELOG.md`, and set `contradiction` in `evergreen.json`. TSL facts also go to the `tsl` entry (`TW kb note tsl "<text>"`).

## Maintenance

This skill is evergreen (topic: TSL, node materials, compute and node post-processing in three.js, the WebGL shader path, and shader tooling; tier, interval and next due date are in `evergreen.json`). Files: `evergreen.json` (state), [RESEARCH.md](RESEARCH.md), [CHANGELOG.md](CHANGELOG.md), [LEARNINGS.md](LEARNINGS.md), [TESTS.md](TESTS.md) and `evals/evals.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json). Refresh with `evergreen-refresh`; test with `evergreen-test`; fix a failure with `evergreen-tune`; audit with `evergreen-audit`.
