---
title: Bundle size
slug: bundle-size
kind: topic
summary: Measured gzip sizes for each entry point and build file in r188, and why WebGPU costs about 1.7x WebGL for a minimal scene.
tags: [bundle size, gzip, tree shaking, import map, webgpu, webgl]
applies_to: ">=r188"
status: current
renderer: both
last_verified: 2026-12-21
sources: [ai-docs/research/2026-12-21-r187-r188.md, ai-docs/research/2026-09-26-direction.md, ai-docs/research/2026-09-26-core-r160-r186.md]
related: [renderer-choice, import-maps-and-builds]
---

# Bundle size

## Essentials

- Whole build files as served by an import map, three 0.188.0, measured 2026-12-21 (gzip -9):

| File | Raw bytes | gzip |
|---|---|---|
| `three.core.js` (shared core) | 1,500,994 | 296,460 |
| `three.module.js` (`three`, WebGLRenderer) | 675,006 | 133,987 |
| `three.webgpu.js` (`three/webgpu`) | 1,437,729 | 287,726 |
| `three.nodes.js` (node system, new in r188) | 1,091,162 | 218,087 |
| `three.tsl.js` (`three/tsl`) | 10,283 | 3,610 |
| WebGL total (core + module) | 2,176,000 | 430,447 |
| WebGPU total (core + webgpu + nodes + tsl) | 4,040,168 | 805,883 |

`three.module.js` and `three.webgpu.js` both import the shared `three.core.js`, so classes like `Vector3` or `Scene` are the same object whichever entry a given file uses. A self-hosted copy needs `three.core.js` next to `three.module.js`, and both `three.core.js` and `three.nodes.js` next to `three.webgpu.js`.
- Tree-shaken minimal scene (a box, `MeshStandardMaterial`, two lights, a render loop), minified ESM, gzip -9, both releases measured 2026-12-21 with rolldown 1.5.1 (the bundler inside Vite 8):

| Bundle | r186 gzip | r188 gzip |
|---|---|---|
| `WebGLRenderer` from `three` | 128,545 | 131,182 |
| `WebGPURenderer` from `three/webgpu`, classic material | 209,741 | 223,574 |
| `WebGPURenderer` plus a TSL material, TSL from `three/tsl` | 238,944 | 223,643 |

WebGPU costs about 1.7x the gzip size of WebGL for a small scene. TSL is free on top of that since r187: each function is now a plain export, so a bundler drops the unused ones. Up to r186 they went through a `TSL` namespace object and added about 30 KB gzip. Do not import from `three/src/...` to save bytes: it mixes source and build copies of three.
- No minified builds ship in the npm package as of r186 (0.185.1 shipped `three.module.min.js` and friends; 0.186.0 removed all of them). A bundler minifies your own bundle; jsDelivr and similar CDNs minify on the fly when served unminified files are requested with a query that asks for it, so an import-map page can still stay small without shipping its own minifier.
- Real CDN delivery is usually smaller than the gzip numbers above, since most CDNs serve brotli by default, which compresses three's source further than gzip.
- A no-engine reference point, measured 2026-11-28: a complete 3D fighting game with its own WebGL2 renderer and no asset files is 333,734 bytes minified, 119,259 gzip, 102,190 brotli. That is under the minimal three.js scene above before any game code, so a hard size limit (a 100 kB jam) rules three.js out; nothing else here does.
- Do not build a self-extracting packer (script deflated, stored as text, inflated at load with `DecompressionStream`). Measured on that game: the packed file is 150,068 bytes on disk against 333,734 plain, but over a compressing server it is 121,758 gzip and 121,233 brotli against 119,259 and 102,190 for the plain minified script, so 16% worse with brotli, because packed text cannot be compressed again. Whole-program renaming bought 10% raw but 3.6% after gzip. Packing pays only where raw file size counts: a size-limited jam, a file opened from disk, a host that does not compress. `tw size` warns when it sees such a payload.
- Single-file HTML for a jam, an email or an itch.io upload: `tw pack <page> --out one.html` bundles the module scripts to one minified IIFE (rolldown, else esbuild, from the project), resolves the import map offline, inlines local CSS, then opens the result from its `file://` URL and requires content pixels and no failed requests. A bundler is needed since r186: three ships no minified build and `three.module.js` imports `three.core.js`. Measured 2026-12-02 with rolldown 1.2.11: the `html-importmap` template packs to 565,314 bytes (138,739 gzip); a 40-box post-quad page to 745,222 (187,715 gzip). Unpacked, the same page from `file://` is blank: Chrome blocks `<script type="module" src>` from origin null. Textures and models the page fetches are not inlined and show up as failed requests in the file check.

## Pitfalls

- Choosing `WebGPURenderer` for a bundle-sensitive page (a marketing hero, a docs chart meant to load fast) without weighing the roughly 90 KB gzip difference against the feature actually needed: see `renderer-choice` for when that trade is worth it.
- Importing `three/tsl` "just in case" on an unbundled WebGL page: it makes the browser download `three.nodes.js`, 218 KB gzip, for nothing. A bundler drops it.
- Assuming a `.min.js` CDN URL still resolves: `three.module.min.js` and its siblings are gone from the npm package since 0.186.0, so a link built from an old tutorial 404s. Use the unminified path and let jsDelivr or your bundler minify.
- Bundling `three/webgpu` and `three` from two different import-map entries by mistake (one pointing at `three.module.js`, the other at `three.webgpu.js`): this loads two full copies of three and roughly doubles the numbers above, on top of the `Multiple instances of Three.js being imported` runtime warning it triggers.

## Verify

- `tw lint <dir>` flags a `.min.js` URL (removed r186) and a mixed-version or duplicate-copy import map, both of which inflate bundle size unexpectedly.
- Compare a page's actual transferred bytes for the three.js files (browser devtools network tab, or `curl -sI` against the CDN URL for `content-length`) against the table above as a sanity check that you are loading roughly what you expect.
- `tw size dist --budget 300` (added 1.17.0) prints raw, gzip 9 and brotli 11 bytes per file and in total, plus the inline script and style bytes of each HTML file, and exits 1 when the total is at or over the budget (kB of 1000 bytes; gzip unless `--by raw|brotli`). Source maps are not counted, and neither is code from other hosts: a page whose import map points at a CDN passes a budget three.js alone would break, so `tw size` names those hosts (1.46.1); run `tw vendor` on a copy or `tw pack` first. It warns `packed payload: brotli saves under 2%` on a text file over 20 kB that is already compressed inside. Checked on a held-out packed game file: 164,805 raw, 134,209 gzip, 133,582 brotli and the warning; the game-starter `dist` gets none. Your bundler's own analysis (esbuild's metafile) still answers which module is heavy.

## Notes

- 2026-12-21: every table re-measured on three 0.188.0, and the r186 column of the second table with the same bundler. All three r188 bundles were opened with `tw check` and rendered (`result: OK`). The esbuild and Rollup columns of 2026-09-26 are in the direction research, section 3.6.
- 2026-09-26: written from the direction research (section 3.6), which measured every number above directly against the installed three 0.186.1 with esbuild 0.25.12 and Rollup 4.63.5 + terser on 2026-09-26.
- 2026-11-28: `tw size`, the no-engine reference and the packer result, measured by rebuilding a public single-file game's pipeline step by step (kevintngo/voidlight and its sibling fighter; no licence, numbers only). <!-- harvestwright: kevintngo-voidlight https://github.com/kevintngo/voidlight tier - 2026-11-28 -->
