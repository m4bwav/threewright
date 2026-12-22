# Research: threewright-games

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: three.js game development: physics engines, loop and input patterns, performance budgets, portals, automated game testing, AI-built games. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- Starter stack on 2026-12-21: three 0.188.0 (WebGLRenderer), @dimforge/rapier3d-compat 0.21.0 loaded lazily, Vite 8.4.4, TypeScript 7.1.2 with @types/three 0.188.0; no ECS, no Howler, no three physics addons (games research).
- Fixed 1/60 s ticks with at most 4 steps per frame and interpolation; THREE.Timer, never Clock; input through an action map; seeded randomness; Rapier kinematic character controller. Settled.
- Games are testable headless through window hooks (state, step, input injection, hash); key-press replays were reproducible only with the clock paused before load (games research). Settled for tw's virtual clock.
- Portals: Poki wants under about 8 MB initial download, CrazyGames 50 MB (20 MB mobile homepage), Discord Activities allow WebSockets only; about half of 1,000+ 2025 Vibe Jam entries were cut, many because they did not load. Moving.

## Open questions

- Which Rapier release fixes the four open bugs of 0.20 and 0.21 (issues 1038, 1039, 1046 and 1091, see kb `rapier`). 0.21.0 is still the newest on 2026-12-21.
- The next Vibe Jam. The 2026 edition ran from 1 April to 1 May: a new game, at least 90% of the code by AI, on the web, free, no login and no loading screen.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `@dimforge/rapier3d releases`, `three.js character controller <year>`, the official examples source for games
- portal requirements: Poki, CrazyGames, itch.io, Discord Activities
- https://github.com/dimforge/rapier/issues and https://github.com/dimforge/rapier.js/issues since the last check

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: dimforge Rapier docs and changelog, the three.js games and physics examples, portal developer docs, the games research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Subject and practice: Rapier bugs, a blind player, a frame cap that does not stutter
- Summary: Rapier 0.21.0 is still the newest release and has four open bugs that matter for a game: `world.step()` slows down with the number of colliders (1039), friction and mass changes on a touching body are ignored since 0.20 (1091), a restored snapshot diverges with soft bodies in contact (1038), a ball on voxels can crash the module (1046). Practice: a WebGPU chess game (three 0.187, TSL) was built with an agent in about three working hours; a second agent that had never seen the code then played it and found five bugs, the worst a cloud in front of the board. The same article shows why a 60 fps cap by timer stutters on a 144 Hz display and draws every k-th refresh instead; its numbers were recomputed here. The limits of CrazyGames, itch.io and Discord still match the knowledge base; Poki's page names no size.
- Track: subject, practice
- Sources: https://github.com/dimforge/rapier/issues/1038, https://github.com/dimforge/rapier/issues/1039, https://github.com/dimforge/rapier/issues/1046, https://github.com/dimforge/rapier/issues/1091, https://tympanus.net/codrops/2026/12/16/3d-chess-game-threejs-webgpu/, https://vibejam.com/, https://docs.crazygames.com/requirements/technical/, https://itch.io/docs/creators/html5
- Magnitude: 0.35 (one checklist line and one recipe paragraph added)
- Applied: C-20261221-2

### R-20261214-1 · 2026-12-14 · Harvest: landing page for a solo playtest build
- Summary: a storybook RPG's browser playtest (another engine, not three.js) shows on its landing page what a playtest build needs before the game starts. Read from its markup and release notes (not played; scripts and styles not read). Recorded in references/mobile-shell.md: start the download on the enter button with the canvas hidden until then; the release and short commit on the landing page and the loading card, linked to that build's release notes; a name field with its rule in a polite live line and a suggestion button; progress kept on the browser, said in words, a separate storage key for the playtest channel, a Welcome back card with a separate New character button, an account only as an optional way to keep the hero; an Automatic or Performance graphics choice (mapped here to the starter's adaptive controller, Performance locked at level 0); controls listed on the page; a picture and place name on the loading card. What happens after each click is inferred from the markup. Not run in a page.
- Track: subject
- Sources: https://www.bellroot.fun/ and https://www.bellroot.fun/release-notes.html (read 2026-12-15; v2026.12.13-rc.1); harvest notes bellroot
- Magnitude: minor (one section in a reference)
- Applied: C-20261214-1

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
