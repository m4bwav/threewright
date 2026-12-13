---
title: Sub-frame motion blur for offline renders
slug: subframe-motion-blur
kind: recipe
summary: Offline motion blur by averaging several sub-frame renders centred on each frame, clamped inside the shot so blur never crosses a cut, with the sample count set from on-screen speed.
tags: [motion blur, temporal stability, soft shadows, jitter, shutter, sub-frame, accumulation, offline render, video, film, capture, whip pan, cut]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/issen, https://github.com/Leonxlnx/golden-temple]
related: [film-timeline-director, capture-stills-and-video, multiplane-paper-diorama, bloom-webgl]
---

<!-- harvestwright: issen https://github.com/Leonxlnx/issen tier - 2026-12-04 -->
<!-- harvestwright: golden-temple https://github.com/Leonxlnx/golden-temple tier - 2026-12-04 -->

# Sub-frame motion blur for offline renders

## Goal

Give a stepped capture (a film, a trailer, a turntable rendered frame by frame) real camera motion blur. The page is a pure function of film time `t` (see `film-timeline-director`), so a frame can be rendered several times at times inside the shutter and averaged in linear HDR before bloom and tone mapping. Method after Leonxlnx/issen (MIT), written fresh.

Three traps this removes:

- Shutter opening at the frame start (`t + i/n * shutter/fps`) shifts every moving thing by half the blur length, so the blurred frame lags its own sharp still. Centre the samples on the frame time.
- Samples that fall past a cut average two shots into one ghost frame. Clamp every sample time into the shot that holds the frame centre.
- A fixed sample count leaves a comb of separate copies on a whip pan and wastes renders on a static shot. Set the count from the on-screen speed so copies sit at most `maxGapPx` apart, with a cap; an impact frame or a deliberate hard hold uses 1.

## Code

Pure: numbers in, numbers out, no `three` import. `shots` is the shot table, `[{ start, end }]` in seconds, sorted.

```js
// Shot that holds time t (the last one past the end, the first one before the start).
export function shotAt(shots, t) {
  if (!shots || !shots.length) return null;
  for (const s of shots) if (t >= s.start && t < s.end) return s;
  return t < shots[0].start ? shots[0] : shots[shots.length - 1];
}

// Sample times for output frame `frame`: n points centred on frame/fps, spread over
// `shutter` of a frame (0.5 = a 180 degree shutter), clamped inside the frame's own shot.
export function shutterTimes(frame, { fps, samples = 1, shutter = 0.5, shots = null, eps = 1e-4 }) {
  const tc = frame / fps;
  const n = Math.max(1, Math.floor(samples));
  if (n === 1) return [tc];
  const s = shotAt(shots, tc);
  const lo = s ? s.start : -Infinity, hi = s ? s.end - eps : Infinity;
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = tc + ((i + 0.5) / n - 0.5) * shutter / fps;
    out.push(Math.min(hi, Math.max(lo, t)));
  }
  return out;
}

// Samples so neighbouring copies of a point moving speedPx pixels per frame sit at most
// maxGapPx apart. 0 speed gives 1; the cap bounds the render cost of a whip pan.
export function samplesFor(speedPx, { shutter = 0.5, maxGapPx = 1, min = 1, max = 32 } = {}) {
  const want = Math.ceil(Math.abs(speedPx) * shutter / maxGapPx);
  return Math.min(max, Math.max(min, want || 1));
}

// On-screen speed in pixels per frame of a projected point px(t) -> [x, y], by central difference.
export function speedPxPerFrame(px, t, fps) {
  const h = 0.5 / fps;
  const a = px(t - h), b = px(t + h);
  return Math.hypot(b[0] - a[0], b[1] - a[1]);
}

// Equal weights: each sample adds 1/n of its linear colour to the accumulator.
export const sampleWeight = (n) => 1 / Math.max(1, Math.floor(n));
```

Wire it into a three.js page. Render every sample into a half-float target with tone mapping off, add it into an accumulator with weight `1/n`, and run bloom, tone mapping and grain once on the average (blooming each sample first brightens fast highlights unevenly). Draw UI and captions once, from the middle sample:

```js
import * as THREE from 'three';
import { shutterTimes, samplesFor, speedPxPerFrame, sampleWeight } from './subframe.mjs';

const opts = { type: THREE.HalfFloatType, depthBuffer: true };
const sampleRT = new THREE.WebGLRenderTarget(W, H, opts);
const accumRT = new THREE.WebGLRenderTarget(W, H, { ...opts, depthBuffer: false });
const addMat = new THREE.MeshBasicMaterial({ map: sampleRT.texture, blending: THREE.AdditiveBlending,
  transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), addMat);
const quadScene = new THREE.Scene().add(quad), quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

window.__tw.renderFrame = (frame, fps) => {
  const tc = frame / fps;
  // The fastest tracked point decides the count; a shot may override it (hard holds = 1).
  const n = film.samplesAt?.(tc) ?? samplesFor(speedPxPerFrame(film.trackedPx, tc, fps));
  const times = shutterTimes(frame, { fps, samples: n, shutter: 0.5, shots: film.shots });
  renderer.setRenderTarget(accumRT); renderer.setClearColor(0x000000, 0); renderer.clear();
  addMat.opacity = sampleWeight(times.length);
  for (const t of times) {
    film.update(t);                      // camera, characters, FX: all from t
    renderer.setRenderTarget(sampleRT); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(accumRT); renderer.autoClear = false;
    renderer.render(quadScene, quadCam); renderer.autoClear = true;
  }
  film.update(tc);                        // UI and post read the frame centre
  post.render(accumRT.texture);           // bloom + tone map + grade, once
};
```

## Stable sampling patterns

Every per-sample random choice (the anti-aliasing offset, the shutter moment, the sun direction for soft shadows, the SSAO kernel rotation) must depend only on the sample index `k` and the count `n`, never on the frame number. Then a still part of the picture gets the same samples every frame and its leftover noise is frozen in place instead of crawling. Seed by frame and the average is a fresh noise draw each frame, which reads as shimmer on soft shadow edges and AO. Method after Leonxlnx/golden-temple (MIT), written fresh.

```js
// Per-sample pattern from k and n only. sun: offset in a unit disc (scale by the sun's angular
// radius); aa: sub-pixel offset in [-0.5, 0.5); shutter: moment in [-0.5, 0.5) of the shutter.
const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));
export function stableJitter(k, n) {
  const r = Math.sqrt((k + 0.5) / n), a = GOLDEN_ANGLE * k + 0.7;
  // A fixed permutation decorrelates the shutter moment from the AA offset (7 when n is a multiple of 5).
  const p = (k * (n % 5 === 0 ? 7 : 5) + 1) % n;
  return {
    sun: [r * Math.cos(a), r * Math.sin(a)],
    aa: [((k * 0.618034 + 0.5) % 1) - 0.5, ((k * 0.754878 + 0.5) % 1) - 0.5],
    shutter: (p + 0.5) / n - 0.5,
  };
}
```

In the page: offset the projection by `aa` (`camera.setViewOffset` or a jittered projection matrix), rotate the sun's direction by `sun` times its angular radius and re-render the shadow map per sample, and seed SSAO with `k`. A soft shadow then comes from the averaged sun jitter, so set the shadow filter to plain PCF without three.js's screen-space tap rotation, which crawls under a moving camera (unverified in a page). The `shutter` value replaces the evenly spaced `shutterTimes` only when the AA and shutter patterns line up into visible stripes; this is not measured here.

## Verify

`node --test tests/subframe-recipe.test.mjs` runs the first fence in Node on a scripted point that pans, whips and cuts, against two baselines with 4 samples: shutter opening at the frame start, and centred but not clamped to the shot. Tuning, 60 fps, 180 degree shutter, three shots over 5 s: the open shutter lags the sharp frame by up to 14.06 px; the unclamped one puts 4 samples in the wrong shot; both leave copies up to 9.37 px apart. The recipe: 0 samples across a cut, lag 1.1e-13 px (float noise), copies at most 1.11 px apart outside frames at the 32 cap, for 1492 renders against 1200. Held out, 24 fps, 270 degree shutter, four shots and a faster whip: unclamped leaks 6 samples, the recipe 0; open-shutter lag 3.79 px against 2.3e-13 px; 1025 renders against 576. The three.js wiring snippet is not yet checked in a page with `tw video`. `tests/subframe-stable.test.mjs` runs the `stableJitter` fence on a 1D soft shadow edge (penumbra from the sun offset) and scores flicker as the mean absolute second temporal difference in 0-255 luma, against the same scene seeded by frame. Tuning, 8 samples, 200 px, 60 frames: a still edge 0 against 5.15, an edge moving 0.5 px per frame 1.28 against 5.03 (512 samples give 0.10). Held out, 320 px, 90 frames, penumbra 12 px: 4 samples at 0.7 px per frame 1.12 against 6.55, 16 samples at 1.3 px per frame 1.17 against 3.22.

## Notes

- `film.update(t)` must be pure in `t`: particles, cloth and shake that integrate per call give a different picture per sample. Re-run a simulation from a cached state at the shot start, or step it once per output frame and blur only camera and rigid motion.
- Clamping squeezes the samples of the first and last frame of a shot together, so those frames are a little sharper; that is the right look at a cut.
- Animation that should read as stepped (anime FX on 2s or 3s, impact frames) quantises its own time, for example `Math.floor(t * 12) / 12`, so sub-samples land on the same drawing and blur only the camera.
- Cost is the sum of samples. Prefer a per-shot override (`samplesAt`) for whip pans over a high global count; static dialogue shots need 1 or 2.
- A screen-space velocity blur is cheaper in a live game; this recipe is for offline renders where exact frames matter more than speed.
