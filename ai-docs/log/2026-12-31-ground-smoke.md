## [2026-12-31] add | Recipe ground-smoke-from-flat-fluid (1.50.0)

- A flat fluid with a height made while drawing, after a demo by @nicoptere. Test: `tests/ground-smoke-recipe.test.mjs`; `--report` prints the numbers in the entry.
- Half floats lose a slow fade: at 120 steps a second the factor per step is 0.999, near the rounding of a half float, and the smoke went up to 10 % too fast. Full floats where they can be filtered.
- The pressure must start from the last frame's; its rounds are too few to begin from nothing.
- Long steps make smoke: carried along by one step of 1/20 s beside a moving source, the square held 4.1 times what was given off (2.0 times at 1/30 s). `update` cuts frames into steps of 1/60 s or less; now 0.94 to 1.07 from 20 to 120 steps a second.
- A flow that cannot be squeezed does not part even smoke: a mover has to take it away (`smoke` below 0).
- A surface that lies on the edge of the raymarch box is in or out by rounding, and turning the camera over flipped it. Give the box a margin for tests on surfaces.
