# Research: threewright-shaders

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: TSL, node materials, compute and node post-processing in three.js, the WebGL shader path, and shader tooling. Tier `fast`. Last refresh 2026-09-26; next due 2026-10-10.

## Current understanding

- TSL is the forward shader path: node materials compile to WGSL or GLSL and run on WebGPURenderer and its WebGL 2 backend; RenderPipeline with pass() and display nodes is the WebGPU post-processing path (direction research). Settled.
- GLSL ShaderMaterial, onBeforeCompile and EffectComposer are current on the WebGL path and unsupported on WebGPURenderer; r184 added a limited bridge for node materials in WebGLRenderer. Settled.
- Renames to lint: PostProcessing to RenderPipeline (r183), label() to setName() (r179), cache() to isolate() (r181), PI2 to TWO_PI (r181), directionToColor and friends (r185). Settled.
- The TSL Guide (threejs.org/tsl/) arrived just before r186; three ships a Transpiler (GLSLDecoder, ShaderToyDecoder, TSLEncoder, WGSLEncoder). Moving.

## Open questions

- Performance of node material setup on WebGPU (issues report 16x to 36x slower initialization).
- Which pmndrs libraries gain TSL support.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `three.js TSL <year>`, the TSL Guide changelog, `webgpu_*` examples added since the last check
- `three.js RenderPipeline node post-processing <year>`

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

Best sources: threejs.org/tsl and docs pages, the three.js webgpu examples source, the installed three source, Maxime Heckel and Codrops TSL articles, the direction research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261204-3 · 2026-12-04 · Harvest: stochastic tiling that fades before the offset jumps
- Summary: to stop one tileable texture reading as wallpaper on a 20 m facade, sample it on a triangle lattice in UV space: each lattice cell gets its own random UV offset, and each pixel blends the three cells around it by barycentric weight. The weight of a cell must reach zero on the edge opposite its vertex, so a sample is gone before its offset changes; a lattice that does not fade that way shows hard rectangular patches, which is worse than plain repeats. Then sharpen the weights (raise to a power and renormalise) so most pixels stay dominated by one tile; a flat three-way blend averages away the contrast the texture was authored with. Use the gradients of the unoffset UV for the mip level, or the cell seams sparkle. Add world-space macro variation, dust on up-facing normals and edge wear on top. Same idea for normal and ORM layers, with the same offsets.
- Track: subject
- Sources: https://github.com/Leonxlnx/claude-of-duty (MIT; README method, world shader read to confirm the fade and sharpening)
- Magnitude: minor (note, no code yet)
- Applied: none (seed)

### R-20261204-2 · 2026-12-04 · Harvest: big ray-marched scenes, cone pre-pass and one program per hit kind
- Summary: for a height-field or SDF world too heavy for one shader. (1) Cone pre-pass: march one cone per 4x4 pixel block at quarter resolution, stopping when the distance bound drops under the cone radius; store that distance, and start every primary ray of the block there, so full-resolution rays skip the empty sky and air. (2) Split shading: the primary trace writes a small G-buffer (hit distance, hit kind, cell id) to float targets, then one full-screen pass per hit kind (terrain, trees, rocks, water) shades only its own pixels (discard the rest, additive blend). (3) Each pass compiles the same source with `#if` switches resolved and unreachable functions dropped, so no program holds every material. The source reports the single program committed 45 to 50 GB of driver memory on an AMD iGPU, split passes about 6 GB (its README; not reproduced here). threewright-shaders has no recipe for this: a backlog seed for a ray-marching performance section in references/ray-tracing-in-shaders.md, tested on the fixture by timing a terrain march with and without the pre-pass.
- Track: subject
- Sources: https://github.com/Leonxlnx/procedural-alpine-lake (no licence: method from the README only, no code read for this note)
- Magnitude: minor (note, no code yet)
- Applied: none (seed)

### R-20261204-1 · 2026-12-04 · Harvest: blackbody fire colour as a lookup texture
- Summary: fire, embers and hot metal coloured from temperature, not a hand gradient. Integrate Planck radiance against the CIE 1931 2-degree curves at 10 nm, convert XYZ to linear sRGB, store chromaticity normalised to luminance 1 in RGB and log2 luminance relative to 1500 K in A, 256 texels over 500-4000 K; the shader reads colour x exp2(contrast x A). Contrast 1 is physical, 0.4-0.7 the production look; optional Bradford white balance to a chosen blackbody white. threewright has no fire, smoke, volume or blackbody recipe: a backlog seed for kb/recipes/blackbody-fire-colour.md with a numeric test (1000 K, 1500 K, 3000 K texels against a reference Planck table).
- Track: subject
- Sources: https://github.com/Leonxlnx/procedural-fire (MIT, Leonxlnx; research/rendering.md and its WGSL blackbody note), CIE 1931 colour matching functions
- Magnitude: minor (note, no code yet)
- Applied: none (seed)

### R-20261128-1 · 2026-11-28 · Harvest: VFX beats and the HDR bloom target
- Summary: five-beat VFX timing (anticipation, telegraph, impact with a 50-110 ms dip, payload, aftermath), shape families per effect and a depth pre-pass for soft layers, from https://github.com/majidmanzarpour/threejs-game-skills (MIT, majidmanzarpour), written fresh into references/vfx-beats.md. The source says the default EffectComposer clamps HDR at 8 bits; three 0.186.1 `EffectComposer.js` line 69 makes a HalfFloatType target by default, so only a hand-passed target without a type clamps. `tw lint` rule `bloom-8bit` targets that case.
- Track: subject
- Sources: https://github.com/majidmanzarpour/threejs-game-skills (MIT, majidmanzarpour); three 0.186.1 examples/jsm/postprocessing/EffectComposer.js, UnrealBloomPass.js
- Magnitude: minor (new reference and lint rule; the source's claim corrected)
- Applied: C-20261128-1

### R-20261120-1 · 2026-11-20 · Ray Tracing Gems (2019): methods that carry to shader ray tracers in the browser
- Summary: Haines and Akenine-Moller (eds.), Ray Tracing Gems, Apress/NVIDIA 2019, CC BY-NC-ND 4.0. Carries: self-intersection offsets along the geometric normal scaled by coordinate magnitude (ch. 6, Wachter and Binder); precise ray/sphere roots (ch. 7, Haines, Gunther, Akenine-Moller); bump terminator shadowing (ch. 12, Conty Estevez, Lecocq, Stein); Monte Carlo sampling, the sampling zoo and firefly suppression (ch. 15 and 17, Pharr; ch. 16, Shirley et al.); environment mip from ray cones (ch. 21, Akenine-Moller and Nilsson); delta tracking (ch. 28, Raab). Does not carry: DXR host setup and RTX pipelines (ch. 3, 9, 10, 13, 14) and the 2019 hybrid engines (Parts V, VI). Dated: GGX normal-distribution sampling; VNDF is current (three r181+ PMREM). three-gpu-pathtracer 0.0.28 exposes `WebGLPathTracer.filterGlossyFactor` (typed, not in its README). Paraphrased; no code or equations copied (NoDerivatives).
- Track: subject
- Sources: D:/m4bwa/Claude/Projects/Ai/technique-harvest/ai-docs/books/ray-tracing-gems/notes.md (local book notes); npm three-gpu-pathtracer@0.0.28 src/index.d.ts
- Magnitude: 0.3
- Applied: C-20261120-1

### R-20261011-1 · 2026-10-11 · Subject and testing: DirectRenderPipeline has no MSAA on WebGL 2; three.js tests TSL by numbers; `range()` changes in r187
- Summary: three.js #34947 (r186, Chrome 155): DirectRenderPipeline on the WebGL 2 fallback gives aliased edges even with `antialias: true`; closed as not planned, documented for r187 (PR #34954), and called a pipeline for special cases, mainly XR. PR #34331 (shipped in r186) adds `gpuTest` and `gpuFuzzTest`: assertions write actual and expected values to storage buffers, read them back and compare on the CPU with tolerances, on WebGPU and the WebGL 2 fallback under headless Puppeteer, skipping a backend that fails to start; a way to check TSL math by its numbers rather than an image (point; an eval asserting compute output read back with `getArrayBufferAsync` is a candidate). Dev (r187): RangeNode now uses `hash()` (#34897, #34920), so scenes using TSL `range()` will look different after the upgrade and a before/after diff will show it. The Linux headless WebGPU flag fix (threewright R-20261011-1) applies to Step 3's backend check. Tooling: the dgreenheck TSL skill stalled; no TSL MCP server.
- Track: subject, testing, tooling
- Sources: https://github.com/mrdoob/three.js/issues/34947, https://github.com/mrdoob/three.js/pull/34954, https://github.com/mrdoob/three.js/pull/34331, https://github.com/mrdoob/three.js/commits/dev
- Magnitude: 0.3
- Applied: threewright:C-20261011-1 (kb/topics/post-processing.md)

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: TSL direction, post-processing split, renames. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: subject
- Sources: ai-docs/research/2026-09-26-direction.md, ai-docs/research/2026-09-26-core-r160-r186.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
