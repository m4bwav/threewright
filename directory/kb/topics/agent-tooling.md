---
title: Agent tooling for three.js
slug: agent-tooling
kind: topic
summary: What the general and three.js-specific MCP servers give an agent, why tw stays a plain CLI, and the text-first token budget rules for verifying a scene.
tags: [mcp, agent, devtools, token budget, screenshot, tw]
applies_to: any
status: current
renderer: both
last_verified: 2026-12-21
sources: [ai-docs/research/2026-09-26-mcp-and-ai-tools.md, ai-docs/research/2026-09-26-scenarios-xr-and-testing.md, https://github.com/mrdoob/Starter-Kit-Racing, https://github.com/mrdoob/slop-newyork]
related: [verification-ladder, testing, headless-and-ci]
---

<!-- harvestwright: mrdoob-starter-kit-racing https://github.com/mrdoob/Starter-Kit-Racing tier - 2026-11-28 -->
<!-- harvestwright: mrdoob-slop-newyork https://github.com/mrdoob/slop-newyork tier - 2026-11-28 -->

# Agent tooling for three.js

## Essentials

- General browser MCPs carry almost all real-world use: Chrome DevTools MCP (52.6k stars) and Playwright MCP (37.6k stars) dwarf every three.js-specific tool by adoption, but neither knows anything about a three.js scene, and Playwright's accessibility snapshot is empty for a `<canvas>` element, so canvas interaction needs coordinate clicks, not accessibility-tree targeting.
- Three.js-aware tools exist but are smaller and narrower: `threejs-devtools-mcp` (MIT, 69 tools, proxies a dev server on port 9222, reads `__THREE_DEVTOOLS__`; 0.5.0 of 2026-10-14 ended a pause of half a year) covers scene/object/material/shader/texture/animation/performance/memory inspection; Meta's IWSDK MCP runtime (55 tools) is the most complete agent tooling for any three.js-based stack found, but only works inside IWSDK apps specifically (ECS, ready-made hand/XR input emulation, a headless deterministic "agent" mode); the official three.js DevTools extension (now merged into the three.js repo itself, v1.19 in r188) is a human-facing browser panel with no agent interface at all. Google's `three-live` (Apache-2.0) is a sandbox with MCP tools for scenes an agent writes; the 2.0.1 package bundles its own three r187, although its README still says r171.
- The converging design principle across every serious tool is "files and text, not bytes": Chrome DevTools MCP's own design principles say "Reference over Value"; IWSDK 1.0 returns a `screenshotPath`, not inline image bytes; the Playwright team's own guidance is to prefer its CLI over its MCP server for coding agents, citing about 27k tokens for the CLI against about 114k for the same task through the MCP server (secondary sources; treat the exact multiplier as approximate but the direction as consistent across every tool surveyed). This is why `tw` stays a zero-dependency CLI that prints compact text and writes images to disk rather than returning bytes inline by default.
- Concrete numbers worth knowing when budgeting a verification loop (measured 2026-09-26): `tw check` on a starter template printed 767 bytes (about 190 tokens); `tw scene` printed 226 bytes; a full canvas screenshot through `threejs-devtools-mcp` at 1920x1080 costs 2,691 tokens inline, the same image `tw shot` would instead write to disk and report the path plus that same cost estimate, letting you decide whether to actually read it.
- Ideas worth reusing from the wider tool landscape even without adopting the tool itself: a `dispose_check` that compares `renderer.info.memory` counts against unique in-scene geometries and textures (see `memory-and-disposal`); a `perf_monitor` reporting frame-time p50/p95/p99 with spike detection, not just an average fps; a `scene_diff` that snapshots and diffs the graph across two points in time; a labeled multi-view contact sheet that groups duplicate objects (`Mesh x240 'bolt'`) instead of listing each one, the same idea `tw scene` and `tw sheet` already implement.
- The verification-ladder discipline (`verification-ladder`) generalizes across every tool in this space: text first (console errors, `renderer.info` counts, a scene-graph dump), then a small screenshot only for a genuinely visual question, then a pixel diff rather than a human "looks fine" judgment for anything that repeats.
- A short project steering file beats rules: a one-line purpose, a file-by-file map, and the magic numbers an agent would otherwise guess, each with the constant that holds it (cell size, scale, friction, orientation maps) and where the source data lives (mrdoob/Starter-Kit-Racing CLAUDE.md, 40 lines, 2026-11-28).
- For remixable projects, a PORTING-style fork map sorts files into keep as is, reads replaceable data, and specific to this project, with the generator, source and format of each data file; every generated file names its generator on line 1 (mrdoob/slop-newyork, 2026-11-28).
- Procedural audio is testable without ears: keep the DSP in a plain class and render it in Node with `tw audio <module.js> --export <Class> --set k=v` (rms, zero crossings, CPU per second of audio). See `procedural-game-audio`.

## Pitfalls

- Reaching for a general browser MCP (Playwright, Chrome DevTools) and trying to click into a canvas through its accessibility tree: the tree is empty for `<canvas>`, so interaction needs coordinate-based clicks or a page-side hook, not an accessibility-based selector.
- Choosing a three.js-specific MCP for its tool count without checking maintenance and the three release it is built on: `threejs-devtools-mcp` had no commit between 2026-04-07 and 2026-10-14, and `three-live` runs scenes on the three it bundles, not on yours. Look at the last release first, and read the three version in the package rather than in the README.
- Assuming IWSDK's MCP runtime works for a plain three.js page: it only operates inside apps built with IWSDK's own scaffolding, not an arbitrary three.js project.
- Reading every screenshot a tool offers inline instead of treating it as an artifact on disk: this is exactly the pattern that inflates a debugging session from tens of thousands to over a hundred thousand tokens, per the Playwright team's own comparison.
- Building a custom in-page devtools hook that duplicates `__THREE_DEVTOOLS__`: three.js already dispatches `register`/`observe` events through that global when it exists (confirmed in `Scene.js`, `WebGLRenderer.js`, `WebGPURenderer.js`, `AnimationMixer.js`, `Loader.js` in the r186 source), so a new tool should read that hook rather than reinvent scene observation.

## Verify

- `tw --help` (1,855 bytes, about 460 tokens) is read only when needed, not loaded up front, matching the "defer the schema" principle the general MCP clients use.
- `tw check <page>` is the default first call for "does this page work", printing renderer, console errors, failed requests and scene numbers in well under 1,000 tokens.
- Compare any new tool's reported cost against the numbers in this entry (per-call schema size, default screenshot size and cost) before adopting it into a verification loop, since the cost difference between tools in this space is large and easy to overlook.

## Notes

- 2026-09-26: written from the mcp-and-ai-tools research (sections 1, 4, 5), which measured MCP schema sizes, screenshot costs and tw's own output sizes directly on 2026-09-26.
- 2026-12-21: versions and activity of the three.js-specific tools checked on npm and GitHub. The token measurements above are still those of September.
