# Research: threewright-assets

Findings that back [SKILL.md](SKILL.md). Changes they caused are logged in [CHANGELOG.md](CHANGELOG.md); procedural lessons live in [LEARNINGS.md](LEARNINGS.md); test runs and their evidence in [TESTS.md](TESTS.md); schedule and state in `evergreen.json`. Protocol: the evergreen plugin's `protocol/PROTOCOL.md`. Full research notes: `../../ai-docs/research/`.

Topic: glTF tooling and compression, CC0 asset sources and licences, 3D asset generation tools and MCP servers, splat formats. Tier, last check and next due date: `evergreen.json`.

## Current understanding

- glTF or GLB is the web format; glTF Transform 4.5.1 (inspect, validate, optimize) and gltfpack 1.3.0 cover compression (meshopt, Draco, KTX2, WebP) (tools research). KTX2 needs only the `ktx` program of KTX-Software 4.4.0 or newer; 4.4.2 is the newest stable one. Settled.
- CC0 sources: Poly Haven (HDRIs, textures, models; its API asks for a visible credit), ambientCG, Kenney, Quaternius. Mixamo is unmaintained. Settled.
- Generation: Meshy (official MCP and CLI), Tripo (CLI), open models (TRELLIS.2, TripoSG); Blender through MCP bridges; all outputs need tw glb and validation. Meshy's free plan gives CC BY 4.0, its paid plans give ownership. TRELLIS.2 is MIT but needs nvdiffrast, which allows non-commercial use only. Moving fast.
- Splat files: `spz` writes version 4 and `splat-transform` writes SOG version 3 by default. Spark 2.4.0 reads SPZ 4 and misreads SOG 3, so write SOG with `--sog-version 2` until Spark releases its fix of 2026-12-08. Moving.
- tw glb reports size, draw calls, texture pixels, extensions and the decoders they need, bounds and budget warnings without reading binaries into context. Verified on five sample models 2026-09-26.

## Open questions

- Licence terms of the other AI generators for commercial use. Tripo's terms page refused the fetch on 2026-12-21.
- KHR_gaussian_splatting compression companions: none merged on 2026-12-21; SPZ, L-GSC and EGSC are open pull requests.

## Search plan

Four tracks; every refresh runs at least one query on each, scoped to the period since the last refresh (add the year or month).

Subject:

- `gltf-transform releases`, `gltfpack release`, `KTX-Software release`
- `text to 3D API <year>` license, `Poly Haven API` terms, https://docs.meshy.ai/en/api/changelog
- https://github.com/donmccurdy/glTF-Transform/discussions, https://github.com/zeux/meshoptimizer/discussions, the Spark and splat-transform releases

Tooling:

- Shared by the ten threewright units and run once per round: the tooling, practice and testing tracks of [threewright's search plan](../threewright/RESEARCH.md).

Practice:

- Shared, see Tooling.

Testing:

- Shared, see Tooling.

Best sources: glTF Transform docs, meshoptimizer repo, Khronos glTF extensions and validator, Poly Haven and ambientCG sites, the tools research note. Noisy: SEO "best three.js libraries" listicles, scraped MCP directories, answers older than a year without a release number.

## Findings log

Newest first.

### R-20261221-1 · 2026-12-21 · Subject and tooling: splat file versions, `ktx` alone, generator licences, rigged avatars
- Summary: `splat-transform` has written SOG version 3 by default since 3.11.0, and Spark 2.4.0 shows such files with wrong opacity and rotation (issue 520); the fix is merged and not released. glTF Transform calls only `ktx`, and KTX-Software 5 (release candidate) drops `toktx`. KHR_meshopt_compression is still a release candidate. Meshy: free plan CC BY 4.0 with a credit line, paid plans own the model; `meshy-7` generation ends 2026-12-31, `meshy-6` 2027-01-28, and the local MCP server and the v1 endpoints that have a v2 stop on 2027-03-15. TRELLIS.2 is MIT but depends on nvdiffrast, which is licensed for non-commercial use only. Microsoft's 115 Rocketbox avatars exist as optimized GLB with 25 shared clips and face shapes (MIT, 0.1.0; not tried here), which helps where Mixamo is no longer maintained.
- Track: subject, tooling
- Sources: https://github.com/sparkjsdev/spark/issues/520, https://github.com/sparkjsdev/spark/pull/506, https://github.com/playcanvas/splat-transform, https://github.com/nianticlabs/spz, https://github.com/KhronosGroup/KTX-Software/releases, https://help.meshy.ai/en/articles/9992001-can-i-use-my-generated-assets-for-commercial-projects, https://docs.meshy.ai/en/api/changelog, https://raw.githubusercontent.com/NVlabs/nvdiffrast/main/LICENSE.txt, https://github.com/ch-bas/rocketbox-threejs
- Magnitude: 0.45 (one export step and the licence advice changed)
- Applied: C-20261221-1

### R-20261128-1 · 2026-11-28 · Asset route: procedural SDF animals
- Summary: majidmanzarpour's MIT SDF animal library builds animals from signed distance fields with species as data, seeded variation and a worker build, then bakes meshes. Its bake format adds nothing over GLB, so export to GLB and treat it as a route for games that need many animal variants from one generator. Not tried here.
- Track: subject
- Sources: https://github.com/majidmanzarpour (MIT); harvest note mm-sdf-animals-bake-format
- Magnitude: minor (a route, no change)
- Applied: none

### R-20261017-1 · 2026-10-17 · Subject: 3D models for three.js, the developer's side
- Summary: What a model must be for three.js: glTF 2.0 GLB in metres, +Y up; ORM packing matches three's channels (AO red, roughness green, metalness blue); lightmaps on TEXCOORD_1 load as `uv1` with `texture.channel = 1`; KTX2 ETC1S for colour, UASTC for normals and ORM (Khronos KTX Artist Guide); meshopt versus Draco and quantization (gltfpack 1.3.0 defaults 14/12/8 bits); KHR_meshopt_compression is a release candidate that GLTFLoader already reads; `gltf-transform optimize` 4.5.1 joins named meshes and flattens by default; styles and what each asks of the model. Distilled into kb topic `models-for-the-web`; polywright keeps the artist's side.
- Track: subject
- Sources: ai-docs/research/2026-10-17-models-for-the-web.md, https://github.com/KhronosGroup/3D-Formats-Guidelines/blob/main/KTXArtistGuide.md, https://meshoptimizer.org/gltf/, https://gltf-transform.dev/cli, https://github.com/KhronosGroup/glTF/blob/main/extensions/2.0/Khronos/KHR_meshopt_compression/README.md, three 0.186.1 source (MeshStandardMaterial.js, Texture.js, GLTFLoader.js, ToonOutlinePassNode.js)
- Magnitude: minor (new kb entry)
- Applied: C-20261017-2

### R-20260926-1 · 2026-09-26 · Initial research
- Summary: Initial research: asset tools, sources, generation, registry scan. Distilled into the knowledge base under `kb/` and this skill's SKILL.md.
- Track: tooling
- Sources: ai-docs/research/2026-09-26-mcp-and-ai-tools.md
- Magnitude: n/a (initial)
- Applied: C-20260926-1
