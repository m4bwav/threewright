---
title: Threlte
kind: library
slug: threlte
summary: Svelte 5 renderer for three.js; v8 has a WebGPU entry for core and extras, with some extras still WebGL only.
tags: [svelte, threlte, declarative, webgpu, framework]
applies_to: ">=r172"
status: current
renderer: both
last_verified: 2026-12-21
sources: [https://github.com/threlte/threlte, https://threlte.xyz/docs/reference/extras/webgpu, ai-docs/research/2026-09-26-ecosystem-libraries.md]
related: [react-three-fiber, tresjs]
package: "@threlte/core"
version_checked: "8.7.0"
---

# Threlte

## Use it for

- three.js scenes inside a Svelte 5 app, written as Svelte components and stores instead of imperative scene-graph code.
- Projects that want WebGPU today: import `Canvas` and `T` from `@threlte/core/webgpu` and helpers from `@threlte/extras/webgpu`. The entry creates the `WebGPURenderer`, waits for `init()` and knows the node materials.
- `@threlte/extras` for controls, text, glTF loading and interactivity helpers layered on core.

## Avoid it when

- The project is not Svelte 5: use React Three Fiber, TresJS, or plain three.js depending on the stack.
- The scene must run on WebGPU and needs a helper that is not ported yet: `Text` (troika), `ContactShadows`, `SoftShadows`, `Sky`, `Stars`, `Sparkles`, `Outlines`, `PointsMaterial` and a few more (list in the docs, 2026-12-21). From the `/webgpu` entry they throw an error that says so.

## Setup

Versions checked 2026-12-21: `@threlte/core` 8.7.0 (2026-11-02), peer `three >=0.172`, `svelte >=5`; `@threlte/extras` 9.25.1 (2026-12-15); `@threlte/rapier` 3.6.0, which removed the `raw*` props of `<World>`.

```sh
npm install @threlte/core@8.7.0 @threlte/extras@9.25.1 three@0.188.0 svelte@5.57.1
```

```svelte
<script>
  import { Canvas, T } from '@threlte/core';
  import { OrbitControls } from '@threlte/extras';
</script>

<Canvas>
  <T.PerspectiveCamera makeDefault position={[3, 2, 4]}>
    <OrbitControls enableDamping />
  </T.PerspectiveCamera>
  <T.DirectionalLight position={[4, 6, 3]} intensity={2} />
  <T.Mesh>
    <T.TorusKnotGeometry args={[0.5, 0.16, 160, 24]} />
    <T.MeshStandardMaterial color="#3fa7ff" />
  </T.Mesh>
</Canvas>
```

WebGPU: change the two import paths to `@threlte/core/webgpu` and `@threlte/extras/webgpu`. `<Canvas createRenderer={(canvas) => new WebGPURenderer({ canvas, antialias: true })}>` sets renderer options; the canvas awaits `init()` for you.

## Pitfalls

- `T.X` components mirror three.js class names (`T.Mesh`, `T.MeshStandardMaterial`); as with TresJS, a mistyped class name fails to render rather than throwing a clear error.
- Never mix the two entries in one scene: a component from `@threlte/extras` builds WebGL materials and uses the classes of `three`, not of `three/webgpu`.
- The `bvh` plugin's `maxLeafTris` option is `targetLeafSize` since extras 9.24 (three-mesh-bvh 0.10).
- Threlte's reactivity runs through Svelte 5 runes; mixing Svelte 4-style stores from older examples with Svelte 5 code in the same component can behave unexpectedly. Match the Svelte major version in any example you copy.

## Notes

- 2026-09-26: written from the 2026-09-26 research (ecosystem-libraries).
