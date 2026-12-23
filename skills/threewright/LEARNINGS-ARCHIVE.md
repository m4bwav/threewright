# Retired learnings: threewright

Lessons that left [LEARNINGS.md](LEARNINGS.md), each with the reason in its status line. Their IDs stay in use.

### L-20261004-1 · 2026-10-04 · Float32BufferAttribute copies the array you pass it; write later updates into attribute.array
- Trigger: 2026-10-04, a site project's PR #37. The road's lines and the lamps were built in `Float32Array`s handed to `new Float32BufferAttribute(positions, 3)`, then rewritten every frame with `positions.set(...)` and `needsUpdate = true`. Nothing drew: no road, no lamps. Tests and typecheck were green, the console had no errors, and a whole round of contact sheets was shot before the pixels showed it. `tw check --eval` read the attribute's array and found zeros where the lines should be.
- Hypothesis: the typed subclasses (`Float32BufferAttribute`, `Uint16BufferAttribute` and the rest) call `new Float32Array(array)` in their constructor, so they always copy. Only the base `BufferAttribute(typedArray, itemSize)` keeps the array you give it. Code that writes to its own variable afterwards updates a copy the GPU never sees, and nothing fails.
- Rule: for any buffer you rewrite after creation, build the attribute first and take `const positions = attribute.array as Float32Array`, or use `new BufferAttribute(typedArray, n)`, which does not copy. When something dynamic does not draw but the scene runs cleanly, read the attribute's own array with `tw check --eval` before anything else.
- Evidence: PR #37 commit 1e0d849, `createRoadLines` and `createLamps` in `vapor3d-scene.ts`; the eval showed `first: [0,0,0,0,0,0]` and `alpha: [0,0,0,0]` with a draw range of 804. Fixed, the road and lamps draw. Confirmed 2026-10-04.
- Scope: global (three.js buffer geometry)
- Status: retired 2026-12-23 (solved in code: `tw lint` has the rule `typed-buffer-attribute-copies` since 0.6.5) · helpful 1 · harmful 0 · last_confirmed 2026-10-04

### L-20260927-4 · 2026-09-27 · On the real production page tw check misses a bundled three.js; judge the clicked state by the shot
- Trigger: after integrating the vapor3d island into a site project, `tw check http://localhost:5080/ --eval "document.querySelector('.hero button').click()" --wait 4000` printed "three: not detected ... no three.js scene observed ... PROBLEMS FOUND", while `tw shot` with the same --eval showed the live scene drawn and the button reading "Picture".
- Hypothesis: tw finds scenes through hooks that a bundled, minified three.js on a page it does not control never exposes (the harness in L-20260927-2 sets `window.__tw.ready`); the pixel statistics of `shot` still see the canvas.
- Rule: on a production page, prove an opt-in scene with `tw shot` plus `--eval` for the click and read the picture and its pixel line; keep `tw check` for the harness. Candidate tw change: when no scene is hooked but a WebGL canvas exists and is painting, say so instead of "not loaded".
- Evidence: site project, `docs/screenshots/home-3d-dark.png`, PR #14.
- Scope: skill (verification on real sites) and scripts/tw.mjs
- Status: retired 2026-12-23 (superseded by L-20260929-1: with the click in `--actions` the check does find a bundled three.js; the ladder rule in the knowledge base says so since C-20261223-2) · helpful 0 · harmful 0 · last_confirmed 2026-09-27
