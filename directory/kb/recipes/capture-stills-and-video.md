---
title: Capture stills and video from a three.js page
slug: capture-stills-and-video
kind: recipe
summary: Get a PNG, a contact sheet, or a frame-exact MP4, WebM, GIF or ProRes from a page, headless and deterministic, and check the result without watching it.
tags: [screenshot, png, video, mp4, gif, turntable, ffmpeg, capture, headless, loop, audio, web-audio]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-12-25
sources: [https://threejs.org/manual/#en/tips, https://developer.mozilla.org/en-US/docs/Web/API/HTMLCanvasElement/toDataURL, ai-docs/research/2026-09-26-3d-dataviz-and-docs.md, scripts/lib/video.mjs, scripts/lib/inject.mjs, https://github.com/mrdoob/codevember-2026]
related: [verification-ladder]
template: html-importmap
---

<!-- harvestwright: mrdoob-codevember-2026 https://github.com/mrdoob/codevember-2026 tier - 2026-11-28 -->

# Capture stills and video from a three.js page

## Goal

A still or a video of a page, reproducible frame for frame on any machine, without a screen recorder and without guessing whether the output is right.

## Code

Stills from the command line (the page is served, loaded, settled, then captured by the browser, so `preserveDrawingBuffer` is not needed):

```sh
node scripts/tw.mjs shot page/ --out hero.png --size 1280x720 --dpr 2   # one image, prints its token cost
node scripts/tw.mjs sheet page/ --out sheet.png                          # current, front, right and top views
```

Stills from inside the page: render and read the canvas in the same task, because the drawing buffer is cleared after it is presented.

```js
function snapshot(renderer, scene, camera) {
  renderer.render(scene, camera);
  return renderer.domElement.toDataURL('image/png');
}
```

Video: time is virtual, so a 10 second clip at 60 fps is exactly 600 frames however slow the machine is.

```sh
node scripts/tw.mjs video page/ --out clip.mp4 --seconds 6 --fps 30 --size 1920x1080   # H.264, yuv420p, BT.709 tags, faststart
node scripts/tw.mjs video page/ --out loop.gif --seconds 3 --fps 15 --size 640x360     # palettegen and paletteuse
node scripts/tw.mjs video page/ --out clip.webm --alpha --seconds 4                     # VP9 with an alpha channel
node scripts/tw.mjs video page/ --out clip.mov --alpha                                  # ProRes 4444 with alpha, for editors
```

Transparent output needs a transparent page: `new THREE.WebGLRenderer({ alpha: true })`, `renderer.setClearColor(0x000000, 0)`, no `scene.background` and no CSS background on `html`, `body` or the canvas. With `--alpha`, tw also stops Chrome from painting its white page background behind the canvas. `tw shot --alpha` does the same for a PNG.

Drive animation from time, never from a per-frame increment, so the virtual clock controls it:

```js
import * as THREE from 'three';

const timer = new THREE.Timer();
renderer.setAnimationLoop((time) => {
  timer.update(time);
  mesh.rotation.y = timer.getElapsed() * 0.5;
  renderer.render(scene, camera);
});
```

For full control (a seamless turntable, a scripted camera path), define the frame yourself; tw calls it once per frame instead of advancing the clock. The last frame of a loop stops one step short of 360 degrees:

```js
const tw = (window.__tw ??= {});
tw.duration = 4;
tw.fps = 30;
tw.renderFrame = (i, fps) => {
  const turns = i / (tw.duration * fps);
  pivot.rotation.y = turns * Math.PI * 2;
  renderer.render(scene, camera);
};
```

### Audio from the page

A page that makes its own sound with Web Audio gets a track rendered offline over the same timeline as the frames, then muxed. Live recording drifts and drops; offline rendering does not.

```sh
node scripts/tw.mjs video page/ --out clip.mp4 --seconds 8 --fps 30 --audio page   # AAC, cut to the shorter stream
```

The page side: after the frames, tw calls `window.__tw.renderAudio(seconds, sampleRate)`. Build the same graph in an `OfflineAudioContext`, render, and return a 16-bit PCM WAV as base64:

```js
tw.renderAudio = async (seconds, sampleRate) => {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * sampleRate), sampleRate);
  buildSoundtrack(ctx, ctx.destination, sceneTimeline);   // the same function the live page uses
  return wavBase64(await ctx.startRendering());            // RIFF header + Int16 samples, btoa
};
```

Rules:

- One time function for picture and sound. Schedule notes, chord changes and hits at scene times (`osc.start(t)`, `param.setValueAtTime(v, t)`), the same times `renderFrame` uses, never from `AudioContext.currentTime` on a live page.
- Loop lock: choose every period (camera tour, swings, rotations, the chord cycle) so that all of them repeat within the clip, that is the clip length is a common multiple of the periods. Otherwise the picture loops and the sound jumps.
- The WAV comes back through the DevTools protocol as base64; a minute of 48 kHz stereo is about 15 MB, fine. For long clips render mono or at 44.1 kHz.
- tw checks the RIFF/WAVE header and fails with a clear message when the page has no `renderAudio`. `--keep-wav` keeps the WAV next to the output.
- Verify: `ffprobe -v error -show_entries stream=codec_type,duration -of compact clip.mp4` shows one audio stream as long as the video.

## What the stepped clock reaches

`tw video` moves all of these by exactly one frame per frame, so two takes of a page are the same files (since 1.48.0; before, only the first line):

- `requestAnimationFrame`, `setAnimationLoop`, `performance.now()` and `Date.now()`
- `new Date()`, `setTimeout` and `setInterval`
- CSS animations and transitions, and `element.animate()`

A page's time starts with its first frame: timers and CSS animations wait while it loads, except `setTimeout(f, 0)`. An intro fade is therefore in the film from its start. If a page needs its own timer before it is ready, make `window.__tw.ready` wait for it and timers run while tw waits. They also run, for up to a second, when three.js is loaded and no canvas is there yet. With `renderFrame()` or `advanceTime()` the page owns its time, and timers and CSS follow the frame.

Not reached: `<video>` and `<audio>` elements, SVG `<animate>`, workers, pages in an iframe, and `Math.random()` without a seed. The calendar date still is the real one.

## Verify

- `tw video` prints the frame count, the fps, the size and the driver (`virtual clock` or `page renderFrame()`); a wrong frame count means the duration or fps flags are wrong.
- Check the file without watching it (ffprobe and ffmpeg):

```sh
ffprobe -v error -show_entries stream=codec_name,pix_fmt,nb_frames,r_frame_rate,color_transfer -of compact clip.mp4
ffmpeg -v error -i clip.mp4 -vf "select='not(mod(n\,15))',scale=320:-1,tile=4x1" -frames:v 1 strip.png
ffmpeg -hide_banner -i clip.mp4 -vf "blackdetect=d=0.1:pix_th=0.05,freezedetect=n=0.001:d=0.5" -f null - 2>&1 | grep -E "black_|freeze_"
```

- Look at `strip.png` (one small image) to confirm motion; no `black_` or `freeze_` lines means no black stretches and no stalls.
- For a page with `renderFrame`, check that a frame does not depend on the ones before it, with the seconds and fps of the clip:

```sh
node scripts/tw.mjs purity page/ --seconds 4 --fps 30 --out differ/   # play order against sample frames out of order on a fresh page
```

  It fails with the frames that differ and writes them, with a difference picture, to `--out`. Then a value is carried over from the last call (smoothing, a trail, `+=` per frame, a flag set once and never cleared): work it out from `i / fps`, or simulate once at a fixed step and read the stored result by time. If the page does not repeat itself in play order either, it says so: seed `Math.random`, or wait for late assets in `__tw.ready`. Only the sampled frames are judged (`--samples` takes more), and one step of 255 passes, since a GPU rounds that much differently from run to run (`--tol`). One wrong FAIL is known: an animation that an `animationend` or `finish` event starts, because the event comes again when time goes back. Start it with a `delay` or from the `finished` promise.
- For stills, `tw shot` reports the pixel size and the image token cost; the default sheet is 960x540 and costs 700 tokens.
- Alpha: decode one frame and read a corner pixel; `0 0 0 0` means transparent (`ffmpeg -v error -c:v libvpx-vp9 -i clip.webm -frames:v 1 f.png`, then `ffmpeg -v error -i f.png -vf "crop=1:1:0:0,format=rgba" -f rawvideo - | od -An -tu1`).

## Notes

- 2026-09-26: written from the tw video, shot and sheet runs on templates/html-importmap and templates/html-webgpu (MP4, WebM, GIF, MOV, canvas capture, frames directory all verified with a static ffmpeg build; alpha verified in WebM VP9 and ProRes 4444 after tw learned to clear Chrome's page background); the in-page toDataURL rule is from the three.js manual Tips page. Capture of the WebGPU backend itself (not the WebGL 2 fallback) is unverified.
- 2026-09-26: tw video --capture canvas used to record blank frames on render-on-demand pages (nothing drawn since the last present). tw now replays the last frame's screen passes when a step drew nothing; checked on templates/surface and globe. The default page capture still includes HTML overlays such as CSS2D labels; canvas capture does not.
- 2026-09-26: tw video also steps a page through window.advanceTime(ms), the game-testing convention, when the page defines it and has no __tw.renderFrame (tests/fixtures/pages/advance-time).
- 2026-11-28: `--audio page` added after mrdoob's codevember-2026 day 18 (MIT), which renders its soundscape offline along the capture path and muxes it; written fresh. Checked by tests/fixtures/pages/page-audio (440 Hz sine, MP4: one AAC stream, 2.000 s against 2.000 s video) and a held-out chirp page in WebM (Opus, 3.001 s against 3.000 s).
