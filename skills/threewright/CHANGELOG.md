# Changelog: threewright

Every change to [SKILL.md](SKILL.md) and its companions, newest first, each with the reason. Reasons cite findings in [RESEARCH.md](RESEARCH.md) (`R-`), lessons in [LEARNINGS.md](LEARNINGS.md) (`L-`), and test runs in [TESTS.md](TESTS.md) (`T-`). State in `evergreen.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json).

Entry shape: `### C-YYYYMMDD-n · date · one-line summary`, then `because:` (IDs or "user request"), `files:` (file and section), and a sentence on what changed. Cite section headings, not line numbers.

### C-20261223-2 · 2026-12-23 · `tw` no longer passes what it did not check
- because: L-20261223-2
- files: ../../scripts/tw.mjs (`OPTIONS`, `check`, `perf`), ../../scripts/lib/args.mjs (`nearest`), page.mjs (`evalInPage`), feel.mjs, palette.mjs, explain.mjs, pack.mjs, ../../kb/rules/verification-ladder.md, LEARNINGS.md, LEARNINGS-ARCHIVE.md, ../../tests/unit.test.mjs, browser.test.mjs, palette.test.mjs, explain.test.mjs, ../../README.md

An unknown option is an error with exit 2. `--max-share`, `--min-share` and `--max-callouts` work; they never had. `check --eval`, `feel --player` and `perf --fly` name an expression that failed, and the command fails with it. `shot` and `sheet` read `--eval` the way `check` does. The verification ladder says what `--eval` judges and how to check a scene that starts on a click. L-20261004-1 (a lint rule covers it) and L-20260927-4 (superseded) went to the archive.

### C-20261223-1 · 2026-12-23 · `tw perf --ab` no longer names a winner between identical pages; `tw size` names code from other hosts
- because: L-20261223-1
- files: ../../scripts/lib/runs.mjs (`abCompare`), size.mjs (`remoteCode`), pack.mjs, ../../scripts/tw.mjs (help), ../../tests/unit.test.mjs, size.test.mjs, ../../kb/topics/performance.md, bundle-size.md

The noise floor is half the 95% confidence interval of the gap now. In 4,000 seeded comparisons of a page with itself the old floor named a winner in 39% at 2 rounds, 10% at 3 and 2% at 4; the new one in 1 to 5%. With the old floor more rounds saw less: a real 1 ms gap in 83% at 4 rounds and 58% at 8; now 96% and 100%. `tw size` warned about nothing when the import map points at a CDN and called the budget kept; it names the hosts now. Both were found while running every command for the wiki.

### C-20261222-1 · 2026-12-22 · Checked every three weeks or so, not weekly
- because: C-20261221-1 (three.js ships a release every five to eight weeks, and nothing in the templates or recipes broke over the ten weeks before this check)
- files: evergreen.json (tier, interval_days, next_due)

The tier is `moderate` now, like that of the other seven skills. `fast` would have asked for a check every six to nine days.

### C-20261221-1 · 2026-12-21 · r188 is the current release
- because: R-20261221-1, R-20261221-2
- files: SKILL.md (description, outcome line, Step 2), references/build-rules.md, evals/evals.json, RESEARCH.md; ../../kb, ../../templates, ../../tests/fixtures, ../../scripts/lib/palette.mjs, ../../tests/unit.test.mjs

Skill text, templates, fixtures and code fences moved from r186 to r188, with 16 new lint rules. New advice: three's own ambient occlusion and reflections need WebGPURenderer since r188, and ambient light makes rough surfaces look paler. The Maintenance lines of all ten skills no longer repeat the tier and the date, which had gone stale; `evergreen.json` holds them. Triggers unchanged, evals not re-run.

### C-20261214-1 · 2026-12-14 · `tw perf --ab` compares two pages in interleaved runs
- because: R-20261214-1
- files: scripts/lib/runs.mjs, scripts/tw.mjs, kb/topics/performance.md, tests/unit.test.mjs, tests/browser.test.mjs

Two versions of a page run in turns; a steady drift is fitted together with the gap, and a gap under the noise floor is called a tie. No skill text changed.

### C-20261205-1 · 2026-12-05 · Step 4: split fresh-context review with tw review
- because: technique harvest viz-split-verifiers (a builder grading its own shots misses what it meant to draw)
- files: SKILL.md (Step 4: verify)
Step 4 gains item 4: two disjoint read-only verifiers from `tw review brief`, gated by `tw review check`, at most two rounds.

### C-20261129-1 · 2026-11-29 · ThreeUI harvest noted: component library packaging
- because: R-20261129-1 (technique harvest mt-threeui)
- files: RESEARCH.md (Findings log, Open questions)

Records how ThreeUI packages three.js components as an npm library and the packaging recipe we lack. No skill text changed.

### C-20261128-1 · 2026-11-28 · harvest target r/TopologyAI; three tool ideas recorded as not built
- because: user request (technique harvest 2026-11-28: 1y66rh1-render, kevintngo-lumenwake)
- files: harvest.json, RESEARCH.md (Open questions)

harvest.json gains the TopologyAI subreddit. RESEARCH.md records touch emulation, `tw pack` and `tw perf --dpr-sweep` with a test idea each. No skill text changed.

### C-20261110-1 · 2026-11-10 · harvest.json: technique-harvest targets for this unit
- because: user request 2026-11-10: plugins store their own technique-harvest targets (evergreen 1.1.0 harvest.json)
- files: harvest.json (new)
- Data file only; no skill text or version changed.

### C-20261011-1 · 2026-10-11 · Linux headless WebGPU runs Vulkan on SwiftShader; kb notes
- because: R-20261011-1
- files: scripts/lib/cdp.mjs (`glFlags`: `--use-vulkan=swiftshader`, `--use-webgpu-adapter=swiftshader`, `--disable-vulkan-surface` for `--gl swiftshader --webgpu` on Linux; a `platform` parameter for tests), tests/unit.test.mjs (three assertions), kb/topics/headless-and-ci.md (device loss, backend read after frames, Chrome 143), kb/topics/post-processing.md (DirectRenderPipeline without MSAA on WebGL 2), RESEARCH.md (one finding)
- The CPU path for WebGPU on Linux no longer loses its device after the first frame, per two outside reports; not yet run on a Linux machine.

### C-20261003-1 · 2026-10-03 · Launcher commands pinned for the Claude plugin directory
- because: user request (directory submission: every package a launcher runs names an exact version)
- files: LEARNINGS.md (L-20260929-4 rule), ../../kb/recipes/optimize-gltf.md, ../../kb/recipes/export-glb.md, ../../kb/libraries/gltfpack.md, ../../kb/libraries/iwsdk.md, ../../kb/libraries/globe-gl.md, ../../kb/scenarios/xr-experiences.md, ../../kb/topics/webxr.md
- `npx` and `npm create` lines name exact versions checked with `npm view` on 2026-10-03 (`@gltf-transform/cli` 4.5.1, `gltfpack` 1.3.0, `@iwsdk/cli` and `@iwsdk/create` 1.0.1), and the pinned gltf-transform, gltfpack and iwsdk commands were run. The showroom rule says to serve with the project's own Vite instead of `npx vite`.

### C-20260930-1 · 2026-09-30 · Lessons from the vapor3d old man: a controllable figure on a scrolling floor, headless checks of controls
- because: L-20260930-1, L-20260930-2, L-20260929-8 (confirmed again) (user request: update the skills used)
- files: LEARNINGS.md (Active)
- Two lessons added: steer a figure on a moving floor by its speed over the floor, so idle is keeping pace; check interactive controls with tw --actions after focusing the canvas, aiming from the projection and hit-testing against the projected outline. L-20260929-8 confirmed again by the old man's cane.

### C-20260929-4 · 2026-09-29 · Lessons from the vapor3d random runs and dirt bike: per-run seeds pinned by URL, routes that double back, riding a two-wheeler
- because: L-20260929-4 (updated), L-20260929-10, L-20260929-11 (user request: update the skills used)
- files: LEARNINGS.md (Active)
- L-20260929-4 now covers a random seed per run with a URL pin for checks; two lessons added: test the tightest turn of planned routes over a scrolling floor, and pose a bike from both wheels on the path with a windowed lean.

### C-20260929-3 · 2026-09-29 · Lessons from the vapor3d road cars: background-colour fills for wireframes, models judged in the scene's camera, a scratch showroom
- because: L-20260929-7, L-20260929-8, L-20260929-9 (a site project's session prompt asked for tw and three.js lessons)
- files: LEARNINGS.md (Active)
- Three lessons added: fill a wireframe on a line-drawn floor in the background colour so nothing shows through it; check small models from the ends the fixed camera sees and drive them the way that shows their detail; iterate on models in a git-excluded showroom page served by Vite.

### C-20260929-2 · 2026-09-29 · Lessons from the vapor3d road clearing and picture match: still-frame poster renders, shader masks for line overlays
- because: L-20260929-5, L-20260929-6 (a site project's session prompt asked for tw and three.js lessons)
- files: LEARNINGS.md (Active)
- Two lessons added: render a still-image fallback from the scene pinned at its size (captures do not paint past the viewport; dpr 1 matches the live lines), and clear lines under an overlay with a fragment-shader mask mirrored by a tested pure function.

### C-20260929-1 · 2026-09-29 · Lessons from the vapor3d buggy and highway: opt-in scenes, draw-call counting, shared meshes, coplanar lines, timed shots
- because: L-20260929-1, L-20260929-2, L-20260929-3, L-20260929-4 (user request: record learnings that pay off)
- files: LEARNINGS.md (Active), SKILL.md (verification step 2)
- Four lessons added; step 2 now says to click an opt-in scene before checking it, and points to the draw-call eval and to timing shots from a seeded plan.

### C-20260926-2 · 2026-09-26 · All recipes executed; tw check, perf, save and against
- because: ai-docs/HANDOFF.md steps 3 and 4
- files: kb/recipes/*.md (Verify, Notes), kb/topics/performance.md (Verify)
- Ten unexecuted recipes were run, and six were fixed (see the root CHANGELOG 0.2.0). `tw perf`, `check --save/--against` and `shot --eval` are documented in the performance topic.

### C-20260926-1 · 2026-09-26 · Created as an evergreen unit
- because: user request (ai-docs/HANDOFF.md step 6)
- files: SKILL.md, RESEARCH.md, LEARNINGS.md, TESTS.md, evergreen.json, evals/evals.json, references/
- Initial version. Tier `fast`, interval 14 days. See R-20260926-1 for the research basis; the first test run is logged in TESTS.md.
