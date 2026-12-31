---
title: Ground smoke with depth from a flat 2D fluid
slug: ground-smoke-from-flat-fluid
kind: recipe
summary: Dust, mist or dry-ice smoke that a moving object stirs up, with real depth (things wade in it, stand before or behind it), from one flat 2D fluid and a short raymarch instead of a 3D simulation.
tags: [smoke, dust, fog, mist, fluid, simulation, raymarch, volume, volumetric, trail, shader]
applies_to: ">=r163"
status: current
renderer: webgl
last_verified: 2026-12-31
sources: [https://barradeau.com/2026/smoke/]
related: [body-pushed-water, gpu-compute-particles, performance]
template: html-importmap
---

<!-- harvestwright: nicoptere-flat-smoke https://barradeau.com/2026/smoke/ tier - 2026-12-31 -->

# Ground smoke with depth from a flat 2D fluid

## Goal

A 3D fluid is too dear for most pages, and a flat 2D one looks like a picture on the floor. This takes the flat one and gives it height while drawing: where there is much smoke, it stands high. The idea is from a demo by @nicoptere (barradeau.com), which has no licence; the code is written fresh.

- Fluid: a square of ground seen from above, 256 x 256 cells with speed and smoke in one texture. Each step carries both along, lets moving things drag the air and give off smoke, pushes small eddies back up (a grid smears them out), and evens out the speed with a pressure.
- Height: at a point with `d` smoke the top is `height * d`; full below a third of it, gone at the top. `d` counts up to 1.5 for the height; above that the smoke only gets denser. Moving noise ruffles the top.
- Drawing: the scene goes to a texture with its depth. One full-screen pass walks 40 steps through the slab of air over the square, never past what the scene has drawn, so a pillar hides the smoke behind it and wades in the smoke around it.
- Light: one look at the smoke between the point and the sun, for the smoke and for the ground and things in it.

## Code

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Ground smoke</title>
  <style>html, body { margin: 0; height: 100%; } canvas { display: block; width: 100%; height: 100%; }</style>
  <script type="importmap">
  { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js" } }
  </script>
</head>
<body>
  <script type="module">
    import * as THREE from 'three';

    const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const quadCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), quadScene = new THREE.Scene();
    const quad = quadScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2))).children[0];
    quad.frustumCulled = false;
    const pass = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ defines, vertexShader, fragmentShader, depthTest: false, depthWrite: false,
      uniforms: Object.fromEntries(Object.entries(uniforms).map(([k, value]) => [k, { value }])) });

    // A flat fluid over a square of ground, side `size` metres, seen from above: u is x, v is z.
    // Its texture holds speed x, speed z (m/s) and smoke (1 = stands `height` high). `movers` is the most that count; the rest are left out.
    export class GroundSmoke {
      constructor(renderer, { cells = 256, size = 16, height = 1.6, thickness = 1.8, fade = 0.12, drag = 0.25, swirl = 4, steps = 40, movers = 8, colour = 0xd8dde4, sun = new THREE.Vector3(0.5, 0.8, 0.3) } = {}) {
        const type = renderer.extensions.has('OES_texture_float_linear') ? THREE.FloatType : THREE.HalfFloatType; // half floats round a slow fade away
        const target = () => new THREE.WebGLRenderTarget(cells, cells, { type, depthBuffer: false });
        Object.assign(this, { renderer, size, fade, drag, cells, state: target(), next: target(), press: target(), pressNext: target() });
        movers = Math.max(1, Math.round(movers)); steps = Math.max(1, Math.round(steps));
        const t = 1 / cells, list = Array.from({ length: movers }, () => new THREE.Vector4()), push = Array.from({ length: movers }, () => new THREE.Vector3());
        this.move = pass({ tState: null, dt: 0, size, keep: new THREE.Vector2(), at: list, push, count: 0, t, swirl }, /* glsl */`
          uniform sampler2D tState; uniform float dt, size, t, swirl; uniform vec2 keep; uniform vec4 at[MOVERS]; uniform vec3 push[MOVERS]; uniform int count; varying vec2 vUv;
          float curl(vec2 q) { return texture2D(tState, q + vec2(t, 0.0)).y - texture2D(tState, q - vec2(t, 0.0)).y - texture2D(tState, q + vec2(0.0, t)).x + texture2D(tState, q - vec2(0.0, t)).x; }
          void main() {
            vec2 speed = texture2D(tState, vUv).xy;
            vec4 s = texture2D(tState, vUv - speed * dt / size);
            // a grid smears small eddies out: push round every eddy, towards its middle
            vec2 g = vec2(abs(curl(vUv + vec2(t, 0.0))) - abs(curl(vUv - vec2(t, 0.0))), abs(curl(vUv + vec2(0.0, t))) - abs(curl(vUv - vec2(0.0, t))));
            s.xy += dt * swirl * curl(vUv) * vec2(g.y, -g.x) / (length(g) + 1e-4);
            s.xy *= keep.x; s.z *= keep.y;
            vec2 p = (vUv - 0.5) * size;
            for (int i = 0; i < MOVERS; i++) {
              if (i >= count) break;
              vec2 d = p - at[i].xy; float w = exp(-dot(d, d) / (at[i].z * at[i].z));
              s.xy = mix(s.xy, push[i].xy, w * (1.0 - exp(-12.0 * dt)));
              s.z += push[i].z * w * dt;
            }
            vec2 rim = smoothstep(vec2(0.0), vec2(0.06), min(vUv, 1.0 - vUv)); // nothing leaves the square, nothing piles up at its edge
            gl_FragColor = vec4(s.xy * rim.x * rim.y, max(s.z, 0.0) * mix(1.0, rim.x * rim.y, min(1.0, dt * 8.0)), 1.0);
          }`, { MOVERS: movers });
        this.split = pass({ tState: null, tPress: null, t }, /* glsl */`
          uniform sampler2D tState, tPress; uniform float t; varying vec2 vUv;
          void main() {
            float d = texture2D(tState, vUv + vec2(t, 0.0)).x - texture2D(tState, vUv - vec2(t, 0.0)).x + texture2D(tState, vUv + vec2(0.0, t)).y - texture2D(tState, vUv - vec2(0.0, t)).y;
            gl_FragColor = vec4(texture2D(tPress, vUv).x, 0.5 * d, 0.0, 1.0); // start from the last frame's pressure: few rounds will do
          }`);
        this.relax = pass({ tPress: null, t }, /* glsl */`
          uniform sampler2D tPress; uniform float t; varying vec2 vUv;
          void main() {
            float p = texture2D(tPress, vUv + vec2(t, 0.0)).x + texture2D(tPress, vUv - vec2(t, 0.0)).x + texture2D(tPress, vUv + vec2(0.0, t)).x + texture2D(tPress, vUv - vec2(0.0, t)).x;
            float d = texture2D(tPress, vUv).y; gl_FragColor = vec4(0.25 * (p - d), d, 0.0, 1.0);
          }`);
        this.settle = pass({ tState: null, tPress: null, t }, /* glsl */`
          uniform sampler2D tState, tPress; uniform float t; varying vec2 vUv;
          void main() {
            vec4 s = texture2D(tState, vUv);
            s.xy -= 0.5 * vec2(texture2D(tPress, vUv + vec2(t, 0.0)).x - texture2D(tPress, vUv - vec2(t, 0.0)).x, texture2D(tPress, vUv + vec2(0.0, t)).x - texture2D(tPress, vUv - vec2(0.0, t)).x);
            gl_FragColor = s;
          }`);
        this.show = pass({ tScene: null, tDepth: null, tState: null, unproject: new THREE.Matrix4(), eye: new THREE.Vector3(), sun: sun.clone().normalize(), colour: new THREE.Color(colour), size, height, thickness, time: 0, shade: 0.8, ruffle: 0.6 }, /* glsl */`
          uniform sampler2D tScene, tDepth, tState; uniform mat4 unproject; uniform vec3 eye, sun, colour; uniform float size, height, thickness, time, shade, ruffle; varying vec2 vUv;
          float hash(vec3 p) { p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
          float noise(vec3 p) {
            vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec2 e = vec2(0.0, 1.0);
            return mix(mix(mix(hash(i), hash(i + e.yxx), f.x), mix(hash(i + e.xyx), hash(i + e.yyx), f.x), f.y),
              mix(mix(hash(i + e.xxy), hash(i + e.yxy), f.x), mix(hash(i + e.xyy), hash(i + e.yyy), f.x), f.y), f.z);
          }
          float amount(vec2 p) { return texture2D(tState, p / size + 0.5).z; }
          // The one trick: thick places stand higher. Full below a third of the top, gone at the top.
          float smoke(vec3 p) {
            float d = amount(p.xz); if (d < 0.004) return 0.0;
            float top = height * min(d, 1.5) * (1.0 + ruffle * (noise(p * 3.0 - vec3(0.0, time * 0.7, 0.0)) - 0.5));
            return d * (1.0 - smoothstep(0.35 * top, top, p.y));
          }
          // Light that comes down to p: one look at the smoke halfway up to the top, along the sun.
          float lit(vec3 p) {
            float rise = max(height * min(amount(p.xz), 1.5) - p.y, 0.0); vec3 q = p + sun * (0.5 * rise / max(sun.y, 0.2));
            float d = amount(q.xz); return exp(-thickness * d * max(0.7 * height * min(d, 1.5) - p.y, 0.0) / max(sun.y, 0.2));
          }
          void main() {
            vec4 back = texture2D(tScene, vUv); float depth = texture2D(tDepth, vUv).x;
            vec4 h = unproject * vec4(vec3(vUv, depth) * 2.0 - 1.0, 1.0); vec3 hit = h.xyz / h.w, ray = hit - eye; float far = length(ray); ray /= far;
            vec3 half_ = vec3(0.5 * size, 0.5 * TOP * height, 0.5 * size), mid = vec3(0.0, half_.y, 0.0), inv = 1.0 / (ray + vec3(equal(ray, vec3(0.0))) * 1e-6);
            vec3 a = (mid - half_ - eye) * inv, b = (mid + half_ - eye) * inv, lo = min(a, b), hi = max(a, b);
            float from = max(max(lo.x, lo.y), max(lo.z, 0.0)), to = min(min(hi.x, hi.y), min(hi.z, far)); // never past what the scene has drawn
            bool inside = all(lessThan(abs(hit - mid), half_ + vec3(0.0, 0.05, 0.0))) && depth < 1.0; // the ground itself is at the box's edge
            if (inside) back.rgb *= mix(1.0 - shade, 1.0, lit(hit));
            float clear = 1.0; vec3 glow = vec3(0.0);
            if (to > from) {
              float dt = (to - from) / float(STEPS), t = from + dt * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))); // a noisy start hides the slices
              for (int i = 0; i < STEPS; i++) {
                vec3 p = eye + ray * t; float s = smoke(p);
                if (s > 0.0) { float through = exp(-s * thickness * dt); glow += clear * (1.0 - through) * colour * mix(1.0 - shade, 1.0, lit(p)); clear *= through; if (clear < 0.01) break; }
                t += dt;
              }
            }
            gl_FragColor = vec4(back.rgb * clear + glow, 1.0);
            #include <tonemapping_fragment>
            #include <colorspace_fragment>
          }`, { STEPS: steps, TOP: 1.875 });
        this.fill = pass({ amount: 0 }, 'uniform float amount; varying vec2 vUv; void main() { gl_FragColor = vec4(0.0, 0.0, amount * (1.0 - smoothstep(0.25, 0.47, length(vUv - 0.5))), 1.0); }');
        this.frame = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1) });
      }

      run(material, target) { quad.material = material; this.renderer.setRenderTarget(target); this.renderer.render(quadScene, quadCamera); }
      swap() { [this.state, this.next] = [this.next, this.state]; }

      // movers: [{ x, z, vx, vz, radius, smoke }] in metres and metres per second, where they are at the end of dt.
      // smoke is what one gives off per second; below 0 it takes smoke away.
      update(dt, movers = [], rounds = 24) {
        if (!(dt > 0)) return;
        dt = Math.min(dt, 1 / 20); // long steps carry smoke along twice and make too much of it, so none is over 1/60 s
        const list = movers.filter((b) => Number.isFinite(b.x + b.z)), parts = Math.ceil(dt * 60 - 0.01);
        for (let i = 1; i <= parts; i++) this.step(dt / parts, list, dt * (1 - i / parts), rounds);
      }
      step(dt, movers, left, rounds) {
        const m = this.move.uniforms, n = Math.min(movers.length, m.at.value.length), old = this.renderer.getRenderTarget();
        for (let i = 0; i < n; i++) { const b = movers[i], vx = b.vx || 0, vz = b.vz || 0; m.at.value[i].set(b.x - vx * left, b.z - vz * left, Math.max(b.radius || 0.5, 0.01), 0); m.push.value[i].set(vx, vz, b.smoke || 0); }
        m.count.value = n; m.dt.value = dt; m.keep.value.set(Math.exp(-this.drag * dt), Math.exp(-this.fade * dt)); this.show.uniforms.time.value += dt;
        m.tState.value = this.state.texture; this.run(this.move, this.next); this.swap();
        const swapPress = () => { [this.press, this.pressNext] = [this.pressNext, this.press]; };
        this.split.uniforms.tState.value = this.state.texture; this.split.uniforms.tPress.value = this.press.texture; this.run(this.split, this.pressNext); swapPress();
        for (let i = 0; i < rounds; i++) { this.relax.uniforms.tPress.value = this.press.texture; this.run(this.relax, this.pressNext); swapPress(); }
        this.settle.uniforms.tState.value = this.state.texture; this.settle.uniforms.tPress.value = this.press.texture; this.run(this.settle, this.next); this.swap();
        this.renderer.setRenderTarget(old);
      }

      render(scene, camera) { // draws the scene with the smoke in it to the current target
        const r = this.renderer, auto = r.autoClear, out = r.getRenderTarget(), v = out ?? r.getDrawingBufferSize(new THREE.Vector2()), w = v.width, h = v.height, u = this.show.uniforms;
        if (this.frame.width !== w || this.frame.height !== h) this.frame.setSize(w, h);
        r.autoClear = true; r.setRenderTarget(this.frame); r.render(scene, camera); r.autoClear = auto;
        u.tScene.value = this.frame.texture; u.tDepth.value = this.frame.depthTexture; u.tState.value = this.state.texture;
        u.unproject.value.copy(camera.matrixWorld).multiply(camera.projectionMatrixInverse); u.eye.value.setFromMatrixPosition(camera.matrixWorld);
        this.run(this.show, out); r.setRenderTarget(out);
      }

      clear() { // after a cut, or to start again
        const r = this.renderer, old = r.getRenderTarget(), colour = r.getClearColor(new THREE.Color()), alpha = r.getClearAlpha();
        r.setClearColor(0x000000, 0); for (const t of [this.state, this.press]) { r.setRenderTarget(t); r.clear(true, false, false); } r.setClearColor(colour, alpha); r.setRenderTarget(old);
        this.show.uniforms.time.value = 0;
      }

      lay(amount) { // still mist over the whole square, thinning out towards a round edge
        this.clear(); const old = this.renderer.getRenderTarget(); this.fill.uniforms.amount.value = amount; this.run(this.fill, this.state); this.renderer.setRenderTarget(old);
      }

      dispose() { for (const t of [this.state, this.next, this.press, this.pressNext, this.frame]) t.dispose(); this.frame.depthTexture.dispose(); for (const p of [this.move, this.split, this.relax, this.settle, this.show, this.fill]) p.dispose(); }
    }

    const renderer = new THREE.WebGLRenderer();
    document.body.append(renderer.domElement);
    renderer.toneMapping = THREE.NeutralToneMapping;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    scene.background = new THREE.Color(0x20262e);
    const sun = new THREE.DirectionalLight(0xfff1de, 3); sun.position.set(5, 8, 3);
    scene.add(sun, new THREE.HemisphereLight(0x9fb4d0, 0x3a3228, 1.2));
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x59606a, roughness: 0.95 })));
    const pillars = [[-2.4, 0], [0.3, -3.2], [2.5, 0.1], [-0.6, 3]].map(([x, z], i) => {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.4, 2.6, 32), new THREE.MeshStandardMaterial({ color: [0xb5533c, 0x3f7f8c, 0xc79a3b, 0x6f5a8c][i], roughness: 0.6 }));
      m.position.set(x, 1.3, z); scene.add(m); return m;
    });
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.5, 48, 24), new THREE.MeshStandardMaterial({ color: 0xe8e2d6, roughness: 0.35 })); scene.add(ball);
    const smoke = new GroundSmoke(renderer, { sun: sun.position });

    // Everything depends on the step count alone, so a film can be drawn frame by frame.
    let clock = 0;
    const path = (t) => [4.4 * Math.sin(t * 0.7), 2.8 * Math.sin(t * 1.4)]; // a figure of eight round the pillars
    function step(dt) {
      const [x0, z0] = path(clock), [x, z] = path(clock += dt); ball.position.set(x, 0.5, z);
      smoke.update(dt, [{ x, z, vx: (x - x0) / dt, vz: (z - z0) / dt, radius: 0.7, smoke: 1.6 }]);
    }
    function draw() {
      const v = renderer.getSize(new THREE.Vector2());
      if (v.x !== innerWidth || v.y !== innerHeight) { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
      camera.position.set(8.5 * Math.sin(clock * 0.05), 4.2, 8.5 * Math.cos(clock * 0.05)); camera.lookAt(0, 0.5, 0); camera.updateMatrixWorld();
      smoke.render(scene, camera);
    }
    window.demo = { THREE, renderer, scene, camera, smoke, ball, pillars, step, draw };
    for (let i = 0; i < 240; i++) step(1 / 60);
    draw();
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
      let last = performance.now();
      renderer.setAnimationLoop((now) => { step(Math.min(0.05, Math.max(0.001, (now - last) / 1000))); last = now; draw(); });
    }
  </script>
</body>
</html>
```

In another scene: `const smoke = new GroundSmoke(renderer, { size: 30, height: 2, sun: light.position })`, then each frame `smoke.update(dt, movers)` and `smoke.render(scene, camera)` in place of `renderer.render`. For dust use `colour: 0x9a8468` and a higher `fade`. For mist that lies, make it with `height: 1.2, fade: 0`, call `smoke.lay(0.5)` once, and give the mover `smoke: -6`: it takes the mist away and leaves a lane, which only the wind of the movers closes again. A mover with `smoke: 0` does not part it.

## Verify

- `tw check <page>` is `result: OK`. `node --test tests/ground-smoke-recipe.test.mjs` runs the page in headless Chrome; `node tests/ground-smoke-recipe.test.mjs --report` prints these numbers.
- Order: a pillar with smoke only behind it, then only before it, from 24 sides: 0 of 48 wrong. The same smoke as a flat sheet on the ground fails to cover the pillar's foot in 24 of 24 views; without the stop at the scene's depth, 24 of 48 are wrong.
- In even smoke with its top at 0.96 m, 2 % of the light from a pillar's foot comes through and all of the light from its head.
- Straight down through even smoke the light that comes through is within 0.0002 of `exp(-0.675 * thickness * height * d * d)`, for four amounts `d` up to 0.9.
- Fading over 2 s is the same at 30, 60 and 120 steps a second. With half floats it lost up to 10 % more at 120, so the texture holds full floats where they can be filtered.
- Smoke in the square after 20 s of the demo's path, over what the ball gave off less what faded: 1.07 at 20 steps a second, 1.01 at 24, 1.07 at 30 and 60, 0.94 at 120. One long step per frame gave 2.0 at 30 and 4.1 at 20, so `update` cuts a frame into steps of 1/60 s or less.
- Mist laid at 0.5: a mover with `smoke: -6` leaves 0 behind it and 0.5 stays 2.5 m beside its track.
- Air that piles up or drains away, per unit of speed, against no pressure rounds at all: 24 rounds leave 23 % of it, 8 leave 41 %, 80 leave 18 %.
- Against 640 steps, the demo picture is off by 1.1 of 255 on average with 16 steps, 0.4 with 32, 0.3 with 40 and 0.1 with 64.
- A minute of the demo at 60 steps a second: speed stays below 5 m/s, smoke below 2.7.

## Notes

- 2026-12-31: written from looking at the demo's picture and its method. Left out: its half-size drawing on phones, and shadows cast through the shadow map.
- Cost: fluid and drawing together took 0.3 to 0.5 ms at 1280 x 720 on a desktop card at 60 frames a second; at 30 the fluid runs twice per frame. Not measured on a phone; the author of the demo reports 45 to 60 frames a second on a five-year-old one. Fewer `steps`, `cells: 128` and a smaller pixel ratio are the levers.
- The smoke is one layer that stands on flat ground at `y = 0` round the origin. It cannot rise as a column, roll over a ledge or pass under a bridge, and hills would poke through. For a plume use particles or billboards.
- Pillars do not stop the flow: the smoke drifts through them. For a wall, add a mover with no speed and no smoke at its place: it slows the air there to about a third, and most of the smoke goes round.
- `render` tone maps the whole picture, a plain background colour too, when it draws to the screen, and leaves linear values in a render target, so it can sit before a bloom pass. It needs a perspective camera and the usual depth buffer, not `logarithmicDepthBuffer` or `reversedDepthBuffer`.
- `sun` is copied once: for a sun that moves, set `smoke.show.uniforms.sun.value` to its direction, length 1. The smoke takes the sun's direction but not its colour or strength; set `colour` for that.
- Transparent things in the scene do not write depth, so the smoke treats them as part of what is behind them.
- Call `clear()` at a cut. `update` takes at most 1/20 s at a time: after a pause the smoke goes on where it was. For the same film twice, call `clear()` and step by a fixed `dt`.
- `WebGPURenderer` does not take these `ShaderMaterial`s; port them to TSL there (`tsl`).
