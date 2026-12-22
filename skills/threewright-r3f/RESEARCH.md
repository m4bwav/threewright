# Research: threewright-r3f

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: React Three Fiber, drei and the pmndrs ecosystem, their versions, WebGPU support and pitfalls. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- Stable line on 2026-12-21: @react-three/fiber 9.8.2 with drei 10.7.9 on React 19.3.1. R3F 10 is in beta (10.0.0-beta.1, 2026-12-05) and drei 11 in alpha; both accept React from 19.0 to below 19.4 and need three 0.185 or newer. Moving.
- WebGPU in v9 goes through an initialized WebGPURenderer from the async gl factory; @react-three/postprocessing is WebGL only. Settled for v9. In v10 the default Canvas uses WebGPURenderer, `/legacy` uses WebGLRenderer, `gl={...}` and `<Canvas shadows>` throw, and `state.clock` is gone.
- npm refuses @react-three/postprocessing beside three 0.188 until its `postprocessing` dependency is overridden to the project's three (tested 2026-12-21). Moving.
- @react-three/rapier 2.2.0 pins Rapier 0.19.2; drei 10 pulls three-stdlib, three-mesh-bvh 0.8 and stats-gl 2. Settled.
- Per-frame work belongs in useFrame on refs; drei Environment presets download HDRs at runtime. Settled.

## Open questions

- When R3F 10 becomes stable. In beta since 2026-12-05, no date given. (It lifted the React cap; R3F 9 keeps the deprecated THREE.Clock.)
- When `postprocessing` allows three 0.188, so that the npm override can go.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `@react-three/fiber releases`, `@react-three/drei releases`, `npm view <package> dist-tags peerDependencies`, https://github.com/pmndrs/react-three-fiber/discussions
- `react three fiber webgpu <year>`

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: pmndrs GitHub releases, r3f.docs.pmnd.rs, drei docs, the pmndrs docs MCP, the ecosystem research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Subject: R3F 10 in beta, npm conflict with three 0.188
- Summary: fiber 9.8.2 (2026-10-14) is the stable release; it still creates `THREE.Clock` and maps `shadows` to `PCFSoftShadowMap`. 10.0.0-beta.1 (2026-12-05) renders with WebGPURenderer and its WebGL 2 fallback by default, moves WebGLRenderer to `/legacy`, throws on `gl={...}` and `<Canvas shadows>`, removes `state.clock` and moves the TSL hooks to `@react-three/tsl`. The React 19.3 cap went in alpha.6 (2026-10-17). drei 11 (11.0.0-alpha.8) covers WebGPU in part: `Text` only under `/legacy`, `Splat` throws. Tested here: @react-three/postprocessing 3.2.2 beside three 0.188.0 fails with ERESOLVE, because postprocessing 6.39.6 wants three below 0.188.0; with `"overrides": { "postprocessing": { "three": "$three" } }` it installs with one copy of three. The r3f template builds and passes `tw check` on the new pins. EnzeD/r3f-skills has not moved since August.
- Track: subject, tooling, testing
- Sources: https://github.com/pmndrs/react-three-fiber/releases/tag/v10.0.0-beta.1, https://github.com/pmndrs/react-three-fiber/releases/tag/v10.0.0-alpha.6, https://r3f.docs.pmnd.rs/next/migration/breaking-changes, https://github.com/pmndrs/drei/issues/2926, npm metadata of the packages
- Magnitude: 0.45 (versions, the v10 advice and one install step changed)
- Applied: C-20261221-1

### R-20261011-1 · 2026-10-11 · Quiet: no R3F or drei release; v10 docs at /next
- Summary: no release since the last check. npm dist-tags: fiber 9.8.1 (alpha 10.0.0-alpha.5), drei 10.7.9 (alpha 11.0.0-alpha.7, which converts BlurPass to TSL and adds a WebGPU Inspector), react 19.3.0, rapier 2.2.0, test-renderer 9.1.1, postprocessing 3.2.0. Master has unreleased fixes (a frame request on remove with `frameloop="demand"`, pointer capture across instance reconstruction, intrinsic-element types limited to three constructors); the v10 docs moved under /next. Tooling: EnzeD/r3f-skills unchanged since 2026-08-31; openai/plugins `react-three-fiber-game` (about 32 installs, no versions or WebGPU guidance). Testing: nothing R3F-specific; the Linux headless WebGPU flag fix in threewright R-20261011-1 applies to WebGPU canvases here too. Practice: nothing new.
- Track: subject, tooling, testing, practice
- Sources: https://github.com/pmndrs/react-three-fiber/commits/master, https://registry.npmjs.org/-/package/@react-three/fiber/dist-tags, https://github.com/EnzeD/r3f-skills/commits/main
- Magnitude: 0.1
- Applied: none (RESEARCH.md only)

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: versions, peer ranges, WebGPU status of the pmndrs stack. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: tooling
- Sources: ai-docs/research/2026-09-26-ecosystem-libraries.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
