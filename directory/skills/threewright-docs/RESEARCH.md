# Research: threewright-docs

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: 3D data visualization evidence and which document platforms render 3D, GLB or scripts. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- 3D is justified for data with three real axes or real geometry, shown rotatable, paired with an exact-value view; decorative 3D bars and pies cost time or accuracy (Cleveland and McGill 1984; Siegrist 1996; Zacks et al. 1998; Munzner 2014). Settled.
- Rotation reveals point-cloud structure that stills and scatterplot matrices hide (Structure Perception in 3D Point Clouds 2021); 2D is often enough for dimension-reduced data (Sedlmair et al. 2013). Settled.
- Platforms on 2026-12-21: GitHub renders STL only and strips scripts; Office inserts GLB (FBX off since 2024-01-09); Google Docs shows no 3D; Jupyter uses Plotly, K3D-jupyter or anywidget; published Claude artifacts load three from jsDelivr and nothing else from outside: no model, image or data URL, 23 MiB for the whole page. Moving.
- Libraries before hand-rolling: Plotly 3D traces, echarts-gl, globe.gl, 3d-force-graph, deck.gl (ecosystem research). Settled.

## Open questions

- Whether GitHub adds a glTF or GLB viewer (would change the README route). Not on 2026-12-21.
- What chat surfaces other than Claude allow inside an artifact. Claude's own limits are documented (read 2026-12-21).

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `site:docs.github.com non-code files 3D OR glb OR stl`, https://github.blog/changelog/ and https://github.com/orgs/community/discussions for 3D
- https://code.claude.com/docs/en/artifacts for changed page limits
- `IEEE VIS <year> 3D scatterplot OR immersive analytics depth perception`

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: GitHub docs and changelog, Microsoft Support 3D models pages, Plotly and globe.gl docs, IEEE VIS and TVCG papers, the dataviz research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Subject: what a Claude artifact may load
- Summary: the artifact docs now state the limits. Scripts load from six hosts only (cdnjs, jsDelivr paths such as `/npm/`, Tailwind, jQuery, unpkg, Plotly); images from other servers and every `fetch`, XHR or WebSocket call to another host are blocked; the rendered page may hold 23 MiB; a download the page starts itself is blocked. three's loaders use `fetch`, so a model, texture or HDR has to be embedded and parsed (derived from the rule, not tried here). GitHub still documents a viewer for STL only and Office still documents 3D models. K3D-jupyter 3.3.1 (2026-12-19) is a maintained three.js route for Jupyter. Google Docs, Notion and ChatGPT: no change found, from secondary sources only.
- Track: subject
- Sources: https://code.claude.com/docs/en/artifacts, https://docs.github.com/en/repositories/working-with-files/using-files/working-with-non-code-files, https://support.microsoft.com/en-us/office/get-creative-with-3d-models-ec5feb79-b0af-47f6-a885-151fcc88ac0a, https://github.com/K3D-tools/K3D-jupyter/releases
- Magnitude: 0.4 (the advice for one destination changed)
- Applied: C-20261221-1

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: 3D chart evidence, genuinely 3D chart types, platform support, headless stills and turntables, accessibility. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/2026-09-26-3d-dataviz-and-docs.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
