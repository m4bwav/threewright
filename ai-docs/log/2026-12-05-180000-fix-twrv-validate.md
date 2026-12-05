## [2026-12-05] fix | tw review check validates verdict shapes (1.42.1)
Blockers must be strings or {issue, where, fix} objects, nits strings, concept facts non-empty strings (were silently dropped), round 1 to 2 (3+ was accepted). Malformed verdicts give INVALID. Test added to tests/review.test.mjs.
