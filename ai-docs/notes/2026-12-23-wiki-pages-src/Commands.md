Every output on this page is filled from the threewright 1.47.0 tag-archive verification on Windows, with `tw` standing for `node <plugin>/scripts/tw.mjs`. Paths of the scratch folder are shown as `<work>`, the local server's port as `<port>`, and numbers that change from run to run with timing as `<n>`, `<h>`, `<s>` and the like. Sections marked "recorded" keep their timings, which will differ on your machine. The verification program is `ai-docs/notes/2026-12-23-wiki-verify.py` in the repository.

Add `--json` to any command for machine-readable output. An option that `tw` does not know is an error (since 1.47.0), so a typing error cannot switch a check off without a word:

```sh
tw size site/ --bugdet 300
```

```text
{{unknown option}}
```

## The command list

`tw --help` prints every command with its options; that text has [its own page](Command-List). By job:

| Job | Commands | Where |
|---|---|---|
| Does the page work? | `check`, `scene`, `shaders` | below |
| What does it look like? | `shot`, `sheet`, `diff`, `look`, `palette` | below |
| Is it fast and small enough? | `perf`, `size`, `pack` | below |
| Does an explainer show the right numbers? | `explain` | below |
| Is the code current? | `lint`, `deprecations`, `versions` | below |
| Is the model fit for the web? | `glb`, `glb-inspect` | below |
| Does the game hold up? | `play`, `feel`, `clearance`, `score`, `review` | [Testing a game](Testing-a-Game) |
| Record it | `video`, `loopseam`, `pops`, `audio` | [Videos and loops](Videos-and-Loops) |
| Start, look things up, set up | `new`, `templates`, `vendor`, `kb`, `doctor` | below |

## Verify a page

A page is a file, a folder with an `index.html`, or a URL. Local pages are served from 127.0.0.1 (Chrome blocks module imports from `file://`), and a local path may carry a query string or hash (`tw check "page/?model=x.glb"`).

### check

```sh
tw check site/
```

On the `html-importmap` starter (`tw new html-importmap site`) it prints:

```text
{{check|noexit}}
```

Line by line: `three` is the release tw detected, with how many scenes and `render()` calls it saw. `renderer` gives the main renderer's numbers for the last frame. `cdn` says the pinned jsDelivr or unpkg files were served from `node_modules` or the tw cache. `scene` and `bounds` describe the main scene: the one rendered in most frames, never an environment scene when anything else exists. `pixels` is what the canvas shows, measured against its background colour. `result` is OK or PROBLEMS FOUND. The scene count is 2 here because the starter bakes a `RoomEnvironment`. Exit code 0 on OK, 1 otherwise. What makes it fail is on [Errors and edge cases](Errors-and-Edge-Cases#what-tw-check-reports).

Page options shared by the browser commands: `--size 960x540 --dpr 1 --gl auto|gpu|swiftshader --webgpu --wait 1000 --root dir --reduced-motion --color-scheme light|dark --touch --safe-area t,r,b,l --timeout 60000 --headed --cdn auto|offline|net`. `--touch` (1.25.0) makes Chrome a touch device, so a page that shows its thumb controls only on phones shows them; `--safe-area 47,0,34,0`, together with `--touch`, adds the edges a phone keeps for its notch and home bar.

### check --eval

`--eval` prints the value of one expression after the page settles. `renderer`, `scene` and `camera` are bound to the main ones tw observed, so this works on pages that keep them in module scope:

```sh
tw check site/ --eval "renderer.info.render.calls > 0"
```

The output is the same as above with one line added before `result`:

```text
eval: true
```

```sh
tw check site/ --eval "scene.getObjectByName('knot').material.color.getHexString()"
```

```text
eval: "3fa7ff"
```

Join steps with commas: `"(__tw.setProgress(1), hide())"`. A list of statements with `;` runs as well, but then `scene`, `camera`, `renderer` and `find` are only there if the page itself made them global.

The value is printed and not judged: `false` still ends in `result: OK`. An expression that throws fails the check (since 1.47.0; before that it passed, and a name the scene does not have could print nothing at all):

```sh
tw check site/ --eval "find('nobody').material"
```

```text
{{check eval failed|lines=^(CHECK|  --eval|result)}}
```

So a claim can be made part of the check: `--eval "score > 0 || (() => { throw new Error('no score') })()"`.

### check --save and --against

```sh
tw check site/ --save before.json
tw check site/ --against before.json
```

The first run adds `saved before.json`; the second compares renderer and scene counts, object types, problems and the changed frame region:

```text
{{check save against|lines=^against}}
```

The starter animates, so two runs of the unchanged page can also differ by a few percent of the frame, and the line then names the changed region. A static page always prints `no changes`.

### check --actions

`--actions` sends input before the page is judged. The test page keeps a list of the events it received, which `--eval` prints:

```sh
tw check input/ --actions "key KeyW 50; click 100,80; wheel 240,135 120" --eval "__events"
```

The line before `result`:

```text
{{check actions|lines=^eval}}
```

The verbs are `key KeyW 500` (hold for 500 ms), `click 480,270`, `drag 100,100 300,120`, `move 300,120`, `wheel 480,270 -120`, `type hi` and `wait 500`; with `--touch` also `tap`, `swipe`, `pinch` and `rotate WxH`. `shot`, `sheet`, `video`, `feel` and `clearance` take the same option. A page that defines `render_game_to_text()` gets its text printed as `game:`.

### check --cycles

Three.js frees nothing by itself: a scene that is built again and again without `dispose()` fills the graphics memory. `--cycles 4` runs the page's `window.__tw.cycle()` four times and compares the counts:

```sh
tw check input/ --cycles 4
```

```text
{{check cycles|lines=^(cycles|result)}}
```

The same page with a cycle that adds a mesh each time and never disposes of it:

```sh
tw check input/ --cycles 4 --cycle "scene.add(new (find('box').constructor)(find('box').geometry.clone(), find('box').material))"
```

```text
{{check cycles leak|lines=^(cycles|CHECK|  geometries|result)}}
```

Exit code 1 on steady growth of geometries, textures or programs.

Other `check` options: `--strict` also fails on any console warning (three's own deprecation warnings always fail), and `--shot a.png --sheet b.png --tree` makes extra outputs in the same browser launch.

### scene

```sh
tw scene site/
```

```text
{{scene|noexit}}
```

`--depth 6 --max 80` limit the tree; long runs of similar siblings are collapsed.

### shot and sheet

```sh
tw shot site/ --out shot.png
```

```text
{{shot|noexit}}
```

`--canvas` captures the canvas alone, `--alpha` keeps transparency, `.jpg` or `.webp` write that format (`--quality 82`) for a poster, and `--eval "<js>"` sets a state first (`scrollTo(0, 2000)`).

Every shot also writes `shot.png.view.json` with the camera's place (1.14.0). `--view` opens exactly that view again, on a changed page too, so a before and after can be compared:

```sh
tw shot site/ --view shot.png.view.json --out again.png
```

```text
{{shot view|noexit}}
```

`--metrics` (1.11.0) adds four numbers about the picture. They are hints and never a failure:

```sh
tw shot site/ --out metrics.png --metrics
```

```text
{{shot metrics|noexit}}
```

A sheet puts several angles (`--views current,front,right,top`) in one image:

```sh
tw sheet site/ --out sheet.png
```

```text
{{sheet|noexit}}
```

`--views auto:3` (1.24.0) picks the three angles that show the most of the surface, and says how much:

```sh
tw sheet site/ --views auto:3 --out auto.png
```

```text
{{sheet auto|noexit}}
```

`--sweep "find('knot').material.roughness=0,0.5,1"` makes one tile per value from the current view and puts the old value back afterwards; `--labels` (on `shot` too) draws name tags on objects and prints the legend as text.

### diff

```sh
tw diff shot.png shot.png
```

```text
{{diff|noexit}}
```

`--threshold 0.1` is the per-channel tolerance, `--max 0.001` the share of pixels allowed to differ, `--out d.png` writes the difference. Exit code 1 on FAIL.

### perf

```sh
tw perf site/ --seconds 2
```

```text
{{perf|noexit}}
```

The frame times are left out here because they change every run. Headless Chrome ran at a 60 fps vsync cap on the test machine, so fps says little: read p95, p99 and max. `--cpu-throttle 4` slows the CPU, `--target-ms 16.7` fails when p95 is above that, and `--fly "<js using u>"` moves the camera during the run (1.3.0).

### perf --ab (recorded)

Is a change faster, or is it noise? `--ab` (1.44.0) runs both pages in turn, each time in a fresh browser: A B, B A, and so on. Here `slow/` does 25 ms of extra work in every frame:

```sh
tw perf fast/ --ab slow/ --seconds 2
```

```text
{{perf ab (recorded)|noexit}}
```

A page against itself:

```sh
tw perf fast/ --ab fast/ --seconds 2
```

```text
{{perf ab same (recorded)|noexit}}
```

The noise floor is half the 95% confidence interval of the gap (since 1.46.1; before that, two or three rounds could name a winner between identical pages). More rounds (`--rounds 8`) find smaller gaps. Two rounds only show large ones.

### perf --cull-report

An `InstancedMesh` is drawn whole or not at all. When its instances are spread over the whole world, the camera always sees a corner of it and nothing is ever skipped. The test page has one such mesh and one that is fine:

```sh
tw perf cull-instanced/ --seconds 1 --cull-report
```

```text
{{cull report|noexit}}
```

`--strict` makes the exit code 1 (1.20.0).

### video

```sh
tw video site/ --out turn.mp4 --seconds 1 --fps 10
```

```text
{{video|noexit}}
```

Formats, transparent backgrounds, sound, HDR and the checks for finished frames are on [Videos and loops](Videos-and-Loops).

### shaders

```sh
tw shaders bad-shader/
```

On the repository's `tests/fixtures/pages/bad-shader` page, whose fragment shader uses an undeclared `glowColour`:

```text
{{shaders bad shader}}
```

`--dump dir` writes each program's `.vert` and `.frag`. It lists WebGL programs only; WebGPU WGSL errors show up in `tw check`.

### explain

An interactive explainer shows numbers that a model computes. `explain` (1.41.0) goes through every step of `window.__explain`, compares each number on the page with the model, and looks at the callouts:

```sh
tw explain explain-clean/
```

```text
{{explain clean|noexit}}
```

On a page with three planted faults (a number typed by hand, two callouts on top of each other, one callout too many):

```sh
tw explain explain-drift/
```

```text
{{explain drift|noexit}}
```

What a page has to offer is in [explainers.md](https://github.com/m4bwav/threewright/blob/main/skills/threewright-docs/references/explainers.md). Exit code 1 on a finding.

### look

How close is the colour of a render to a reference picture? `look` compares brightness, tint, chroma, hue, contrast and detail, so the camera does not have to match. The reference here is the starter with a warm floor and background:

```sh
tw look shot.png warm.png --fit warm.cube --sheet look.png
```

```text
{{look|noexit}}
```

`--fit` writes a colour table for three's `LUTPass` and says what the score would be with it. `--min 70` fails below a score. One number can hide a single wrong corner, so `--grid` (1.27.0) judges parts of the picture:

```sh
tw look shot.png warm.png --grid 3x2
```

```text
{{look grid|noexit}}
```

### palette

In a technical picture, colour should mark the one thing to look at. `palette` (1.42.0) counts the groups of strong colours in a page or a picture:

```sh
tw palette colour-heldout-locked/
```

```text
{{palette locked|noexit}}
```

```sh
tw palette colour-heldout-rainbow/
```

```text
{{palette rainbow|noexit}}
```

`--accents 2` and `--max-share 0.25` are the limits it uses. Exit code 1 on `FAIL`. A page drawn from a brand's own colours needs other limits, or does not need this check.

## Static tools

### lint

```sh
tw lint old/
```

On an r150-era page (`old/index.html`):

```html
<!doctype html>
<script src="https://unpkg.com/three@0.150.0/build/three.min.js"></script>
<script src="https://unpkg.com/three@0.150.0/examples/js/controls/OrbitControls.js"></script>
<script>
  const renderer = new THREE.WebGLRenderer();
  renderer.physicallyCorrectLights = true;
  const controls = new THREE.OrbitControls(camera, renderer.domElement);
  const box = new THREE.BoxBufferGeometry(1, 1, 1);
</script>
```

it prints:

```text
{{lint old page}}
```

Each finding names the rule, the release that changed the API and the fix. The first line is the release lint assumed: here read from the pinned URL; otherwise `--target r186`. Exit code 1 when there is an error; `--strict` also fails on warnings. `--md` also lints the code fences of markdown files found in a folder; a markdown file named on the command line is always linted.

Rules with severity `info` are notes. The 0.6.6 note `composer-without-aa` fires on an `EffectComposer` with no multisampled target and no AA pass (`post/bloom.js`):

```js
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new OutputPass());
```

```text
{{lint composer}}
```

A note does not change the exit code. Give the composer a multisampled target and the note goes:

```js
import { WebGLRenderTarget, HalfFloatType } from 'three';

const target = new WebGLRenderTarget(innerWidth, innerHeight, { type: HalfFloatType, samples: 4 });
const composer = new EffectComposer(renderer, target);
```

```text
{{lint composer fixed}}
```

The 0.6.5 note `typed-buffer-attribute-copies` (`wave/wave.js`):

```js
function makeWave(count) {
  const positions = new Float32Array(count * 3);
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  for (let i = 0; i < count; i++) positions[i * 3 + 1] = Math.sin(i);
  return geometry;
}
```

```text
{{lint typed buffer attribute}}
```

### glb

```sh
tw glb forest.glb
```

On a model with one tree mesh placed by 150 plain nodes:

```text
{{glb forest}}
```

From 0.6.6, draw calls are counted per node that draws a mesh, and 50 or more nodes that repeat a mesh get the warning. The same 150 trees as one `EXT_mesh_gpu_instancing` node:

```sh
tw glb forest-instanced.glb
```

```text
{{glb forest instanced}}
```

A double-sided card with `alphaMode` BLEND and a 1000 x 750 texture gets the two other 0.6.6 warnings:

```sh
tw glb cards.glb
```

```text
{{glb cards}}
```

The exit code is 0 with warnings. `--strict` makes it 1 when there is any warning (`tw --help` does not list `--strict` for `glb`; it is in `scripts/lib/glb.mjs`):

```sh
tw glb cards.glb --strict
```

```text
{{glb strict}}
```

`--json` gives the full report:

```sh
tw glb forest-instanced.glb --json
```

```text
{{glb json|noexit}}
```

Other warnings `glb` gives (from `scripts/lib/glb.mjs`): required extensions GLTFLoader does not handle, files over 5 MB and over 10 MB, over 500k and over 2M triangles, over 200 draw calls, textures over 2048 px, more than 32 MB of uncompressed texture memory without KTX2, primitives without normals, a model over 100 units or under 0.01 units across, and missing external images or `.bin` buffers. `needs:` lines name the decoder an extension needs.

### glb-inspect

`glb` asks whether a model is light enough. `glb-inspect` (1.23.0) asks whether a character can be driven by code: does it stand on its feet, which clips does it have, and does a clip carry the body away by itself?

```sh
tw glb-inspect walker.glb
```

```text
{{glb-inspect|noexit}}
```

`--strict` exits 1 on any warning.

### size

```sh
tw size site/ --budget 300
```

```text
{{size|noexit}}
```

A kB is 1,000 bytes. Without `--by raw` or `--by brotli` the budget counts gzip, and exit code 1 means at or over it. The warning (since 1.46.1) says what is not in the number: this page loads three.js from a CDN, which the visitor downloads too. For a true total, look at a folder after `tw vendor`, or at a packed page.

### pack

`pack` (1.26.0) turns a page with an import map into one HTML file that opens by double-click. It needs `rolldown` or `esbuild` from your project, or from `--bundler-dir`:

```sh
tw pack site/ --out one.html
```

```text
{{pack|noexit}}
```

It opens the result from its `file://` address, where the page has to draw something without a failed request. `--max-kb 800` fails above a size. The packed page with three.js inside, measured:

```sh
tw size one.html
```

```text
{{size one file|noexit}}
```

### kb

```sh
tw kb search "transparency sorting"
```

```text
{{kb search}}
```

```sh
tw kb show models-for-the-web --section Budgets
```

```text
{{kb show models budgets}}
```

```sh
tw kb list --kind rule
```

```text
{{kb list rule}}
```

`kb index` regenerates `kb/INDEX.md` and `kb/index.json`, `kb validate [--strict]` checks every entry against `kb/SCHEMA.md`, and `kb note <slug> "<text>"` adds a dated note. More on [The knowledge base](Knowledge-Base).

### new, templates and vendor

```sh
tw new html-importmap site
```

```text
{{new|noexit}}
```

`--force` writes into a folder that is not empty; templates marked `"vendor": true` (product-viewer, scroll-hero) are vendored unless `--no-vendor`. `tw templates` lists the starters: see [Templates](Templates).

```sh
tw vendor site/ --dry-run
```

```text
{{vendor dry run|noexit}}
```

Without `--dry-run` it copies those pinned CDN modules, their own imports and the files they fetch by `new URL(..., import.meta.url)` (the Draco and KTX2 decoders since r186) into `vendor/`, and rewrites the import map. The bytes come from `node_modules`, the tw cache or `npm pack`, never the CDN.

### deprecations and versions

With three installed in `dev/` (`npm ci` there):

```sh
tw deprecations
```

```text
{{deprecations|noexit}}
```

```sh
tw versions --check
```

On 2026-12-23 it printed (the list changes as packages release):

```text
{{versions check|noexit}}
```

Exit code 1 when anything is behind.

### doctor

`tw doctor` checks Node, Chrome, ffmpeg, npm, CDN reach, and WebGL and WebGPU in headless Chrome; its output is on [Getting started](Getting-Started#check-the-machine).
