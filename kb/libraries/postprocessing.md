---
title: postprocessing (pmndrs)
kind: library
slug: postprocessing
summary: Merged effect passes for WebGLRenderer (bloom, AO, DoF, and more); the WebGL-only alternative to three's own EffectComposer.
tags: [postprocessing, bloom, effects, webgl, effectcomposer, react-three-postprocessing]
applies_to: ">=r168"
status: current
renderer: webgl
last_verified: 2026-12-21
sources: [https://github.com/pmndrs/postprocessing, ai-docs/research/2026-09-26-ecosystem-libraries.md]
related: [post-processing, react-three-fiber, bloom-webgl, bloom-webgpu]
package: "postprocessing"
version_checked: "6.39.6"
---

# postprocessing (pmndrs)

## Use it for

- WebGL scenes that need several merged effect passes (bloom, SSAO via n8ao, depth of field, chromatic aberration) with less boilerplate than hand-assembling `EffectComposer` passes. Since r188 removed three's own GTAO, SAO, SSAO and SSR passes, this is also the usual way to keep ambient occlusion on `WebGLRenderer`.
- React Three Fiber projects, through `@react-three/postprocessing`, which wraps this package (3.2.2, 2026-10-21, needs `@react-three/fiber >=9.7.0`) and has `EffectGroup`, `mergeMode` and `createEffectComponent`.

## Avoid it when

- The project targets `WebGPURenderer`: v6 has no WebGPU support, and its maintainer says only that it will come eventually; use three's `RenderPipeline` with TSL display nodes instead.
- Only one or two simple passes are needed (bloom, an output pass): three's own `EffectComposer` from `three/addons/postprocessing/*` avoids the extra dependency.
- v7 is tempting for its newer design: it is still beta (`7.0.0-beta.16`) and its three peer range stops below r184, so npm refuses it beside a current three.

## Setup

Versions checked 2026-12-21: `postprocessing` 6.39.6 (2026-11-01), peer `three >=0.168.0 <0.188.0`. So npm refuses it beside three 0.188.0 (released today) until the next patch. It does run there: bloom plus `N8AOPostPass` rendered on r188 with `result: OK`. `@react-three/postprocessing` 3.2.2 wraps `postprocessing ^6.36.0` and depends on `n8ao ^2.0.0` for SSAO.

```sh
npm install postprocessing@6.39.6
# beside three 0.188.0, until a release allows it, in package.json:
#   "overrides": { "postprocessing": { "three": "$three" } }
```

```js
import { EffectComposer, RenderPass, EffectPass, BloomEffect } from 'postprocessing';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new EffectPass(camera, new BloomEffect({ intensity: 1.2 })));

renderer.setAnimationLoop(() => composer.render());
```

React Three Fiber:

```jsx
import { EffectComposer, Bloom, N8AO } from '@react-three/postprocessing';

<EffectComposer>
  <N8AO aoRadius={0.5} intensity={1} />
  <Bloom intensity={1.2} luminanceThreshold={0.8} />
</EffectComposer>
```

## Pitfalls

- v6 caps its three peer at the last release it was tested with, so in the first days after every three release npm stops with ERESOLVE. Check `npm view postprocessing peerDependencies` first; then wait, stay one release back, or use the override above and look at the picture.
- It replaces the renderer's own render call; do not also call `renderer.render(scene, camera)` directly once `composer.render()` is wired into the loop, or the scene renders twice.
- `@react-three/postprocessing`'s `N8AO` depends on `n8ao`, which itself states it is "not yet compatible with WebGPU"; the whole chain is WebGL only.
- Mixing this with three's own `EffectComposer` passes in the same pipeline is not supported; pick one post-processing system per scene.

## Notes

- 2026-09-26: written from the 2026-09-26 research (ecosystem-libraries).
