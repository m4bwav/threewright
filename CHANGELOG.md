# Changelog

Plugin versions. Skill-level changes are in each `skills/*/CHANGELOG.md`; the session record is `ai-docs/log/`.

## 1.52.0 · 2027-01-01

- Recipe `crossing-glass-depth-peeling`: panes that cross, glass in glass and coloured parts in a clear case come out in the right order at every pixel on WebGLRenderer, which has no order-independent transparency. Three layers took the mean error from 9 to 25 steps of 255 down to 0 to 2.3 in five of six scenes; for 120 smoke cards it went from 5.7 to 1.8.
- `oitPass` (WebGPURenderer) measured: it ends popping, and its colours are an average that is often farther from the truth than plain sorting with `depthWrite: false`. At product-viewer distances its built-in weight cannot tell front from back; `transparency-and-blending` has one that can.

## 1.51.0 · 2027-01-01

- Vertices moved by `onBeforeCompile`: the shadow keeps the old shape until `customDepthMaterial` (and `customDistanceMaterial` for point lights) carries the same patch, and the normals want turning too. Code that matches the real geometry to the pixel is in threewright-shaders, and the lint note `patched-vertex-without-shadow-material` names the files. Before r182 the depth material also wants `depthPacking: THREE.RGBADepthPacking`: without it a directional shadow is gone. TSL's `positionNode` moves the shadow by itself.
- Bands in dark gradients, and where the noise against them goes: `material.dithering` without a composer, a last pass behind `OutputPass`, `renderer.dithering` on WebGPURenderer (new in r188). Two lint rules: WebGPURenderer ignores `material.dithering` in silence, and behind an `OutputPass` the flag makes coloured speckle.
- threewright-video: how fast a wheel, fan or propeller may turn before it stands still or runs backwards on film, with the numbers for 30 fps and for a 15 fps GIF.

## 1.50.0 · 2026-12-31

- New recipe, `ground-smoke-from-flat-fluid`: dust, mist or dry-ice smoke that a moving object stirs up, with depth. A flat 2D fluid carries it; thick places stand higher while drawing, so pillars and people wade in it and stand before or behind it. Movers give off smoke or clear a lane in mist. 0.3 to 0.5 ms at 1280 x 720 on a desktop card.

## 1.49.1 · 2026-12-30

- Knowledge base, avatars and characters: soft parts that wobble like a simulation, as morph targets with springs (baked by polywright 1.9.0).

## 1.49.0 · 2026-12-30

- The performance topic has a measured table of per-frame JavaScript with thousands of objects. `splice` in a loop and `sort` to find the nearest cost milliseconds; typed arrays and timer heaps save hundredths until there are tens of thousands. Moving the instances of an `InstancedMesh` by writing only their positions takes 0.03 ms for 10,000, against 0.57 with a dummy object. Instances that travel leave their culling sphere behind and vanish; the topic now says so.

## 1.48.2 · 2026-12-29

- Fixed: `tw versions` said "knowledge base and templates are current with npm" when npm had not answered at all, and `--check` ended with 0. It now names the packages it got no version for, and `--check` exits 2 when nothing is known to be behind but a package was not checked. A package behind is still exit 1. `--json` has a new field `unknown`.

## 1.48.1 · 2026-12-25

- Fixed: on a page without a canvas, `tw video` of 1.48.0 let timers run for up to 0.7 s of real time before the first frame. A counter on `setInterval` stood at 9 in a frame where 2 was right. Timers run early only when three.js is loaded and has drawn nothing yet, which can mean that a timer builds the scene.

## 1.48.0 · 2026-12-25

`tw video` records CSS animations and timers on the stepped clock too, so two takes of a page are the same files.

- Until now only `requestAnimationFrame`, `performance.now()` and `Date.now()` were stepped. A caption that faded in by CSS, a counter on `setInterval` or a page that read `new Date()` ran on real time: their speed in the film depended on the machine, and in a test page 0 of 30 frames were equal in two takes. Now all 30 are.
- A page's time starts with its first frame. Timers and CSS animations wait while it loads (`setTimeout(f, 0)` still runs), so an intro that was over before the first frame is now in the film.
- With `renderFrame()` or `advanceTime()`, timers and CSS follow the frame's time.
- `tw feel`, `tw purity` and `tw clearance` use the same clock. Pages that move by frame callbacks alone give the same result as before.
- Not reached: `<video>`, `<audio>`, SVG `<animate>`, workers, iframes and `Math.random()`.

## 1.47.0 · 2026-12-23

`tw` could report a pass for something it had not checked. Found by running every documented command for the wiki.

- An option that `tw` does not know is an error now (exit 2), and the message names the closest one that exists. Before, `tw size page --bugdet 300` left the budget out and passed.
- Fixed: `--max-share` and `--min-share` of `tw palette` and `--max-callouts` of `tw explain` had no effect since the day they were added (1.42.0, 1.41.0). `tw palette` also lists `--chroma` and `--min-share` in the help.
- Fixed: `tw check --eval` said `OK`, with exit 0, when the expression threw an error, and could print nothing at all for an object the scene does not have (`find('nobody').material`). The check fails now and names the error. A value is still only printed, never judged: `false` passes; the knowledge base (`verification-ladder`) shows how to make a claim part of the check. The same goes for a page whose `render_game_to_text()` throws.
- Fixed: `tw feel --player` passed without its camera check when the expression found no object in any frame.
- Fixed: `tw perf --fly` with a faulty expression waited for 151 seconds and then blamed Chrome; it names the error at once. A bare `--fly` on a page without `window.flyThrough` measured a still camera; it is an error now.
- `npm test` fails when an option is in the help but not in the code, when one has no effect, or when a page of the knowledge base or a skill names one that does not exist.

## 1.46.1 · 2026-12-23

- Fixed: `tw perf --ab` could name a winner between two identical pages, in 39% of comparisons with `--rounds 2` and 10% with 3. Its noise floor was the widest spread of one page's runs, which says little after two runs and grows with every round added, so more rounds also found fewer real gaps. The floor is half the 95% confidence interval of the gap now: a wrong winner in 5% or fewer at any number of rounds, and with 0.3 ms between runs of one page a real gap of 1 ms is found in 96% of comparisons at 4 rounds (83% before) and in 100% at 8 (58% before).
- `tw size` names the hosts a page takes code from. A page whose import map points at a CDN passed any budget, because three.js itself was never counted and nothing said so.
- Fixed: `tw size --budget` could pass a page of exactly the budget's size, by a rounding error (128.895 kB).
- Fixed: `tw --help` had the explanation of the `look` score under `pops`. `tw pack` counts gzip bytes at the level `tw size` uses, so the two agree.

## 1.46.0 · 2026-12-22

- Recipe `procedural-game-audio` gains "Echo on the beat". Chrome and Edge add 128 samples to every trip round a Web Audio feedback loop, so each echo repeat after the first comes a little later than the one before; Firefox adds none. `loopExtra` measures what the browser adds, once at start, and `createEcho` corrects for it, so every repeat lands on time. An echo shorter than 128 samples throws a `RangeError`, because Chrome, Edge and Firefox all hold a shorter loop at 128. Not tried in Safari. New `tests/echo-recipe.test.mjs`. The drifting echo was described by Mark Jenkins in https://www.theluckystrike.co.uk/writing/dj-trainer.
- New `tw clearance <page> --body <name> ...`: finds moving things that pass through each other. It steps the page's clock and measures, for every frame, the closest gap or the depth of the overlap between the bodies you name, and between each of them and every other mesh. It fails on an overlap deeper than 2% of the body (`--depth`), a gap under `--gap` or a step over `--max-step`; `--allow frog+ground` accepts a pair that may touch. `tw check` and `tw feel` read errors, pixels and the camera, so a character that sinks into a prop passed them. A body wholly inside an open surface, movement between two samples and movement in a vertex shader are not seen. threewright-video and the game checklist call it. Idea from Mark Jenkins, https://www.theluckystrike.co.uk/writing/duck-down (method only, written fresh).
- Fixed: the test hooks of the game starter (`window.__game`) took every action name they did not know for `jump`, and a missing tick count held the action until `clear()`. They now throw on an unknown action or field, or on a wrong value, and list what is allowed. `true`, `null` and arrays no longer count as numbers. An action added to the starter without an input now fails the typecheck. Idea from https://github.com/MiniMax-AI/OpenRoom (MIT), no code taken.
- threewright-debug has a row for a picture that freezes for good after running well. Up to r185 one uncaught exception in the `setAnimationLoop` callback ends the loop, and calling `setAnimationLoop(fn)` again does nothing until you pass `null` first; r186 and later go on. Read in the published builds, not run in a browser. Idea from https://www.theluckystrike.co.uk/writing/marks-place.
- Knowledge base: how to stage several moving bodies on one path so that their order cannot change, and an ambient clock beside a story clock (`animation-and-time`); how to match models from several authors with one palette (`models-for-the-web`, as its author reports it, not rebuilt here). Both from https://www.theluckystrike.co.uk/writing/duck-down.
- Missing from the notes of 1.45.1, where it shipped: the new recipe `tap-ripple-image-transition`, which dissolves one image into another behind a noisy, glowing ripple from the point the user taps. The first and last frames are exactly the two images, the ripple reaches the farthest corner from any tap, and reduced motion gets a plain crossfade. It is for `WebGLRenderer`; `WebGPURenderer` needs a TSL port. threewright-shaders points to it. New `tests/tap-ripple-recipe.test.mjs`. Idea and starting values from https://github.com/m1ckc3s/ripple by m1ckc3s (MIT), written fresh.

## 1.45.1 · 2026-12-22

- Fixed: `tw` could print its error and then never end. The browser stayed open when a page did not finish loading, when an option was wrong (`--color-scheme blue`), or when Chrome did not start. Now every way out closes it.
- Fixed: no browser command had a time limit, so a Chrome that stopped answering held `tw` for good. Each command now ends with an error that names it: 120 s, or for an evaluation its own limit plus 120 s.
- Every `tw` command that opens a page ends up to 3 s sooner. An old timer kept it waiting after the browser was gone.
- Chrome gets 60 s to start instead of 20, because a busy computer needs longer.

## 1.45.0 · 2026-12-21

three.js r188 (0.188.0, 2026-12-21) is the current release here; r187 is covered on the way.

- Upgrading from r186: `EffectComposer` has no ambient occlusion or reflection pass any more (`GTAOPass`, `SAOPass`, `SSAOPass`, `SSRPass`), and `Refractor`, `Water2` and other addons are gone. Ambient and hemisphere light now reflect off standard and physical materials, so rough surfaces look paler, and ambient occlusion darkens less. What to do about it: kb `post-processing`, `lighting-and-shadows` and `current-vs-legacy`.
- `tw lint` has 16 new rules for r187 and r188 (90 in all). `tw deprecations` finds nothing open in 0.188.0.
- All 12 templates and the 11 recipes that are full pages ran on r186 and on r188, and their shots were compared. None broke. The splats template sets `antialiased: false` to keep its look.
- Knowledge base: 17 of 30 library entries were behind npm and are current again; the advice changed for React Three Fiber, drei, postprocessing, Spark, IWSDK, three-mesh-bvh, TresJS and Threlte. Corrected: Quest Browser has WebGPU in WebXR since version 156 (WebGLRenderer stays the choice, because three has no multiview there), a Claude artifact may not fetch models or data, Chrome 159 has no software WebGL without a flag, and transitions between two pages work in Safari and Firefox too.
- New in the knowledge base and skills: upload limits for video (`video-and-turntables`, Budgets), a cap near 60 fps that does not stutter on a 144 Hz display (`fixed-timestep-loop`), and a blind player on the game checklist.
- threewright-r3f: `@react-three/postprocessing` needs an npm `overrides` line beside three 0.188; the skill and the `react-three-fiber` entry give it.
- Fixed: `tw palette` counted one colour as two when its hue lay on the edge between two bins.
- Fixed: the root `plugin.json`, which some hosts read instead of `.claude-plugin/plugin.json`, had stayed at 1.9.0, so those hosts never saw an update. Both now carry the plugin version, and `npm test` fails when they differ. Another new test fails when a file still names an older three.js release.
- Missing from the notes of the releases they shipped in: the mobile shell for live matches (1.43.0); `tw perf --ab`, which compares two versions of a page in interleaved runs, the recipes `popup-hinge-spring` and `talking-jaw-from-loudness`, a faster step down in `adaptive-quality`, skies for made-up planets in `geospatial-and-globes`, and the landing page for a solo playtest in `references/mobile-shell.md` (all 1.44.0).

## 1.44.0 · 2026-12-21

- threewright-games, generated characters: ask for a T-pose before rigging, export the skin once and other clips without it, ease toward a target instead of stopping dead, collide with a capsule or hull. From https://blog.comfy.org/p/we-built-a-multiplayer-3d-game-in.

## 1.43.0 · 2026-12-13

- New kb recipe `steered-foot-placement`: a player-driven legged walk that lands each foot where its home point will be mid-stance, from speed and turn rate. Measured in `tests/steered-gait-recipe.test.mjs`: worst planted-leg stretch 3.30 to 1.05 units on a straight walk, 7.94 to 3.15 on a held-out turning walk over bumps; a diagonal pair always stands, also while re-planting after a stop. Technique studied in "The Wandering House" by blendi on patch.gg, written fresh.

## 1.42.2 · 2026-12-13

- threewright-web: a 3D piece only on software, tech or gaming pages, and a product viewer is one section, not every section (notes from a harvest of taste-skill 2.5.1, MIT).

## 1.42.1 · 2026-12-05

- `tw review check` validates verdict shapes: each blocker must be a non-empty string or an object with a string `issue` (and string `where`/`fix` when given), each nit a string, every concept fact a non-empty string (non-strings were silently dropped), `facts` a list, and `round` 1 to 2 (round 3+ was accepted). Malformed verdicts are INVALID. New test in `tests/review.test.mjs`.

## 1.42.0 · 2026-12-05

- New `tw palette <page|shot.png>`: colour lock check. Counts saturated hue families (OKLCh chroma 0.08 and up, peaks within 30 degrees fold together, families under 0.3% of the frame dropped) and fails above `--accents` (default 2: the focus part and one force) or when saturated pixels cover more than `--max-share` (0.25) of the frame. threewright-docs explainers.md gains a Colour lock section. `tests/palette.test.mjs`; held-out explainer scenes: locked passes (1 family), rainbow (6) and four-accent (3 counted) fail; `tw shot --metrics` gave no colour verdict on any. Idea from Aaryan1524/Visualize (MIT), written fresh.

## 1.41.0 · 2026-12-05

- New `tw explain <page>`: seeks every step and variant of an explainer's `window.__explain`, fails when a `[data-readout]` number differs from `model()` beyond its shown rounding, or `[data-callout]` chips go over budget (2), overlap or leave the viewport. threewright-docs gains `references/explainers.md` (one pure model feeds animation, readouts and challenge answers). `tests/explain.test.mjs`: tuning pendulum fixture, 3 of 3 faults found; held-out projectile fixture with variants, 5 of 5 found (3 moon-variant drifts, 2 off-screen chips), `tw check` found none of them. Idea from Aaryan1524/Visualize (MIT), written fresh.

## 1.40.0 · 2026-12-05

- New `tw review brief|check`: the builder no longer grades its own shots. `brief` writes two disjoint prompts for fresh read-only verifiers, `concept.md` (code and config plus the light and mid shots; 3 to 5 real-world facts first, then falsify) and `visual.md` (only the light, dark, mid and final shots, no code or subject text, checked), and `review.json` pinning every input by sha256. `check` gates the returned verdicts: pass with blockers, fail without one, facts outside 3 to 5, a visual verdict carrying facts, missing fields, and any shot or code changed since the brief are INVALID; blockers give FIX, or STOP at round 2. `tests/review.test.mjs`; held out 9 new verdict sets on differently named shots: 8 of 8 defects caught, the valid set passes (before: no gate, 0 of 8). threewright Step 4 uses it. Split-verifier idea from Aaryan1524/Visualize (MIT), method only, written fresh.

## 1.39.0 · 2026-12-04

- Recipe `subframe-motion-blur` gains "Stable sampling patterns": `stableJitter(k, n)` gives each sub-frame a sun disc offset (golden angle), an AA offset and a permuted shutter moment from the sample index only, so still parts of an accumulated frame keep the same samples and their noise does not crawl. `tests/subframe-stable.test.mjs` on a 1D soft shadow edge, flicker as mean absolute second temporal difference (0-255): 8 samples still 0 against 5.15 seeded by frame, moving 0.5 px per frame 1.28 against 5.03; held out 4 samples 1.12 against 6.55, 16 samples 1.17 against 3.22. threewright-video points to it. Idea from Leonxlnx/golden-temple (MIT), method only, written fresh.

## 1.38.0 · 2026-12-04

- New `tw pops <frames-dir>`: flags a frame unlike both neighbours while they agree, min(step in, step out) over 2 times the step across it plus 0.004 (mean absolute luma per pixel), POP exits 1; `--skip a-b` leaves planned flashes out. Cuts and steady motion pass. Catches one-frame faults with normal brightness (a frame from the wrong time, a texture not ready) that a luma flicker check misses. `tests/framepops.test.mjs`: tuning 64x36 at 30 frames, held-out 96x54 at 48 frames with a cut through the CLI (no pops; wrong-time and half-blank frames both found, the luma flicker test found neither). threewright-video Step 4 uses it. Frame-forensics idea from Leonxlnx/shanshui (MIT), written fresh.

## 1.37.0 · 2026-12-04

- New `tw loopseam <frames-dir>`: mean absolute luma step between consecutive PNG frames, then the wrap step (last frame back to the first) over the median step. Above 2 is JUMP, below 0.25 is DUPLICATE (last frame equals the first, a held frame at the wrap), both exit 1; a near-still clip reports STATIC. `tests/loopseam.test.mjs` on synthetic loops whose field is driven by a point on a circle: tuning 64x36 at 30 frames, held-out 96x54 at 48 frames with another field scale through the CLI (ok ratio 1.08, duplicate 0, jump 5.28). threewright-video Step 4 uses it. Perfect-loop idea from Leonxlnx/lumenshaders (MIT), written fresh.

## 1.36.0 · 2026-12-04

- New recipe `hdri-sun-light-match` and `scripts/lib/hdri-sun.mjs`: `findSun` (blur sigma 2 px, argmax, luminance-weighted centroid of direction vectors over pixels above half the local peak in a window that wraps the u seam) and `sunIrradiance` (cap 1.5 deg minus the 2 to 3 deg sky ring median), fed to a DirectionalLight or WebGPU sun light; clipped-sun halo restore for LDR backdrops as prose. `tests/hdri-sun-light-match.test.mjs` on synthetic 1024x512 equirects with a glint pixel: tuning (az 24, el 6.1) brightest pixel 99.7 deg off, found 0.052 deg; held-out seam sun (u 0.9985, el 40) 133.5 deg to 0.059 deg; irradiance within 1.1 % of analytic. Method from Leonxlnx/casa-ocaso (MIT), written fresh.

## 1.35.0 · 2026-12-04

- New recipe `score-synced-piano-keys`: piano keys and dampers from a note list, with the key travel starting a velocity-dependent time before note-on (Goebl et al. 2005 fits: 173 ms at v 10, 27 ms at v 127), a critically damped release half way up at note-off, and damper lift from CC64 with a 32-76 half-pedal zone. `tests/piano-keys-recipe.test.mjs` runs the fence in Node against a naive track (motion starts at note-on, 50 ms travel, damper follows the key): tuning 48 notes at 60 fps, key-bottom-to-sound median 60 ms to 10.5 ms, dampers dropped under pedal 22 to 0; held-out 40 notes at 30 fps, 68.9 ms to 17.5 ms, 21 to 0. Method from Leonxlnx/afterglow (MIT, docs), written fresh.

## 1.34.0 · 2026-12-04

- New recipe `anisotropic-kuwahara-paint`: a painterly post pass (structure tensor, ellipse aligned with the edge, eight smooth sectors, mean weighted by inverse variance) with a CPU reference fence and a GLSL paint pass. `tests/kuwahara-recipe.test.mjs` runs the CPU fence on noisy synthetic stills against no filter, a box blur and the four-quadrant Kuwahara at radius 4: tuning (curved boundary, diagonal 2 px stroke, noise 0.08) flat RMSE 0.0809 to 0.0186, edge RMSE 0.2297 (box) and 0.2650 (isotropic) against 0.0576, stroke error 0.3059 (box) and 0.5519 (isotropic) against 0.0386; held-out (rings, shallow stroke, noise 0.12) stroke error 0.5464 (isotropic) against 0.2203. Idea from Leonxlnx/first-bloom (no licence, idea only), method after Kyprianidis et al. 2009, written fresh. The GLSL fence is not yet run in a browser.

## 1.33.0 · 2026-12-04

- `tw video --hdr10`: a page returns scene-linear float frames from `window.__tw.renderFrameHDR(i, fps)` (1.0 = 203 nits); tw converts BT.709 to BT.2020, applies SMPTE ST 2084, writes 10-bit limited Y'CbCr and encodes libx265 yuv420p10le with bt2020/smpte2084 tags, mastering display and `--max-cll` (default 1000,180). New recipe `hdr10-film-output`; tests in `tests/hdr10.test.mjs` (203 nits decodes to code 573, 1000 nits to 723). Method from Leonxlnx/room-at-dawn (MIT), written fresh. No SDR twin yet.

## 1.32.0 · 2026-12-04

- Recipe `fft-ocean`: notes on four FFT cascades (1800/117/21/3.7 m at N 256, band split at L_next/6) and a sea-state spectrum (fetch-limited JONSWAP, separate swell, storm spreading). Method from open-water by Leonxlnx (MIT), in our words.

## 1.31.0 · 2026-12-04

- New recipe `subframe-motion-blur`: offline motion blur for stepped renders by averaging sub-frame renders centred on the frame time, clamped inside the frame's shot so blur never crosses a cut, with the sample count set from on-screen speed (capped) and bloom and tone mapping run once on the linear average. `tests/subframe-recipe.test.mjs` runs the recipe's own code in Node on a scripted pan, whip and cut: at 60 fps with a 180 degree shutter, a shutter opening at the frame start lags the sharp frame by 14.06 px and an unclamped centred one puts 4 samples in the wrong shot, against 0 px and 0 samples; held-out 24 fps, 270 degree shutter, four shots: 6 leaked samples against 0. Idea from Leonxlnx/issen (MIT), method only, written fresh.

## 1.30.0 · 2026-12-04

- New recipe `multiplane-paper-diorama`: flat paper cut-out layers at several depths before one perspective camera, each sized by its own distance so the rest frame matches the layout at any depth, with a drop shadow converted per depth so it keeps one on-screen length, pan parallax, far-to-near draw order and push-past culling, plus the paper bake (fibre, optional Voronoi crumple, lit cut edge). `tests/diorama-recipe.test.mjs` runs the recipe's own code in Node: at fov 50, layers 0.5 to 4 m, the rest error is 1.1e-13 px against 966 px for one fixed pixel size, and a 9 px shadow stays at 8.98 px at every depth against 2.2 to 18.0 px; held-out portrait stage at fov 35, layers 0.3 to 9 m: 1.3e-13 px against 1515 px. Idea from Leonxlnx/paper-fox (MIT), method only, written fresh.

## 1.29.0 · 2026-12-04

- New recipe `stateless-gait-cycle`: a many-legged walk as a pure function of time, with a duty-factor cycle whose stance speed equals the body speed, alternating leg groups, a lift-hang-drop swing, body dip and shudder per touchdown, footfall events and a two-bone knee with a pole. `tests/gait-recipe.test.mjs` runs the recipe's own code in Node: on 8 legs planted feet drift 1.4e-14 m against 2.49 m for a sinusoidal swing, 4 feet always down; held-out 6-leg tripod drifts 6.7e-16 m against 0.095 m, 3 feet always down, knee bone-length error 2.0e-15, shuffled frame order identical. Idea from Leonxlnx/walking-block (MIT), method only, written fresh.

## 1.28.0 · 2026-12-03

- New recipe `procedural-tree-skeleton`: a pure JavaScript tree generator with pipe-model radii at every fork, branch length from radius by one allometric law, gravity, light and a crown envelope, and blossoms weighted by skylight; drawn with one InstancedMesh. `tests/tree-recipe.test.mjs` runs the recipe's own code in Node: on held-out seed 7, 610 branches, pipe-model error 3.24e-16, allometry error 4.52e-15, skylight 0.623 on the top quartile of tips against 0.087 on the bottom. Idea from Leonxlnx/sakura-realm (MIT), method only, written fresh.

## 1.27.1 · 2026-12-03

- threewright-shaders: procedural terrain note (erode fBm before shading, coast SDF for sea cells). Idea from Leonxlnx/napali, method only.

## 1.27.0 · 2026-12-03

- `tw look --grid COLSxROWS`: mean OKLab lightness and chroma per cell, render against reference, flags each cell too grey (chroma under 0.6x), oversaturated, too dark or too bright (lightness off by more than 0.08), and warns when the two aspect ratios differ. The global score hides a one-region problem: a synthetic gradient with its top-right cell at 0.2x chroma still scores 82.8 and the grid flags only r1c4; held-out, the plugin icon with its bottom-left cell darkened by 0.15 L scores 87.8 and the grid flags only r3c1 (dL -0.095). Idea from the per-region colour check in Leonxlnx/cook (MIT), written fresh.

## 1.26.1 · 2026-12-02

- threewright-shaders `pencil-hatching` measured in three.js r186: fixture `tests/fixtures/pages/hatching` (held paper axes against screen-space strokes, `window.__swim` reprojection measure) and a browser test. Swim held 0.060 against screen 0.438 (pan 0.1 rad), 0.061 against 0.444 (tilt), 0.064 against 0.437 (pan 0.3 rad). The reference's old shot-and-diff test pointed the wrong way (held 24.3% of pixels differ, screen 2.3%) and is replaced.

## 1.26.0 · 2026-12-02

- `tw pack <page|dir> --out one.html [--max-kb N] [--bundler-dir d] [--no-check]`: one self-contained HTML from an import-map page. Module scripts are bundled to one minified IIFE with the project's rolldown or esbuild, bare imports resolve through the import map offline (as `tw vendor`), local stylesheets are inlined, a closing script tag or remote import in the payload fails, and the result is opened from its `file://` URL (tw now accepts file URLs) and must show content with no failed requests. Held-out: a 40-box post-quad page, blank from `file://` before, 745,222 bytes and 11.4% content pixels after. `html-importmap` template: 565,314 bytes. dev/ gains rolldown for the test. Idea from the single-file build in kevintngo's game (1y66rh1), written fresh.

## 1.25.0 · 2026-12-02

- `--touch` and `--safe-area t,r,b,l` on check, shot, sheet and video: mobile device metrics with a matching screen orientation and touch emulation, so `(pointer: coarse)` and orientation queries match. New `--actions` verbs `tap x,y [holdMs]`, `swipe x,y x2,y2 [ms]`, `pinch cx,cy fromHalfGap toHalfGap` and `rotate WxH`, sent as CDP touch events; they refuse to run without `--touch`. Idea from the phone mode in kevintngo/cinderwatch `tools/cdp.js` (MIT, written fresh). Tests: fixture `tests/fixtures/pages/touch` (tap, swipe, two-finger pinch gap 80 to 240, safe-area inset 47) and the mobile-shell fixture at 390x844: before, pointer fine and the turn-sideways card hidden (`[false,"none"]`); after, `[true,"grid"]`, hidden again after `rotate 844x390`.

## 1.24.1 · 2026-12-01

- inject.mjs: harvestwright provenance line in its header for the hsl-cover \__tw.triangles()\ addition. No behaviour change.

## 1.24.0 · 2026-12-01

- `tw sheet --views auto:N` (scripts/lib/cover.mjs, `__tw.triangles()` in inject.mjs): picks N views greedily by newly seen surface from 64 sphere directions (front always first), labels each by its nearest standard name (`~back-left-top`) and prints cumulative coverage % of the reachable surface, with front,right,top for comparison. Surface samples are area-uniform; visibility is an orthographic depth buffer per direction. Idea from CoVeR (arXiv 2609.08345, no code or licence released: written fresh). Test tests/cover.test.mjs (courtyard scene: auto:3 beats front,right,top; deterministic). Evaluator meshes: figure auto:3 93.1% vs front,right,top 61.4%; building 78.6% vs 35.5%. Held-out three r186 `Soldier.glb` in the product viewer: auto:3 75.9%, auto:6 86.1%, front,right,top 54.1%.
## 1.23.0 · 2026-12-01

- `tw glb-inspect <file.glb> [--json] [--strict]` (scripts/lib/glbinspect.mjs): is a rigged GLB ready to drive as a character? Height and min Y (feet at origin), skinned mesh count, each clip's duration and the root bone's horizontal travel in world metres (root motion above 10% of height), role map by keyword (idle walk run jump attack hit die) and missing roles. Test tests/glbinspect.test.mjs (offset pivot and walking root flagged; grounded in-place model passes). Held-out three r186 `Soldier.glb`: before, no tool reported roles or root motion (0 roles); after, height 1.832, grounded, 2 skinned meshes, 4 clips, roles idle/walk/run, missing jump/attack/hit/die, all clips in place (root travel 0.010 to 0.055 m).
- threewright-games: new reference `generated-characters.md` (scale to height, feet at origin, role fallbacks, strip root motion, frustumCulled off on skinned meshes, LOD from the original).
- Technique harvest of Tripo's game-asset skill (no licence file: ideas only, written fresh).

## 1.22.1 · 2026-11-29

- Claude directory: removed the accidentally committed `.wiki-verify/` folder (919 files of old release copies) and ignored it. New `directory/` folder, built by `python dev/build_directory.py`, holds only skills, kb, README, LICENSE and the manifest as Markdown/JSON, because the directory refuses scripts and HTML from non-Verified organizations. The directory submission points at that folder; the full repository is unchanged otherwise. Rebuild it before each release.

## 1.22.0 · 2026-11-29

- Knowledge: new recipe `film-timeline-director`: a scripted cinematic where a shot table (time range, camera keys, cut, handheld) drives camera, cut fades, look and audio stems from one film clock; handheld from film time, never the wall clock; `__tw` extended, never replaced. Verified: `tw check --eval` of frame 180 gave the same camera twice; `tw video` 12 s at 30 fps, 360 frames, blackdetect hits only at 0, the 6 s cut and the end. threewright-video Step 2 points to it.
- Technique harvest of MengTo/a-long-expected-party (MIT, written fresh, no code or assets reused).

## 1.21.0 · 2026-11-29

- `tw size` splits embedded base64 data URIs out of the inline bytes: an `embedded:` line per file with count and bytes by media type, and a warning when they are over half the file. Test in tests/size.test.mjs. Held-out single-file bookshelf scene: before, `tw size` called the file a packed payload and showed 0 embedded bytes; after, 8 data URIs, 2,034,456 bytes (91%: mp3 audio and webp), matching an independent count exactly.
- Knowledge: new recipe `procedural-build-up-and-pointer-ground` (staggered eased build-up of procedural parts, pointer-driven ground displacement through one shared uniform, measured draw-call and triangle budgets of seven single-file showcase scenes), verified with `tw check --strict` on r186.
- Technique harvest of MengTo's single-file three.js scenes (kage, seijaku, sylva, complete-shelf, towers, sketchbook, sublevel-studio; no licence: ideas only, written fresh, no code reused).

## 1.20.0 · 2026-11-28

- `tw video --audio page`: after the frames, tw calls the page's `window.__tw.renderAudio(seconds, sampleRate)` (an OfflineAudioContext render returned as base64 WAV), checks the RIFF header and muxes it (AAC in MP4, Opus in WebM, PCM in MOV, `-shortest`; `--sample-rate`, `--keep-wav`). A page without the hook fails with a clear error. Test: tests/fixtures/pages/page-audio (440 Hz): one AAC stream, 2.000 s against 2.000 s of video; before, the same page gave no audio stream. Held-out chirp page in WebM: Opus, 3.001 s against 3.000 s. threewright-video Steps 2 and 3 and kb `capture-stills-and-video` "Audio from the page" (loop-lock rule, music on the scene clock).
- `tw audio <module.js> --export <Class> --set k=v,...` (scripts/lib/audio.mjs): renders a DSP class (`new C(sampleRate)`, `process(buf, n, ...params)`) offline in Node and prints rms, peak, zero crossings per second and CPU per second of audio, optional 16-bit WAV. Unit test on a sine fixture (rms and zero crossings within 1%). Held-out: the Starter-Kit-Racing EngineCore gave the evaluator's numbers exactly. New kb recipe `procedural-game-audio`.
- `tw perf <page> --cull-report [--strict]` (scripts/lib/cull.mjs): flags InstancedMesh and BatchedMesh objects whose bounds span the scene or the far plane, so frustum culling never drops them. Fixture tests/fixtures/pages/cull-instanced (5 km mesh flagged, 10 m mesh not). Held-out forest page: 3000 trees over 800 m flagged (radius 574 against far 400); the same forest in 16 cells: 0 flagged. Plain `perf` only reported 1 draw call and 36000 triangles.
- Knowledge: new recipe `share-clip-and-url-state` (live WebCodecs clip, scene in a base64url hash); performance, testing, geospatial-and-globes, agent-tooling and generative-art (audio-reactive) lines.
- Technique harvest of mrdoob/codevember-2026, mrdoob/toys, mrdoob/Starter-Kit-Racing, mrdoob/slop-newyork (MIT, written fresh, no code reused) and mrdoob/sporel (no licence: ideas from notes only, code not opened).

## 1.19.1 · 2026-11-28

- threewright-shaders Step 3: matching a material to a reference photo is judged on fixed previews (plane, sphere on light, sphere on dark) against the photo's marked region, with at most 3 structure rewrites and only numbers tuned between them. Method from ShaderAgent (VAST-AI-Research, SIGGRAPH Asia 2026), written fresh; its code has no licence and its scorer is non-commercial, so nothing reused. A `matfit` search script is a backlog seed, not built.

## 1.19.0 · 2026-11-28

- kb recipe `gpu-compute-particles`: TSL compute particles in `instancedArray` storage buffers (no ping-pong), size, opacity and colour over lifetime baked to a 64x1 curve texture sampled at age/lifetime, a shared respawn with hashed seeds, one `Sprite` with `count = N`. Checked with `tw check` on WebGPU and with `?webgl` on the WebGL2 fallback (20000 particles, 2 draw calls, OK both). Notes on when a bitonic sort is worth it, bursts from a ring index, and shared curve rows. threewright-shaders `references/particles.md` points to it.
- Technique harvest of Three-VFX by mustache-dev (https://github.com/mustache-dev/Three-VFX, MIT), written fresh; no code reused.

## 1.18.0 · 2026-11-28

- `tw score <scores.json> [--look shot.json] [--min premium|showcase]` (scripts/lib/score.mjs): a ten-category visual scorecard (0-3 from active-play shots), automatic failures that override the scores, the tier (below-premium, premium: all at least 2 and mean 2.3; showcase: six at 3, mean 2.7, before/after performance numbers), what blocks the next tier, and `CHECK` lines where the `tw shot --metrics` look numbers contradict a score above 2. Exit 1 below `--min`. Six tests in `tests/score.test.mjs` (boundaries at mean 2.29 and 2.30, five against six threes, each contradiction). threewright-games `references/visual-scorecard.md`; the done checklist step reports the tier.
- `tw lint` rule `bloom-8bit`: an `EffectComposer` given its own render target with no HalfFloat or Float type in a file that uses `UnrealBloomPass` (the 8-bit target clamps HDR peaks before bloom). The source claimed the default composer clamps; three 0.186.1 `EffectComposer.js` makes a HalfFloat target by default, so the rule leaves the default alone. threewright-shaders `references/vfx-beats.md`: five beats with shares, the 50-110 ms pre-impact dip, one age-driven clock, shape families, the depth pre-pass.
- Knowledge only: threewright-games `references/legged-locomotion.md` (re-step on drift, support plane from planted feet, two-bone IK with a pole, second-order spring smoothing; not built in a page); RESEARCH.md lines on lip sync by articulator springs, an input-replay netcode note with an N-bot load test, and plain overlap tests before Rapier; threewright-assets RESEARCH.md lists procedural SDF animals as an asset route.
- Technique harvest of majidmanzarpour's three.js game skills and procedural spider (https://github.com/majidmanzarpour/threejs-game-skills, https://github.com/majidmanzarpour/threejs-procedural-spider, MIT), written fresh from notes; no anchor images or code reused.

## 1.17.0 · 2026-11-28

- Fix: `tw check`, `tw scene` and `tw perf` on a page with a hand-written post chain (the world drawn to a render target, then a full-screen quad to the canvas) reported the quad: "meshes 1, lights 0, draw calls 1" and an orthographic camera. The main scene is now the world scene (a scene of at most two meshes with no lights, drawn without culling or depth test or through a unit orthographic camera, loses to any other scene rendered in the same frames), the camera is the world's, draw calls and triangles are summed over every `render()` call of one animation frame, and a `post: N full-screen pass(es) per frame` line keeps the chain visible. New fixture `tests/fixtures/pages/post-quad` (40 boxes, 2 lights, half-size target): before meshes 1, lights 0, draw calls 1; after meshes 40, lights 2, draw calls 41. Pages with one `render()` per frame read as before.
- `tw size <dir|file> [--budget <kB>] [--by raw|gzip|brotli]` (scripts/lib/size.mjs, Node zlib only): raw, gzip 9 and brotli 11 bytes per file and in total, inline script and style bytes of HTML files, exit 1 at or over the budget, and a warning on a self-extracting (packed) payload. Held-out check on a packed single-file game: 164,805 raw, 134,209 gzip, 133,582 brotli, warning printed. Wired into the games done checklist (line 9) and kb `bundle-size`, which now records that packing lost 16% to plain brotli and a no-engine size reference.
- kb recipe `adaptive-quality` and `templates/game-starter/src/quality.ts`: a pure frame-time quality controller (moving average, 1.1 s down and 6 s up dwell, cool-downs, a 90 s bar on a level that bounced, a futility guard for scenes that are not fill-bound) with six Node trace tests; the recipe also carries a resolution governor's thresholds. kb `performance` points to it.
- Knowledge only, not rebuilt in three.js: shadow-update rotation and a position-only shadow proxy (kb `lighting-and-shadows`), a miniature-look pass list with parameters (note on recipe `pixel-art-render-target`), interface pictures drawn by the game's own renderer (threewright-games `references/hud-and-minimap.md`), and threewright-shaders `references/pencil-hatching.md` (marked untested in three.js).
- Recorded as not built in `skills/threewright/RESEARCH.md`: touch emulation for `tw`, `tw pack` single-file export and `tw perf --dpr-sweep`. `skills/threewright/harvest.json` gains r/TopologyAI.
- Technique harvest of four public games by kevintngo, written fresh from notes: Cinderwatch (https://github.com/kevintngo/cinderwatch, MIT), Lumenwake (https://github.com/kevintngo/lumenwake, MIT), Brushwild (https://github.com/kevintngo/procedural-rpg, MIT) and Voidlight (https://github.com/kevintngo/voidlight, no licence: measured numbers and ideas only, no code read while building).

## 1.16.0 · 2026-11-22

- kb `performance`: cull effects (particles, decals, fog volumes) by projected size like LOD levels, rebase the origin in large worlds (points to the geospatial TAA note), and render ray-marched fog at reduced resolution with r186 `setResolutionScale`. Measured in headless Chrome at 1920x1080: 3.29 ms full, 0.71 ms half, and empty-space clipping helps only when the step count follows the clipped length. Technique from a Reddit post on an underwater sandbox, re-measured.

## 1.15.0 · 2026-11-21

- threewright-assets: free CC-BY sources now name vinish.dev/free-3d-models (469 GLB models, CC BY 4.0) and Poly Pizza, and point to polywright's list of big free libraries.

## 1.14.0 · 2026-11-21

- `tw shot` writes `<file>.view.json` beside every capture (camera type, position, quaternion, up, fov, zoom, page time) and prints a `view:` line; `--view <file>.view.json` on shot and sheet reopens that view. Measured on the html-importmap template: a reopened view differs from the original by 0.095% (the knot keeps spinning), the default view by 28.8%. threewright-debug Step 3 takes after-shots with `--view`; geospatial scenario notes that temporal AA must see the camera's travel when the origin is rebased. Technique from a Reddit post on a Claude Code planet renderer in Unity, written fresh.

## 1.13.0 · 2026-11-21

- threewright-shaders `references/lighting-and-transparency.md`: rim lighting with matched spaces, Ashikhmin-Shirley hair, tangent requirements, one sRGB conversion, clamp order, stencil portals, double-sided alpha sorting and dithered distance fade, with three.js names checked in the 0.186.1 source. Methods from The Godot Shaders Bible (Espindola, v0.11, ch. 2 and 4), written fresh.

## 1.12.0 · 2026-11-20

- threewright-shaders `references/ray-tracing-in-shaders.md`: for ray tracers and ray marchers written in GLSL or TSL, a ray-origin offset along the geometric normal in float steps (shadow acne), a precise ray/sphere test, environment mip level from ray spread, running-mean accumulation in float render targets, and delta tracking for volumes. Every block compiles on `tests/fixtures/pages/ray-tracing`, whose `rtMeasure()` gives the quoted numbers (a fixed `tMin` of 1e-4 marks 42% of a ground plane as shadowed 10,000 units out, the offset 0%; the textbook sphere fills the frame where the stable form lands within 0.1% of the expected area); a browser test asserts them.
- threewright-shaders `references/sampling.md`: which sampler and pdf (cosine hemisphere, concentric disk, cone for sphere lights, triangle, environment-map CDF, VNDF over plain GGX), the four-times-samples rule, and fireflies (clamp versus path regularization, three-gpu-pathtracer `filterGlossyFactor`). The JS samplers are histogram-checked in `tests/sampling.test.mjs`.
- threewright-debug symptoms: shadow acne in a custom ray tracer, a hard bump terminator, jitter far from the origin. `clay-material.md`: the bump terminator fix as a documented option, unverified.
- Methods from Ray Tracing Gems (Haines and Akenine-Moller, eds., 2019, CC BY-NC-ND 4.0), chapters cited in each file; written fresh, no code or equations copied.

## 1.11.0 · 2026-11-20

- `tw feel <page> [--actions ...] [--seconds 5] [--fps 60] [--box name=x,y,w,h ...] [--player "<js>"] [--pixels] [--band x,y,w,h] [--probe "<css>"] [--out dir] [--json]` (scripts/lib/feel.mjs): game feel as numbers. The page runs on the virtual clock and every frame is read (a small screenshot, and on a three.js page the main camera). Reports input to response per key or click (per box or the whole frame; on three.js pages also frames until the camera leaves its extrapolated path by 0.05 and 0.5 units), freeze runs inside motion (hit-stop), flashes (hold, fade ms, fade shape; FAIL above 3 in any 1 s), shake bursts (camera: residual after a centred 9-frame median, frames, ms, peak units, px at the subject depth, degrees; `--pixels` or no camera: phase correlation of a band, two-pass median detrend, peak px x and y), FOV range, per-box rise and decay to 63% and 90% with curve shape (linear, ease-in, exponential, cut) and update periods, camera-hides-player share with `--player` (a world-box test between camera and player; FAIL above 2% of frames or a run over 1 s), and `--probe` class spans. Exits 1 on FAIL. The camera is read through tw's per-instance `renderer.render` wrapper: three r169+ assigns `render` on each instance, so prototype hooks never fire.
- `tw play --delays 0,300`: one run per reaction delay (ms between decision and input) and a difficulty read (decorative, delay-matters, fast-fails). `--softlock S`: status `softlock` when frames advance and input is sent but position and score stay put for S s (windows are reported on every run with a 3 s window). `result.json` gains `firstScore` (tick and time the score first rose), `score` and `softlocks`; score and position are read from common state shapes.
- `tw shot --metrics`: advisory look numbers (colour entropy, dominant colour share, edge density, contrast) with `low:` notes under 3.0 bits, over 60%, under 0.04 and under 60. Never a failure.
- `tw check` and `tw perf` print a warning when the GPU string is SwiftShader or another software renderer; `tw perf` prints it before any frame time.
- threewright-games done checklist: line 14 must show active play, not a title or menu; new line 14b (`tw feel`), 14c (a URL flag such as `?stage=N` that jumps to a stage), 12a gains `--delays` and `--softlock`, and a SwiftShader note on frame-time lines.
- Fixtures `feel-3d` (three.js chase camera), `feel-2d` (Canvas 2D), `feel-box`, `play-track`, `play-hazard`, written fresh; tests in `tests/feel.test.mjs` and `tests/play.test.mjs`.
- Methods from the 2026-11 web-game technique harvest (five published games and game-making skills measured on screen); numbers and methods only, no code, art or names in fixtures or docs. Sources: op7418/guizang-game-skill (AGPL, README ideas only), larryzpl123 Skybreak Protocol, dcjaychou Design Ridge Run, vitaminclaude Voidstruck (PolyForm Strict, played and measured only), efeislekel game-forge-claude-skill (no licence, ideas only).

## 1.10.0 · 2026-11-20

- `tw play <page|dist> [--bot bot.mjs | --monkey] [--seconds 60] [--seed 1] [--stuck 5] [--out dir]` (scripts/lib/play.mjs): closed-loop play. Each tick it reads the state (`--state`, `__game.snapshot()`, `__game.state()`, `render_game_to_text()`, or a frame hash), asks a bot's `decide(state, ctx)` or a seeded random monkey for an action in the `--actions` grammar, and sends it. Writes `trace.jsonl` and `result.json` (done, fail, timeout, crash, stuck) and `fail.png` at the failure tick; exits 1 on crash, stuck, fail or an uncaught exception. Stuck means the state or frame unchanged for `--stuck` seconds, no animation frame for 2 s, or a main thread that stops answering. Fixtures `play-clean`, `play-throw`, `play-freeze`, `play-bot`; `tests/play.test.mjs` covers crash, stuck, clean timeout, same-seed determinism, a bot run and the frame-hash fallback.
- threewright-games done checklist line 12a: a play soak over three seeds plus a goal bot.
- The bot-runner loop (snapshot, decide, act, a trace line per decision, one status file) follows VibeGame, arXiv:2610.33106 (Apache-2.0 code); written fresh from our notes, nothing copied. Stuck detection, the uncaught-exception hook and the monkey policy are additions.

## 1.9.0 · 2026-11-19

- threewright-shaders: Book of Shaders fragment rules in kb `tsl` and `seeded-randomness`, and `tw lint` rules `glsl-float-int-literal`, `glsl-step-visible-edge`, `glsl-unwrapped-time` (73 lint rules).
- kb from Real-Time Rendering 4e: bottleneck test order and ms-not-fps in `performance`, PBR value ranges and specular aliasing in `materials`, perspective aliasing and bias order in `lighting-and-shadows`; threewright-debug symptoms rows for sparkling highlights and TRAA trails.

## 1.8.0 · 2026-11-19

- threewright-shaders `references/clay-material.md`: a clay look patched into `MeshStandardMaterial` with `onBeforeCompile` (ridge pattern bumped into the normal, roughness 0.98, metalness 0), when to patch a stock material versus writing a `ShaderMaterial`, and the `customProgramCacheKey` pitfall: one versioned key per GLSL variant (`clay-v1:rings`). Fixture `tests/fixtures/pages/clay`; tests check the block and that two programs compile.
- threewright-games `references/mobile-shell.md`: turn-sideways prompt for landscape games on portrait phones, a no-WebGL fallback page with links to the game, a PWA manifest, and a loading screen with flavour text. Fixture `tests/fixtures/pages/mobile-shell`; tests check the blocks and `tw check`.
- Both ideas seen in a commercial web game demo; written fresh, nothing copied.

## 1.7.0 · 2026-11-19

- kb recipe `pixel-art-render-target`: pixel art and pixel-3D through a small `WebGLRenderTarget` with a bleed margin, a camera snapped to whole art pixels, a sub-pixel offset applied at upscale for smooth pans, and a sharp-bilinear upscale shader for fractional scales. Checked with `tw check`, `tw lint` and two `tw shot`s. Ideas from the Murder engine (isadorasophia/murder, MIT) and Cole Cecil's 2017 post on scaling pixel art; written fresh.

## 1.6.0 · 2026-11-18

- threewright-shaders `references/hit-effects-tsl.md`: the six hit-effect recipes (shield, capsule bullet holes, depth-Laplacian outline as a `RenderPipeline` output, nested beam, black hole, octave-offset fbm) in TSL for `WebGPURenderer`. Every block is in `tests/fixtures/pages/hit-fx-tsl`; a unit test keeps them identical and a browser test runs `tw check` on it (WebGPU backend, no errors, pixels drawn).
- Shield overcharge veins in both GLSL and TSL: thin lightning lines where sin-warped fbm crosses its middle value, driven by `uOvercharge` / `overcharge`. Idea from sloppysteaks69/GPU-Bandits (no licence); written fresh.
- Noted in the TSL file: `vec3(new Color())` renders black, use `color()`.

## 1.5.0 · 2026-11-18

- threewright-shaders `references/hit-effects.md`: GLSL recipes for a shield showing four hits at once (travelling rings, hex lattice, holes and red shift as strength drops), world-space capsule bullet holes (discard, glowing burnt rim, charred back faces), an ink outline from the depth Laplacian normalised by the largest nearby depth, a beam of three nested additive cylinders, a black-hole disc (polar swirl noise, Doppler-bright side, lensed arc, photon ring) and fbm with per-octave offsets and lacunarity 2.03. Every block is in `tests/fixtures/pages/hit-fx`; a unit test keeps them identical and a browser test checks all five programs link.
- Ideas from sloppysteaks69/GPU-Bandits (github.com/sloppysteaks69/GPU-Bandits, no licence) and vitaminclaude/voidstruck (github.com/vitaminclaude/voidstruck, PolyForm Strict). No code was copied; everything here was written fresh.

## 1.4.0 · 2026-11-18

- `tw lint` rule `setEffects-output-pass` (warn): an `OutputPass` inside `WebGLRenderer.setEffects([...])` tone-maps twice. kb `post-processing`: the r182 built-in effects route (`outputBufferType: HalfFloatType`, `setEffects`, emissive above 1 for bloom). 70 lint rules.
- game-starter: `?manual` runs no animation loop and `__game.advance(seconds)` steps whole ticks then renders, so shots are repeatable; done-checklist line 14a.
- kb `transparency-and-blending`: player behind walls (`GreaterDepth` silhouette) and fake light pools (additive discs, depth test off, drawn right after the ground).
- kb `geospatial-and-globes`: polygons and loops on a sphere (gnomonic point in polygon, great-circle arc crossings); `templates/globe/sphereMath.mjs` with a Node test.
- threewright-games `references/hud-and-minimap.md` (planet minimap, far-side pointers); threewright-shaders `references/particles.md`; kb `bundle-size`: one line on single-file esbuild bundles.
- Ideas from robinduckett/boo-mas (github.com/robinduckett/boo-mas). It has no licence, so no code was copied; everything here was written fresh.

## 1.3.0 · 2026-11-14

- `tw perf --fly` (fixed camera path) and `--target-ms` (fail when p95 is over). Test added.
- threewright-games `references/render-critic.md`: blind screenshot-only critic loop; done-checklist lines 15a and 15b.
- kb `generative-art`: detail presets, `prompt.txt`, path-based perf; kb `performance`: the new flags. Ideas from the Abyssal Garden thread (r/ClaudeAI, 2026-11).

## 1.2.0 · 2026-11-11

- kb recipe `fft-ocean`: Tessendorf FFT ocean patch on the CPU (choppy displacement, Jacobian foam) driving a TSL `positionNode`, a boat floated from 4 hull samples, and quality tiers that step down when frames run long; notes on moving the FFT to GPU compute with one-frame-late readback. Ideas from the web-ocean-3d demo (r/aigamedev, 2026-07, no stated licence), code written fresh. 93 entries.

## 1.1.0 · 2026-11-10

- `tw look <render> <reference>`: colour-grade match 0-100 from OKLab statistics (brightness, tint, chroma, hue, contrast, detail), composition-independent, with `--sheet` side by side, `--min` gate and `--fit look.cube` (a 3D LUT fitted toward the reference, re-scored). Idea from pittasavors7/RedditReferenceTest (MIT / Apache-2.0), re-implemented. Checked on graded pairs from real renders: scores fall in order as the grade worsens, and the fitted LUT raised a badly graded render by 54 to 68 points.
- kb recipe `tsl-loom-warp`: far landmarks loom at full height via a TSL `positionNode`, with the shadow, picking, physics and culling caveats. 92 entries.

## 1.0.0 · 2026-11-09

- First stable release. No change in behaviour from 0.6.8; the `tw` CLI, templates and knowledge base layout are now treated as stable, so breaking changes will need a 2.0.

## 0.6.8 · 2026-11-01

- threewright-games Step 2 rule 1 explains the hidden-tab delta jump that `THREE.Clock` has and a connected `THREE.Timer` avoids, the delta clamp and render interpolation (Gregory, Game Engine Architecture 2e, 2014).

## 0.6.7 · 2026-10-26

- `tw --help` lists `glb --strict` and its warning exit code, covered by a CLI test.
- Browser tests check `--save`/`--against` on a static fixture. The animated starter could change its pixel coverage between two launches on a busy machine; the separate perf test still measures that starter.
- README knowledge-base and lint counts now match 0.6.6: 91 entries, 25 topics, 69 lint rules. The handoff records the current release and the unresolved scene observation.
- The glTF Transform library entry now pins CLI 4.5.1, confirmed from npm registry metadata, matching the existing recipe pins. Its source/API review and extension caveats remain explicitly scoped to 4.5.0.

## 0.6.6 · 2026-10-26

- Round 2 books track (CGPP 3e, Gambetta): kb topic `transparency-and-blending` (coverage, transmission, glow, sorting); pitfalls for LOD switching by projected size, pixel-art texture filtering and anisotropy, composer MSAA, depth precision and shadow acne; `tw lint` note `composer-without-aa` (it fired on the bloom-webgl recipe, now fixed with a multisampled target); `tw glb` warns on BLEND double-sided materials and texture sides not a multiple of 4.
- `tw glb`: draw calls are counted per node that draws a mesh (a mesh reused by 150 plain nodes is 150 calls, an `EXT_mesh_gpu_instancing` node is one); it counted one per mesh before. A warning names 50 or more nodes that repeat a mesh and how to instance them.
- kb `models-for-the-web` Pitfalls: Blender Geometry Nodes scatters need `export_gpu_instances`, Smooth by Angle needs modifiers applied, flipped faces show as holes. Checked on Blender 5.2.1 and three 0.186.1.
- kb topic `models-for-the-web`: what a glTF model must be for three.js (PBR and ORM, KTX2, meshopt or Draco, budgets, LODs, lightmaps on `uv1`, styles, pivots, failure modes), pointing to polywright for making and fixing models; threewright-assets Step 2 links it.
- threewright-assets: with the polywright plugin installed, models to make, find, capture or fix come from polywright's asset folder (`web-threejs` target, files from `out/` per `manifest.json`).

## 0.6.5 · 2026-10-05

- Copilot-ready: a root `plugin.json` (Agent Plugins 1.0 shape: `$schema`, at most 10 lowercase-hyphenated keywords, author URL) so GitHub Copilot CLI and the awesome-copilot marketplace find the plugin; the awesome-copilot intake gates look only at `.github/plugin/`, `.plugin/` or the root, never `.claude-plugin/`. Claude Code still reads `.claude-plugin/plugin.json`; keep both versions equal. Installed with Copilot CLI 1.0.92 and `vally lint` (0.17.0) passes. The release tag v0.6.5 is the ref awesome-copilot pins.

- `tw lint` rule `typed-buffer-attribute-copies` (info): flags a `Float32BufferAttribute` (or another typed subclass) made from a variable that the same function writes again later. Those classes copy the array, so the later writes never reach the GPU, silently (LEARNINGS L-20261004-1; it cost a site project's PR #37 its whole road for a round of screenshots).

## 0.6.4 · 2026-10-04

Nothing to install with the plugin.
- `package.json` and `package-lock.json` moved from the plugin root to `dev/`. The Claude directory held 0.6.3 for content policy review because Claude Code would install from a root lockfile when a user installs the plugin; the only dependency was the dev dependency three, used by the tests. Run `npm install` and `npm test` in `dev/`.
- `tw` (CDN serving, `tw new` asset generation, `tw deprecations`), the browser tests and `evals/headless/run.py` find three in `dev/node_modules` as well as `node_modules`, and still fall back to the tw cache or `npm pack`.

## 0.6.3 · 2026-10-03

Prepared for the Claude plugin directory, which takes no binary files except images and no files over 256 KiB.
- The product-viewer model.glb and the splats scene.splat are no longer in the repository. `tw new` writes them in the new folder from the template's own script (make-model.mjs, make-splat.mjs), listed under `generate` in template.json; the model's three 0.186.1 comes from node_modules, the tw cache or `npm pack`. Both come out byte for byte the same as the files they replace. The browser tests and `evals/headless/make-inputs.mjs` generate them the same way.
- Every `npx` and `npm create` command in the knowledge base names an exact version: `@gltf-transform/cli@4.5.1`, `gltfpack@1.3.0`, `@iwsdk/cli@1.0.1`, `npm create @iwsdk@1.0.1`. The globe-gl texture URL names three-globe 2.45.3.
- plugin.json gains homepage, documentationUrl, supportUrl and privacyPolicyUrl; the README gains a Privacy section listing every network route.

## 0.6.2 · 2026-09-26

Less to run, one trigger gap closed.
- Outcome cases the no-plugin baseline also passes are marked `redundant` in evals.json (8 of 10 skills; games and curate keep theirs). `evals/headless/run.py` skips them unless `--all`, so a full pass is 37 runs instead of 69.
- threewright-r3f's description covers checking that an R3F app builds and runs; the case that missed now fires the skill 3 of 3.
- XR is dropped from the plan.

## 0.6.1 · 2026-09-26

The eval pass is complete, with a harness in the repo so the next one is one command.
- `evals/headless/`: `run.py` runs every action and outcome case through `claude -p --plugin-dir` in fresh workspaces (3 runs each plus a no-plugin baseline, resumable), and `grade.py` grades them on the trace and the disk into evals/results/headless-latest.md. `make-inputs.mjs` regenerates the input models and CSV.
- Result (69 runs, $39): every skill's action and outcome cases pass 3 of 3 through the Skill tool, except r3f outcome-1, where run 3 fired no skill. Baselines without the plugin also pass most outcome cases, so the plugin's measurable difference is the verified `tw` step (action cases).
- threewright-curate edits the knowledge base of a git checkout, never the installed plugin copy (which Claude Code refuses to edit and an update would overwrite).
- Outcome cases no longer grade the reply's wording (quotes, alt text, driver names): only files, exit codes and trace calls.

## 0.6.0 · 2026-09-26

product-viewer ships with no CDN requests, the decoder advice agrees with r186 everywhere, and a partial eval pass through the Skill tool.
- `tw vendor` also copies the files a vendored module fetches by `new URL('<relative>', import.meta.url)`. That is how r186's DRACOLoader and KTX2Loader find their WASM decoders, so vendoring them brings `libs/draco/` and `libs/basis/` along. These files are copied, not scanned for imports.
- product-viewer is marked `"vendor": true`, so `tw new` vendors it (21 files, 4.3 MB). It no longer sets a CDN transcoder path; both decoders load from next to their loaders. A Draco model and a KTX2 model check OK under `tw check --cdn offline`, and no CDN URL is left in the page.
- `tw glb` needs lines and `tw check` fix hints no longer tell you to call `setDecoderPath(...)` or `setTranscoderPath(...)`. The load-gltf-with-decoders recipe comments the transcoder path out, and loaders-and-assets no longer says KTX2 "still needs" one.
- Knowledge base: the games, video-and-turntables and generative-art scenarios no longer call game-starter, video-turntable or html-webgpu's WebGPU backend unverified, since their template.json records verified runs. video-and-turntables now points `template:` at video-turntable.
- Evals: 28 of a planned 70 headless runs through `claude -p --plugin-dir`. The Skill tool fired in all 25 with-plugin runs. Stopped on a harness fault and a classifier refusal; details and follow-ups in evals/results/2026-09-26-headless.md.

## 0.5.0 · 2026-09-26

The scroll-hero gaps from the eval runs, and the bounds warnings that misfired on landscapes.
- `tw vendor <dir|page.html> [--offline] [--dry-run]`: copies the pinned jsDelivr and unpkg modules a page imports, and their own relative and mapped imports, into `vendor/<name>@<version>/`, then points the import map at the copies. Only reached files are copied (scroll-hero: 9 files, 2.4 MB). Bytes come from node_modules, the tw cache or `npm pack`, never the CDN.
- `tw new` vendors templates marked `"vendor": true` in template.json (scroll-hero); `--no-vendor` keeps the CDN import map.
- scroll-hero follows threewright-web's Step 2: a `<picture>` poster (wide and tall, start and final view, 33 to 48 KB each) paints first, WebGL starts after first paint and the canvas fades in once a frame is drawn; with reduced motion the view holds the final keyframe while the text scrolls (0 pixels change between top and bottom, checked with `tw diff`).
- `tw shot --out x.jpg|x.webp [--quality 82]` writes JPEG or WebP (for posters); pixel stats stay PNG-only.
- `tw check` leaves backdrop objects out of the scene bounds: built-in materials with `fog: false` in a fogged scene, and objects beyond a third of `camera.far` or spanning half of it. The bounds line says how many were left out. "The camera is inside the scene bounds" no longer fires for wide, flat bounds (a landscape or floor the viewer stands on). New fixture `tests/fixtures/pages/landscape`; the campfire demo now checks clean.

## 0.4.1 · 2026-09-26

First full run of every skill's eval suite (61 cases, all passed; `evals/` at the plugin root), and the fixes it turned up.
- Evals: trigger and decoy cases through `claude plugin eval` 2.1.281 (3 runs per arm, no-plugin baseline), action and outcome cases through the evergreen tester with a no-skill baseline for each action case. Results in `evals/results/`; each skill's TESTS.md has the entry.
- Fixed: `tw video` MP4s lost the BT.709 primaries and transfer tags with ffmpeg 9.0.1; they are now written into the H.264 stream (`h264_metadata`). WebM output is now tagged BT.709 too (VP9 carries the matrix only).
- Fixed: a Git Bash path with a query string (`tw check "/c/.../page/?model=x.glb"`) was not found, because Git Bash skips its path conversion for arguments holding a `?`; tw maps `/c/...` itself on Windows.
- product-viewer wires `KTX2Loader`, so models from `gltf-transform etc1s` or `uastc` load (checked with a KTX2 model: texture shows, `tw scene` reads `map:CompressedTexture/srgb`).
- color-management: Verify named a lint rule that never existed; it now points at `tw scene`'s map colour-space label.

## 0.4.0 · 2026-09-26

The last items of the tools research list, and the KTX2 texture steps checked with KTX-Software installed.
- `tw sheet --sweep "<expr>=a,b,c"` (also `check --sheet f --sweep ...`): one tile per value from the current view, labelled, with the old value put back afterwards.
- `tw video` steps a page through `window.advanceTime(ms)` when it defines one and no `__tw.renderFrame`; the driver prints as `page advanceTime()`.
- tw shares an existing `__THREE_DEVTOOLS__` hook (the three.js DevTools extension) instead of replacing it.
- KTX-Software 4.4.2 installed on the Windows test machine; `gltf-transform etc1s` and `uastc` ran against a generated textured model and `validate` found no errors.

## 0.3.0 · 2026-09-26

tw learns to drive a page and to find leaks and shader errors; six tw bugs from the 0.2.0 handoff are fixed.
- `--actions "key KeyW 500; click 480,270; drag ...; wheel ...; type ...; wait ..."` on check, shot, sheet and video: trusted CDP keyboard, mouse, pointer and wheel input before measuring (virtual-clock waits in video).
- `tw check --cycles N [--cycle "<js>"]`: runs `window.__tw.cycle()` or the js N times and fails on steady growth of geometries, textures or programs.
- `tw shaders <page> [--dump dir]`: WebGL programs with their materials and link status, a failing shader's error lines with source context, sources written to files.
- `--labels` on shot and sheet: name tags at projected object centres (duplicates as xN, overlapping tags pushed apart), with the legend printed as text.
- `tw check --shot a.png --sheet b.png --tree`: several outputs from one browser launch.
- `tw check` prints `render_game_to_text()` output as `game:`; game-starter now defines it.
- `--color-scheme light|dark` emulates `prefers-color-scheme`; the light palettes of surface and globe are now shot and verified.
- Local paths take a query string or hash (`tw check "page/?model=x.glb"`).
- Fixed: `tw glb` bounds for `KHR_mesh_quantization` models (normalized accessor min and max are raw integers).
- Fixed: the aspect check reads the projection matrix, so a missing `updateProjectionMatrix()` is caught.
- Fixed: `tw scene` names a map's texture kind and `NoColorSpace` instead of `map:(none)`.
- Fixed: `tw video --capture canvas` recorded blank frames on render-on-demand pages; the last frame's screen passes are replayed when a step drew nothing.
- Fixed: a flat-shaded object on a plain background (two colours with real coverage) was reported as a blank canvas.

## 0.2.0 · 2026-09-26

Second release: every planned template is built, every recipe has been run, and WebGPU has been verified on a real GPU.
- New templates, all verified on Windows 11, Chrome 153 and an RTX 5060 Ti: surface, globe, product-viewer (with a generated `model.glb` and its `make-model.mjs`), scroll-hero (GSAP 3.15.0, Lenis 1.3.26) and splats.
- All ten recipes that had never been run now have been. Six needed fixes: environment-lighting leaked one geometry and one texture per swap; optimize-gltf's `--slots` values matched nothing in @gltf-transform/cli 4.5.0; dispose-a-scene, resize-and-pixel-ratio, keyboard-orbit-and-reduced-motion and upgrade-an-old-project needed corrections or missing steps.
- `tw perf`: frame-time percentiles, draw calls per frame, memory growth, `--cpu-throttle`.
- `tw check --save` and `--against`: a text diff between two runs.
- `tw shot` and `tw sheet` take `--eval` to set a state before capture.
- `tw check` pixel stats and `shot --canvas` measure the right area on a scrolled page.
- RoomEnvironment is disposed after baking in html-importmap, html-webgpu and vite-ts.
- `tw check --eval` binds `renderer`, `scene` and `camera` to the ones tw observed, so `--eval "renderer.info.render.calls"` works on pages that keep them module scoped (most do). The page's own globals still win.
- `tw check` fails on three's own deprecation warnings (`THREE.X ... deprecated`), shown under their own heading; `--strict` also fails on any other console warning. Warnings from other libraries still only print by default.
- `tw check` ignores a 404 for `/favicon.ico` (browsers request it on their own).
- `tw check` bounds for `GaussianSplat` use the splat cloud, not its quad geometry.
- npm is spawned without the Node 24 DEP0190 warning on Windows (`scripts/lib/proc.mjs`).
- Browser tests build vite-ts, r3f and game-starter and check their `dist` when the template's `node_modules` exists.
- `tw kb validate` warns on an em dash outside code fences (house style); `--strict` fails on it.
- WebGPU verified on the real backend (Windows, Chrome 153, RTX 5060 Ti): the html-webgpu template and the bloom-webgpu, tsl-custom-material and webgpu-backend-check recipes.
- bloom-webgpu: lower emissive and bloom strength and add a directional light; the old values blew the whole frame out on both backends.

## 0.1.0 · 2026-09-26

First release.
- CLI `scripts/tw.mjs` (Node 22+, no dependencies):
  - verification: `check` (with pixel evidence and `--eval`), `scene`, `shot`, `sheet`, `video` and `diff`
  - static tools: `lint`, `deprecations`, `glb`, `kb`, `templates`, `new`, `versions` and `doctor`
  - runs in containers and offline: `--cdn`, Playwright Chromium, `--no-sandbox` as root
- Knowledge base: 89 entries (23 topics, 13 scenarios, 30 libraries, 20 recipes, 3 rules) with release ranges and a current or legacy status. Nine one-page recipes were run through `tw check`. 67 stale-API lint rules, with release numbers confirmed against npm tarballs; every r186 `@deprecated` marker is covered or skipped on purpose.
- Templates, all verified with `tw check`: html-importmap, html-webgpu (WebGL 2 fallback only), vite-ts, r3f, chart-3d-scatter, video-turntable, game-starter.
- Ten skills with evergreen files and eval suites. The suites are written but not yet run.
- Research notes for ten tracks in `ai-docs/research/`.
