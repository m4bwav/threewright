---
name: threewright-video
description: "Make videos, GIFs and stills from three.js scenes: product turntables, explainer and data animations, social clips in 16:9, 1:1 or 9:16, README GIFs, transparent overlays, image sequences; frame-exact and headless with tw video and ffmpeg, then checked without watching (frame count, colour tags, black or frozen frames, a frame strip). Use whenever the user asks to record, render, export or capture a three.js scene or page as MP4, WebM, GIF, MOV or PNG frames, make a turntable or a seamless loop, or 'turn this scene into a video'; also 'refresh threewright-video'. Not for editing existing footage and not for live screen recording of a desktop app."
---

<!-- harvestwright: mrdoob-codevember-2026 https://github.com/mrdoob/codevember-2026 tier - 2026-11-28 -->

# threewright-video

Outcome: a video file (or GIF, or frames) rendered frame by frame from the scene, with the right size, length, codec and colour tags for where it will be posted, proven by ffprobe numbers and one frame strip, never by a claim.

Plugin root: two levels above this file. `TW` = `node "<plugin root>/scripts/tw.mjs"` (needs ffmpeg on PATH or `TW_FFMPEG`; `TW doctor` says). Knowledge: `TW kb show <slug> --section <name>`.

## Step 0: freshness (every use, one read)

Read `evergreen.json` next to this file. If `verify_at_use` is true, re-check the due `volatile_claims` before relying on them. If `contradiction` is set or today is on or after `next_due`, tell the user in one line, do the task with the current content, then run the refresh (`evergreen-refresh`) in the same session. If `tests.failing` is non-empty, say so in one line and run `evergreen-tune` after the task. Never block the task on a refresh unless the task depends on the stale claim.

## Step 1: plan the output

Settle before rendering: destination (README, social, editor, web embed), aspect and size, duration, fps, loop or not, alpha or not, audio or not. `TW kb show video-and-turntables --section Budgets` has platform sizes and limits. Defaults: 1920x1080 at 30 fps H.264 for general use; 1080x1920 for vertical social; GIF 640 px wide, 15 fps, 3 to 6 s, under 5 MB for READMEs; WebM VP9 or ProRes 4444 with `--alpha` for overlays.

## Step 2: make the page capturable

- Motion must come from time, never from a per-frame constant; tw replaces the page clock, so `THREE.Timer`, `setAnimationLoop`, timers and CSS animations (captions, HTML overlays) are captured exactly and every take is the same. What it does not reach: `TW kb show capture-stills-and-video --section "What the stepped clock reaches"`.
- For exact control (turntables, camera paths, loops), define `window.__tw.renderFrame(i, fps)`, `__tw.duration` and `__tw.fps` (a game that already has `window.advanceTime(ms)` is stepped through it instead); a loop ends one step short of 360 degrees. Start from `TW new video-turntable <dir>` when it fits.
- A film or cutscene with several shots: one shot table drives camera, cuts, look and stems from the film time (`TW kb show film-timeline-director --section Code`). Handheld shake and wind read that time too, never `performance.now()`.
- Water, debris or cloth remembers its past, so a film cannot ask it for any frame: simulate once at a fixed step, store key frames, read them by time (`bakeSheet` in `TW kb show body-pushed-water --section Code`, water pushed by a hull or a creature).
- A layered paper-cut or storybook look: flat layers at several depths, each sized by its distance so the rest frame matches the layout (`TW kb show multiplane-paper-diorama --section Code`).
- Pop-up cards that fold up from the page: a two-regime hinge spring (soft rise, then a stiff quiver latched at upright) gives about 12 % overshoot with a short shiver; one linear spring cannot (`TW kb show popup-hinge-spring --section Code`).
- Wheels, fans, gears and propellers: with n equal spokes turning r times a second, a frame shows `n * r / fps` of a step. Keep it under a half, or the wheel stands still or turns backwards on screen: 12 spokes stay under 1.25 turns a second at 30 fps, and under 0.6 in a 15 fps GIF. Faster than that, blur it (next point), or give one spoke a mark.
- Camera motion blur in a stepped render: average several sub-frame renders centred on the frame time, clamped inside the shot so no blur crosses a cut, with the count set from on-screen speed (`TW kb show subframe-motion-blur --section Code`). Seed every per-sample jitter (AA, sun, shutter, SSAO) by the sample index only, never the frame, or soft shadows and AO shimmer (`--section "Stable sampling patterns"`).
- A painterly look for a film: an anisotropic Kuwahara pass on linear HDR before bloom and tone mapping flattens grain into brush masses and keeps edges and thin strokes (`TW kb show anisotropic-kuwahara-paint --section Code`).
- Instruments played to a score (piano keys, dampers, pedal): the key starts moving a velocity-dependent time before note-on so it bottoms when the note sounds, and dampers stay up under the sustain pedal (`TW kb show score-synced-piano-keys --section Code`).
- HDR10 output (highlights brighter than white): render scene-linear into a float target, 1.0 = 203 nits, return it from `window.__tw.renderFrameHDR(i, fps)` and run `tw video --hdr10` (`TW kb show hdr10-film-output --section Code`).
- Expose `window.__tw.ready` when assets load asynchronously. Avoid temporal effects that ghost in stepped capture (TAA) unless the page steps them itself.
- Sound the page makes itself (Web Audio): define `window.__tw.renderAudio(seconds, sampleRate)`. It rebuilds the audio graph in an `OfflineAudioContext(channels, seconds * sampleRate, sampleRate)`, renders it, and returns a WAV file as base64 (a `data:` prefix is fine). Never record live audio; offline rendering is exact and cannot drift from the frames.
- Drive the music from the same time function as `renderFrame` (chord changes, hits, swells scheduled at scene times), and pick motion and music periods that all repeat within the clip, so a loop loops in sound too.
- Alpha needs `alpha: true`, a transparent clear colour, no `scene.background` and no CSS background.

## Step 3: capture

`TW video <page> --out clip.mp4 --seconds 6 --fps 30 --size 1920x1080` (add `--alpha` for WebM or MOV with transparency, `--capture canvas` to read the canvas instead of the page, `--frames-dir d` for PNG frames). Add `--audio page` to mux the page's `renderAudio` track (AAC in MP4, Opus in WebM, PCM in MOV, cut to the shorter stream; `--sample-rate 48000`, `--keep-wav` keeps the WAV); a page without the hook fails with a clear error. `--audio file.wav` muxes a file instead. Check: `ffprobe -show_entries stream=codec_type,duration` lists one audio stream as long as the video. The recipe with every variant: `TW kb show capture-stills-and-video --section Code`.

## Step 4: verify without watching

Run the three checks in `capture-stills-and-video` `## Verify`: ffprobe (codec, pix_fmt, frame count, fps, colour transfer), a four-frame strip image looked at once, and blackdetect plus freezedetect with no hits. Check the file size against the destination limit. A loop: render with `--frames-dir d` and run `TW loopseam d`; it compares the wrap step (last frame back to the first) with the median step and fails JUMP (the loop does not return to its start) or DUPLICATE (the last frame repeats the first, so playback holds a frame). Any clip rendered with `--frames-dir d`: run `TW pops d`; it fails POP on a frame unlike both neighbours (a texture not ready, a frame from the wrong time) that blackdetect, freezedetect and a brightness check miss; `--skip a-b` for planned flashes. A page with `renderFrame`: run `TW purity <page> --seconds S --fps F` with the numbers of the clip; it renders sample frames again out of order on a fresh page and fails on a frame that depends on the ones before it (a smoothed value, a trail, a buffer one frame late), which `pops` passes. Such a page is right in play order only: mend it or bake the motion, unless the clip is always rendered from frame 0 in one go. Two or more things move: run `TW clearance <page> --body <name> ... --seconds S` on the page; it measures every pair, and each body against the rest of the scene, and fails on an overlap with its time and place. Allow a pair only after looking at it, and give it the frame rate of the fastest move.

## Step 5: report

One to three lines: file path, codec, size in pixels and MB, duration and frame count, the driver (`virtual clock`, `page renderFrame()` or `page advanceTime()`), and the check results.

## While working: capture learnings

If the user corrects you, the same error happens twice, a workaround is found (an ffmpeg flag, a platform limit), or an environment fact is discovered (which ffmpeg build has which encoders), write it to `LEARNINGS.md` now (check existing entries first). If a learning proves a claim above or in the knowledge base wrong, fix it, log it in `CHANGELOG.md`, and set `contradiction` in `evergreen.json`.

## Maintenance

This skill is evergreen (topic: deterministic capture of three.js scenes, encoding settings and platform video specs, video tools for agents; tier, interval and next due date are in `evergreen.json`). Files: `evergreen.json` (state), [RESEARCH.md](RESEARCH.md), [CHANGELOG.md](CHANGELOG.md), [LEARNINGS.md](LEARNINGS.md), [TESTS.md](TESTS.md) and `evals/evals.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json). Refresh with `evergreen-refresh`; test with `evergreen-test`; fix a failure with `evergreen-tune`; audit with `evergreen-audit`.
