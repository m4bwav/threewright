---
title: Maps and geospatial in 3D
slug: geospatial-and-globes
kind: scenario
summary: 3D Tiles for real-world photogrammetry and terrain, globe.gl for data globes, MapLibre custom layers for maps; rebase coordinates to avoid float jitter at planet scale.
tags: [planet sky, atmosphere, rayleigh, mie, scale height, spherical polygon, gnomonic, great circle, point in polygon, planet, geospatial, 3d tiles, globe, maplibre, cesium, google photorealistic tiles, deck.gl, terrain]
applies_to: ">=r167"
status: current
renderer: webgl
last_verified: 2026-11-28
sources: [ai-docs/research/2026-09-26-scenarios-xr-and-testing.md, ai-docs/research/2026-09-26-ecosystem-libraries.md, https://github.com/mrdoob/slop-newyork, https://github.com/takram-design-engineering/three-geospatial/tree/main/packages/atmosphere, https://www.reddit.com/r/proceduralgeneration/comments/1yhf9c0/trying_to_add_more_variance_to_my_planet_generator/]
related: [3d-tiles-renderer, globe-gl, deck-gl, renderer-choice, 3d-chart-in-docs]
template: html-importmap
---

<!-- harvestwright: mrdoob-slop-newyork https://github.com/mrdoob/slop-newyork tier - 2026-11-28 -->
<!-- harvestwright: 1yhf9c0 https://www.reddit.com/r/proceduralgeneration/comments/1yhf9c0/trying_to_add_more_variance_to_my_planet_generator/ tier - 2026-12-14 -->

# Maps and geospatial in 3D

## When

- Real-world 3D Tiles (photogrammetry, city models, terrain) need to render in a three.js scene: Google Photorealistic 3D Tiles, Cesium ion assets, or a custom tileset.
- A data globe (arcs, points, hexbins) is the deliverable, not a full custom 3D scene.
- 3D content must sit on top of a 2D web map (MapLibre, Mapbox) as a custom layer: a model on terrain, a model with a shadow, 3D tiles rendered inside the map's own camera.

## Stack

| need | first choice |
|---|---|
| 3D Tiles (Google, Cesium ion, custom) | `3d-tiles-renderer`, with `GoogleCloudAuthPlugin` or `CesiumIonAuthPlugin`, plus `GlobeControls` for globe-scale navigation |
| physically based sky and clouds over tiles | `@takram/three-atmosphere` and `@takram/three-clouds` (WebGL only) |
| a data globe (arcs, points, hexbins) | `globe.gl` (or `three-globe` directly inside your own scene) |
| 3D on a 2D map | MapLibre GL JS custom layers with three.js, or `maplibre-three-plugin` to bridge both |
| millions of map points, big data layers | `deck.gl` (not three.js; interleaves with MapLibre, awkward to mix with a three.js scene directly) |

- `WebGLRenderer` is the default: MapLibre custom layers share a WebGL context, `@takram/three-clouds` is WebGL only, and `3d-tiles-renderer`'s `ImageOverlayPlugin` errors on `WebGPURenderer` ("Material 'ShaderMaterial' is not compatible", an open issue). Consider `WebGPURenderer` only for a standalone globe with no MapLibre and no WebGL-only plugins, using `@takram/three-atmosphere`'s `/webgpu` entry.

## Build

- For a data globe inside a three.js page, start from `tw new globe <dir>` (verified 2026-12-21): a `latLonToVector3` helper, great-circle arcs, CSS2D city labels hidden on the far side, and a coastline drawn from an inline outline, so nothing downloads but three.js. It is not a map: for country polygons, tiles or terrain move to `globe.gl` or `3d-tiles-renderer`. For those, start from `tw new html-importmap <dir>` and add the library.
- ECEF or a local ENU (east-north-up) frame with a rebased origin around the camera; do not render directly in raw ECEF coordinates at planet scale, or float precision jitters visibly.
- When the origin moves with the camera, temporal effects (TRAA, motion blur) must see the camera's travel: shift the previous-frame camera matrix by the same offset you subtract from the world, or every rebase reads as full-frame motion and smears. Seen in a Unity planet renderer (2026-11 Reddit post, URP TAA); the three.js wiring is unverified.
- A logarithmic depth buffer, or reversed depth, at globe scale to avoid z-fighting between near and far geometry.
- Set a tile error target and an LRU cache size deliberately; tiles plus volumetric clouds can exceed mobile memory with defaults left untouched.
- Attribution overlays are required by Google's 3D Tiles terms; Google Map Tiles API needs a key, billing, and session tokens that expire and must be refreshed.

### Polygons and loops on a sphere

- An edge between two points on a globe is a great-circle arc, not a line of constant latitude. A territory, a drawn lasso or a capture loop on a planet must be tested with arcs, or points near the edges come out wrong: the arc from 10N 0E to 10N 40E bulges poleward to about 10.63N at 20E, so a latitude box calls 10.5N 20E inside when it is outside.
- Point in loop: project the loop and the point with the gnomonic projection onto the plane touching the sphere at the loop's centre (`p / dot(p, centre)`, then the two tangent axes). It sends every great circle to a straight line, so the usual flat crossing-number test is exact. It only works for a loop that fits in one hemisphere; split bigger ones.
- Where two arcs cross: the great circles through a-b and c-d meet at plus or minus `normalize(cross(cross(a, b), cross(c, d)))`; keep the sign that lies between both pairs of end points. Parallel normals mean the arcs share a circle.
- The `globe` template ships these as `sphereMath.mjs` (`pointInSphericalPolygon`, `arcIntersection`, `gnomonic`), plain arrays with no three.js, covered by a Node test.

### Skies for made-up planets

- `@takram/three-atmosphere` is Eric Bruneton's precomputed scattering. Its README (0.19.1, read 2026-12-14) says custom precomputed textures are possible but the implementation is effectively limited to Earth's atmosphere, and points at Hillaire's 2020 technique (EGSR, https://sebh.github.io/publications/egsr2020.pdf) for other planets. Its lookup tables are cheap enough to rebuild per planet.
- Its knobs are `AtmosphereParameters` (MIT): `rayleighScattering` per km (default 0.005802, 0.013558, 0.0331 for R, G, B), `rayleighDensity` with exponent scale -1/8 per km (an 8 km scale height), grey `mieScattering` 0.003996 and `mieExtinction` 0.00444 per km, `mieDensity` with scale -1/1.2 per km, `miePhaseFunctionG` 0.8, and an ozone absorption layer. Any atmosphere model takes the same physical inputs.
- What to vary per planet, from a practitioner's reply in a 2026-12 r/proceduralgeneration planet-generator thread (unmeasured): keep Rayleigh near Earth's values, and vary the haze instead of the sky's hue. That means Mie density, its per-channel colour, and each planet's scale height. Thick, warm Mie reads like Mars or Titan. A short scale height darkens the sky quickly as the camera climbs. Tinting the sky hue directly reads as cartoony.
- Scale height from a generator's planet data: H = R T / (M g), with R = 8.314 J/(mol K), T the surface temperature in K, M the mean molar mass in kg/mol and g in m/s^2. Earth (288 K, 0.029, 9.81) gives 8.4 km, Mars (210 K, 0.0433, 3.71) 10.9 km, and Venus (737 K, 0.0434, 8.87) 15.9 km. NASA's fact sheets list 8.5, 11.0 and 15.9 km. Scale the density exponents by Earth's H over the planet's H.
- Unverified in three.js: no page here renders a non-Earth parameter set yet. Run `tw check` and `tw shot` on one before promising a look.

### A city from OpenStreetMap

- Use one local metric world frame: metres on a flat plane, origin at a named crossing or landmark, axes turned to the street grid bearing (29 degrees for Manhattan), so streets line up with x and z and float32 stays precise.
- Building heights: `height` when tagged, else `building:levels` x 3.2 m, else a guess by building type. Cache the Overpass response and pack footprints into a compact binary; each generated file names its generator on its first line.
- OSM data is ODbL: credit it wherever city data ships. From mrdoob/slop-newyork (MIT code), 2026-11-28.

## Pitfalls

- Google Map Tiles API session tokens expire; a demo that "stops loading tiles after a while" usually means an expired or missing refresh, not a code bug.
- `3d-tiles-renderer`'s `ImageOverlayPlugin` is WebGPU-incompatible; test the exact plugin set in use rather than assuming the whole library's WebGPU story from its core tile loader.
- Mixing `deck.gl` (luma.gl) and a three.js scene in one GL context has no established best-practice pattern; do not promise a clean integration without testing it directly for the specific combination needed.
- Coordinate float jitter far from the origin shows up as visible vertex "swimming" during camera movement; rebase before shipping, do not patch it with a larger near/far range.

## Verify

- `tw check <page>` is `result: OK` with sane bounds; a camera far outside the expected bounds at planet scale is the first sign of a missing origin rebase.
- `tw shot <page> --size 960x540` for a framing check of the globe or tileset; look specifically for z-fighting or swimming vertices at the frame's edges.
- Confirm attribution overlays are present in a real screenshot when using Google or Cesium tiles; this is a terms-of-service requirement, not just a visual nicety.

## Notes

- 2026-12-14: skies for made-up planets, from a reply in the r/proceduralgeneration thread "Trying to add more variance to my planet generator" (post 1yhf9c0) and the takram atmosphere README and `AtmosphereParameters.ts` (MIT, read on GitHub). The scale-height formula was checked against NASA's planetary fact sheets. No render yet.
- 2026-11-18: polygons and loops on a sphere, idea from the robinduckett/boo-mas game (no licence; maths and code written fresh). `templates/globe/sphereMath.mjs` passes its Node test (inside, outside, the 10.5N edge case, far hemisphere, arc crossing and no crossing).

- 2026-09-26: written from the 2026-09-26 research (scenarios-xr-and-testing A4, ecosystem-libraries). WebGPU support in `3d-tiles-renderer`'s core loader, `globe.gl`'s `useWebGPU` exposure, and deck.gl/luma.gl's WebGPU status are all unverified and likely to change.
- 2026-09-26: the `globe` template was built and verified (tw check, --reduced-motion, lint, shot) on Windows 11, Chrome 153, RTX 5060 Ti.
