# Changelog: threewright-assets

Every change to [SKILL.md](SKILL.md) and its companions, newest first, each with the reason. Reasons cite findings in [RESEARCH.md](RESEARCH.md) (`R-`), lessons in [LEARNINGS.md](LEARNINGS.md) (`L-`), and test runs in [TESTS.md](TESTS.md) (`T-`). State in `evergreen.json`. Protocol: the installed evergreen plugin (`protocol: "plugin"` in evergreen.json).

Entry shape: `### C-YYYYMMDD-n · date · one-line summary`, then `because:` (IDs or "user request"), `files:` (file and section), and a sentence on what changed. Cite section headings, not line numbers.

### C-20261221-1 · 2026-12-21 · Generator licences, Rocketbox avatars, `ktx` alone
- because: R-20261221-1
- files: SKILL.md (Step 2 items 2 and 3, Step 3), RESEARCH.md; kb/libraries/spark.md, kb/libraries/gltfpack.md, kb/recipes/optimize-gltf.md, kb/topics/gaussian-splats.md, kb/topics/loaders-and-assets.md, kb/scenarios/splat-scenes.md, kb/scenarios/avatars-and-characters.md

Step 2 says to read the generator plan's licence first and names a source of rigged people. Step 3 asks for `ktx` 4.4.0 or newer and no longer for `toktx`. Triggers unchanged, evals not re-run.

### C-20261121-1 · 2026-11-21 · Step 2 names vinish.dev free models and Poly Pizza
- because: user request (vinish.dev fetched 2026-11-21: 469 original models, CC BY 4.0, commercial use, no login)
- files: SKILL.md (Step 2: source or make). Points to polywright's routes.md for the fuller list; triggers unchanged, evals not re-run.

### C-20261022-1 · 2026-10-22 · Blender export pitfalls in models-for-the-web; tw glb counts draw calls per node
- because: books track 7 (Blender books, Conlan ch. 4 on flipped faces; the Geometry Nodes book on instances), checked on Blender 5.2.1 and three 0.186.1
- files: kb/topics/models-for-the-web.md (Pitfalls, Notes); scripts/lib/glb.mjs (report); tests/unit.test.mjs
- Three pitfalls: a Geometry Nodes scatter needs `export_gpu_instances=True` (loaded as 3 InstancedMesh, 22 draw calls, against 463 for one node per copy), Smooth by Angle is dropped unless modifiers are applied, flipped faces show as holes (polywright counts and fixes them). `tw glb` counted one draw call per mesh even when many nodes reused it; it now counts per node and warns when 50 or more nodes repeat a mesh.

### C-20261017-2 · 2026-10-17 · Knowledge of the models themselves: kb topic models-for-the-web
- because: user request: each plugin carries 3D modelling knowledge for its topic and points to polywright; R-20261017-1
- files: kb/topics/models-for-the-web.md (new); ai-docs/research/2026-10-17-models-for-the-web.md (new); SKILL.md (Step 2, item 6)
- A new kb topic covers what a glTF model must be for three.js (format and axes, PBR and ORM, KTX2, meshopt or Draco and quantization, draw calls, instancing, LODs, lightmaps on `uv1`, vertex colours, styles, animation, pivots, budgets, failure modes, how to verify) and links to polywright's contract and its web page for making and fixing models. Step 2 points to it in one line.

### C-20261017-1 · 2026-10-17 · Step 2 hands model requests to polywright when it is installed
- because: user request (polywright HANDOFF owed item 6: siblings call polywright through the folder contract)
- files: SKILL.md (Step 2)
- Step 2 gains item 5: with polywright installed, a model to make, find, capture or fix is asked for through polywright's asset folder contract with the `web-threejs` target, and the files in `out/` listed by `manifest.json` are loaded. Without polywright the existing steps stand.

### C-20260926-4 · 2026-09-26 · Decoder paths are optional in r186: recipe, topic and tw hints agree
- because: ai-docs/HANDOFF.md (Not done, item 2); the recipe's own 2026-09-26 note found `setTranscoderPath` optional, while the topic still said it was needed
- files: kb/recipes/load-gltf-with-decoders.md (Code, Notes); kb/topics/loaders-and-assets.md (Essentials); scripts/lib/glb.mjs and hints.mjs (needs lines and fix hints)
- The recipe leaves `setTranscoderPath` commented out like `setDecoderPath`; the topic says the transcoder resolves next to the module; `tw glb` and `tw check` hints no longer tell you to set a path.

### C-20260926-3 · 2026-09-26 · KTX-Software prerequisite in Step 3; quantized bounds fixed
- because: ai-docs/HANDOFF.md (Not done, items 3 and 5)
- files: SKILL.md (Step 3); kb/recipes/optimize-gltf.md (Verify, Notes)
- Step 3 names the KTX-Software tools the etc1s and uastc steps need. `tw glb` bounds are right for quantized models now, so the recipe no longer says to ignore them.

### C-20260926-2 · 2026-09-26 · Asset recipes run; splats template added
- because: ai-docs/HANDOFF.md steps 3 and 4
- files: kb/recipes/optimize-gltf.md, load-gltf-with-decoders.md, export-glb.md (Code, Verify); kb/topics/gaussian-splats.md; templates/splats
- optimize-gltf's `--slots` values matched no texture slots in @gltf-transform/cli 4.5.0 and were fixed. The decoder and export recipes ran unchanged. The splats template loads a generated `.splat` file with `SPLATLoader`.

### C-20260926-1 · 2026-09-26 · Created as an evergreen unit
- because: user request (ai-docs/HANDOFF.md step 6)
- files: SKILL.md, RESEARCH.md, LEARNINGS.md, TESTS.md, evergreen.json, evals/evals.json
- Initial version. Tier `moderate`, interval 30 days. See R-20260926-1 for the research basis; the first test run is logged in TESTS.md.
