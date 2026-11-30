---
title: Procedural build-up and pointer-responsive ground
slug: procedural-build-up-and-pointer-ground
kind: recipe
summary: Assemble a procedural building part by part with a staggered eased rise, and dent the ground under the pointer with one shared uniform, in one single-file page.
tags: [procedural, architecture, build-up, reveal, stagger, pointer, vertex displacement, single file, data uri]
applies_to: ">=r162"
status: current
renderer: webgl
last_verified: 2026-11-29
sources: [https://github.com/MengTo/kage, https://github.com/MengTo/towers, https://github.com/MengTo/sylva]
related: [scroll-storytelling, performance, bundle-size, resize-and-pixel-ratio, keyboard-orbit-and-reduced-motion, seeded-randomness]
template: html-importmap
---

# Procedural build-up and pointer-responsive ground

<!-- harvestwright: mt-scenes https://github.com/MengTo/kage tier - 2026-11-29 -->

## Goal

Make a scene built from code, not models, feel made in front of the viewer: each part of a procedural building rises into place one after another, and the ground answers the pointer. Seen in a set of single-file showcase scenes (a temple walk, a castle keep, a forest, a bookshelf) built by a coding agent from a short written brief. Ideas only; the code below is written fresh.

## Code

Every part is a plain mesh that remembers its rest height. The build-up is a pure function of time, so `rebuild()` replays it and a screenshot at any time is reproducible:

```js
import * as THREE from 'three';

const parts = [];
function part(scene, geo, mat, x, y, z) {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.userData.restY = y;
  parts.push(m); scene.add(m);
  return m;
}

const STAGGER = 0.18, DUR = 0.7; // seconds between parts, seconds per part
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
function buildUp(t) {
  for (let i = 0; i < parts.length; i++) {
    const k = reduce ? 1 : THREE.MathUtils.clamp((t - i * STAGGER) / DUR, 0, 1);
    const e = 1 - Math.pow(1 - k, 3); // ease out cubic
    const p = parts[i];
    p.visible = k > 0;
    p.scale.setScalar(Math.max(e, 1e-3));
    p.position.y = p.userData.restY - (1 - e) * 1.5;
  }
}
```

The ground keeps `MeshStandardMaterial` lighting and adds one uniform that a raycast against the ground plane writes on `pointermove`:

```js
const uPointer = { value: new THREE.Vector3(1e4, 0, 1e4) }; // far away until the pointer moves
groundMat.onBeforeCompile = (s) => {
  s.uniforms.uPointer = uPointer;
  s.vertexShader = 'uniform vec3 uPointer;\n' + s.vertexShader.replace('#include <begin_vertex>', `
    #include <begin_vertex>
    float d = distance(position.xy, vec2(uPointer.x, -uPointer.z)); // plane rotated -90 deg on x
    transformed.z += 0.6 * smoothstep(2.5, 0.0, d);`);
};
const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
addEventListener('pointermove', (ev) => {
  ndc.set(ev.clientX / innerWidth * 2 - 1, -(ev.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  if (ray.ray.intersectPlane(plane, hit)) uPointer.value.copy(hit);
});
```

- Order `parts` from the ground up (or by distance from the camera) so the build reads as construction.
- Share one uniform object between several materials (ground, grass, water) so one write moves them all.
- Intersect a math plane, not the ground mesh: the mesh moves under the pointer and a mesh raycast does not see the shader displacement anyway.
- Grass or foliage drawn with `InstancedMesh` can bend away from the same point in its vertex shader (offset by instance position minus pointer, faded with `smoothstep`).

## Budgets

Measured headless on the RTX 5060 Ti host with `tw perf --seconds 3`, 2026-11-29: the temple walk drew 257 to 356 calls and 70k to 116k triangles a frame; the forest 16 calls and 715k triangles (shader-instanced foliage); the castle 31 to 81 calls and 1.3M triangles; the bookshelf 428 calls. All held 60 fps on that GPU, so these are ceilings for a desktop, not a phone. All capped device pixel ratio at 1.5 to 2.

Single-file delivery: three of the seven pages embedded their images and audio as base64 data URIs, 57 to 91% of the file (`tw size` prints an `embedded:` line and warns over half). Base64 adds a third and compressed media hardly gzips, so embed only when one self-contained file is the point.

## Verify

- `tw check <page> --strict --eval "rebuild()"` passes, and `tw shot` at two page times shows fewer parts early and all parts late.
- `tw check <page> --reduced-motion --eval "scene.children.filter(o => o.visible).length"` returns every part at once.
- `tw perf <page> --seconds 3` stays inside the budget above for the device class you target.
- `tw size <page>` shows no `embedded:` warning unless single-file delivery was asked for.

## Notes

- 2026-11-29: verified on a 9-part tower and a 120x120 ground with `tw check --strict` (r186, 9 draw calls, OK) and one look at `tw shot`. The briefs behind the source scenes also asked for a written verification list (desktop and 390 x 844 shots, no 404s, every inline script parses, console clean); `tw check` and `tw shot --size 390x844` cover it.
- 2026-11-29: page turn with segmented, bending sheets (the bookshelf scene) is not covered here; worth its own recipe if a book or magazine viewer is asked for.
