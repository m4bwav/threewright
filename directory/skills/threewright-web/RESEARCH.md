# Research: threewright-web

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: three.js on websites: product viewers, scroll storytelling, web performance and accessibility for WebGL, the libraries used for them. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- Scroll storytelling: one fixed canvas, GSAP 3.15 ScrollTrigger (free for all uses) with Lenis 1.3, one animation loop driven by GSAP's ticker, a poster image for the first paint, reduced motion shows the final state. Settled.
- Product viewers: <model-viewer> 4.4.0 when no custom UI is needed (AR included); three.js with KHR_materials_variants, environment lighting and AgX or Neutral tone mapping otherwise. Settled.
- Budgets for phones: about 100 draw calls, under 100k vertices, DPR at most 2, textures at most 2048 px, a hero model of a few MB with meshopt or Draco plus KTX2 (scenarios research, A1 and A2). Moving slowly.
- WebGLRenderer is the default for web pages in 2026: WebGPU works in full for about 87 percent of users and in part for 3 percent (caniuse data of 2026-12-17), and older iOS lacks it. Moving.
- View transitions between two pages of a site are Baseline since 2026-12-08 (Chrome and Edge 126, Safari 18.2, Firefox 162). Settled.

## Open questions

- Whether the HTML `<model>` element of Safari 27 (iOS, iPadOS, macOS) shows GLB files as well as USDZ. If it does, iPhone pages get a 3D view without a library.
- When GSAP 4 leaves beta (4.0.0-beta.6 on 2026-12-11) and what its three.js plugin changes.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `gsap scrolltrigger lenis three.js <year>`, `npm view gsap dist-tags`, https://gsap.com/community/forums/
- `model-viewer releases`, https://github.com/google/model-viewer/discussions
- `WebGL landing page performance LCP <year>`

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: GSAP and Lenis docs, model-viewer releases, Codrops tutorials, web.dev performance guides, the scenarios research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Subject: view transitions everywhere, library versions
- Summary: transitions between two pages of a site work in every current browser since Firefox 162 (Baseline newly available since 2026-12-08), so the "Safari gap" warning is gone. model-viewer 4.4.0 opens Quick Look in third-party iOS browsers without `ios-src`; its three stays at ^0.183.0. gsap 3.15.1 fixes `ease` inside a stagger; 4.0 is a beta without an announcement. lenis 1.3.32 turns smoothing off for reduced motion and can smooth keyboard scrolling. Safari 27 ships the HTML `<model>` element; whether it shows GLB is not confirmed. The product-viewer and scroll-hero templates pass on r188 with these versions. caniuse: WebGPU 86.74 percent full, WebGL 2 97.26 percent.
- Track: subject
- Sources: https://web-platform-dx.github.io/web-features-explorer/features/cross-document-view-transitions/, https://github.com/google/model-viewer/releases, https://github.com/darkroomengineering/lenis/releases, https://webkit.org/blog/18325/webkit-features-for-safari-27-0/, https://github.com/Fyrd/caniuse, npm metadata of gsap, lenis and @google/model-viewer
- Magnitude: 0.4 (one browser warning removed, the reduced-motion advice changed)
- Applied: C-20261221-1

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: scroll storytelling, product viewers, geospatial, performance budgets. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/2026-09-26-scenarios-xr-and-testing.md, ai-docs/research/2026-09-26-ecosystem-libraries.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
