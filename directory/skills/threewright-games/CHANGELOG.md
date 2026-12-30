# Changelog: threewright-games

Every change to [SKILL.md](SKILL.md) and its companions, newest first, each with the reason. Reasons cite findings in [RESEARCH.md](RESEARCH.md) (`R-`), lessons in [LEARNINGS.md](LEARNINGS.md) (`L-`), and test runs in [TESTS.md](TESTS.md) (`T-`). State in `evergreen.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json).

Entry shape: `### C-YYYYMMDD-n · date · one-line summary`, then `because:` (IDs or "user request"), `files:` (file and section), and a sentence on what changed. Cite section headings, not line numbers.

### C-20261230-1 · 2026-12-30 · What per-frame JavaScript costs with thousands of objects
- because: measured here on a question from Richard Fabian, *Data-Oriented Design* (2018)
- files: kb/topics/performance.md (Essentials, Notes)
- Two habits cost milliseconds (`splice` in a loop, sorting to find the nearest), and the rewrites agents like to offer (typed arrays, timer heaps) save hundredths below 10,000 objects. Also the cheapest way to move the instances of an `InstancedMesh`.

### C-20261222-2 · 2026-12-22 · checklist line 14d, nothing passes through
- because: `tw check` and `tw feel` pass a character that sinks into a prop; idea from https://www.theluckystrike.co.uk/writing/duck-down
- files: references/done-checklist.md

### C-20261221-2 · 2026-12-21 · A blind player on the done checklist, starter on r188
- because: R-20261221-1
- files: references/done-checklist.md (line 15c), SKILL.md (Step 1), RESEARCH.md; kb/libraries/rapier.md, kb/scenarios/games.md, kb/recipes/fixed-timestep-loop.md; templates/game-starter

Line 15c lets a fresh agent play the built page without the code. Step 1 no longer repeats version numbers; the template holds them. Triggers unchanged, evals not re-run.

### C-20261221-1 · 2026-12-21 · Generated characters: T-pose first, one skin, simple colliders
- because: https://blog.comfy.org/p/we-built-a-multiplayer-3d-game-in (a multiplayer game built from photo-to-3D characters)
- files: references/generated-characters.md

Ask for a T-pose before rigging, export the skin once and the other clips without it, ease toward a target instead of stopping dead, collide with a capsule or a hull.

### C-20261214-1 · 2026-12-14 · Landing page for a solo playtest build
- because: R-20261214-1
- files: references/mobile-shell.md (Landing page for a solo playtest), SKILL.md, tests/unit.test.mjs

What a playtest page shows before the game starts: an enter button that starts the download, the build number, saved progress in words, controls and a graphics choice.

### C-20261213-1 · 2026-12-13 · steered foot placement
- because: technique harvest patch-wandering-house (patch.gg, blendi, Patch licence, method only)
- files: references/legged-locomotion.md (pointer paragraph); kb recipe steered-foot-placement
- Player-steered walkers now aim each step at the predicted mid-stance home point; measured against landing on the current home point.

### C-20261208-1 · 2026-12-08 · Mobile shell for a live match
- because: R-20261208-1
- files: references/mobile-shell.md (Live matches, iPhone full screen and the home-screen app), tests/unit.test.mjs

The turn-sideways card does not pause a shared match, iPhone players get a hint to add the page to the home screen, and menus carry a Reload button there.

### C-20261204-2 · 2026-12-04 · many agents on one world
- because: technique harvest athenaion (Leonxlnx, MIT, method only)
- files: references/render-critic.md (Many agents on one world)
A per-module build/test contract, only/skip lists and one render slot per agent, so parallel agents building one world do not break each other's renders.

### C-20261204-1 · 2026-12-04 · stateless gait cycle recipe
- because: technique harvest walking-block (MIT, method only, written fresh)
- files: kb/recipes/stateless-gait-cycle.md (new), tests/gait-recipe.test.mjs (new), references/legged-locomotion.md (pointer)

A time-parametric walk for film shots and known paths, measured in Node (no stance slide, support never drops, order-free). The rig snippet is not yet checked in a page. Triggers unchanged, so evals were not re-run.

### C-20261203-1 · 2026-12-03 · procedural tree skeleton recipe
- because: technique harvest sakura-realm (MIT, method only, written fresh)
- files: kb/recipes/procedural-tree-skeleton.md (new), tests/tree-recipe.test.mjs (new)

Vegetation without model files: a seeded tree skeleton obeying the pipe model and an allometric length law, shaped by tropisms and a crown envelope, with skylight-weighted blossoms. The render snippet is not yet checked in a page. Triggers unchanged, so evals were not re-run.

### C-20261202-1 · 2026-12-02 · scatter rules and role-layered impacts
- because: technique harvest leftovers (RimWorld local studies, ideas only; deferred as not edited in the first run)
- files: SKILL.md (Step 2 items 11 and 12)

Props scatter by declared per-feature rules rather than one density; impacts split into flash, sparks and residue layers with ranged values. Triggers unchanged, so evals were not re-run.

### C-20261201-1 · 2026-12-01 · generated-character recipe and tw glb-inspect
- because: technique harvest tripo-game-asset (ideas only, written fresh)
- files: references/generated-characters.md (new), SKILL.md (Step 2 item 10)

Loading a generated rigged GLB as a controllable character: inspect, normalise, role map with fallbacks, root motion stripped, skinned meshes not culled, LOD from the original. The loader code is not yet built in a page; glb-inspect is tested.

### C-20261128-2 · 2026-11-28 · visual scorecard and tw score; legged locomotion recipe
- because: R-20261128-1 (technique harvest: mm-visual-scorecard-anchors, mm-procedural-legged-locomotion)
- files: references/visual-scorecard.md (new), references/legged-locomotion.md (new), SKILL.md (Step 2 item 9, Step 3)

Step 3 now grades the active-play shot with `tw score` and reports the tier. The locomotion recipe is knowledge only, not built in a page.

### C-20261128-1 · 2026-11-28 · tw size on the done checklist; run-time interface pictures
- because: user request (technique harvest 2026-11-28: kevintngo-voidlight, kevintngo-lumenwake)
- files: references/done-checklist.md (line 9), references/hud-and-minimap.md (new last note)

Line 9 names `tw size dist --budget <kB>` and its pass rule instead of "bundle size from the build". The HUD notes gain a method for drawing icons and portraits with the game's own renderer under a 10 ms frame budget. Not built in a threewright page.

### C-20261120-2 · 2026-11-20 · tw feel, two-speed play, look numbers, active-play shots
- because: user request (technique harvest of web games, 2026-11: five adopt-partly verdicts merged into one command)
- files: SKILL.md (Step 3), references/done-checklist.md (lines 12a, 14, 14b, 14c, 15b; tw feel section)

Line 14 must show active play. New 14b runs `tw feel` (response, hit-stop, flash rate, shake, camera hiding the player) and 14c asks for a URL flag that jumps to a stage. Line 12a adds `--delays 0,300` and `--softlock`. Frame-time lines say SwiftShader numbers are not a GPU's. Numbers and methods only; no game names, art or code.

### C-20261120-1 · 2026-11-20 · tw play soak and bot runs
- because: user request (technique harvest, arXiv:2610.33106 VibeGame)
- files: SKILL.md (Step 3), references/done-checklist.md (line 12a, tw play section)

Done checklist line 12a: `tw play dist --monkey` over three seeds and a goal bot through `--bot`; crash and stuck runs are bugs with a seed and a trace. The bot-runner loop comes from the VibeGame paper; stuck detection, the exception hook and the seeded monkey are ours. Written fresh from notes; no code copied.

### C-20261119-1 · 2026-11-19 · mobile shell reference
- because: user request
- files: SKILL.md (Step 2 rule 8), references/mobile-shell.md (new)

Turn-sideways prompt by CSS media query with pause, no-WebGL fallback page with links, PWA manifest, LoadingManager loading screen with rotating flavour text. Fixture tests/fixtures/pages/mobile-shell built from the blocks; unit and browser tests. Idea seen in a commercial web game demo; written fresh.

### C-20261118-1 · 2026-11-18 · ?manual frames, advance(seconds), HUD and planet minimap notes
- because: user request (technique harvest, robinduckett/boo-mas)
- files: SKILL.md (Step 2 rule 7), references/hud-and-minimap.md (new), references/done-checklist.md (14a), templates/game-starter (main.ts, debug/hooks.ts)

The starter skips its animation loop under `?manual`, and `__game.advance(seconds)` steps whole ticks then renders, so screenshots no longer depend on wall-clock timing. `?seed` already existed. The tick-count `step(n)` is unchanged.

### C-20261114-1 · 2026-11-14 · Blind render critic loop and path perf gate
- because: user request (Abyssal Garden thread harvest)
- files: references/render-critic.md (new), references/done-checklist.md (15a, 15b)

A fresh subagent judges screenshots only; `tw perf --fly --target-ms` checks frame time on a fixed camera path.

### C-20261106-1 · 2026-11-06 · Sfxwright, when installed
- because: user request
- files: SKILL.md (sfxwright note)
- Hand sound effects to sfxwright when present and read its sounds.json; this plugin's own steps stay as the fallback.

### C-20261101-1 · 2026-11-01 · Step 2 rule 1: why Timer over Clock, delta clamp, interpolation
- because: user request (book learnings, Gregory, Game Engine Architecture 2e, 2014; owner-approved row)
- files: SKILL.md (Step 2, rule 1)
- Rule 1 now says why: `Clock.getDelta()` jumps after a hidden tab, a connected `Timer` resets on visibility (checked in three 0.186.1 `src/core/Timer.js`); clamp the delta and render at `alpha`. No trigger or description changed, so the evals were not re-run.

### C-20260926-2 · 2026-09-26 · Input bursts and the text snapshot in the smoke test
- because: ai-docs/research/2026-09-26-mcp-and-ai-tools.md (tw features to add, item 5)
- files: SKILL.md (Step 3: verify); templates/game-starter/src/debug/hooks.ts, src/env.d.ts
- tw sends real input with `--actions`; game-starter defines `window.render_game_to_text()`, which `tw check` prints.

### C-20260926-1 · 2026-09-26 · Created as an evergreen unit
- because: user request (ai-docs/HANDOFF.md step 6)
- files: SKILL.md, RESEARCH.md, LEARNINGS.md, TESTS.md, evergreen.json, evals/evals.json, references/
- Initial version. Tier `moderate`, interval 30 days. See R-20260926-1 for the research basis; the first test run is logged in TESTS.md.
