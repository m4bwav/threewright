# Changelog: threewright-r3f

Every change to [SKILL.md](SKILL.md) and its companions, newest first, each with the reason. Reasons cite findings in [RESEARCH.md](RESEARCH.md) (`R-`), lessons in [LEARNINGS.md](LEARNINGS.md) (`L-`), and test runs in [TESTS.md](TESTS.md) (`T-`). State in `evergreen.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json).

Entry shape: `### C-YYYYMMDD-n · date · one-line summary`, then `because:` (IDs or "user request"), `files:` (file and section), and a sentence on what changed. Cite section headings, not line numbers.

### C-20261222-1 · 2026-12-22 · Checked every three weeks or so, not weekly
- because: C-20261221-1 (three.js ships a release every five to eight weeks, and nothing in the templates or recipes broke over the ten weeks before this check)
- files: evergreen.json (tier, interval_days, next_due)

The tier is `moderate` now, like that of the other seven skills. `fast` would have asked for a check every six to nine days.

### C-20261221-1 · 2026-12-21 · Versions of December, the v10 beta, an npm override
- because: R-20261221-1
- files: SKILL.md (description, Step 1, Step 2 rules 4, 5 and 7), RESEARCH.md; kb/libraries/react-three-fiber.md, kb/libraries/drei.md, kb/libraries/postprocessing.md, kb/libraries/react-three-rapier.md; templates/r3f

The description names only major versions, so it stays true between releases. Rule 5 gives the `overrides` line that @react-three/postprocessing needs beside three 0.188. Triggers unchanged apart from the version numbers, evals not re-run.

### C-20260926-2 · 2026-09-26 · Description covers "does this R3F app build and run"
- because: T-20260926-3 (outcome-1 run 3, "out/r3f builds and runs clean", fired no skill)
- files: SKILL.md (description)
- The description now names checking whether an app with @react-three/fiber in its package.json builds and runs. The rerun fired the skill in 3 of 3 (T-20260926-4).

### C-20260926-1 · 2026-09-26 · Created as an evergreen unit
- because: user request (ai-docs/HANDOFF.md step 6)
- files: SKILL.md, RESEARCH.md, LEARNINGS.md, TESTS.md, evergreen.json, evals/evals.json
- Initial version. Tier `fast`, interval 14 days. See R-20260926-1 for the research basis; the first test run is logged in TESTS.md.
