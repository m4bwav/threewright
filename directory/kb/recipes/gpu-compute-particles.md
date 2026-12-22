---
title: GPU compute particles in TSL (storage buffers, lifetime curves, WebGL2 fallback)
slug: gpu-compute-particles
kind: recipe
summary: TSL compute particles in storage buffers, size, opacity and colour over lifetime from a 64x1 curve texture, one instanced sprite draw; also runs on the WebGL2 fallback.
tags: [tsl, compute, particles, vfx, instancedArray, storage-buffer, lifetime-curve, webgpu]
applies_to: ">=r171"
status: current
renderer: webgpu
last_verified: 2026-12-21
sources: [https://github.com/mustache-dev/Three-VFX, https://threejs.org/examples/webgpu_compute_particles.html]
related: [tsl, transparency-and-blending, performance, generative-art]
template: html-webgpu
---

# GPU compute particles in TSL

<!-- harvestwright: three-vfx https://github.com/mustache-dev/Three-VFX tier - 2026-11-28 -->

## Goal

Run a particle emitter (sparks, fountains, magic, debris) fully on the GPU: no per-frame buffer upload, one compute dispatch and one draw call. Use the vertex-shader-only route in `skills/threewright-shaders/references/particles.md` for ambient drift that never reacts; use this one when particles spawn, die, fall, bounce or feel forces. Structure learned from Three-VFX by mustache-dev (MIT); the code below is threewright's own.

The pattern, in five parts:

1. State in storage buffers: `instancedArray(N, 'vec3')` for position and velocity, `'vec2'` for age and lifetime. Compute writes in place, so no ping-pong pair of render targets is needed (that was the WebGL1/2 GPGPU trick).
2. Curves over lifetime baked once to a small texture (64 texels, one channel per curve). The material samples it at `u = age / lifetime`. One linear fetch replaces evaluating curve keys per particle per frame, and editing a curve is one `needsUpdate`.
3. Spawn by a shared `respawn(i, seed)` function. Per-particle randomness is `hash(index + seed + k)` with a different `k` per value; the seed uniform changes each frame so reborn particles differ.
4. Update kernel: integrate forces, age, respawn when `age >= lifetime`. Attractors, turbulence and collision planes are a few lines each here.
5. Draw one `Sprite` with `count = N` and a `SpriteNodeMaterial` whose `positionNode` and `scaleNode` read the buffers through `toAttribute()`.

## Code

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>GPU compute particles</title>
  <style>
    html, body { margin: 0; height: 100%; background: #0b0d12; }
    canvas { display: block; width: 100%; height: 100%; }
  </style>
  <script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.webgpu.js",
      "three/webgpu": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.webgpu.js",
      "three/tsl": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.tsl.js"
    }
  }
  </script>
</head>
<body>
  <script type="module">
    import * as THREE from 'three/webgpu';
    import { Fn, If, float, hash, instanceIndex, instancedArray, mix, texture, uniform, uv, vec2, vec3, vec4 } from 'three/tsl';

    const params = new URLSearchParams(location.search);
    const renderer = new THREE.WebGPURenderer({ antialias: true, forceWebGL: params.has('webgl') });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    document.body.appendChild(renderer.domElement);
    await renderer.init();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(50, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 2, 9);
    camera.lookAt(0, 2, 0);

    // 1. State lives in GPU storage buffers, one element per particle. WebGPU compute writes them in place,
    //    so no ping-pong copy is needed. Spread first ages so the emitter starts full, not in one burst.
    const N = 20000;
    const pos = instancedArray(N, 'vec3');
    const vel = instancedArray(N, 'vec3');
    const life = instancedArray(N, 'vec2'); // x = age (s), y = lifetime (s)

    // 2. Curves over lifetime, baked once to a 64x1 RGBA8 texture: R = size, G = opacity, B = colour mix.
    //    One linear-filtered fetch at u = age / lifetime replaces evaluating bezier keys per particle.
    const W = 64, bytes = new Uint8Array(W * 4);
    const ease = (t, keys) => { // piecewise linear through [t, v] keys; swap in any curve evaluator
      for (let i = 1; i < keys.length; i++) if (t <= keys[i][0]) {
        const [t0, v0] = keys[i - 1], [t1, v1] = keys[i];
        return v0 + (v1 - v0) * (t - t0) / (t1 - t0);
      }
      return keys[keys.length - 1][1];
    };
    for (let i = 0; i < W; i++) {
      const t = i / (W - 1);
      bytes[i * 4 + 0] = 255 * ease(t, [[0, 0.2], [0.15, 1], [1, 0.4]]);   // size: pop in, shrink
      bytes[i * 4 + 1] = 255 * ease(t, [[0, 0], [0.1, 1], [0.6, 0.8], [1, 0]]); // opacity: fade in, fade out
      bytes[i * 4 + 2] = 255 * t;                                        // colour: hot to cool
      bytes[i * 4 + 3] = 255;
    }
    const curves = new THREE.DataTexture(bytes, W, 1, THREE.RGBAFormat, THREE.UnsignedByteType);
    curves.magFilter = curves.minFilter = THREE.LinearFilter;
    curves.wrapS = THREE.ClampToEdgeWrapping;
    curves.needsUpdate = true;

    // 3. Spawn: a respawn function shared by init and update; per-particle randomness from hash(index + seed).
    const dt = uniform(0), seed = uniform(0), gravity = uniform(-3.0);
    const respawn = (i, s) => {
      const a = hash(i.add(s)).mul(Math.PI * 2), r = hash(i.add(s).add(17)).mul(0.25);
      pos.element(i).assign(vec3(a.cos().mul(r), 0, a.sin().mul(r)));
      const spread = hash(i.add(s).add(31)).mul(1.2);
      vel.element(i).assign(vec3(a.cos().mul(spread), hash(i.add(s).add(47)).mul(2).add(4), a.sin().mul(spread)));
      return hash(i.add(s).add(59)).mul(1.5).add(1.0); // lifetime 1..2.5 s
    };
    const init = Fn(() => {
      const lt = respawn(instanceIndex, float(0));
      life.element(instanceIndex).assign(vec2(hash(instanceIndex.add(71)).mul(lt), lt));
    })().compute(N);

    // 4. Update: integrate, age, respawn dead ones. Forces (attractors, turbulence, floor) go here.
    const update = Fn(() => {
      const p = pos.element(instanceIndex), v = vel.element(instanceIndex), l = life.element(instanceIndex);
      v.y.addAssign(gravity.mul(dt));
      p.addAssign(v.mul(dt));
      If(p.y.lessThan(0), () => { p.y.assign(0); v.y.assign(v.y.abs().mul(0.4)); }); // floor bounce
      l.x.addAssign(dt);
      If(l.x.greaterThanEqual(l.y), () => {
        const lt = respawn(instanceIndex, seed);
        l.assign(vec2(0, lt));
      });
    })().compute(N);

    // 5. Draw: one instanced sprite; every per-particle value is read from the buffers in the material.
    const t01 = life.toAttribute().x.div(life.toAttribute().y).clamp(0, 1);
    const curve = texture(curves, vec2(t01, 0.5));
    const material = new THREE.SpriteNodeMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    material.positionNode = pos.toAttribute();
    material.scaleNode = curve.r.mul(0.12);
    const disc = float(1).sub(uv().sub(0.5).length().mul(2)).clamp(0, 1);
    material.colorNode = vec4(mix(vec3(1.0, 0.75, 0.3), vec3(0.3, 0.5, 1.0), curve.b), disc.mul(curve.g).mul(0.35));
    const sprites = new THREE.Sprite(material);
    sprites.count = N;
    sprites.frustumCulled = false; // bounds are the single sprite's; particles live on the GPU
    scene.add(sprites);

    await renderer.computeAsync(init);
    window.vfx = { N, backend: renderer.backend.isWebGPUBackend ? 'WebGPU' : 'WebGL2', frames: 0 };

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    const timer = new THREE.Timer();
    renderer.setAnimationLoop(() => {
      timer.update(); dt.value = Math.min(timer.getDelta(), 1 / 30); // clamp so a stalled tab does not explode the sim
      seed.value = (seed.value + 101) % 100000;
      renderer.compute(update);
      renderer.render(scene, camera);
      window.vfx.frames++;
    });
  </script>
</body>
</html>
```

Open with `?webgl` to force the WebGL2 backend: the same compute nodes run there (three emulates them with transform feedback), so there is no separate CPU path to maintain at this size.

## Verify

- Checked 2026-11-28 (Windows 11, Chrome headless, RTX 5060 Ti): `node scripts/tw.mjs check <page> --webgpu --eval "JSON.stringify(vfx)"` gives `result: OK`, `renderer: WebGPURenderer (WebGPU)`, 2 draw calls, 20000 particles, about 9 % of pixels lit; with `?webgl` it gives `renderer: WebGPURenderer (WebGL2 fallback)`, `result: OK`, the same pixel share. `tw lint` 0 errors. One `tw shot` was looked at: a fountain, warm at the base and cool at the top, fading out as it falls.
- Unverified: frame time at 1 million particles, and the WebGL2 fallback on a mobile GPU.

## Notes

- Sorting. Additive blending with `depthWrite: false` needs no sort, which is why this recipe uses it. Alpha-blended smoke does need back-to-front order: a GPU bitonic sort of (distance, index) pairs over a power-of-two buffer costs log2(N)*(log2(N)+1)/2 compute passes per frame; Three-VFX enables it only for mesh particles on WebGPU and sorts on the CPU otherwise. Try alphaHash or additive first (see transparency-and-blending).
- `frustumCulled = false` is needed: the sprite's bounds are one unit quad at the origin, not the cloud.
- Clamp `dt` (here to 1/30 s) so a tab that was in the background does not launch every particle through the floor.
- Bursts: keep a ring index on the CPU and pass `start` and `count` uniforms; the kernel respawns `i` when `(i - start + N) % N < count`. This replaces the continuous respawn for one-shot hits (see `vfx-beats.md` for timing).
- A curve texture with one row per curve set lets many emitters share one texture: pass the row as a uniform v coordinate.
- When the WebGL2 fallback is too slow for large N, Three-VFX's answer is a CPU simulation writing to plain attributes; measure with `tw check` before adding one.
- 2026-11-28: added from the technique harvest (item three-vfx).
- 2026-12-21: run again on r188 (0.188.0): `tw check` result OK, the same picture as on r186.
