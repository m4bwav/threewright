## [2026-12-22] change | three units are checked about every three weeks, not weekly

`threewright`, `threewright-shaders` and `threewright-r3f` moved from tier `fast` to `moderate`, where the other seven skills already are. three.js ships a release every five to eight weeks, and none of the templates and recipes broke over the ten weeks before the check of 2026-12-21. The tier was changed by hand: the script moves a unit to a slower tier only after three quiet checks at the longest interval, and a week without a three.js release tells nothing.

Learnings, changelogs and one lint rule now say "a site project" where they gave a repository's name. No version change; both are part of 1.45.0.
