---
title: HDR10 film output from a float render
slug: hdr10-film-output
kind: recipe
summary: Render scene-linear floats with SDR white at 1.0 (203 nits) and let tw video --hdr10 grade them to PQ BT.2020 and encode 10-bit HEVC with HDR10 metadata.
tags: [hdr, hdr10, pq, smpte 2084, bt.2020, 10-bit, hevc, x265, video, film, capture, float, halffloat, tone mapping]
applies_to: ">=r152"
status: current
renderer: webgl
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/room-at-dawn, https://www.itu.int/rec/R-REC-BT.2100, https://www.itu.int/pub/R-REP-BT.2408]
related: [capture-stills-and-video, film-timeline-director, subframe-motion-blur, bloom-webgl]
---

<!-- harvestwright: room-at-dawn https://github.com/Leonxlnx/room-at-dawn tier - 2026-12-04 -->

# HDR10 film output from a float render

## Goal

An 8-bit sRGB capture clips everything brighter than white: a sunrise through a window, a lamp, a sparkle. HDR10 keeps them. The page renders linear light into a float target and stops before the sRGB step; tw does the grade and the encode. Method after Leonxlnx/room-at-dawn (MIT), written fresh.

The grade in `scripts/lib/hdr.mjs`, in order:

- Value 1.0 is SDR reference white, 203 nits (ITU-R BT.2408). A value of 4.93 is 1000 nits.
- Linear BT.709 primaries go to BT.2020 by the BT.2087 matrix. Grey stays grey.
- SMPTE ST 2084 (PQ) turns absolute nits into a signal. 203 nits is PQ 0.581, 1000 nits is 0.752.
- tw writes BT.2020 Y'CbCr itself in 10-bit limited range and pipes yuv420p10le to libx265 with `hdr10=1`, `repeat-headers=1`, a mastering display (Display P3, 0.0001 to 1000 nits) and `max-cll` (default `1000,180`).

## Code

The page side. Render into a HalfFloat target with no output colour transform, read it back, return base64.

```js
import * as THREE from 'three';

const rt = new THREE.WebGLRenderTarget(1920, 1080, { type: THREE.HalfFloatType });
const halves = new Uint16Array(1920 * 1080 * 4);

window.__tw = window.__tw || {};
window.__tw.renderFrameHDR = (i, fps) => {
  setFilmTime(i / fps);                 // your timeline, as in film-timeline-director
  renderer.toneMapping = THREE.NoToneMapping; // or your own curve with peak / 203 as the top
  renderer.setRenderTarget(rt);
  renderer.render(scene, camera);
  renderer.readRenderTargetPixels(rt, 0, 0, 1920, 1080, halves);
  renderer.setRenderTarget(null);
  // WebGL reads rows bottom to top; tw wants top to bottom.
  const row = 1920 * 4, flipped = new Uint16Array(halves.length);
  for (let y = 0; y < 1080; y++) flipped.set(halves.subarray((1079 - y) * row, (1080 - y) * row), y * row);
  const b = new Uint8Array(flipped.buffer);
  let s = '';
  for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode.apply(null, b.subarray(k, k + 8192));
  return { width: 1920, height: 1080, format: 'float16', channels: 4, data: btoa(s) };
};
```

Then:

```sh
node scripts/tw.mjs video film.html --hdr10 --out clip_hdr.mp4 --seconds 10 --fps 30 --max-cll 1000,180
```

`--master-display` overrides the x265 mastering string. Output must be .mp4, .mov or .mkv.

## Verify

`tests/hdr10.test.mjs` (Node, ffmpeg with libx265; the last case also needs Chrome) on 2026-12-04, ffmpeg 9 gyan.dev build:

- ffprobe reads hevc, yuv420p10le, bt2020nc, smpte2084, bt2020, and first-frame side data `Mastering display metadata` and `Content light level metadata` (1000, 180).
- A flat patch at 1.0 (203 nits) decodes to 10-bit luma code 573. A held-out patch at 1000 nits decodes to 723.
- A page returning float32 through `renderFrameHDR` goes through `tw video --hdr10` to the same 573.

The three.js snippet above is not yet checked in a page: the readback, the flip and the frame time are unverified.

## Notes

- ffmpeg's swscale RGB to Y'CbCr read 2 codes high on the 203-nit patch (575), so tw does the matrix in Node.
- Do not tone map to 1.0 and then scale up: the page's curve should roll off toward the display peak in units of 203 nits (peak / 203), or highlights land flat.
- Bloom and motion blur belong before the grade, in linear light.
- An SDR twin from the same frames is not built yet; render the normal `tw video` pass for it.
- Readback is about 16 MB a frame at 1080p half float through base64, so long films are slow. Unmeasured beyond 64x64 test frames.
