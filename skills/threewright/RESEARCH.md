# Research: threewright

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: current three.js APIs and releases, WebGPU and TSL status, the verification tooling and how agents build and check three.js work. Tier `fast`. Last refresh 2026-09-26; next due 2026-10-10.

## Current understanding

- three.js is at r186 (npm three 0.186.1, 2026-09-24). Releases slowed to about one every two months in 2026. r186 deprecated the CommonJS build, removed every minified build, renamed Source to TextureSource and added a native Gaussian splat renderer and SunLight with cascaded shadows. Settled for this refresh (direction and core research).
- The manual still calls WebGPURenderer experimental and llms.txt tells agents to default to WebGLRenderer; new features land on WebGPURenderer and TSL. threewright defaults WebGL for docs, product, scroll, video, XR, CAD and maps, and WebGPU for games, generative art and compute (direction research, section 5). Moving.
- Models keep writing removed APIs (the global THREE script, Geometry, outputEncoding, Clock); lint rules with release numbers, checked against npm tarballs, catch them (ai-skills research, section 3.5). Settled.
- Text evidence (console, scene numbers, pixel statistics) proves a page works far cheaper than screenshots; Claude image cost is ceil(w/28) * ceil(h/28) tokens (vision docs, 2026-09-26). Settled.
- Existing three.js skill packs teach stale APIs (RGBELoader in 1,356 SKILL.md files against 11 for HDRLoader) and none lints user code or targets r186 (ai-skills research). The gap threewright fills.

## Open questions

- When WebGPURenderer stops being called experimental in the manual, and whether r187 or later changes the default renderer advice.
- Whether headless Chrome in CI gains a WebGPU adapter by default (SwiftShader has one on Linux with Vulkan; Chromium 141 fails r186 on texture view swizzle).
- Not built, from the 2026-11-28 technique harvest. Touch emulation in `tw` (harvest 1y66rh1-render): page options `--touch` and `--safe-area top,right,bottom,left`, and `tap`, `pinch`, `swipe` and `rotate` actions. Test idea: the `mobile-shell` fixture at `--size 390x844 --touch` shows its turn-sideways card and hides it after `rotate 844x390`; a fixture counting `touchstart` and reading the two-finger distance proves tap and pinch arrive.
- Built 2026-12-02 (1.26.0, harvest lo-tw-pack): `tw pack`, see kb `bundle-size`.
- Not built (harvest kevintngo-lumenwake): `tw perf --dpr-sweep 0.5,1` printing `fill-bound: yes|no` (yes when p50 falls over 15% at the lower ratio). Two `tw perf --dpr` runs by hand answer it today.

- Not built, from harvest mt-threeui (2026-11-29): a `kb/recipes` entry for shipping three.js components as an npm library (Vite lib mode, per-component entries, `preserveModules`, three as an external peer with a range, npm aliases for pinned old releases, a packed-tarball install smoke). See R-20261129-1.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `three.js r<next> release notes`, the Migration Guide section for the new release, `npm view three time --json`
- `site:threejs.org/manual webgpurenderer`, the TSL Guide, and llms.txt for changed agent rules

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

Best sources: the mrdoob/three.js releases and Migration Guide, the installed package source, threejs.org docs pages and manual, npm registry metadata, the threewright research notes. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261214-1 · 2026-12-14 · Practice: compare two builds in interleaved runs against a noise floor
- Summary: harvestwright 1yg4ovc. A hydrographer's post on a coastal sandbox game (a GPU shallow-water solver) built with Claude Code says the agent's first guesses about where frame time went were mostly wrong, so the rule became measure first. Its audit mode runs a fixed scene and records frame times; two builds run alternately because the laptop's run-to-run noise was about 2 ms, and gaps under that are not trusted; a hot GPU throttles and doubles frame times, so timing waits for it to cool. tw perf measured one page at a time, and the performance topic only said to repeat runs on one machine. Built: `tw perf <pageA> --ab <pageB> --rounds 4`, run order A B, B A, with a steady drift fitted together with the gap, a noise floor from the same-page spread left after the fit, and a verdict. The same post was harvested into unity-agent on 2026-12-12 as `perf_ab.py` (GPU cool-down gate, drift fitted with the gap); the browser has no GPU temperature to read, so `--ab` has no gate. Seeded synthetic trials, 600 per drift shape (identical pages, and B 2.5 ms faster or slower): one run of each page gave 184 to 200 wrong verdicts on the three shapes used while choosing the method (straight, heat that levels off, a step), the fitted comparison 0 to 5. On a held-out periodic drift: 197 wrong before, 0 after, but only 96 of 400 real gaps found; a drift the fit cannot model stays in the noise floor and turns gaps into ties. The post's other lessons are already covered: a p95 budget (`tw perf --target-ms`), lowering render detail when frame time stays over budget (`adaptive-quality`) and a simulation stepped at a fixed rate whatever the frame rate (`fixed-timestep-loop`).
- Track: practice, testing
- Sources: https://www.reddit.com/r/aigamedev/comments/1yg4ovc/i_built_a_coastal_sandbox_game_with_claude_code/ (read 2026-12-14 through a public archive of Reddit; the video and the store page were not opened)
- Magnitude: minor (one new CLI option; no existing advice changed)
- Applied: C-20261214-1 (proposed, threewright-debug)

### R-20261129-1 · 2026-11-29 · ThreeUI (MengTo/threeui, MIT): component library packaging, noted
- Summary: harvestwright mt-threeui (2026-11-29). ThreeUI is a React catalog of about 100 three.js UI components with an npm library build. Measured in a shallow clone: 27 files create a WebGLRenderer, 31 call `dispose()`, 37 use IntersectionObserver, 31 listen for `visibilitychange`, 51 honour `prefers-reduced-motion`, 26 cap `setPixelRatio` with `Math.min`, only 2 call `forceContextLoss`. Our KB already teaches these lifecycle rules (IntersectionObserver in 15 files, `prefers-reduced-motion` in 70, `visibilitychange` in 8), so the runtime patterns add nothing. What we lack is library packaging, which no threewright entry covers (0 files mention `preserveModules`): (1) a Vite library build with one entry per component plus an index, ES format only, `preserveModules` so each component tree-shakes, and three, react and react-dom external and declared as peer dependencies with a range (`three >=0.149 <1`); (2) components pinned to old three releases through npm aliases (`three128: npm:three@0.128.0`, `three165: npm:three@0.165.0`) so legacy effects keep working beside a current peer three; (3) an `exports` map with a `./components/*` subpath, `sideEffects` limited to CSS; (4) a packed-tarball install smoke test and node:test checks on the export surface; (5) the preview page's FPS meter only samples while visible and not hidden, rating 55+ good, 45 to 54 watch, below that slow. Also seen: each catalog entry exports an agent skill file telling the agent to copy the authored source byte for byte. Verdict: note. No code change now; a `kb/recipes` entry on packaging three.js components as a library is the follow-up if a user asks for one.
- Track: ecosystem, packaging
- Sources: https://github.com/MengTo/threeui (package.json, vite.lib.config.js, scripts/package-install-smoke.mjs, src/components/PreviewFpsMeter.tsx)
- Magnitude: 0.15 (knowledge only; the lifecycle rules were already covered)
- Applied: none (note)

### R-20261011-1 · 2026-10-11 · Testing: the Linux headless WebGPU flags lose the device; WorldBench; quiet releases
- Summary: two independent repositories (niivue/mono #253, moritzbrantner/maps #198) report that on Chromium 149 headless shell under Linux, WebGPU on SwiftShader with `--enable-unsafe-webgpu --enable-features=Vulkan` loses its device about 0.5 s after the first frame; it works once `--use-vulkan=swiftshader` (and `--use-angle=swiftshader`) is added, and agent-browser's preset adds `--use-webgpu-adapter=swiftshader --disable-vulkan-surface`. `scripts/lib/cdp.mjs` passed exactly the failing set, so `--gl swiftshader --webgpu` on Linux now adds the Vulkan SwiftShader flags (unit-tested; not yet run on a Linux machine). The maps repository also found its WebGPU tests read the backend only at load, so pixel checks measured the fallback: `tw check` should read the backend and device-lost state after frames (open question). agent-browser says headless WebGPU canvas screenshots come out black on Windows and Linux, which conflicts with this project's own 2026-09-26 Windows run. WebGPU texture swizzle shipped in Chrome 143 (why r186 fails on Chromium 141). WorldBench (arXiv 2610.10622) judges three.js worlds by driving the scene and reading the code: screenshot and code judging disagree on 32% of required items, and code-only judging credited 4 of 5 removed features, which backs pairing `tw check` with a targeted look. Releases: three.js still 0.186.1 (r187 expected November or December), no new MCP servers; dgreenheck's TSL skill (most installed, aligned to r183) looks abandoned after its author's 2026-09-22 post; openai/plugins has `three-webgl-game` (about 42 installs, no versions, no verification step).
- Track: testing, subject, tooling
- Sources: https://github.com/niivue/mono/issues/253, https://github.com/moritzbrantner/maps/issues/198, https://agent-browser.dev/webgpu, https://developer.chrome.com/docs/web-platform/webgpu/news, https://arxiv.org/abs/2610.10622, https://github.com/dgreenheck/webgpu-claude-skill/commits/main, https://www.skills.sh/openai/plugins/three-webgl-game
- Magnitude: 0.45 (the skill's own headless flags were the failing set)
- Applied: C-20261011-1 (scripts/lib/cdp.mjs `glFlags`; tests/unit.test.mjs; kb/topics/headless-and-ci.md)

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: nine research notes (dataviz and docs, scenarios and testing, AI skills and docs, MCP and AI tools, core r160 to r186, ecosystem libraries, video, games, direction). Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/
- Magnitude: n/a (initial)
- Applied: C-20260926-1
