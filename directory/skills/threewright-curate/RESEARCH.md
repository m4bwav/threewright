# Research: threewright-curate

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: sources for three.js releases, migration notes and ecosystem versions used to keep the knowledge base, lint rules and templates current. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- The knowledge base is data with a schema (kb/SCHEMA.md): kinds topic, scenario, library, recipe, rule; applies_to and status keep current and legacy apart; tw kb validate lints code fences against the current release (`latest` in kb/rules/lint-rules.json).
- Release numbers for stale APIs come from npm tarballs and the installed source, not memory: several were wrong in memory and in one research note (UMD builds went in r161, physicallyCorrectLights in r160, computeAsync is not deprecated). Settled.
- tw deprecations lists @deprecated markers in an installed three that no rule covers; of the 79 in r188, 69 are covered and 10 skipped with a reason. tw versions compares pins with npm dist-tags, stable over prerelease.
- Two kinds of change leave no marker: a deleted addon and a different picture. The file lists of both tarballs show the first, shots of every template on both releases show the second.

## Open questions

- Is 30 days the right interval? After 12 weeks 17 of the 30 library entries were behind npm. For some only the number had changed; for others (react-three-fiber, drei, postprocessing, spark, iwsdk, three-mesh-bvh, tresjs, threlte) the advice had. Decide after the next refresh.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `npm view three time --json` and the release notes of each new release
- the Migration Guide section for the new release

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: npm registry, mrdoob/three.js releases and Migration Guide, the installed package, the threewright research notes. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Practice and testing: what the move from r186 to r188 needed
- Summary: procedure D still named the root `package.json`, which moved to `dev/` in October, and said nothing about deleted addons, `@types/three`, test fixtures, code fences or a comparison of pictures. All of these were needed. Without them the lint would have stayed silent on the passes r188 deleted, and nobody would have seen that ambient light looks paler. Reading the packages also found names in the knowledge base that never existed (WebGPU functions of three-mesh-bvh), so an entry about a package needs its tarball, not only its README. Linting the 619 official r188 examples is a cheap test for false positives: 0 errors, 6 warnings, all real.
- Track: practice, testing, subject
- Sources: npm tarballs of three 0.186.1, 0.187.0 and 0.188.0; ai-docs/research/2026-12-21-r187-r188.md
- Magnitude: 0.35 (the release procedure changed)
- Applied: C-20261221-1

### R-20261025-1 · 2026-10-25 · Rendering books (CGPP 3e, Gambetta)
- Summary: transparency by cause, LOD by projected size, texture filtering, composer MSAA, depth precision, shadow bias, glb card and texture-size checks; every three.js name checked in 0.186.1.
- Track: subject
- Sources: ai-docs/research/2026-10-25-books-graphics.md
- Magnitude: minor (new topic and pitfalls)
- Applied: C-20261025-1

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: the schema and the verification sources used to build the first knowledge base. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/2026-09-26-core-r160-r186.md, ai-docs/research/2026-09-26-ai-skills-and-docs.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
