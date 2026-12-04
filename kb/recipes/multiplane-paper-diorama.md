---
title: Multiplane paper diorama
slug: multiplane-paper-diorama
kind: recipe
summary: Flat paper cut-out layers at several depths before one perspective camera, each sized by its distance so the rest frame matches the layout, with drop shadows of one on-screen length.
tags: [paper cut-out, multiplane, diorama, parallax, 2.5d, layers, drop shadow, film, storybook, camera]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/paper-fox]
related: [film-timeline-director, capture-stills-and-video, seeded-randomness, procedural-tree-skeleton]
---

<!-- harvestwright: paper-fox https://github.com/Leonxlnx/paper-fox tier - 2026-12-04 -->

# Multiplane paper diorama

## Goal

Build a layered paper-cut scene (a storybook intro, a menu backdrop, a short film) from flat cut-outs placed at different depths, filmed by one `PerspectiveCamera`. A pan, crane or push then gives real parallax for free, and a soft shadow between layers is what makes the stack read as paper. Method after Leonxlnx/paper-fox (MIT), written fresh.

The trap this recipe removes: if each plane is sized in world units straight from the layout (one pixel equals one fixed world size), every plane that is not at the reference depth comes out too big or too small, and the rest frame no longer matches the drawing. Fix: size each plane by its own distance. At distance `d` from the rest camera, one layout pixel is `2 * d * tan(fov / 2) / viewHeight` world units. Then every layer lines up with the layout at rest, whatever its depth, and the camera's move alone decides the parallax.

The same rule keeps the drop shadow honest: an offset given in layout pixels, converted per depth, lands at the same on-screen distance for a near and a far layer. A fixed world-space offset makes far shadows shrink to nothing and near ones jump.

## Code

Pure: numbers in, numbers out, no `three` import. The rest camera sits at the origin looking down `-z`; layouts use pixels with the origin top-left and `y` down.

```js
// diorama.mjs: multiplane layout math for paper layers (no GL).
export function makeStage({ width, height, fovY }) {
  if (!(fovY > 0 && fovY < 180)) throw new Error('fovY in degrees, (0, 180)');
  return { width, height, fovY, k: (2 * Math.tan((fovY * Math.PI) / 360)) / height };
}

// World units per layout pixel on a plane `dist` in front of the rest camera.
export const unitsPerPx = (st, dist) => st.k * dist;

// Layout pixel (px, py) on the layer at `dist` -> world point.
export function toWorld(st, dist, px, py) {
  const u = unitsPerPx(st, dist);
  return [(px - st.width / 2) * u, (st.height / 2 - py) * u, -dist];
}

// Mesh transform for a cut-out drawn on a unit plane (PlaneGeometry(1, 1)):
// layout box { x, y, w, h } in pixels, layer distance `dist`.
export function layerTransform(st, { dist, x, y, w, h }) {
  const u = unitsPerPx(st, dist);
  return { position: toWorld(st, dist, x + w / 2, y + h / 2), scale: [w * u, h * u, 1] };
}

// Drop-shadow offset in world units for a layer at `dist`: `lengthPx` on screen,
// pointing away from the light (light = [x, y] toward the key light, screen y up).
// The shadow mesh sits `gap` behind its layer so it never fights it in depth.
export function castOffset(st, dist, light, lengthPx, gap = 0.002) {
  const n = Math.hypot(light[0], light[1]) || 1;
  const u = unitsPerPx(st, dist) * lengthPx;
  return [(-light[0] / n) * u, (-light[1] / n) * u, -gap * dist];
}

// World point -> screen pixel for a camera moved to cam = { x, y, z } (no rotation),
// or null once the point is behind `near`. Use it to cull layers the push has passed.
export function project(st, cam, p, near = 0.05) {
  const dz = cam.z - p[2];
  if (dz <= near) return null;
  return [st.width / 2 + (p[0] - cam.x) / (dz * st.k), st.height / 2 - (p[1] - cam.y) / (dz * st.k)];
}

// Screen shift in pixels of a layer at `dist` when the camera pans by `pan` world units.
export const parallaxPx = (st, dist, pan) => pan / (dist * st.k);

// Draw order far to near; transparent paper needs it (depthWrite stays off for shadows).
export const byDepth = (layers) => [...layers].sort((a, b) => b.dist - a.dist);
```

Build the scene. Each layer is one baked canvas on a plane; its shadow is a blurred copy of the silhouette on a second plane just behind it:

```js
import * as THREE from 'three';
import { makeStage, layerTransform, castOffset, byDepth } from './diorama.mjs';

const st = makeStage({ width: 1920, height: 1080, fovY: 40 });
const camera = new THREE.PerspectiveCamera(st.fovY, st.width / st.height, 0.05, 500);
const light = [0.4, 0.9]; // up and to the right

function paperLayer(layer, canvas, shadowCanvas) {
  const { position, scale } = layerTransform(st, layer);
  const plane = new THREE.PlaneGeometry(1, 1);
  const paper = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), transparent: true, alphaTest: 0.02 }));
  paper.position.fromArray(position); paper.scale.fromArray(scale);
  const shade = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(shadowCanvas), color: 0x000000, transparent: true,
    opacity: 0.45, depthWrite: false }));
  const off = castOffset(st, layer.dist, light, 9);
  shade.position.set(position[0] + off[0], position[1] + off[1], position[2] + off[2]);
  shade.scale.copy(paper.scale).multiplyScalar(1.04); // room for the blur
  for (const m of [paper.material.map, shade.material.map]) m.colorSpace = THREE.SRGBColorSpace;
  return [shade, paper];
}

byDepth(layers).forEach((layer, i) => {
  const [shade, paper] = paperLayer(layer, bakePaper(layer), blurSilhouette(layer, 10));
  shade.renderOrder = 2 * i; paper.renderOrder = 2 * i + 1;
  scene.add(shade, paper);
});
// Camera moves are a function of t (see film-timeline-director): camera.position.set(x(t), y(t), z(t)).
```

`bakePaper` draws the cut-out flat into a 2D canvas, then bakes the paper look in once, at build time:

- Fibre: multiply a seeded grain and mottle (see `seeded-randomness`) inside the silhouette (`source-atop`).
- Crumple, optional: a Voronoi height field per few scales (ridges on cell borders, creases on F2 minus F1, a random tilt per cell), shaded by the light direction, gives angular facets. Make it once per page load and reuse it across layers.
- Cut edge: shift the silhouette one or two pixels toward the light and subtract to get a thin lit rim; shift away for a dark rim. This bevel is the cue that it is cut card, not a flat decal.

`blurSilhouette` fills the silhouette black and blurs it (`ctx.filter = 'blur(10px)'` on a padded canvas). Bake both at the pixel size the layer reaches at its closest, so a push does not show texels.

## Verify

`node --test tests/diorama-recipe.test.mjs` runs the first fence in Node. Tuning stage 1920 by 1080, fov 50, layers at 0.5, 1, 2 and 4 m: corners of every layout box land on their layout pixels at rest within 1.1e-13 px, where a single fixed pixel size (right only at 1 m) misses by up to 966 px; a 9 px shadow lands 8.98 px away on screen at every depth (the small gap behind the layer), where a fixed world offset ranges from 2.2 to 18.0 px; pan parallax matches `parallaxPx` exactly. Held out: a portrait stage 1080 by 1920, fov 35, layers at 0.3, 0.8, 2.5 and 9 m: rest error 1.3e-13 px against 1515 px, a 12 px shadow at 11.98 px at every depth against 1.1 to 31.9 px. The three.js scene snippet is not yet checked in a page with `tw shot`.

## Notes

- Draw the shadow of a layer on the layers behind it only; pieces on one plane should not shadow each other, so draw all shadows of a plane before its paper.
- A camera push passes near layers through the lens fast; cull a layer once `project` returns null for its centre, or fade it over the last few centimetres so no paper fills the frame in one frame.
- Keep a layer's `dist` above the camera's `near` plus the push distance, or raise `near`.
- Cuts between scenes can hide behind a near layer that sweeps past the lens (a branch, a wave, a curtain of trunks); with this layout that is just a layer at small `dist` and a camera move.
- Unverified: very wide fov (above 70 degrees) makes the edge layers look stretched; the source used about 54 degrees equivalent.
