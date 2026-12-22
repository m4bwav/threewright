## [2026-12-21] update | three.js r188 is current, all ten skills refreshed (1.45.0)
- Moved from r186 to r188 (0.188.0, published the same day): pins, 12 templates, fixtures, code fences, 16 new lint rules, and the entries the two releases touch. Facts and sources: `ai-docs/research/2026-12-21-r187-r188.md`.
- Every template and full-page recipe was shot on both releases. Two were changed for the new look: the `splats` template passes `antialiased: false`, and `tsl-loom-warp` uses a Lambert material.
- The root `plugin.json` had stayed at 1.9.0. A unit test now compares every manifest, and a second one finds files that still name an older three.js release. Eight planted faults were all caught.
- Kept back on purpose: vite 8.4.4 and deck.gl 9.4.2, because the newer versions were hours old.
- Checks on the finished tree: `npm test` in `dev/` gave 215 tests, 215 passed, 0 failed, 0 skipped; `tw kb validate --strict` gave 0 errors and 0 warnings for 111 entries and 90 rules.
- Not run: the paid skill evals. Not updated: the GitHub wiki, which describes 1.6.0. Both are under Owed in HANDOFF.md.
