# threewright (directory edition)

Skills and the three.js knowledge base only. The zero-dependency CLI
(`scripts/tw.mjs`), the verified starter templates, tests and evals live in the
full repository: https://github.com/m4bwav/threewright. Where a skill says
`TW <command>` or names `templates/`, clone that repository and run it from
there; everything else works as is.

# threewright

![A blacksmith forging glowing wireframe geometric shapes, an icosahedron and a torus, on an anvil, sparks, a blue 3D grid floor](https://raw.githubusercontent.com/m4bwav/threewright/main/.github/images/banner.jpg)

Evergreen three.js skills for AI coding agents. It teaches the current release (r188, three 0.188.0) and where three.js is heading (WebGPU, TSL). Old APIs stay available but labelled legacy, with the release that changed them. It ships a knowledge base, verified starters and a zero-dependency Node CLI. The CLI lets an agent prove a page works, as text first, before it claims anything.

## Skills

| Skill | Does |
|---|---|
| `threewright` | Hub: any three.js build, fix or upgrade with current APIs, verified headlessly before it is called done. Routes to the others. |
| `threewright-docs` | 3D charts, figures and model embeds for READMEs, reports, wikis, Office files, notebooks and Claude artifacts, with fallbacks (turntable, still, data table). |
| `threewright-video` | Frame-exact videos, GIFs and stills: turntables, explainers, social clips, transparent overlays. |
| `threewright-games` | Browser games: Vite, TypeScript and Rapier, fixed timestep, input actions, test hooks an agent can drive. |
| `threewright-web` | Product viewers, scroll heroes, landing pages, globes. |
| `threewright-assets` | Find, convert, optimize and license glTF models, textures, HDRIs and splats. |
| `threewright-shaders` | TSL node materials, compute, node post-processing, GLSL where it still fits. |
| `threewright-r3f` | React Three Fiber and drei apps. |
| `threewright-debug` | Black, blank, slow or wrong-looking pages, diagnosed with text evidence first. |
| `threewright-curate` | Grow and correct the knowledge base; add lint rules after a three.js release. |

Each skill is an evergreen unit under the [evergreen protocol](https://github.com/m4bwav/evergreen-protocol): a research refresh on a schedule, plus learnings, a changelog and an eval suite.

## Knowledge base

`kb/` holds topics, scenarios, libraries, recipes and rules, one file per entry. Each carries an `applies_to` release range and a `status` of current or legacy. Recipes that are one page were run through `tw check`. `kb/rules/lint-rules.json` holds the rules for stale APIs and rendering pitfalls, with release numbers checked against npm tarballs. Start at [kb/INDEX.md](kb/INDEX.md) (generated) and read [kb/SCHEMA.md](kb/SCHEMA.md) before editing.

## Templates

Each one passes `tw check`; `node scripts/tw.mjs templates` lists where and how it was verified.

| Template | What |
|---|---|
| `html-importmap` | One HTML file, WebGL, import map pinned to one exact version |
| `html-webgpu` | One HTML file, WebGPURenderer, TSL material, RenderPipeline bloom |
| `vite-ts` | Vite and TypeScript |
| `r3f` | React Three Fiber and drei on Vite |
| `chart-3d-scatter` | 3D scatter for documents: axes, legend, reduced motion |
| `video-turntable` | Product turntable with `__tw.renderFrame` for exact video frames |
| `game-starter` | Vite, TypeScript, Rapier; deterministic simulation with Node tests and `window.__game` hooks |
| `surface` | 3D surface chart for documents: colour map, contours, axes, hover readout |
| `globe` | Globe with great-circle routes, city labels that hide on the far side, no map downloads |
| `product-viewer` | GLB viewer: environment light, soft shadow, fit to model, colour variants, loading and error states; `tw new` writes its sample model with make-model.mjs and vendors three and the Draco and KTX2 decoders |
| `scroll-hero` | Scroll-driven hero with GSAP ScrollTrigger and Lenis, poster first; reduced motion holds the final view; `tw new` vendors its libraries |
| `splats` | Gaussian splat viewer on three's own `GaussianSplat` (WebGPU, WebGL 2 fallback); `tw new` writes its sample scene with make-splat.mjs |

## CLI

```
node scripts/tw.mjs check page/              # errors, failed requests, renderer, scene numbers, pixel evidence
node scripts/tw.mjs check page/ --eval "renderer.info.render.calls"   # renderer, scene, camera, find(name) in scope; prints the value, fails when it throws
node scripts/tw.mjs check page/ --save before.json   # later: --against before.json lists what changed
node scripts/tw.mjs perf page/ --seconds 5   # frame time p50/p95/p99/max, draw calls, memory growth
node scripts/tw.mjs perf old/ --ab new/ --rounds 4   # A B, B A runs: per-run p95, gap with drift fitted out, noise floor, verdict
node scripts/tw.mjs check page/ --actions "key KeyW 500; click 480,270" --cycles 5   # input first, then a leak check
node scripts/tw.mjs check page/ --shot a.png --sheet b.png --tree --labels   # several outputs, one launch
node scripts/tw.mjs play dist/ --monkey --seconds 60 --seed 1 --stuck 5   # random input soak: crash/stuck/timeout, trace.jsonl, result.json
node scripts/tw.mjs play dist/ --bot bot.mjs --out run1   # a bot's decide(state, ctx) picks each action until done or fail
node scripts/tw.mjs play dist/ --bot bot.mjs --delays 0,300 --softlock 2   # two-speed difficulty read, softlock and first-score step
node scripts/tw.mjs feel dist/ --actions "wait 1000; key Space 50" --player "find('player')"   # response, hit-stop, flashes, shake, FOV, camera hiding the player
node scripts/tw.mjs feel canvas-game/ --pixels --box hud=400,8,60,20 --probe "#toast"   # Canvas 2D: phase-correlation shake, box rise/decay, update periods, class spans
node scripts/tw.mjs clearance page/ --body frog --body duck="find('ducks').children[0]" --seconds 40 --allow water   # do moving things pass through each other: closest gap, overlap depth, largest step
node scripts/tw.mjs shaders page/ --dump shaders/   # WebGL programs, materials, failing lines with context
node scripts/tw.mjs shot page/ --eval "__tw.setProgress(0.5)" --out mid.png   # set a state, then capture
node scripts/tw.mjs sheet page/ --out s.png  # four angles in one image, prints its token cost
node scripts/tw.mjs sheet page/ --views auto:3 --out s.png  # 3 views chosen by newly seen surface, prints coverage %
node scripts/tw.mjs sheet page/ --sweep "find('knot').material.roughness=0,0.5,1" --cols 3   # one tile per value
node scripts/tw.mjs shot "page/?model=a.glb" --color-scheme light --out l.png   # query strings and light/dark palettes
node scripts/tw.mjs video page/ --out turn.mp4 --seconds 3 --fps 30   # frame by frame; timers and CSS animations are stepped too, so two takes are the same
node scripts/tw.mjs purity page/ --seconds 3 --fps 30   # does a frame depend on the ones before it: play order against out of order
node scripts/tw.mjs video page/ --out clip.mp4 --audio page          # mux the page's offline Web Audio
node scripts/tw.mjs audio dsp.js --export EngineCore --set rpm=3000,load=1   # measure DSP in Node
node scripts/tw.mjs perf page/ --cull-report                        # instanced meshes that never cull
node scripts/tw.mjs lint src/                # stale APIs, with the release that changed them and the fix
node scripts/tw.mjs look render.png ref.png --fit look.cube   # colour-grade match 0-100 (OKLab), sheet, LUT
node scripts/tw.mjs glb model.glb            # size, triangles, textures, decoders needed
node scripts/tw.mjs glb-inspect hero.glb    # rigged character: height, feet at origin, clip roles, root motion
node scripts/tw.mjs size dist --budget 300   # raw, gzip and brotli bytes per file; exit 1 over the budget; packed-payload warning
node scripts/tw.mjs score scores.json --look shot.json --min premium   # visual scorecard tier; flags scores the look numbers contradict
node scripts/tw.mjs kb search "bloom webgpu" # then: kb show <slug> --section <name>
node scripts/tw.mjs kb show ground-smoke-from-flat-fluid --section Code   # a whole page: smoke that things stand in
node scripts/tw.mjs new game-starter my-game
node scripts/tw.mjs vendor site/              # copy the pinned CDN modules the page imports (and the decoder files they fetch) into vendor/, rewrite the import map
node scripts/tw.mjs shot page/ --out poster.jpg   # .jpg or .webp for a poster image
node scripts/tw.mjs shot dist/ --out play.png --metrics   # advisory look numbers: entropy, dominant colour, edges, contrast
node scripts/tw.mjs deprecations             # @deprecated markers in the installed three no rule covers
node scripts/tw.mjs versions --check         # npm versions vs the knowledge base (exit 1 behind, 2 npm did not answer)
node scripts/tw.mjs doctor
```

New to this? Start with [Getting started](https://github.com/m4bwav/threewright/wiki/Getting-Started). Needs [Node 22+](https://github.com/m4bwav/threewright/wiki/Install-Node) and [Chrome or Chromium](https://github.com/m4bwav/threewright/wiki/Install-Chrome) (Playwright and Puppeteer browsers are found automatically). `video` also needs [ffmpeg](https://github.com/m4bwav/threewright/wiki/Install-Ffmpeg) (set `TW_FFMPEG`). CDN import maps still work offline: pinned jsDelivr and unpkg files are served from `node_modules` or the npm cache. Image costs use Claude's formula, ceil(w/28) * ceil(h/28).

## Works with

Each of these plugins works on its own. Together:

- **[polywright](https://github.com/m4bwav/polywright)**: polywright makes and checks the models (GLB with meshopt or Draco, KTX2 textures, real size) for its `web-threejs` target. threewright loads them, budgets draw calls and ships the page.
- **[sfxwright](https://github.com/m4bwav/sfxwright)**: threewright-games hands its game events to sfxwright, finishes with `--dest web`, and reads `sounds.json` for files, `randomize` values and licences to credit.
- **[askwright](https://github.com/m4bwav/askwright)**: Look-and-feel calls (camera, lighting, material) go on an askwright page with screenshots side by side.
- **[fractalwright](https://github.com/m4bwav/fractalwright)**: shows fractalwright's fractal fields, distance-estimated 3D fractals and shaders in three.js scenes.

More on each pairing, with an example flow: [Works with](https://github.com/m4bwav/threewright/wiki/Works-with) on the wiki.

## Tested where

Windows 11 with Chrome 159 on an NVIDIA GPU (r188, 2026-12-21), where the WebGPU pages run on the real WebGPU backend. With r186 also a Linux container with Chromium 141 on SwiftShader, where the WebGPU backend failed and the same pages ran on the WebGL 2 fallback. Run `npm install` and `npm test` in `dev/`: unit tests, plus browser tests that check every template. The development `package.json` lives in `dev/` so that installing the plugin installs nothing. Templates with a build step (vite-ts, r3f, game-starter) are built and their `dist` checked when their own `node_modules` exists (`npm ci` in the template folder).

## Install

Claude Code: `/plugin marketplace add m4bwav/threewright`, then `/plugin install threewright@threewright`. Other agents: copy `skills/*` into the agent's skill folder, and keep the plugin folder where the skills can find `scripts/`, `kb/` and `templates/` (two levels up from each SKILL.md). For the offline CDN serving and the tests, run `npm install` once in `dev/`; without it, `tw` fetches pinned packages with `npm pack` into its cache.

Google Antigravity: `agy plugin install https://github.com/m4bwav/threewright`.

## Privacy

threewright has no server and collects nothing. The skills are text files. `tw` runs on your machine: it serves your page from 127.0.0.1 to a headless Chrome it starts with a throwaway profile in the temp folder, and reads the results back. It sends no telemetry and reads no credentials. The environment variables it reads are its own settings (`TW_CACHE`, `TW_CHROME`, `TW_FFMPEG`, `TW_CDN` and similar), browser locations (`CHROME_PATH`, `PLAYWRIGHT_BROWSERS_PATH`), the cache folders and `npm_config_registry`.

These are the routes that use the network. The page under test makes its own requests. With the default `--cdn auto`, pinned jsDelivr and unpkg modules come from `node_modules` or the tw cache when they are there, and from the CDN otherwise. `tw` runs `npm pack` for an exact pinned version in four cases: a module is missing locally and the CDN fails, `--cdn offline` is set, `tw vendor` or `tw pack` runs, or `tw new` copies a template that vendors its libraries or generates a model. `tw versions` asks the npm registry for the latest release numbers, and `tw doctor` checks from the browser whether jsDelivr is reachable. Every npm call goes to the registry your npm is set up for, with npm's own settings; `tw` never reads them. Downloaded packages are kept in the tw cache (`%LOCALAPPDATA%\threewright\cache` on Windows, `~/.cache/threewright` elsewhere) until you delete it. Pages made from the templates load three.js from jsDelivr when they are opened in a browser, unless they were vendored.

## Layout

```
skills/       ten skills, each with SKILL.md, RESEARCH, CHANGELOG, LEARNINGS, TESTS, evergreen.json, evals/
evals/        exported eval cases; headless/ runs the action and outcome cases (python evals/headless/run.py, then grade.py)
kb/           topics, scenarios, libraries, recipes, rules; INDEX.md and index.json are generated
templates/    verified starters
scripts/      tw.mjs and scripts/lib/
tests/        node --test suites
ai-docs/      handoff, log, research notes, authoring brief
```

Agent rules: [AGENTS.md](https://github.com/m4bwav/threewright/blob/main/AGENTS.md). History: [CHANGELOG.md](https://github.com/m4bwav/threewright/blob/main/CHANGELOG.md). License: MIT.
