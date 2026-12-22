# Research: threewright-debug

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: failure modes of three.js pages, their console messages and fixes, browser and GPU quirks, debugging tools for agents. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- Most failures show up in text: module resolution errors, 404s, shader compile errors, lit materials with no light, untagged colour textures, cameras off the scene. tw check reports them with fix hints and pixel statistics (verified 2026-09-26).
- Headless machines often have no WebGPU adapter; WebGPURenderer falls back to WebGL 2 by itself; the WebGPU backend needs Chromium 143 or newer since r186 (texture view swizzle). Chrome 159 no longer falls back to software WebGL by itself; `tw` passes `--enable-unsafe-swiftshader`. Moving.
- Some changes print nothing. Since r188 ambient light reflects and ambient occlusion is weaker, so an upgraded page looks different with a clean console; shots of both releases show it (r187-r188 research). Settled.
- General browser MCPs (Chrome DevTools MCP, Playwright) do not see a three.js scene; three-aware ones are XR-only (IWSDK) or small (threejs-devtools-mcp, active again since 0.5.0 of 2026-10-14). Moving.

## Open questions

- A standard way to get GPU timing headless across WebGL and WebGPU. None found by 2026-12-21; the `GPUTimer` of r188 covers WebGPURenderer only.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- three.js issues created since the last check, `https://discourse.threejs.org/search.json?q=<terms>%20after:<last check>`, and new warning strings in the package source
- `WebGL black screen three.js <year>` for new failure modes

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: the installed three source (grep warn and error strings), three.js issues, the tools research note, the ai-skills research runtime string table. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Testing and subject: faults that leave no message, and causes for black captures
- Summary: an upgrade to r188 changes surfaces lit mostly by ambient light and lightens ambient occlusion without any text output, so the symptom table has a row for it. Black WebGPU screenshots have reported causes now: Chrome in Session 0 on Windows (services, SSH), and the DevTools capture on Linux with NVIDIA and Vulkan. Chrome 159 removed the software fallback for WebGL, so a page fails on a machine without a GPU unless the browser gets `--enable-unsafe-swiftshader`; Chrome's own notes for 159 were not reachable, five projects' reports agree. threejs-devtools-mcp is maintained again (0.5.0, 69 tools).
- Track: testing, subject, tooling
- Sources: ai-docs/research/2026-12-21-r187-r188.md, https://github.com/vercel-labs/agent-browser/issues/3047, https://github.com/aelefebv/lucida/issues/1098, https://github.com/linebender/vello/pull/2179, https://github.com/nsgo-dev/nsgo/issues/4214, https://github.com/DmitriyGolub/threejs-devtools-mcp
- Magnitude: 0.4 (one new symptom, two causes; no step changed)
- Applied: C-20261221-1

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: tools, runtime strings, failure modes. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: testing
- Sources: ai-docs/research/2026-09-26-mcp-and-ai-tools.md, ai-docs/research/2026-09-26-ai-skills-and-docs.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
