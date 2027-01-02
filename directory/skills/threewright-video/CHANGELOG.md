# Changelog: threewright-video

Every change to [SKILL.md](SKILL.md) and its companions, newest first, each with the reason. Reasons cite findings in [RESEARCH.md](RESEARCH.md) (`R-`), lessons in [LEARNINGS.md](LEARNINGS.md) (`L-`), and test runs in [TESTS.md](TESTS.md) (`T-`). State in `evergreen.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json).

Entry shape: `### C-YYYYMMDD-n · date · one-line summary`, then `because:` (IDs or "user request"), `files:` (file and section), and a sentence on what changed. Cite section headings, not line numbers.

### C-20270101-1 · 2027-01-01 · How fast a wheel may turn on film (1.51.0)
- because: a frame rate samples time, and a pattern that repeats more than half a step per frame reads as standing still or turning back (Marschner and Shirley, Fundamentals of Computer Graphics, 4th edition, section 20.2.5)
- files: SKILL.md (one bullet before camera motion blur)

### C-20261225-2 · 2026-12-25 · Timers of a page without a canvas wait too (1.48.1)
- because: the picture of the wiki example showed a counter at 9 where 2 was right; both takes were equal, so the comparison of takes had passed
- files: scripts/lib/page.mjs (settle), tests/browser.test.mjs, tests/fixtures/pages/page-clock

### C-20261225-1 · 2026-12-25 · The stepped clock reaches timers and CSS animations
- because: R-20261225-1
- files: SKILL.md Step 2; scripts/lib/inject.mjs, scripts/lib/video.mjs, scripts/lib/page.mjs; kb/recipes/capture-stills-and-video.md (What the stepped clock reaches); tests/browser.test.mjs, tests/fixtures/pages/page-clock
- One bullet in Step 2 says what is captured exactly and where the limits are. Triggers unchanged, so evals were not re-run.

### C-20261222-1 · 2026-12-22 · tw clearance pass-through check
- because: no check looked at whether moving things overlap; idea from https://www.theluckystrike.co.uk/writing/duck-down (method only, written fresh)
- files: SKILL.md Step 4; scripts/lib/clearance.mjs (new), tests/clearance.test.mjs (new)
- Step 4 adds `tw clearance` for scenes where two or more things move. Triggers unchanged, so evals were not re-run.

### C-20261221-1 · 2026-12-21 · The Budgets section exists; HyperFrames beside Remotion
- because: R-20261221-1
- files: kb/scenarios/video-and-turntables.md (Budgets, Stack), RESEARCH.md, LEARNINGS.md (L-20260926-1, a local folder removed)

Step 1 reads upload limits from the entry's Budgets section, which was missing. The skill text did not change apart from its Maintenance line, so evals were not re-run.

### C-20261215-1 · 2026-12-15 · pop-up hinge spring recipe (1.44.0)
- because: https://github.com/xikhar/papercraft (MIT): a hinge spring with two regimes and its acceptance bands, written fresh
- files: SKILL.md Step 2 (pop-up cards line); kb/recipes/popup-hinge-spring.md (new), tests/popup-hinge-recipe.test.mjs (new)
- Step 2 points pop-up card folds to the new recipe. Triggers unchanged, so evals were not re-run.

### C-20261204-8 · 2026-12-04 · stable sub-frame sampling patterns
- because: technique harvest golden-temple (Leonxlnx, MIT, index-only sampling idea, written fresh)
- files: SKILL.md Step 2 motion blur line; kb/recipes/subframe-motion-blur.md Stable sampling patterns (new), tests/subframe-stable.test.mjs (new)
- The motion blur line now says to seed per-sample jitter by sample index only. Triggers unchanged, so evals were not re-run.

### C-20261204-7 · 2026-12-04 · tw pops single-frame pop check
- because: technique harvest shanshui (Leonxlnx, MIT, frame-forensics idea, check written fresh)
- files: SKILL.md Step 4; scripts/lib/framepops.mjs (new), tests/framepops.test.mjs (new)
- Step 4 adds `tw pops` on the frames dir, so a one-frame fault with normal brightness is caught. Triggers unchanged, so evals were not re-run.

### C-20261204-6 · 2026-12-04 · tw loopseam loop-closure check
- because: technique harvest lumenshaders (Leonxlnx, MIT, perfect-loop idea, check written fresh)
- files: SKILL.md Step 4; scripts/lib/loopseam.mjs (new), tests/loopseam.test.mjs (new)
- Step 4 replaces the by-eye first-and-last frame comparison with `tw loopseam`. Triggers unchanged, so evals were not re-run.

### C-20261204-5 · 2026-12-04 · score-synced piano keys recipe
- because: technique harvest afterglow (Leonxlnx, MIT, method only, written fresh)
- files: SKILL.md Step 2; kb/recipes/score-synced-piano-keys.md (new), tests/piano-keys-recipe.test.mjs (new)
- Step 2 points instruments played to a score at the new recipe. Triggers unchanged, so evals were not re-run.

### C-20261204-4 · 2026-12-04 · anisotropic Kuwahara paint recipe
- because: technique harvest first-bloom (Leonxlnx, no licence, idea only, written fresh)
- files: SKILL.md Step 2; kb/recipes/anisotropic-kuwahara-paint.md (new), tests/kuwahara-recipe.test.mjs (new)
- Step 2 points a painterly film look to the new recipe. Triggers unchanged, so evals were not re-run.

### C-20261204-3 · 2026-12-04 · tw video --hdr10 and HDR10 film recipe
- because: technique harvest room-at-dawn (Leonxlnx, MIT, method only, written fresh)
- files: SKILL.md Step 2; kb/recipes/hdr10-film-output.md (new), scripts/lib/hdr.mjs (new), tests/hdr10.test.mjs (new)
- Step 2 points HDR output to the new `--hdr10` path: PQ grade with SDR white at 203 nits, BT.2020, 10-bit HEVC with mastering display and max-cll. Triggers unchanged, so evals were not re-run.

### C-20261204-2 · 2026-12-04 · sub-frame motion blur recipe
- because: technique harvest issen (Leonxlnx, MIT, method only, written fresh)
- files: SKILL.md Step 2; kb/recipes/subframe-motion-blur.md (new), tests/subframe-recipe.test.mjs (new)
- Step 2 points stepped renders that want motion blur to the new recipe, whose sample scheduling is measured in Node. Triggers unchanged, so evals were not re-run.

### C-20261204-1 · 2026-12-04 · multiplane paper diorama recipe
- because: technique harvest paper-fox (Leonxlnx, MIT, method only, written fresh)
- files: SKILL.md Step 2; kb/recipes/multiplane-paper-diorama.md (new), tests/diorama-recipe.test.mjs (new)
- Step 2 points layered paper-cut films to the new recipe, whose layout math is measured in Node. Triggers unchanged, so evals were not re-run.

### C-20261129-1 · 2026-11-29 · film-timeline-director recipe
- because: technique harvest of MengTo/a-long-expected-party (MIT): timeline-driven film in one page
- files: SKILL.md Step 2; kb/recipes/film-timeline-director.md
- Step 2 points multi-shot films and cutscenes to the shot-table recipe, and warns that wall-clock shake breaks stepped capture.

### C-20261128-1 · 2026-11-28 · --audio page
- because: technique harvest of mrdoob/codevember-2026 (MIT, offline page audio muxed into the capture)
- files: SKILL.md (Step 2, Step 3)
- `tw video --audio page` muxes the page's `window.__tw.renderAudio(seconds, sampleRate)` WAV; Step 2 gives the hook contract and the loop-lock rule, Step 3 the flag and the ffprobe check.

### C-20260926-2 · 2026-09-26 · advanceTime(ms) driver
- because: ai-docs/research/2026-09-26-mcp-and-ai-tools.md (tw features to add, item 5)
- files: SKILL.md (exact control, report)
- tw video steps a page through `window.advanceTime(ms)` when it has no `__tw.renderFrame`, and reports the driver as `page advanceTime()`.

### C-20260926-1 · 2026-09-26 · Created as an evergreen unit
- because: user request (ai-docs/HANDOFF.md step 6)
- files: SKILL.md, RESEARCH.md, LEARNINGS.md, TESTS.md, evergreen.json, evals/evals.json
- Initial version. Tier `moderate`, interval 30 days. See R-20260926-1 for the research basis; the first test run is logged in TESTS.md.
