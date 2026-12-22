---
title: TresJS
kind: library
slug: tresjs
summary: Vue 3 renderer for three.js, the Vue equivalent of React Three Fiber; v5 is stable on WebGL and has experimental /webgpu entries for core, cientos and post-processing.
tags: [vue, tresjs, nuxt, declarative, webgpu, framework]
applies_to: ">=r159"
status: current
renderer: both
last_verified: 2026-12-21
sources: [https://github.com/Tresjs/tres, https://github.com/Tresjs/tres/blob/main/apps/docs/content/3.api/5.advanced/web-gpu.md, ai-docs/research/2026-09-26-ecosystem-libraries.md]
related: [react-three-fiber, threlte]
package: "@tresjs/core"
version_checked: "5.13.0"
---

# TresJS

## Use it for

- three.js scenes inside a Vue 3 or Nuxt app, written declaratively as Vue components (the Vue analog of React Three Fiber).
- Teams already committed to Vue who want the pmndrs-style ecosystem: `@tresjs/cientos` (drei-style helpers) and `@tresjs/post-processing`, developed in the same repository.

## Avoid it when

- The project is not Vue: use plain three.js with an import map, or React Three Fiber for a React app.
- Production WebGPU is required today: the `/webgpu` entries exist since core 5.10 (2026-10-22), but the docs still mark them experimental.

## Setup

Versions checked 2026-12-21: `@tresjs/core` 5.13.0 (2026-12-18), peer `three >=0.133`, `vue >=3.4`; `@tresjs/cientos` 5.14.0 (peer `@tresjs/core ^5.9.1`); `@tresjs/post-processing` 3.15.0 (peer `@tresjs/core ^5.11.0`, `three >=0.169`).

```sh
npm install @tresjs/core@5.13.0 @tresjs/cientos@5.14.0 three@0.188.0 vue@3.5.43
```

```vue
<script setup>
import { TresCanvas } from '@tresjs/core';
import { OrbitControls } from '@tresjs/cientos';
</script>

<template>
  <TresCanvas clear-color="#111" :dpr="[1, 2]">
    <TresPerspectiveCamera :position="[3, 2, 4]" />
    <OrbitControls make-default />
    <TresMesh>
      <TresTorusKnotGeometry :args="[0.5, 0.16, 160, 24]" />
      <TresMeshStandardMaterial color="#3fa7ff" />
    </TresMesh>
    <TresAmbientLight :intensity="0.5" />
    <TresDirectionalLight :position="[4, 6, 3]" :intensity="2" />
  </TresCanvas>
</template>
```

Experimental WebGPU: import `TresCanvas` from `@tresjs/core/webgpu` and helpers from `@tresjs/cientos/webgpu`. The canvas then creates a `WebGPURenderer`, and node materials work as tags (`<TresMeshStandardNodeMaterial>`). `Line2`, `Sky`, `Reflector`, `Ocean` and `CustomShaderMaterial` are not ported yet; importing one from the entry fails the build and names it.

## Pitfalls

- Component names mirror three.js class names with a `Tres` prefix (`TresMesh`, `TresPerspectiveCamera`); a typo in the prefix or casing fails silently in Vue's template compiler rather than throwing a clear error.
- The root entry of `@tresjs/post-processing` wraps pmndrs `postprocessing`, which is WebGL only. On WebGPU use its `/webgpu` entry, a separate composer built on TSL with fewer effects.

## Notes

- 2026-09-26: written from the 2026-09-26 research (ecosystem-libraries).
