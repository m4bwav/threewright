---
title: Anisotropic Kuwahara paint filter
slug: anisotropic-kuwahara-paint
kind: recipe
summary: A painterly post pass that flattens noise into bold brush masses while keeping edges and thin strokes, by averaging the calmest of eight sectors of an ellipse aligned with the local structure tensor.
tags: [painterly, kuwahara, anisotropic, structure tensor, brush, oil paint, watercolor, stylized, post-processing, npr, film]
applies_to: ">=r152"
status: current
renderer: webgl
last_verified: 2026-12-04
sources: [https://github.com/Leonxlnx/first-bloom, https://doi.org/10.1111/j.1467-8659.2009.01574.x]
related: [bloom-webgl, subframe-motion-blur, film-timeline-director, pixel-art-render-target]
---

<!-- harvestwright: first-bloom https://github.com/Leonxlnx/first-bloom tier - 2026-12-04 -->

# Anisotropic Kuwahara paint filter

## Goal

Make a rendered frame read as paint: flat masses of colour with crisp light and shadow boundaries, and strokes that follow the shapes. Idea from Leonxlnx/first-bloom (no licence, so idea only), which runs this filter over its whole HDR frame; method after Kyprianidis, Kang and Doellner 2009, written fresh.

How it works, per pixel:

- Structure tensor: sum the Sobel gradient products `fx*fx`, `fx*fy`, `fy*fy` over the colour channels and blur them with a Gaussian (sigma about 2 px). Its eigenvectors give the edge direction; `A = (l1 - l2) / (l1 + l2)` is the anisotropy (0 flat, 1 a clean edge).
- Ellipse: semi-axes `a = r * (alpha + A) / alpha` along the edge and `b = r * alpha / (alpha + A)` across it, clamped to `[0.1r, 2r]`. Flat areas get a circle; edges get a long thin ellipse lying along them.
- Eight overlapping sectors of that ellipse, each with a smooth angular and radial weight. Take each sector's weighted mean and variance.
- Output the mean of the sectors weighted by `1 / (1 + (hardness * variance)^(q/2))`, so the calmest sectors (the ones that do not straddle an edge) win.

The plain (isotropic) Kuwahara with four square quadrants does the same choice but its boxes cut across thin diagonal strokes and leave blocky artefacts; a box blur flattens noise and edges alike. The test below measures all three.

Place it in the chain on linear HDR after the scene and before depth of field, bloom and tone mapping, so highlights are painted too and bloom glows over the paint. Shapes in the scene should be bold: noisy micro detail under the filter turns to mush (first-bloom's art notes say the same).

## Code

The first fence is a dependency-free CPU reference of the filter on a float RGB image. `tests/kuwahara-recipe.test.mjs` runs it. Use it to tune `radius`, `alpha`, `hardness` and `q` on a still before writing the shader.

```js
// Anisotropic Kuwahara, CPU reference. img: Float32Array RGB, row-major, w x h.
const at = (img, w, h, x, y, c) => {
  x = x < 0 ? 0 : x >= w ? w - 1 : x;
  y = y < 0 ? 0 : y >= h ? h - 1 : y;
  return img[(y * w + x) * 3 + c];
};

function gaussBlur(src, w, h, ch, sigma) {
  const r = Math.ceil(sigma * 3), k = [];
  let s = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); s += v; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const tmp = new Float32Array(src.length), out = new Float32Array(src.length);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) { const xx = Math.min(w - 1, Math.max(0, x + i)); acc += k[i + r] * src[(y * w + xx) * ch + c]; }
    tmp[(y * w + x) * ch + c] = acc;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) for (let c = 0; c < ch; c++) {
    let acc = 0;
    for (let i = -r; i <= r; i++) { const yy = Math.min(h - 1, Math.max(0, y + i)); acc += k[i + r] * tmp[(yy * w + x) * ch + c]; }
    out[(y * w + x) * ch + c] = acc;
  }
  return out;
}

// Returns per pixel [tx, ty, A]: unit edge direction and anisotropy.
export function structureTensor(img, w, h, sigma = 2) {
  const t = new Float32Array(w * h * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let E = 0, F = 0, G = 0;
    for (let c = 0; c < 3; c++) {
      const fx = (at(img, w, h, x + 1, y - 1, c) + 2 * at(img, w, h, x + 1, y, c) + at(img, w, h, x + 1, y + 1, c)
        - at(img, w, h, x - 1, y - 1, c) - 2 * at(img, w, h, x - 1, y, c) - at(img, w, h, x - 1, y + 1, c)) / 4;
      const fy = (at(img, w, h, x - 1, y + 1, c) + 2 * at(img, w, h, x, y + 1, c) + at(img, w, h, x + 1, y + 1, c)
        - at(img, w, h, x - 1, y - 1, c) - 2 * at(img, w, h, x, y - 1, c) - at(img, w, h, x + 1, y - 1, c)) / 4;
      E += fx * fx; F += fx * fy; G += fy * fy;
    }
    const i = (y * w + x) * 3;
    t[i] = E; t[i + 1] = F; t[i + 2] = G;
  }
  const s = sigma > 0 ? gaussBlur(t, w, h, 3, sigma) : t;
  const out = new Float32Array(w * h * 3);
  for (let p = 0; p < w * h; p++) {
    const E = s[p * 3], F = s[p * 3 + 1], G = s[p * 3 + 2];
    const root = Math.sqrt((E - G) * (E - G) + 4 * F * F);
    const l1 = (E + G + root) / 2, l2 = (E + G - root) / 2;
    let tx = l1 - E, ty = -F;
    const len = Math.hypot(tx, ty);
    if (len > 1e-12) { tx /= len; ty /= len; } else { tx = 0; ty = 1; }
    out[p * 3] = tx; out[p * 3 + 1] = ty;
    out[p * 3 + 2] = l1 + l2 > 1e-12 ? (l1 - l2) / (l1 + l2) : 0;
  }
  return out;
}

export function kuwaharaAnisotropic(img, w, h, opts = {}) {
  const { radius = 4, alpha = 1, hardness = 1000, q = 8, sectors = 8, tensorSigma = 2 } = opts;
  if (!(radius >= 1)) return Float32Array.from(img); // radius below 1 px: no paint pass
  const T = structureTensor(img, w, h, tensorSigma);
  const out = new Float32Array(img.length);
  const sectorWidth = Math.PI / sectors;
  const m = new Float64Array(sectors * 3), m2 = new Float64Array(sectors * 3), ws = new Float64Array(sectors);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, tx = T[p * 3], ty = T[p * 3 + 1], A = T[p * 3 + 2];
    const a = radius * Math.min(2, Math.max(0.1, (alpha + A) / alpha));
    const b = radius * Math.min(2, Math.max(0.1, alpha / (alpha + A)));
    const ext = Math.ceil(Math.max(a, b));
    m.fill(0); m2.fill(0); ws.fill(0);
    for (let dy = -ext; dy <= ext; dy++) for (let dx = -ext; dx <= ext; dx++) {
      // Rotate into the ellipse frame (u along the edge), scale to the unit disk.
      const u = (dx * tx + dy * ty) / a, v = (-dx * ty + dy * tx) / b;
      const rr = u * u + v * v;
      if (rr > 1) continue;
      const radial = Math.exp(-2 * rr), ang = Math.atan2(v, u);
      const c0 = at(img, w, h, x + dx, y + dy, 0), c1 = at(img, w, h, x + dx, y + dy, 1), c2 = at(img, w, h, x + dx, y + dy, 2);
      for (let k = 0; k < sectors; k++) {
        let d = ang - (2 * Math.PI * k) / sectors;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        const wk = rr < 1e-9 ? radial / sectors : radial * Math.exp(-(d * d) / (2 * sectorWidth * sectorWidth));
        if (wk < 1e-6) continue;
        ws[k] += wk;
        m[k * 3] += wk * c0; m[k * 3 + 1] += wk * c1; m[k * 3 + 2] += wk * c2;
        m2[k * 3] += wk * c0 * c0; m2[k * 3 + 1] += wk * c1 * c1; m2[k * 3 + 2] += wk * c2 * c2;
      }
    }
    let o0 = 0, o1 = 0, o2 = 0, wsum = 0;
    for (let k = 0; k < sectors; k++) {
      if (ws[k] <= 0) continue;
      let variance = 0;
      const mean = [0, 0, 0];
      for (let c = 0; c < 3; c++) {
        mean[c] = m[k * 3 + c] / ws[k];
        variance += Math.max(0, m2[k * 3 + c] / ws[k] - mean[c] * mean[c]);
      }
      const wk = 1 / (1 + Math.pow(hardness * variance, q / 2));
      o0 += wk * mean[0]; o1 += wk * mean[1]; o2 += wk * mean[2]; wsum += wk;
    }
    out[p * 3] = o0 / wsum; out[p * 3 + 1] = o1 / wsum; out[p * 3 + 2] = o2 / wsum;
  }
  return out;
}
```

On the GPU it is two passes into `HalfFloatType` render targets: a tensor pass (Sobel products into RGB, then a separable Gaussian, then eigen-decomposition into `tx, ty, A`) and the paint pass below. The loop bound must be a constant in GLSL ES 3.0, so loop over a fixed `MAX_R` box and skip samples outside the ellipse.

```glsl
uniform sampler2D tSrc;   // linear HDR scene
uniform sampler2D tTensor; // xy = edge direction, z = anisotropy
uniform vec2 texel;
uniform float radius, alpha, hardness, q;
in vec2 vUv;
out vec4 outColor;
#define N 8
#define MAX_R 8
void main() {
  vec3 T = texture(tTensor, vUv).xyz;
  vec2 t = T.xy; float A = T.z;
  float a = radius * clamp((alpha + A) / alpha, 0.1, 2.0);
  float b = radius * clamp(alpha / (alpha + A), 0.1, 2.0);
  vec3 m[N]; vec3 s[N]; float w[N];
  for (int k = 0; k < N; k++) { m[k] = vec3(0.0); s[k] = vec3(0.0); w[k] = 0.0; }
  float sw = 3.14159265 / float(N);
  for (int j = -MAX_R; j <= MAX_R; j++) for (int i = -MAX_R; i <= MAX_R; i++) {
    vec2 d = vec2(float(i), float(j));
    vec2 uv = vec2(dot(d, t) / a, dot(d, vec2(-t.y, t.x)) / b);
    float rr = dot(uv, uv);
    if (rr > 1.0) continue;
    vec3 c = texture(tSrc, vUv + d * texel).rgb;
    float radial = exp(-2.0 * rr), ang = atan(uv.y, uv.x);
    for (int k = 0; k < N; k++) {
      float da = ang - 6.2831853 * float(k) / float(N);
      da = atan(sin(da), cos(da));
      float wk = radial * exp(-da * da / (2.0 * sw * sw));
      m[k] += wk * c; s[k] += wk * c * c; w[k] += wk;
    }
  }
  vec3 o = vec3(0.0); float ow = 0.0;
  for (int k = 0; k < N; k++) {
    if (w[k] <= 0.0) continue;
    vec3 mean = m[k] / w[k];
    vec3 v3 = max(s[k] / w[k] - mean * mean, 0.0);
    float wk = 1.0 / (1.0 + pow(hardness * (v3.r + v3.g + v3.b), q * 0.5));
    o += wk * mean; ow += wk;
  }
  outColor = vec4(o / ow, 1.0);
}
```

Wire it as a `ShaderPass` (or a fullscreen `RawShaderMaterial` with `glslVersion: THREE.GLSL3`) between the scene render and the bloom pass of `bloom-webgl`. HDR values are unbounded: run the variance on a compressed copy (for example `c / (1 + c)`) or lower `hardness`, else a bright sun makes every sector near it lose and the sky goes noisy. At 4K a radius of 7 px is a painterly look; scale radius with resolution so a 1080p preview matches the 4K master.

## Verify

`cd dev && node --test ../tests/kuwahara-recipe.test.mjs` runs the first fence on a noisy synthetic still and prints `[kuwahara]` JSON lines: RMSE against the clean image in flat areas and in an edge band, and how much of a thin diagonal stroke survives, for no filter, a box blur, the isotropic four-quadrant Kuwahara and this filter. In a page, take one `tw shot` with and without the pass: flat areas should lose grain, silhouettes should stay hard, and no square blocks should appear along diagonal edges.

## Notes

- 2026-12-04: added from the first-bloom harvest. Numbers in the root CHANGELOG 1.34.0. The GLSL fence was not run in a browser in this change (unverified); the CPU fence is tested.
