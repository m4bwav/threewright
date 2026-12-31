## [2026-12-31] add | Recipe ground-smoke-from-flat-fluid (1.50.0)

- A flat fluid with a height made while drawing, after a demo by @nicoptere. Test: `tests/ground-smoke-recipe.test.mjs`; `--report` prints the numbers in the entry.
- Half floats lose a slow fade: at 120 steps a second the factor per step is 0.999, near the rounding of a half float, and the smoke went up to 10 % too fast. Full floats where they can be filtered.
- The pressure must start from the last frame's; its rounds are too few to begin from nothing.
