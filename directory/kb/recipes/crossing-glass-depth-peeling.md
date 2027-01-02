---
title: Crossing and nested glass in the right order (depth peeling, WebGL)
slug: crossing-glass-depth-peeling
kind: recipe
summary: See-through surfaces that cross, nest or wrap around each other, in the right order at every pixel on WebGLRenderer, by peeling off the nearest two or three layers.
tags: [transparency, order-independent, oit, depth peeling, glass, sorting, crossing, popping, double side, product viewer, cutaway]
applies_to: ">=r163"
status: current
renderer: webgl
last_verified: 2027-01-01
sources: [ai-docs/research/2027-01-01-transparency-order.md, https://jcgt.org/published/0002/02/09/]
related: [transparency-and-blending, materials, post-processing]
template: html-importmap
---

<!-- harvestwright: modern-vulkan-cookbook-practical-techniques Kakkar and Maurer, The Modern Vulkan Cookbook, ch. 5 tier - 2027-01-01 -->

# Crossing and nested glass in the right order

## Goal

three sorts see-through meshes as wholes, by their centres. Panes that cross, a bowl with something in it and a coloured case round coloured parts then come out in the wrong order from some sides, and jump when the camera turns. `WebGPURenderer` has `oitPass`; `WebGLRenderer` has nothing. This draws the nearest surface at every pixel first, then the next one behind it, and so on: each pass drops what lies no deeper than the pass before it. Whatever is deeper than the last peeled layer is drawn in three's usual order behind it, so a low number of layers never leaves a hole.

- `layers`: start with 3. One is not always a gain (a bottle has two walls), more than 4 rarely shows.
- First try the free fixes: `depthWrite: false` on every see-through material (with three's default, `true`, a pane drawn too early erases the one behind it), then `alphaTest` or `transmission` where they fit. See `transparency-and-blending`.

## Code

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Glass through glass</title>
  <style>html, body { margin: 0; height: 100%; } canvas { display: block; width: 100%; height: 100%; }</style>
  <script type="importmap">
  { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js" } }
  </script>
</head>
<body>
  <script type="module">
    import * as THREE from 'three';

    const shared = { peelStage: { value: 0 }, peelBefore: { value: null }, peelSolid: { value: null } }, patched = new WeakSet();

    // Draws the scene with its nearest `layers` see-through surfaces in the right order at every pixel, and whatever
    // lies deeper in three's usual order. One more draw of the see-through meshes per layer.
    export class PeeledScene {
      constructor(renderer, { layers = 3 } = {}) {
        this.renderer = renderer; this.layers = Math.max(0, Math.round(layers) || 0);
        const target = (depth) => { const t = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: depth }); if (depth) t.depthTexture = new THREE.DepthTexture(1, 1, THREE.FloatType); return t; };
        this.base = target(true); this.pair = [target(true), target(true)]; this.front = target(false);
        this.empty = new THREE.DataTexture(new Float32Array(4), 1, 1, THREE.RGBAFormat, THREE.FloatType); this.empty.needsUpdate = true;
        this.camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
        this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false;
        const pass = (fragmentShader, extra) => new THREE.ShaderMaterial({ vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform sampler2D tNear, tFar;' + fragmentShader, uniforms: { tNear: { value: null }, tFar: { value: null } }, depthTest: false, depthWrite: false, ...extra });
        // front to back: what is already there lets `alpha` of the next layer through
        this.under = pass('void main() { vec4 c = texture2D(tNear, vUv); gl_FragColor = vec4(c.rgb * c.a, c.a); }', { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.DstAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor });
        this.finish = pass('void main() { vec4 near = texture2D(tNear, vUv), far = texture2D(tFar, vUv); gl_FragColor = vec4(near.rgb + near.a * far.rgb, 1.0 - near.a * (1.0 - far.a));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}');
      }
      // Additive glow needs no order; transmission has a pass of its own; a raw GLSL 1 shader cannot read the depth texel.
      static fits(m) { return m.transparent && m.visible && m.blending === THREE.NormalBlending && !(m.transmission > 0) && !(m.isRawShaderMaterial && m.glslVersion !== THREE.GLSL3); }
      static patch(m) {
        if (patched.has(m)) return;
        patched.add(m);
        const before = m.onBeforeCompile, key = m.customProgramCacheKey;
        m.onBeforeCompile = (shader, renderer) => {
          before.call(m, shader, renderer); Object.assign(shader.uniforms, shared);
          shader.fragmentShader = shader.fragmentShader.replace(/void\s+main\s*\(\s*(void)?\s*\)\s*\{/, `uniform int peelStage; uniform highp sampler2D peelBefore, peelSolid;
            void main() {
              ivec2 peelAt = ivec2(gl_FragCoord.xy);
              if (peelStage > 1 && gl_FragCoord.z <= texelFetch(peelBefore, peelAt, 0).r) discard;
              if ((peelStage == 1 || peelStage == 2) && gl_FragCoord.z >= texelFetch(peelSolid, peelAt, 0).r) discard;`);
        };
        m.customProgramCacheKey = () => key.call(m) + before.toString() + 'peel';
        m.forceSinglePass = true; m.needsUpdate = true;
      }
      draw(material, target) { this.quad.material = material; this.renderer.setRenderTarget(target); this.renderer.render(this.quad, this.camera); }
      render(scene, camera) {
        const { renderer, base, front } = this, out = renderer.getRenderTarget(), size = out ? new THREE.Vector2(out.width, out.height) : renderer.getDrawingBufferSize(new THREE.Vector2());
        for (const t of [base, front, ...this.pair]) t.setSize(size.x, size.y);
        const glass = new Set(), others = new Set();
        scene.traverseVisible((o) => { for (const m of [o.material ?? []].flat()) (PeeledScene.fits(m) ? glass : others).add(m); });
        for (const m of glass) PeeledScene.patch(m);
        const visible = (set, on) => { for (const m of set) m.visible = on; }, shown = [...others].filter((m) => m.visible);
        const keep = { clear: renderer.autoClear, shadow: renderer.shadowMap.autoUpdate, background: scene.background, alpha: renderer.getClearAlpha(), colour: renderer.getClearColor(new THREE.Color()) };
        const glow = shown.filter((m) => m.transparent), solid = shown.filter((m) => !m.transparent);
        const kept = [...glass, ...glow].map((m) => [m, { blending: m.blending, depthWrite: m.depthWrite, depthTest: m.depthTest, colorWrite: m.colorWrite }]);
        // 1. everything solid; the rest is drawn without a trace, because hidden things cast no shadow
        shared.peelStage.value = 0; shared.peelBefore.value = shared.peelSolid.value = this.empty;
        for (const [m] of kept) m.colorWrite = m.depthWrite = false;
        renderer.autoClear = true; renderer.setRenderTarget(base); renderer.render(scene, camera);
        // 2. one layer after the other, nearest first
        visible(glow, false); visible(solid, false); scene.background = null; renderer.shadowMap.autoUpdate = false; renderer.setClearColor(0x000000, 1);
        renderer.setRenderTarget(front); renderer.clear(); renderer.setClearColor(0x000000, 0);
        for (const [m, was] of kept) m.colorWrite = was.colorWrite;
        for (const m of glass) { m.blending = THREE.NoBlending; m.depthWrite = m.depthTest = true; }
        let last = null;
        for (let i = 0; i < this.layers && glass.size; i++) {
          shared.peelStage.value = last ? 2 : 1; shared.peelBefore.value = last ? last.depthTexture : this.empty; shared.peelSolid.value = base.depthTexture;
          last = this.pair[i % 2]; renderer.setRenderTarget(last); renderer.render(scene, camera);
          this.under.uniforms.tNear.value = last.texture; renderer.autoClear = false; this.draw(this.under, front); renderer.autoClear = true;
        }
        // 3. what lies deeper, sorted by three, over the solid picture
        for (const [m, was] of kept) Object.assign(m, was, { depthWrite: false });
        visible(glow, true); shared.peelStage.value = last ? 3 : 0; shared.peelBefore.value = last ? last.depthTexture : this.empty; shared.peelSolid.value = this.empty;
        renderer.autoClear = false; renderer.setRenderTarget(base); renderer.render(scene, camera);
        for (const [m, was] of kept) Object.assign(m, was);
        visible(solid, true); shared.peelStage.value = 0; scene.background = keep.background; renderer.setClearColor(keep.colour, keep.alpha); renderer.shadowMap.autoUpdate = keep.shadow;
        // 4. to the screen, or to the target that was set
        renderer.autoClear = keep.clear; this.finish.uniforms.tNear.value = front.texture; this.finish.uniforms.tFar.value = base.texture; this.draw(this.finish, out);
      }
      dispose() { for (const t of [this.base, this.front, ...this.pair]) { t.depthTexture?.dispose(); t.dispose(); } this.empty.dispose(); this.under.dispose(); this.finish.dispose(); this.quad.geometry.dispose(); }
    }

    const renderer = new THREE.WebGLRenderer(); // no antialias: the scene goes to textures
    renderer.setPixelRatio(Math.min(2, devicePixelRatio * 1.5)); document.body.append(renderer.domElement);
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(35, 1, 0.1, 60); scene.background = new THREE.Color(0xdfe6ea);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x99958c, 2.4)); const sun = new THREE.DirectionalLight(0xffffff, 2); sun.position.set(3, 5, 2); scene.add(sun);
    const glass = (colour, opacity) => new THREE.MeshStandardMaterial({ color: colour, opacity, transparent: true, side: THREE.DoubleSide, roughness: 0.3 });
    const add = (geometry, material, y = 0) => { const m = new THREE.Mesh(geometry, material); m.position.y = y; scene.add(m); return m; };
    add(new THREE.CylinderGeometry(4, 4, 0.1, 64), new THREE.MeshStandardMaterial({ color: 0xb9b4a8 }), -1.65);
    add(new THREE.BoxGeometry(0.35, 3.2, 0.35), new THREE.MeshStandardMaterial({ color: 0x34495e }));
    add(new THREE.SphereGeometry(1.6, 48, 24, 0, Math.PI * 2, 0.7, 2.44), glass(0x3aa6b9, 0.35)); // a bowl
    for (let i = 0; i < 3; i++) add(new THREE.PlaneGeometry(3, 2.6), glass([0xd9534f, 0xf0ad4e, 0x5b7fd9][i], 0.45)).rotation.y = i * Math.PI / 3; // panes that cross
    const peeled = new PeeledScene(renderer);
    const resize = () => { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
    addEventListener('resize', resize); resize();
    renderer.setAnimationLoop((t) => { const a = t / 4000; camera.position.set(Math.sin(a) * 7, 2.2, Math.cos(a) * 7); camera.lookAt(0, -0.1, 0); peeled.render(scene, camera); });
    window.demo = { THREE, renderer, scene, camera, peeled, PeeledScene };
  </script>
</body>
</html>
```

## Verify

`node --test tests/crossing-glass-recipe.test.mjs` runs the page in headless Chrome. Two crossing panes are drawn again cut into four halves, which plain blending can sort, and the peeled picture must equal that one from eight sides. `--report` prints the numbers.

Measured on three 0.188.0 (2027-01-01) with this class: mean error in steps of 255 over the pixels where the order shows, twelve views a scene, against 40 peeled layers.

| scene | three as it comes | with `depthWrite: false` | 1 layer | 2 layers | 3 layers |
|---|---|---|---|---|---|
| 4 crossing panes | 35 | 22 | 4.5 | 0.5 | 0.0 |
| bowl, torus knot, tube | 32 | 25 | 12 | 5.6 | 2.1 |
| coloured blocks in a case | 46 | 13 | 5.5 | 1.5 | 1.0 |
| 5 bottles | 9.6 | 9.0 | 9.6 | 2.0 | 0.6 |
| 7 rods in a ball | 38 | 20 | 15 | 6.4 | 2.3 |
| 120 smoke cards | 10 | 5.7 | 3.9 | 2.6 | 1.8 |

Cost of the demo at 1920 x 1080 on an RTX 5060 Ti: 0.09 ms plain, 0.33 ms with 2 layers, 0.39 with 3, 0.66 with 8. Every layer draws all see-through meshes once more, so many draw calls or an integrated GPU cost far more: measure there.

## Pitfalls

- After three has drawn a see-through `DoubleSide` material in its two passes (back, then front), a switch to `forceSinglePass = true` without `material.needsUpdate = true` keeps the program of the front pass, and back faces are lit from the wrong side. The class sets both once, for good: from then on those materials draw in one pass everywhere.
- No multisampling: the scene goes to textures. The page draws at 1.5 times the pixel ratio; an FXAA or SMAA pass after it also works.
- Blending happens in linear light here, and in sRGB when three draws straight to the canvas: a saturated 50% pane over a light background comes out clearly lighter (30 steps of 255 in a test). Judge opacity again after the switch.
- Left out on purpose: additive glow is drawn with the deeper surfaces, so glass in front of it and glass behind it both dim it, and `transmission` keeps three's own pass. A `RawShaderMaterial` is peeled only with `glslVersion: THREE.GLSL3`; an older one is drawn with the deeper surfaces. Materials with `premultipliedAlpha: true`, `logarithmicDepthBuffer` and a reversed depth buffer are not supported.
- Two see-through surfaces at exactly the same depth (a label flush on a pane) count as one, and one of them is lost: move the label out a little.
- Smoke and leaf cards gain little; leave them to the sorting with `depthWrite: false`.

## Notes

- 2027-01-01: written from Kakkar and Maurer, The Modern Vulkan Cookbook, ch. 5 (depth peeling, and weighted averages as the cheap way); the sorted rest behind the peeled layers, the scenes and the numbers are ours.
- 2027-01-01, second check: 12 layers against one ray per pixel (three's `Raycaster`, all hits blended front to back): equal to 0.3 of 255 for instanced, batched, skinned, morphed and clipped glass, glass drawn from one side only and boxes with six materials. Raw GLSL 1 shaders had vanished and are now drawn with the deeper surfaces.
