# Research: threewright-video

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: deterministic capture of three.js scenes, encoding settings and platform video specs, video tools for agents. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- Frame-exact capture needs virtual time: tw replaces performance.now, Date.now and requestAnimationFrame before page scripts, or calls the page's window.__tw.renderFrame(i, fps). Verified 2026-09-26: MP4 (H.264 yuv420p BT.709), WebM VP9, GIF, ProRes, canvas capture, frames directory, alpha in WebM and ProRes 4444.
- Motion must come from time, never per-frame constants; loops stop one step short of 360 degrees. Settled.
- Verification without watching: ffprobe fields, a tiled frame strip, blackdetect and freezedetect. Settled.
- Encoding: the video research note (colour tagging, GIF tools). Upload limits: kb `video-and-turntables`, section Budgets, read at the source on 2026-12-21. Moving.
- HyperFrames (Apache-2.0) renders HTML pages, three.js included, by seeking every frame, as `tw video` does. It fits clips that are mostly HTML; not run here. Moving.

## Open questions

- The best in-page encoder path (WebCodecs with a muxer) against CDP screenshots for speed. No comparison found by 2026-12-21.
- Colour transfer tagging that matches browsers across players. YouTube asks for BT.709 and says it converts an sRGB transfer.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `ffmpeg sRGB bt709 color_trc browser mismatch <year>`, `WebCodecs VideoEncoder muxer <year>`
- platform video specs: YouTube, X, LinkedIn, Instagram, TikTok, GitHub attachment limits
- https://github.com/remotion-dev/remotion/releases, `npm view hyperframes`

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: ffmpeg documentation, Chrome DevTools Protocol docs, platform help centres, the video research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261225-1 · 2026-12-25 · Tooling: two takes of one page were not the same
- Sources: tested here with a page that moves by CSS, `setInterval`, `performance.now()` and `Date.now()`; the Web Animations specification (https://drafts.csswg.org/web-animations-1/) for playback rate, pending animations and `finish()`.
- Summary: with 1.47.0, 0 of 30 frames were equal in two takes: the CSS box and the `setInterval` counter ran on real time. With the fix 30 of 30 frames and the MP4 are equal in three takes, and the CSS box is within a pixel of where its time puts it in all 30. Pages that move by frame callbacks or `renderFrame()` alone give the same files as before (templates `surface` and `video-turntable`).
- Method: a running animation gets playback rate 0 and is moved by hand, so the page can still pause it or change its rate.

### R-20261221-1 · 2026-12-21 · Subject and tooling: upload limits, HyperFrames
- Summary: Step 1 of the skill sent readers to a Budgets section that did not exist. It does now, with the limits of GitHub, YouTube, X and a Claude artifact read on their own pages; the H.264, yuv420p, faststart output of `tw video` fits all of them. LinkedIn, Instagram and TikTok are named without numbers, because those were seen only in search results. HyperFrames renders HTML to video by seeking frames in headless Chrome and encoding with FFmpeg; its `three` skill had 69,325 installs on skills.sh, more than any other skill named after three.js. ffmpeg 9.1 (2026-11-20) lists nothing on GIF palettes, HDR10 or BT.709 tags.
- Track: subject, tooling
- Sources: https://support.google.com/youtube/answer/1722171, https://docs.x.com/x-api/media/quickstart/best-practices, https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files, https://code.claude.com/docs/en/artifacts, https://github.com/heygen-com/hyperframes, https://raw.githubusercontent.com/FFmpeg/FFmpeg/release/9.1/Changelog
- Magnitude: 0.4 (a step pointed at a missing section; one tool added)
- Applied: C-20261221-1

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: capture techniques, frameworks, encoding, motion quality, verification, where to get ffmpeg. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/2026-09-26-video-and-games.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
