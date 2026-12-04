## [2026-12-04] add | stable sub-frame sampling patterns (1.39.0)

From harvest golden-temple (Leonxlnx/golden-temple, MIT, method only): recipe subframe-motion-blur gains a Stable sampling patterns section with `stableJitter(k, n)`, measured by tests/subframe-stable.test.mjs (index-only seeding cuts the second-difference flicker of a soft shadow edge 3 to 6 times against frame seeding). The page wiring (setViewOffset, per-sample shadow map, PCF without tap rotation) is unverified in a browser.
