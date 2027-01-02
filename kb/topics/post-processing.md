---
title: Post-processing on both renderers
slug: post-processing
kind: topic
summary: EffectComposer for WebGLRenderer versus RenderPipeline and TSL display nodes for WebGPURenderer, and why they never mix.
tags: [post-processing, effectcomposer, renderpipeline, bloom, tsl, outputpass, seteffects, hdr, halffloattype, ambient occlusion, gtao, ssao, ssr, n8ao]
applies_to: ">=r183"
status: current
renderer: both
last_verified: 2026-12-21
sources: [ai-docs/research/2026-12-21-r187-r188.md, ai-docs/research/2026-09-26-core-r160-r186.md, ai-docs/research/2026-09-26-direction.md, https://raw.githubusercontent.com/mrdoob/three.js/r188/manual/pages/webgpu-postprocessing.html]
related: [tsl, materials, bloom-webgl, bloom-webgpu]
template: html-importmap
---

# Post-processing on both renderers

## Essentials

- Two separate pipelines, one per renderer; they do not interoperate.
  - `WebGLRenderer`: `EffectComposer` from `three/addons/postprocessing/EffectComposer.js`, with `RenderPass` first and passes such as `UnrealBloomPass`, `SMAAPass`, `FXAAPass`, `BokehPass`, and `OutputPass` last. Since r155, tone mapping and `outputColorSpace` only apply when rendering to the screen, so a composer chain is linear and untonemapped unless `OutputPass` is the final pass.
  - `WebGPURenderer`: `RenderPipeline` (renamed from `PostProcessing` in r183; the old name still works with a warning) plus `pass(scene, camera)` from `three/tsl` and TSL display-node functions from `three/addons/tsl/display/` (`bloom` in `BloomNode.js`, `fxaa`, `smaa`, `traa` in `TRAANode.js`, `dof` in `DepthOfFieldNode.js`, `ao` in `GTAONode.js`, `ssao` in `SSAONode.js` (new r186), `ssr`, `ssgi`, `gaussianBlur`, `outline`, `film`, `lut3D`, `oitPass` (order-independent transparency, new r186), `lensDirt` (new r187), `reprojectedBeauty` (new r188)). Set `renderPipeline.outputNode = <composed node>` and call `renderPipeline.render()` (or drive it from `renderer.setAnimationLoop`).
- Ambient occlusion (AO) and screen-space reflections (SSR) come with `WebGPURenderer` only since r188, which removed `GTAOPass`, `SAOPass`, `SSAOPass` and `SSRPass`.
  - AO on `WebGPURenderer`: feed it into the lighting, so it darkens indirect light and not direct light. Depth and normals come from an opaque pre-pass:

    ```js
    const prePass = pass(scene, camera);
    prePass.transparent = false;
    prePass.setMRT(mrt({ output: normalView }));
    const aoPass = ao(prePass.getTextureNode('depth'), prePass.getTextureNode(), camera);
    const scenePass = pass(scene, camera);
    scenePass.contextNode = builtinAOContext(aoPass.getTextureNode().sample(screenUV).r);
    renderPipeline.outputNode = scenePass;
    ```

  - Since r188 AO is weaker, most on light-coloured surfaces, because three now adds the light that bounces out of a crease. On a pale matte scene the same `ao()` darkened the picture about a quarter as much as on r186. Raise `aoPass.scale.value` above 1, or `intensity` for `ssao()`.
  - SSR on `WebGPURenderer`: pass the `ssr()` result through `builtinIndirectSpecularContext()` in the same way; the `webgpu_postprocessing_ssr_mirror` example of r188 shows it.
  - AO on `WebGLRenderer`: bake it into `aoMap` for things that do not move, or use the npm package `n8ao` (CC0): `N8AOPass` in three's `EffectComposer`, `N8AOPostPass` in pmndrs postprocessing. Version 2.1.2 ran both ways on r188 (2026-12-21). Before an `OutputPass` set `n8aoPass.configuration.gammaCorrection = false`, or the colours are converted twice and look washed out.
- `WebGLRenderer` built-in effects (new r182; run on r188 on 2026-12-21, same picture as the `EffectComposer` version of the page): create the renderer with `outputBufferType: THREE.HalfFloatType` (or `FloatType`) and hand it passes with `renderer.setEffects([bloomPass, ...])`. The scene renders into a half-float target, so emissive values above 1.0 survive to the bloom threshold, and the renderer applies `toneMapping` (for example `ACESFilmicToneMapping`) and `outputColorSpace` itself after the last pass.
  - No `OutputPass` in that list: three warns it is not needed, and it tone-maps twice (mean brightness went from 0.44 to 0.65 on the test page). `tw lint`'s `setEffects-output-pass` warns on it.
  - `setEffects()` without a half or full float `outputBufferType` logs an error ("setEffects() requires outputBufferType set to HalfFloatType or FloatType"); the 8-bit default would clip HDR anyway.
  - Bloom then picks only what is brighter than 1.0: push the glowing parts' `emissiveIntensity` past 1 instead of lowering the bloom threshold until the whole frame glows.
  - Keep the composer route (`EffectComposer` with `OutputPass` last) for pages pinned before r182.
- `DirectRenderPipeline` (new r186, `WebGPURenderer` only) applies tone mapping and color space transforms inside the material shaders and skips the intermediate output pass, which is cheaper. Its r188 docs list the limits: transparent materials blend wrongly, materials that sample the framebuffer (transmission) are not supported, `antialias` has no effect on the WebGL 2 backend, and `compileAsync()` does not compile its pipelines.
- `EffectComposer`, its passes, `ShaderMaterial` and `onBeforeCompile` are never supported on `WebGPURenderer`; putting either in a WebGPU page fails, not just underperforms (see `materials`). There is no shared abstraction between the two pipelines: porting an effect means rewriting it in TSL, not swapping a class name.
- MRT and pass merging: `RenderPipeline` automatically merges compatible display nodes and shares a multi-render-target pass where it can, which is why the WebGPU path often needs fewer explicit passes than the equivalent `EffectComposer` chain.

## Pitfalls

- Dark gradients (night sky, fog, a wall in the dark) show bands: 8 bits hold few dark steps. Half a level of noise hides them, and where you add it decides:
  - WebGLRenderer without a composer: `material.dithering = true`.
  - EffectComposer: leave that flag off. It adds the noise before `OutputPass` applies the sRGB curve, which turns it into coloured speckle of up to 7 levels in the dark. Add a last pass after `OutputPass` instead: `gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;`
  - WebGPURenderer: `renderer.dithering = true` (r188 and later), with or without `RenderPipeline`. It ignores `material.dithering` without a word. Before r188: `renderOutput(pass(scene, camera))` plus `interleavedGradientNoise(screenCoordinate.xy).sub(0.5).div(255)`, with `outputColorTransform = false`.
  - A PNG keeps the noise; JPEG and video compression bring the bands back.
- `EffectComposer` with no `OutputPass`: the classic silent mistake on the WebGL path. Since r155 the composer's own render targets are linear and never tone-mapped, so without `OutputPass` last the image looks dim and washed out even though the scene itself is lit and tone-mapped correctly. `tw lint`'s `composer-without-output-pass` rule catches this.
- `antialias: true` and then an `EffectComposer`: the flag only multisamples the canvas, and the composer renders the scene into its own `WebGLRenderTarget`, which it creates with no `samples` (same in r188), so edges come out aliased again. Pass `new WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, samples: 4 })` as the composer's second argument, or add `SMAAPass` or `FXAAPass` near the end. `tw lint`'s `composer-without-aa` note catches a composer with neither.
- Importing an effect function straight from `three/tsl` or `three/webgpu` (`import { bloom } from 'three/tsl'`): effect nodes left core in r170. Import each one from its file under `three/addons/tsl/display/`.
- Constructing `new EffectComposer(webgpuRenderer)`: it will hit the `NodeBuilder` incompatibility the same way a bare `ShaderMaterial` does, because `EffectComposer`'s passes are built from `ShaderMaterial` internally.
- Assuming `renderAsync()` is still how you drive `RenderPipeline`: it is deprecated since r181 in favor of `render()` after `await renderer.init()`, or letting `setAnimationLoop` initialize the renderer for you.
- Using `DirectRenderPipeline` as the general, faster pipeline: glass (`transmission > 0`) and ordinary transparency break, and edges stay aliased on the WebGL 2 fallback even with `antialias: true` (three.js #34947, closed as not planned). The maintainers call it a pipeline for special cases, mainly XR. Use `RenderPipeline` for everything else.
- `ao()` with `antialias: true` on r186: the AO shader fails to compile ("no matching call to 'textureGather(texture_depth_multisampled_2d"), and the picture stays without AO. Fixed by r188; on r186 create the renderer with `antialias: false`.

## Verify

- `tw check <page>`: `result: OK`. A missing `OutputPass` shows up as a runtime warning about dim, untonemapped output rather than a console error, so also check `tw shot` on a scene with an obvious tone-mapping curve if the text checks look clean but colors seem wrong.
- `tw lint <dir>` runs `composer-without-output-pass`, `effect-composer-on-webgpu`, `post-processing-renamed` (the deprecated `PostProcessing` name) and `webgl-ao-ssr-passes` (the passes r188 removed) from `kb/rules/lint-rules.json`.
- `tw check <page> --eval "renderPipeline.needsUpdate"` (WebGPU) or inspecting the composer's pass list confirms the pipeline you built is the one that is actually rendering.

## Notes

- 2026-09-26: written from the core r160-r186 research (sections 1, 5, 6) and the direction research (sections 2.2, 3.2), checked against `node_modules/three/src/renderers/common/RenderPipeline.js` and `examples/jsm/postprocessing/` and `examples/jsm/tsl/display/` in the installed 0.186.1.
- 2026-11-18: `setEffects` and `outputBufferType` section from the robinduckett/boo-mas game (r187 vendor build, `three.module.js` messages "setEffects() requires outputBufferType set to HalfFloatType or FloatType" and the OutputPass warning); idea only, no code taken.
- 2026-10-25: composer MSAA pitfall and the `composer-without-aa` lint note (CGPP 3e §36.9.1, round 2 books track); `EffectComposer.js` in three 0.186.1 makes its default target with no samples.
- 2027-01-01: banding and where the noise goes, ten pages rendered on three 0.188.0: bands 37 px wide (median) fell to 1 or 2 px with the noise in the right place.
- 2026-12-21: r187 and r188 read and run on the real WebGPU backend: the AO snippet above on both releases, `setEffects` with bloom against the composer, `n8ao` in both composers. Numbers are in the r187-r188 research note.
