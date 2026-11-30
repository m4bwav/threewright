---
title: Film timeline director
slug: film-timeline-director
kind: recipe
summary: A scripted cinematic in one page: a chapter table drives camera keys, cuts, colour look and audio stems from one film clock, so it plays, seeks and captures frame-exact.
tags: [cinematic, timeline, camera path, cutscene, shot list, film, audio sync, narration, capture]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-11-29
sources: [https://github.com/MengTo/a-long-expected-party, kb/recipes/capture-stills-and-video.md]
related: [capture-stills-and-video, video-and-turntables, animation-and-time, seeded-randomness]
template: html-importmap
---

<!-- harvestwright: mt-party https://github.com/MengTo/a-long-expected-party tier - 2026-11-29 -->

# Film timeline director

## Goal

Play a scripted short (an intro, a cutscene, a procedural film) where every shot is data, not code. One number, the film time `t`, decides the camera, the cut fades, the colour look and where each audio stem should be. Play, pause, seek and stepped capture then all agree, because nothing reads the wall clock. The pattern comes from a 136 s single-file three.js film (MengTo, MIT); the code below is written fresh.

## Code

```js
import * as THREE from 'three';

// One row per shot: time range, camera keys (position, target, fov), cut fade, handheld amount.
const SHOTS = [
  { start: 0, end: 6, cut: false, shake: 0.5,
    keys: [[[12, 6, 18], [0, 1, 0], 35], [[8, 4, 12], [0, 1, 0], 38]] },
  { start: 6, end: 12, cut: true, shake: 0.2,
    keys: [[[-6, 2, 6], [0, 1.5, 0], 40], [[-3, 1.8, 4], [0, 1.5, 0], 42], [[0, 1.6, 3], [0, 1.5, 0], 44]] },
];
const RUNTIME = SHOTS[SHOTS.length - 1].end;
for (const s of SHOTS) {
  s.pos = new THREE.CatmullRomCurve3(s.keys.map((k) => new THREE.Vector3(...k[0])));
  s.aim = new THREE.CatmullRomCurve3(s.keys.map((k) => new THREE.Vector3(...k[1])));
}
const smooth = (x) => x * x * (3 - 2 * x);
const shotAt = (t) => SHOTS.findLast((s) => t >= s.start) ?? SHOTS[0];
const aim = new THREE.Vector3();

// Everything below is a pure function of t: the same t gives the same frame.
function direct(camera, t, veilEl) {
  const s = shotAt(t);
  const u = THREE.MathUtils.clamp((t - s.start) / (s.end - s.start), 0, 1);
  // Mostly eased, with a linear share so the camera never fully stops mid-shot.
  const v = smooth(u) * 0.85 + u * 0.15;
  s.pos.getPoint(v, camera.position);
  s.aim.getPoint(v, aim);
  // Handheld from t, not performance.now(): stepped capture repeats it exactly.
  camera.position.x += Math.sin(t * 1.3) * Math.sin(t * 0.7 + 1) * 0.05 * s.shake;
  camera.position.y += Math.sin(t * 1.1 + 2) * 0.03 * s.shake;
  camera.lookAt(aim);
  const i = Math.min(Math.floor(v * (s.keys.length - 1)), s.keys.length - 2);
  const f = v * (s.keys.length - 1) - i;
  camera.fov = THREE.MathUtils.lerp(s.keys[i][2], s.keys[i + 1][2], f);
  camera.updateProjectionMatrix();
  // Cut: a short fade to black centred on the shot's start; fade in and out at the ends.
  let veil = 0;
  for (const c of SHOTS) if (c.cut) veil = Math.max(veil, 1 - Math.abs(t - c.start) / 0.6);
  veil = Math.max(veil, 1 - t / 0.8, (t - (RUNTIME - 1.5)) / 1.5);
  veilEl.style.opacity = THREE.MathUtils.clamp(veil, 0, 1).toFixed(3);
}

// Audio stems follow the film clock; nudge only past a tolerance so playback does not stutter.
function syncStem(el, local, playing) {
  if (!playing || local < 0 || local >= el.duration) { el.pause(); return; }
  if (Math.abs(el.currentTime - local) > 0.2) el.currentTime = local;
  if (el.paused) el.play().catch(() => {});
}

// Live: the film clock advances by frame time. Capture: tw calls renderFrame(i, fps).
const film = { t: 0, playing: true };
export function tick(dt, camera, veilEl, render) {
  if (film.playing) film.t = Math.min(RUNTIME, film.t + dt);
  direct(camera, film.t, veilEl);
  render();
}
export function installCapture(camera, veilEl, render) {
  // Extend __tw, never replace it: tw injects its own helpers there.
  Object.assign((window.__tw ??= {}), { duration: RUNTIME, fps: 30,
    renderFrame(i, fps) { film.t = i / fps; direct(camera, film.t, veilEl); render(); } });
}
export { film, syncStem, SHOTS, RUNTIME };
```

- Colour look: keep a second table `[{ t, exposure, fog, sun }]` and lerp the two rows around `t` with the same `smooth()`; apply it before `render()`.
- Narration: give each line a start time, let it run until the next line starts less a breath, and speed a long line up with pitch kept (`el.preservesPitch = true`, `playbackRate` capped near 1.4). Duck the music to about 60 % while a line plays. For the offline mix, cinewright's `cine.py voice fit` computes the same rates and the ffmpeg chain.
- Capture with `--audio page` needs `__tw.renderAudio`; stems played through `<audio>` elements are muxed afterwards with `--audio mix.wav`, not recorded live.

## Verify

- `tw check page.html --eval "(__tw.renderFrame(180,30), camera.position.toArray().map(n=>n.toFixed(3)).join())"` twice gives the same string (frame 180 is the same frame every run).
- `tw video page.html --out film.mp4 --fps 30` then the `capture-stills-and-video` Verify checks; blackdetect hits only at the cut times and the ends.
- Seek: setting `film.t` to a shot's start and rendering one frame shows that shot's first key, never the previous shot.

## Notes

- 2026-11-29: from harvest mt-party. The source drives handheld shake and grass from the wall clock, so its live playback and a stepped capture would differ; the recipe uses `t` for both. `Array.prototype.findLast` needs Chrome 97+.
