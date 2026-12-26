# HANDOFF

Updated 2026-12-25 for 1.48.1. Read this first, then `ai-docs/INDEX.md` and the newest files in `ai-docs/log/`. What each release brought is in `CHANGELOG.md`.

## Goal (from the owner)

An evergreen three.js plugin: skills, a knowledge base and token-saving scripts with tests, for everything from 3D charts in docs to video and games. It teaches the current three.js and where it is heading (WebGPU, TSL); old APIs are kept only for old projects. Few people use it, so it must stay cheap to maintain. XR work is parked, because there is no headset to test on.

## State

- Current is three.js r188 (0.188.0, 2026-12-21). Templates, fixtures, code fences, lint rules and skill texts are on it, and `tw deprecations` has nothing open. The facts are in `ai-docs/research/2026-12-21-r187-r188.md`.
- All ten skills were refreshed on 2026-12-21. Their dates and intervals are in `skills/*/evergreen.json`, nowhere else.
- 112 knowledge entries, 90 lint rules, 12 templates. All templates and the 11 recipes that are full pages ran on r188.

## Owed

1. Skill evals. All ten `SKILL.md` files got small edits on 2026-12-21 (triggers unchanged), and the paid suites were not run: `python evals/headless/run.py --filter <skill>`, then `python evals/headless/grade.py`, about $0.50 a run.
2. The GitHub wiki was built at 1.47.0; "Videos and loops" and the version table were brought to 1.48.1 by hand (2026-12-25), in the page sources too. `ai-docs/notes/2026-10-26-github-wiki.md` says how to rebuild it from a tag.
3. `postprocessing` 6.39.6 allows three below 0.188.0. When a release allows it, remove the npm override from threewright-r3f (rule 5) and from the entries `react-three-fiber` and `postprocessing`.
4. Spark 2.4.0 misreads SOG version 3. When a release has the fix (issue 520), remove `--sog-version 2` from `spark`, `gaussian-splats` and `splat-scenes`.
5. vite 8.4.4 and deck.gl 9.4.2 were kept on purpose, because the newer versions were hours old. `tw versions --check` lists them.
6. Meshy's v1 API and local MCP server stop on 2027-03-15; threewright-assets names Meshy.
7. Ideas that are not built: Open questions in `skills/threewright/RESEARCH.md`.
8. `template html-webgpu passes tw check` fails in full `npm test` runs with three 0.188.0 ("no camera seen in renderer.render calls yet"): 7 of 8 runs on 2026-12-25, on the code of 1.47.0 as well. It passes alone, one test file at a time, and beside seven other `tw check` runs. With three 0.186.1 installed it passed 2 of 2. Cause unknown; next step: find which test file beside it triggers it.

## Gotchas

- A new three.js release can change pictures and delete addons without a deprecation marker. Shoot the templates on both releases and compare the file lists of both packages (threewright-curate, procedure D).
- Release numbers from memory, from research notes and from READMEs were wrong several times. Read the npm tarball or the installed source.
- `result: OK` does not mean that it looks right. Look at one shot.
- `npm test` in `dev/` needs Chrome and takes about six minutes. Without `npm ci` in the templates vite-ts, r3f and game-starter their three build tests are skipped.
- Rebuild `directory/` last: it also copies the `evergreen.json` files, so a refresh recorded after the build leaves it stale.
- Chrome blocks module imports from `file://`; `tw` serves the folder over localhost, which `navigator.gpu` needs too.
- `--gl swiftshader` forces the WebGL 2 fallback of WebGPURenderer on Windows. The WebGPU backend needs Chromium 143 or newer.
- WebGPURenderer's `info.render.calls` counts since the start; the number for one frame is `info.render.drawCalls`.
- Headless Chrome runs at 60 fps, so read p95, p99 and max from `tw perf`, not the fps. It also reports a dark colour scheme; `--color-scheme light` shows the other palette.
- `--capture canvas` replays the last frame's screen passes when a step drew nothing. A page that changes `renderer.autoClear` between passes could replay differently.
- `tw shaders` lists WebGL programs only. WGSL errors show up in `tw check`.
- `--eval` takes one expression: join steps with commas, a `;` is a syntax error.
- In Git Bash give `tw` a drive path (`C:/...`) when a local page has a query string.
- Stop a test server by its process ID, never by program name.
- Eval baselines inherit the user's home and memory, which name this repository; one wrote into it on 2026-09-26. `run.py` warns when the repository changed. Never pass a run's workspace as `--plugin-dir`.
