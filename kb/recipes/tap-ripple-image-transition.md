---
title: Tap ripple image transition
slug: tap-ripple-image-transition
kind: recipe
summary: Dissolve one image into another behind a noisy, glowing ripple that starts where the user taps; both end frames are exact, and reduced motion gets a plain crossfade.
tags: [transition, image, ripple, dissolve, noise, chromatic, glow, fullscreen, shader, gallery]
applies_to: ">=r152"
status: current
renderer: webgl
last_verified: 2026-12-22
sources: [https://github.com/m1ckc3s/ripple]
related: [materials, render-on-demand, accessibility]
template: html-importmap
---

<!-- harvestwright: m1ckc3s-ripple https://github.com/m1ckc3s/ripple tier - 2026-12-22 -->

# Tap ripple image transition

## Goal

Swap two images on one full-screen quad, driven by a single `progress` uniform from 0 to 1. The idea and the starting values are from m1ckc3s/ripple (MIT), after a Metal shader by Minsang (@radiofun8); the code here is written fresh.

- Front: distance from the tap, bent by two layers of value noise, against a radius that grows with `progress`. Behind it the second image shows.
- Band: a Gaussian around the front times a cosine. It pushes samples along the radius, splits red and blue, and brightens with a colour dodge, `c / (1 - glow)`.
- Reach: divide the distance by the one to the farthest corner from the tap. Half the diagonal is right only for a tap in the centre; from a corner, everything past it changes at once instead of being swept.
- Near the tap: keep the push shorter than the distance to the tap, or samples cross it and show the far side mirrored.
- Ends: the band is gated to zero at both ends and the last tenth of `progress` completes the dissolve, so frame 0 is image A and frame 1 is image B, byte for byte.

## Code

```html
<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Tap ripple transition</title>
  <style>
    html, body { margin: 0; height: 100%; }
    canvas { display: block; width: 100%; height: 100%; }
    button { position: fixed; left: 1rem; bottom: 1rem; font: inherit; padding: 0.5rem 1rem; }
  </style>
  <script type="importmap">
  { "imports": { "three": "https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.js" } }
  </script>
</head>
<body>
  <button type="button">Next image</button>
  <script type="module">
    import * as THREE from 'three';

    const fragmentShader = /* glsl */`
      uniform sampler2D tFrom, tTo;
      uniform vec2 fitFrom, fitTo, tap;
      uniform float aspect, progress, plain, sigma, ripples, push, split, glow, warp;
      varying vec2 vUv;

      float hash(vec2 p) {
        vec3 q = fract(p.xyx * 0.1031);
        q += dot(q, q.yzx + 33.33);
        return fract((q.x + q.y) * q.z);
      }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p), u = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), u.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), u.x), u.y);
      }
      float fbm(vec2 p) {
        float sum = 0.0, amp = 0.5;
        for (int i = 0; i < 4; i++) { sum += amp * noise(p); p *= 2.0; amp *= 0.5; }
        return sum;
      }
      vec3 image(sampler2D t, vec2 fit, vec2 uv, vec2 off) {
        vec2 c = (uv - 0.5) * fit + 0.5;
        off *= fit;
        return vec3(texture2D(t, c - off).r, texture2D(t, c).g, texture2D(t, c + off).b);
      }

      void main() {
        vec2 square = vec2(aspect, 1.0);
        vec2 p = (vUv - tap) * square;               // in image heights, so circles stay round
        float dist = length(p);
        float reach = length(max(tap, 1.0 - tap) * square); // to the farthest corner

        float start = smoothstep(0.0, 0.05, progress);
        float coarse = fbm(p * 4.0 + progress * vec2(1.0, 0.5));
        float fine = fbm(p * 12.0 + progress * vec2(2.0, -1.5));
        float d = dist / reach + warp * start * ((coarse - 0.5) + 0.9 * (fine - 0.5));
        float front = progress * (1.1 + 0.5 * warp);

        float feather = 0.04 + 0.05 * coarse;
        float shown = start * (1.0 - smoothstep(front - feather, front + feather, d));
        shown = max(shown, smoothstep(0.9, 1.0, progress));

        float x = d - front;
        float band = exp(-x * x / (2.0 * sigma * sigma)) * max(0.0, cos(x * ripples));
        band *= start * (1.0 - smoothstep(0.85, 1.0, progress));

        if (plain > 0.5) { band = 0.0; shown = progress; }

        // Never sample past the tap: the push fades out before it.
        float limit = band * smoothstep(0.0, 2.0 * (push + split) + 1e-4, dist);
        vec2 dir = p / max(dist, 1e-4) / square;
        vec2 uv = vUv - dir * push * limit;
        vec2 off = dir * split * limit;
        vec3 c = mix(image(tFrom, fitFrom, uv, off), image(tTo, fitTo, uv, off), shown);
        gl_FragColor = vec4(min(c / max(1.0 - glow * band, 0.01), 1.0), 1.0);
      }`;

    // Stand-ins. For files: await new THREE.TextureLoader().loadAsync(url), colorSpace left alone.
    function sample(hue, w, h) {
      const g = Object.assign(document.createElement('canvas'), { width: w, height: h }).getContext('2d');
      for (let i = 0; i < 64; i++) {
        g.fillStyle = `hsl(${hue + i} 60% ${25 + (i * 37) % 50}%)`;
        g.fillRect((i % 8) * w / 8, Math.floor(i / 8) * h / 8, w / 8, h / 8);
      }
      return new THREE.CanvasTexture(g.canvas);
    }
    const images = [sample(20, 800, 600), sample(200, 600, 800)];

    const renderer = new THREE.WebGLRenderer();
    document.body.prepend(renderer.domElement);
    const u = Object.fromEntries(Object.entries({
      tFrom: images[0], tTo: images[1], fitFrom: new THREE.Vector2(1, 1), fitTo: new THREE.Vector2(1, 1),
      tap: new THREE.Vector2(0.5, 0.5), aspect: 1, progress: 0, plain: 0,
      sigma: 0.15, ripples: 5, push: 0.145, split: 0.02, glow: 0.73, warp: 1,
    }).map(([k, value]) => [k, { value }]));
    const vertexShader = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
    const scene = new THREE.Scene();
    scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader })));
    const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

    // Like CSS object-fit: cover, so images of different shapes are cropped, not stretched.
    function cover(texture, out) {
      const a = texture.image.width / texture.image.height, view = u.aspect.value;
      out.set(Math.min(1, view / a), Math.min(1, a / view));
    }
    function render() {
      cover(u.tFrom.value, u.fitFrom.value);
      cover(u.tTo.value, u.fitTo.value);
      renderer.render(scene, camera);
    }
    function resize() {
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
      renderer.setSize(innerWidth, innerHeight, false);
      u.aspect.value = innerWidth / innerHeight;
      render();
    }
    addEventListener('resize', resize);
    resize();

    const calm = matchMedia('(prefers-reduced-motion: reduce)');
    let busy = false;
    function play(x = 0.5, y = 0.5, seconds = 1.4) { // x, y from the bottom left, 0 to 1
      if (busy) return;
      busy = true;
      u.tap.value.set(x, y);
      u.plain.value = calm.matches ? 1 : 0;
      const length = 1000 * (calm.matches ? 0.3 : seconds), t0 = performance.now();
      requestAnimationFrame(function step(now) {
        const t = Math.min(1, Math.max(0, now - t0) / length);
        u.progress.value = t < 0.5 ? 4 * t ** 3 : 1 - 4 * (1 - t) ** 3;
        if (t === 1) {                                // the new image becomes the resting frame
          [u.tFrom.value, u.tTo.value] = [u.tTo.value, u.tFrom.value];
          u.progress.value = 0;
          busy = false;
        }
        render();
        if (busy) requestAnimationFrame(step);
      });
    }
    renderer.domElement.addEventListener('pointerdown', (e) => {
      if (e.button === 0) play(e.offsetX / innerWidth, 1 - e.offsetY / innerHeight);
    });
    document.querySelector('button').addEventListener('click', () => play());
    window.ripple = { u, render, play, renderer };
  </script>
</body>
</html>
```

Tune: `sigma` widens the band, `ripples` adds rings inside it, `push` is in image heights, `warp` 0 gives a clean circle and 1 a cloud. To freeze a frame, set `ripple.u.progress.value` and call `ripple.render()`.

## Verify

- `tw check <page>` is `result: OK`, also with `--reduced-motion` and with `--actions "click 100,100; wait 2000"`.
- `node --test tests/tap-ripple-recipe.test.mjs` runs the page in headless Chrome. At `progress` 0 and 1 the frame equals image A and image B with a difference of 0, for four taps.
- Mean `progress` at which a ring turns to image B, tap in the bottom left corner, for the rings at 50, 60, 70, 80 and 90 % of the way to the farthest corner: 0.35, 0.44, 0.47, 0.49, 0.57. With half the diagonal as the reach: 0.64, 0.66, 0.62, 0.60, 0.61, so the outer half changes all at once. Held-out tap at (0.92, 0.3): 0.31 to 0.49, against 0.57 to 0.53.
- The size of that gain depends on canvas shape. Last ring minus the 60 % ring is 0.11 to 0.13 on the test's 480x270 canvas, but 0.016 at 390x844 with a tap at (1, 0), against -0.16 for half the diagonal. The test's 0.08 threshold holds for its own canvas and taps only.
- Pixels near a centre tap that show the other side of it, worst frame: 0 %, against 13.8 % when the push is not limited.
- `node tests/tap-ripple-recipe.test.mjs --report` prints these numbers.

## Notes

- 2026-12-22: written from m1ckc3s/ripple at 99ee6e4. Its shader measures reach as half the diagonal and does not limit the push; the test's two edited copies stand in for those choices.
- Colours: the textures stay untagged and the shader writes them straight out, so the images keep their exact bytes and the dodge works on display values. On a quad inside a lit scene or before an `OutputPass`, tag them `SRGBColorSpace` and end the shader with `#include <colorspace_fragment>`; the glow will then look different.
- The dodge multiplies, so black stays black: on dark photos add a little light instead (`c + glow * band * 0.3`). Unverified.
- At the default `glow` a wide band goes white once per run. Lower it for large screens, and never loop the transition unattended; `tw feel` counts flashes.
- A tap during a run is ignored. The next tap runs forward again from the new point, back to the first image.
- `WebGPURenderer` does not take this `ShaderMaterial`; port it to TSL there (`tsl`).
