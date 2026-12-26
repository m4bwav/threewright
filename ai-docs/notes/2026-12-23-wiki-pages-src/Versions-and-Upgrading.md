threewright is installed from the repository, so a version is a git tag (`v1.47.0`) with a GitHub Release; nothing is published to npm. `.claude-plugin/plugin.json`, the root `plugin.json` and `dev/package.json` carry the same version. In Claude Code, update the `threewright` marketplace and then the plugin from the `/plugin` menu (not run for this page).

| Version | Date | What changed |
|---|---|---|
| 1.48.1 | 2026-12-25 | `tw video` steps timers and CSS animations, so every take is the same ([Videos and loops](Videos-and-Loops)); 1.48.0 let timers start early on a page without a canvas |
| 1.47.0 | 2026-12-23 | unknown options are errors; `--max-share`, `--min-share` and `--max-callouts` work; an expression that fails fails its command |
| 1.46.1 | 2026-12-23 | `tw perf --ab` no longer names a winner between equal pages; `tw size` names the hosts it does not count |
| 1.46.0 | 2026-12-22 | `tw clearance`: moving things that pass through each other; the game starter's test hooks refuse unknown actions |
| 1.45.1 | 2026-12-22 | browser commands always end and have a time limit; up to 3 s faster |
| 1.45.0 | 2026-12-21 | three.js r188: 16 new lint rules, templates and recipes run on both releases, library entries brought up to date |
| 1.44.0 | 2026-12-21 | `tw perf --ab`; advice for generated characters |
| 1.43.0 | 2026-12-13 | kb recipe `steered-foot-placement` |
| 1.42.2 | 2026-12-13 | threewright-web: where a 3D piece belongs on a page |
| 1.42.1 | 2026-12-05 | `tw review check` refuses malformed answers |
| 1.42.0 | 2026-12-05 | `tw palette`: too many strong colours |
| 1.41.0 | 2026-12-05 | `tw explain`: numbers and callouts of an interactive explainer |
| 1.40.0 | 2026-12-05 | `tw review`: two briefs for readers who have not seen the work |
| 1.39.0 | 2026-12-04 | recipe `subframe-motion-blur`: noise that does not crawl |
| 1.38.0 | 2026-12-04 | `tw pops`: single wrong frames |
| 1.37.0 | 2026-12-04 | `tw loopseam`: does a loop close |
| 1.36.0 | 2026-12-04 | kb recipe `hdri-sun-light-match` |
| 1.35.0 | 2026-12-04 | kb recipe `score-synced-piano-keys` |
| 1.34.0 | 2026-12-04 | kb recipe `anisotropic-kuwahara-paint` |
| 1.33.0 | 2026-12-04 | `tw video --hdr10` and kb recipe `hdr10-film-output` |
| 1.32.0 | 2026-12-04 | recipe `fft-ocean`: four cascades and a sea state |
| 1.31.0 | 2026-12-04 | kb recipe `subframe-motion-blur` |
| 1.30.0 | 2026-12-04 | kb recipe `multiplane-paper-diorama` |
| 1.29.0 | 2026-12-04 | kb recipe `stateless-gait-cycle` |
| 1.28.0 | 2026-12-03 | kb recipe `procedural-tree-skeleton` |
| 1.27.1 | 2026-12-03 | threewright-shaders: note on procedural terrain |
| 1.27.0 | 2026-12-03 | `tw look --grid` |
| 1.26.1 | 2026-12-02 | threewright-shaders: pencil hatching measured |
| 1.26.0 | 2026-12-02 | `tw pack`: one HTML file |
| 1.25.0 | 2026-12-02 | `--touch`, `--safe-area` and the touch actions |
| 1.24.1 | 2026-12-01 | a source line in one script, no change in behaviour |
| 1.24.0 | 2026-12-01 | `tw sheet --views auto:N` |
| 1.23.0 | 2026-12-01 | `tw glb-inspect`; threewright-games reference `generated-characters.md` |
| 1.22.1 | 2026-11-29 | 919 files committed by mistake removed; new `directory/` folder |
| 1.22.0 | 2026-11-29 | kb recipe `film-timeline-director` |
| 1.21.0 | 2026-11-29 | `tw size` separates embedded base64 data; kb recipe `procedural-build-up-and-pointer-ground` |
| 1.20.0 | 2026-11-28 | `tw audio`, `tw video --audio page`, `tw perf --cull-report`; kb recipe `share-clip-and-url-state` |
| 1.19.1 | 2026-11-28 | threewright-shaders: matching a material to a photo |
| 1.19.0 | 2026-11-28 | kb recipe `gpu-compute-particles` |
| 1.18.0 | 2026-11-28 | `tw score`; lint rule `bloom-8bit` |
| 1.17.0 | 2026-11-28 | `tw size`; `check`, `scene` and `perf` report the world scene of a page with its own post chain; kb recipe `adaptive-quality` |
| 1.16.0 | 2026-11-22 | kb `performance`: effects culled by size, large worlds, fog at lower resolution |
| 1.15.0 | 2026-11-21 | threewright-assets: two more sources of free models |
| 1.14.0 | 2026-11-21 | `tw shot` writes `<file>.view.json`; `--view` opens it |
| 1.13.0 | 2026-11-21 | threewright-shaders `lighting-and-transparency.md` |
| 1.12.0 | 2026-11-20 | threewright-shaders `ray-tracing-in-shaders.md` and `sampling.md` |
| 1.11.0 | 2026-11-20 | `tw feel`, `tw play --delays` and `--softlock`, `tw shot --metrics`; a warning when Chrome draws in software |
| 1.10.0 | 2026-11-20 | `tw play` |
| 1.9.0 | 2026-11-19 | three GLSL lint rules; physically based material ranges and shadow bias in the kb |
| 1.8.0 | 2026-11-19 | threewright-shaders `clay-material.md`; threewright-games `mobile-shell.md` |
| 1.7.0 | 2026-11-19 | kb recipe `pixel-art-render-target` |
| 1.6.0 | 2026-11-18 | threewright-shaders `hit-effects-tsl.md`: the six hit-effect recipes in TSL; shield overcharge veins in GLSL and TSL |
| 1.5.0 | 2026-11-18 | threewright-shaders `hit-effects.md`: GLSL shield, capsule bullet holes, depth outline, beam, black hole, fbm |
| 1.4.0 | 2026-11-18 | `tw lint` rule `setEffects-output-pass`; game-starter `?manual` and `__game.advance(seconds)`; kb x-ray silhouettes, light pools, sphere loops |
| 1.3.0 | 2026-11-14 | `tw perf --fly` and `--target-ms`; render-critic reference |
| 1.2.0 | 2026-11-11 | kb recipe `fft-ocean` |
| 1.1.0 | 2026-11-10 | `tw look` colour-grade match and LUT fit; kb recipe `tsl-loom-warp` |
| 1.0.0 | 2026-11-09 | first stable release, no behaviour change from 0.6.8 |
| 0.6.8 | 2026-11-01 | threewright-games: hidden-tab delta jump, `THREE.Timer`, delta clamp |
| 0.6.7 | 2026-10-26 | `glb --strict` added to help; static comparison fixture for the browser test; README counts, handoff and glTF Transform CLI pin corrected |
| 0.6.6 | 2026-10-26 | kb topics `transparency-and-blending` and `models-for-the-web`; rendering pitfalls; `tw lint` note `composer-without-aa`; `tw glb` counts draw calls per node, warns on repeated meshes, BLEND double-sided materials and texture sides not a multiple of 4; threewright-assets asks polywright for models |
| 0.6.5 | 2026-10-05 | root `plugin.json` for Copilot CLI and awesome-copilot; `tw lint` note `typed-buffer-attribute-copies` |
| 0.6.4 | 2026-10-04 | `package.json` and lockfile moved to `dev/`; nothing to install with the plugin |
| 0.6.3 | 2026-10-03 | no binaries in the repository (`tw new` generates the sample model and splat scene); exact versions in every `npx` command; Privacy section |
| 0.6.2 | 2026-09-26 | redundant outcome evals skipped by default; r3f trigger fixed |
| 0.6.1 | 2026-09-26 | headless eval harness `evals/headless/` |
| 0.6.0 | 2026-09-26 | `tw vendor` copies decoder files; product-viewer vendored |
| 0.5.0 | 2026-09-26 | `tw vendor`; JPEG and WebP shots; backdrop objects left out of bounds |
| 0.4.1 | 2026-09-26 | first full eval run; BT.709 tags in videos; Git Bash query paths |
| 0.4.0 | 2026-09-26 | `sheet --sweep`; `advanceTime(ms)` video driver |
| 0.3.0 | 2026-09-26 | `--actions`, `check --cycles`, `tw shaders`, `--labels`, `--color-scheme`; six fixes |
| 0.2.0 | 2026-09-26 | all templates built, every recipe run, WebGPU verified on a real GPU; `tw perf`, `--save` and `--against` |
| 0.1.0 | 2026-09-26 | first release |

Dates are the CHANGELOG's. The details of every release are in the [CHANGELOG](https://github.com/m4bwav/threewright/blob/main/CHANGELOG.md).

## From 1.6.0 to 1.47.0

Your pages keep working with the plugin's new commands. These things read or behave differently:

- **`tw` refuses options it does not know** (1.47.0), with exit code 2. A script with a mistyped or made-up option used to run without it; now it stops and names the option it probably meant.
- **`tw check --eval` fails when the expression throws** (1.47.0). Before, the error was printed as the value and the result was OK. A script that relied on that was checking nothing.
- **three.js r188 is the current release.** `tw new` pins three 0.188.0 and the knowledge base is written for it. A project that stays on r186 is still linted for r186: `tw lint` reads the release from the pinned address, or takes `--target r186`.
- **`tw lint` has 20 more rules, 90 in all.** Eleven name things that r187 or r188 removed and are errors there, among them the ambient occlusion and reflection passes for `EffectComposer`, `Refractor`, `Water2` and `TAARenderPass`. Five are deprecations, four are pitfalls in any release. Two older warnings (`color-management-renamed`, `tsl-transformed-normals`) are errors now, because three.js removed what it had only deprecated. So a build that runs `tw lint` can start to fail after you raise three.js to r188.
- **Rough surfaces look paler on r188.** Ambient and hemisphere light now also reflect off standard and physical materials. This comes from three.js. What to do about it is in `tw kb show lighting-and-shadows`.
- **`tw shot` writes a second file**, `<file>.view.json`, beside every picture (1.14.0). Leave `*.view.json` out of your repository if you do not want it there.
- **Pages with their own post-processing chain** (a render target, then a full-screen quad): `check`, `scene` and `perf` used to describe the quad, "meshes 1, lights 0". Since 1.17.0 they describe the world. A saved run from before (`--save`) will show that as a change.
- **Commands that open a page always end** (1.45.1). A page or a Chrome that stops answering gives an error after 120 seconds. Before, `tw` could wait for ever.
- **The game starter's test hooks are strict** (1.46.0). `window.__game` throws on an action or a field it does not know, where it used to read every unknown name as `jump`. Only games started from the newer template have this.

## From 0.6.7 to 1.6.0

No page or script changes are needed: 1.0.0 declared the CLI, templates and knowledge base layout stable and changed no behaviour. What is new:

- `tw look <render> <reference>` (1.1.0) and `tw perf --fly` / `--target-ms` (1.3.0); both are in the help on [Commands](Commands).
- Knowledge base: 93 entries and 70 lint rules at 1.6.0 (table further down). The new rule `setEffects-output-pass` (1.4.0) warns, so `tw lint --strict` can now fail on code that passed before.
- threewright-shaders references `hit-effects.md` (GLSL, 1.5.0) and `hit-effects-tsl.md` (TSL for `WebGPURenderer`, 1.6.0), each backed by a fixture page the tests check.

## From 0.6.6 to 0.6.7

No page or script changes are needed. `tw --help` now lists `glb --strict` and says it exits 1 on any warning; that behavior already existed. The browser comparison test now uses a static fixture, with no change to production comparison thresholds. The README counts are corrected to 91 entries, 25 topics and 69 lint rules.

The glTF Transform library entry now pins CLI 4.5.1, matching the existing recipes. The version was confirmed from npm metadata; the entry's source/API findings remain scoped to its earlier 4.5.0 review.

## From 0.6.5 to 0.6.6

Nothing to change in your pages or scripts. Three things read differently:

- **`tw glb` draw calls.** 0.6.5 counted one draw call per mesh; 0.6.6 counts one per node that draws a mesh, so a mesh reused by many plain nodes now shows its real cost. The same 150-tree model, under 0.6.5:

```text
{{glb forest 0.6.5|noexit}}
```

and under 0.6.6:

```text
{{glb forest|noexit}}
```

A node with `EXT_mesh_gpu_instancing` is still one draw call. Scripts that read `drawCalls` from `tw glb --json` see the higher number, and the new repeated-mesh warning, on such models.

- **New `tw glb` warnings.** A BLEND double-sided material and a texture side that is not a multiple of 4 are warned about; 0.6.5 printed no warnings for the same `cards.glb`. With `--strict`, `tw glb cards.glb` exits 1 under 0.6.6 and 0 under 0.6.5.
- **New `tw lint` note.** `composer-without-aa` fires on an `EffectComposer` without a multisampled target or an AA pass. It is a note (severity `info`), so the exit code does not change, even with `--strict`.

The knowledge base grew from 89 to 91 entries and the lint rules from 68 to 69, counted with `tw kb list` and in `kb/rules/lint-rules.json` at each tag:

| Tag | Entries (`tw kb list --kind ...`) | Lint rules |
|---|---|---|
| v0.6.5 | {{kb counts 0.6.5}} | {{lint rule count 0.6.5}} |
| v0.6.6 | topic 25, scenario 13, library 30, recipe 20, rule 3, total 91 | 69 rules |
| v0.6.7 | topic 25, scenario 13, library 30, recipe 20, rule 3, total 91 | 69 rules |
| v1.6.0 | topic 25, scenario 13, library 30, recipe 22, rule 3, total 93 | 70 rules |
| v1.47.0 | {{kb counts}} | {{lint rule count}} |

## From 0.6.3 or older

- 0.6.4 moved the development `package.json` and lockfile to `dev/`. Run `npm install` and `npm test` there, not at the plugin root.
- 0.6.3 removed product-viewer's `model.glb` and splats' `scene.splat` from the repository; `tw new` writes them in the new folder from the template's own script.
