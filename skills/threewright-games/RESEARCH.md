# Research: threewright-games

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: three.js game development: physics engines, loop and input patterns, performance budgets, portals, automated game testing, AI-built games. Tier `moderate`. Last refresh 2026-09-26; next due 2026-10-26.

## Current understanding

- Starter stack on 2026-09-26: three 0.186.1 (WebGLRenderer), @dimforge/rapier3d-compat 0.21.0 loaded lazily, Vite 8.3.1, TypeScript 7.0.2 with @types/three 0.186.0; no ECS, no Howler, no three physics addons (games research).
- Fixed 1/60 s ticks with at most 4 steps per frame and interpolation; THREE.Timer, never Clock; input through an action map; seeded randomness; Rapier kinematic character controller. Settled.
- Games are testable headless through window hooks (state, step, input injection, hash); key-press replays were reproducible only with the clock paused before load (games research). Settled for tw's virtual clock.
- Portals: Poki wants under about 8 MB initial download, CrazyGames 50 MB (20 MB mobile homepage), Discord Activities allow WebSockets only; about half of 1,000+ 2025 Vibe Jam entries were cut, many because they did not load. Moving.

## Open questions

- Rapier 0.21.0 was one day old at the research; watch for regressions and snapshot format changes.
- A 2026 Vibe Jam edition and its rules.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `@dimforge/rapier3d releases`, `three.js character controller <year>`, the official examples source for games
- portal requirements: Poki, CrazyGames, itch.io, Discord Activities

Tooling:

- `path:SKILL.md three.js` and `path:SKILL.md threejs` on GitHub code search, sorted by recently updated; skills.sh weekly installs for "three.js" and "threejs" (never all-time; exclude meta and installer skills)
- `https://registry.modelcontextprotocol.io/v0/servers?search=three` and `search=3d`; `anthropics/claude-plugins-official` and `claude-plugins-community` searched for three.js (record the tier)
- Supersession sweep: `"three.js" skill deprecated OR superseded OR archived <year>`; the archive flag on every tool already listed here

Practice:

- `"three.js" "claude code" OR codex OR cursor workflow <year>`; hn.algolia.com `three.js agent` sorted by date
- discourse.threejs.org threads on AI agents (search "AI", "LLM", "agent") since the last check

Testing:

- `path:SKILL.md three.js evals OR benchmark` on GitHub; `"three.js" LLM benchmark OR "WebDev Arena" <year>`
- `site:arxiv.org LLM 3D web generation evaluation <year>`; promptfoo or Inspect assertion types for browser output

Best sources: dimforge Rapier docs and changelog, the three.js games and physics examples, portal developer docs, the games research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261214-1 · 2026-12-14 · Harvest: landing page for a solo playtest build
- Summary: a storybook RPG's browser playtest (another engine, not three.js) shows on its landing page what a playtest build needs before the game starts. Read from its markup and release notes (not played; scripts and styles not read). Recorded in references/mobile-shell.md: start the download on the enter button with the canvas hidden until then; the release and short commit on the landing page and the loading card, linked to that build's release notes; a name field with its rule in a polite live line and a suggestion button; progress kept on the browser, said in words, a separate storage key for the playtest channel, a Welcome back card with a separate New character button, an account only as an optional way to keep the hero; an Automatic or Performance graphics choice (mapped here to the starter's adaptive controller, Performance locked at level 0); controls listed on the page; a picture and place name on the loading card. What happens after each click is inferred from the markup. Not run in a page.
- Track: subject
- Sources: https://www.bellroot.fun/ and https://www.bellroot.fun/release-notes.html (read 2026-12-15; v2026.12.13-rc.1); harvest notes bellroot
- Magnitude: minor (one section in a reference)
- Applied: proposed C-20261214-1 (changelog entry in the pull request; set at merge)

### R-20261208-1 · 2026-12-08 · Harvest: mobile shell for a live match (no pause, iPhone full screen, reload button)
- Summary: a live co-op browser game on three.js ships the same turn-sideways card and landscape, full-screen manifest as references/mobile-shell.md. Three things it adds, taken from its public page and release notes (read, not played; scripts and styles not read): the card covers menus too and the shared match carries on under it; iPhone Safari has no page full screen, so a dismissible hint points to Add to Home Screen; a home-screen app has no browser bar, so the menus carry a Reload button, and a new build loads only between matches. The iPhone limit was checked against caniuse (`fullscreen`: iOS Safari iPad only, through 27.2). Not run on a phone.
- Track: subject
- Sources: https://fivekeeps.com/ and https://fivekeeps.com/versions (read 2026-12-08), https://caniuse.com/fullscreen (data file read 2026-12-08); harvest notes five-keeps
- Magnitude: minor (one section in a reference)
- Applied: C-20261208-1

### R-20261128-1 · 2026-11-28 · Harvest: visual scorecard, VFX beats, legged locomotion, lip sync, netcode
- Summary: from majidmanzarpour's MIT three.js game skills, read and written fresh. Built: a ten-category visual scorecard with premium and showcase tiers (references/visual-scorecard.md, `tw score`) and a legged-locomotion recipe (references/legged-locomotion.md, not built in a page). Knowledge only, nothing built: (1) lip sync, if a talking character is ever needed: drive each articulator (jaw, lips, tongue) by its own damped spring toward the viseme target, force a hard closure on bilabials (p, b, m) whatever the springs say, blend neighbouring visemes by a dominance union rather than an average, and check the mouth rig with an oral-rig validator; voicewright supplies the clips. No target does lip sync, so nothing was measured. (2) Netcode gap: the source's server reconciliation used a dead band, weaker than input replay; when a threewright game goes online, use client prediction with input-sequence replay on each server snapshot (Gambetta's method), not a dead band. Worth keeping: an N-bot load test that drives many headless clients against the server and reads tick time and bandwidth. (3) Physics ladder, first rung: lane, pickup and bullet games need only plain overlap tests (sphere or box against sphere or box in the fixed tick); reach for Rapier when bodies must stack, roll or collide with meshes.
- Track: subject
- Sources: https://github.com/majidmanzarpour/threejs-game-skills (MIT, majidmanzarpour), https://github.com/majidmanzarpour/threejs-procedural-spider (MIT); harvest notes mm-visual-scorecard-anchors, mm-procedural-legged-locomotion, mm-coarticulation-visemes, mm-authoritative-server-sim, mm-gameplay-game-feel-genre
- Magnitude: minor (new references, one CLI command)
- Applied: C-20261128-2

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: stack choices, loop and input, performance, assets, multiplayer, vibe-coded games, distribution, automated testing. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/2026-09-26-games.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
