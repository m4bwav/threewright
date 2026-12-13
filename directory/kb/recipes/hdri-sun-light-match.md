---
title: HDRI sun light match
slug: hdri-sun-light-match
kind: recipe
summary: Find the sun in an equirect HDR (blur, argmax, seam-wrapping weighted centroid) and set a DirectionalLight or SunLight direction, colour and intensity from it; restore a clipped sun on LDR backdrops.
tags: [hdri, environment, sun, directional light, sunlight, webgpu, equirect, irradiance, golden hour, shadows, backdrop]
applies_to: ">=r163"
status: current
renderer: both
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/casa-ocaso]
related: [environment-lighting, hdr10-film-output]
---

<!-- harvestwright: casa-ocaso https://github.com/Leonxlnx/casa-ocaso tier A 2026-12-04 -->

# HDRI sun light match

## Goal

A scene lit by `scene.environment` from an HDR still needs a real DirectionalLight (WebGL) or sun light (WebGPU) for sharp shadows, and that light has to come from where the sun is in the photo, with its colour and strength. Placing it by eye is off by degrees and the shadows disagree with the backdrop. The brightest pixel is a bad guess: a single sea glint or chrome highlight outshines one pixel of sun, and on a 1024-wide panorama the sun disk is about one pixel wide.

Method after Leonxlnx/casa-ocaso tools/process_hdri.py (MIT), written fresh in `scripts/lib/hdri-sun.mjs`:

1. Luminance, Gaussian blur sigma 2 px (wraps in u), argmax. The blur kills single hot pixels; the sun's energy survives.
2. In a 17x17 window around the argmax that wraps across the u seam, take pixels above half the local raw peak and form the luminance- and solid-angle-weighted centroid of their direction vectors. Averaging vectors (not u) means a sun split across u = 0 / 1 is not torn in half; the source clamps there.
3. Disk colour: mean RGB within 0.3 deg (at least the nearest pixel).
4. Irradiance: sum of `(L - sky) * cos * dOmega` over a 1.5 deg cap, where `sky` is the per-channel median of a 2 to 3 deg ring around the sun. Without the subtraction the cap catches halo and sky (1.49 against an analytic 1.17 in the harvest test).

## Code

Node or the browser (the module is plain JS, no three import). Read the HDR as float RGB first (`HDRLoader` / `RGBELoader` give `texture.image.data`; convert half floats with `THREE.DataUtils.fromHalfFloat`, and flip rows if `flipY` was set so row 0 is the zenith).

```js
import * as THREE from 'three';
import { findSun, sunIrradiance } from './hdri-sun.mjs'; // copy of threewright scripts/lib/hdri-sun.mjs

export function matchSun(rgb, w, h, light, { distance = 50, target = new THREE.Vector3() } = {}) {
  const sun = findSun(rgb, w, h);                  // { dir, azimuth, elevation, color, peak }
  const irr = sunIrradiance(rgb, w, h, sun.dir);    // { rgb, lum, sky } in the HDR's linear units
  // Same mapping as three's equirect UVs, so dir is already in world space for an unrotated background.
  light.position.set(sun.dir[0], sun.dir[1], sun.dir[2]).multiplyScalar(distance).add(target);
  light.target.position.copy(target);
  const m = Math.max(...irr.rgb);
  light.color.setRGB(irr.rgb[0] / m, irr.rgb[1] / m, irr.rgb[2] / m, THREE.LinearSRGBColorSpace);
  light.intensity = m * Math.PI;                    // irradiance E to a light that gives E on a facing Lambert surface
  return { ...sun, irradiance: irr };
}
```

- If the background is rotated (`scene.backgroundRotation`, `environmentRotation`), apply the same rotation to `dir`.
- WebGPU: the same values feed a `DirectionalLight` under `WebGPURenderer`, or the TSL sky/sun nodes if the page drives a procedural sky to match the photo.
- The ratio of sun to sky is what matters: scale `intensity` and `environmentIntensity` by one exposure factor, never one alone.

Restoring a clipped sun on LDR backdrops: 8-bit backdrop faces (JPEG cube faces, a tone-mapped background) clip the sun to white, so the bloom and the light disagree. Keep the measured `color` and `irradiance` and, where the backdrop is clipped (`smoothstep(0.75, 0.95, max(r, g, b))`), add an analytic halo in the background shader: radiance as a function of the angle to `sun.dir`, sampled from a small float lookup (casa-ocaso uses 256 texels over 0 to 32 deg with a sqrt radial mapping) built from the HDR's ring means. Divide the backdrop by one white point (the 99.9th luminance percentile outside 12 deg of the sun, times about 1.15) so the restored disk and the light use the same scale.

## Verify

- `node --test tests/hdri-sun-light-match.test.mjs` prints `[hdrisun]` lines: on a synthetic 1024x512 equirect with a glint pixel, direction error under 0.1 deg at az 24 el 6.1 and on the seam (u 0.9985, el 40, held out), against tens of degrees for the brightest pixel; disk irradiance within 5 % of `PEAK * 2 pi sigma^2`.
- In the page: log `sun.azimuth`, `sun.elevation`; a shadow-casting pole on the ground should point away from the sun in the backdrop.

## Notes

- 2026-12-04: added from the casa-ocaso harvest. Measured: tuning 0.052 deg (brightest pixel 99.7 deg, glint), held-out seam 0.059 deg (brightest pixel 133.5 deg), irradiance within 1.1 %.
- Limit: the sun must span at least about one pixel. An independent check with a sun of sigma 0.1 deg on a 1024-wide map (0.35 deg pixels) locked onto a lone hot glint pixel (75.65 deg off), since after the 2-pixel blur the two look alike. Use a 2k or larger HDRI, or clear isolated single hot pixels first.
