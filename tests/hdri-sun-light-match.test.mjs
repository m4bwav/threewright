// harvestwright: casa-ocaso https://github.com/Leonxlnx/casa-ocaso tier A 2026-12-04
// Runs scripts/lib/hdri-sun.mjs (kb/recipes/hdri-sun-light-match.md) on synthetic 1024x512 equirects:
// Gaussian sun disk (sigma 0.35 deg, luminance peak 5000), exponential halo, noisy sky and one hot glint
// pixel (9000) elsewhere. Compares against the brightest-pixel baseline. Prints [hdrisun] JSON lines.
// Method after Leonxlnx/casa-ocaso (MIT), written fresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findSun, sunIrradiance, brightestPixelDir, pixelDir, angleBetweenDeg } from '../scripts/lib/hdri-sun.mjs';

const W = 1024, H = 512, DEG = Math.PI / 180;
const SIGMA = 0.35 * DEG, PEAK = 5000, TINT = [1.1, 0.98, 0.8]; // lum(TINT) ~= 1
const tintLum = 0.2126 * TINT[0] + 0.7152 * TINT[1] + 0.0722 * TINT[2];

function rng(seed) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

function dirFromUV(u, elDeg) {
  const phi = (u - 0.5) * 2 * Math.PI, el = elDeg * DEG;
  return [Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi)];
}

function scene(sun, glint, seed) {
  const r = rng(seed), rgb = new Float32Array(W * H * 3);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = pixelDir(x, y, W, H);
    const th = Math.acos(Math.max(-1, Math.min(1, d[0] * sun[0] + d[1] * sun[1] + d[2] * sun[2])));
    const sky = 0.8 + 0.6 * Math.max(0, d[1]) + 0.25 * (r() - 0.5);
    const disk = (PEAK / tintLum) * Math.exp(-(th * th) / (2 * SIGMA * SIGMA));
    const halo = 20 * Math.exp(-th / (3 * DEG));
    const i = 3 * (y * W + x);
    for (let k = 0; k < 3; k++) rgb[i + k] = sky * (k === 2 ? 1.2 : 1) + (disk + halo) * TINT[k];
  }
  const g = 3 * (glint[1] * W + glint[0]);
  rgb[g] = rgb[g + 1] = rgb[g + 2] = 9000;
  return rgb;
}

// Analytic disk irradiance (luminance) on a surface facing the sun: PEAK * 2 pi sigma^2 (small-angle).
const ANALYTIC = PEAK * 2 * Math.PI * SIGMA * SIGMA;

function run(name, sun, glint, seed) {
  const rgb = scene(sun, glint, seed);
  const found = findSun(rgb, W, H);
  const before = angleBetweenDeg(brightestPixelDir(rgb, W, H), sun);
  const after = angleBetweenDeg(found.dir, sun);
  const irr = sunIrradiance(rgb, W, H, found.dir);
  const rel = Math.abs(irr.lum - ANALYTIC) / ANALYTIC;
  console.log('[hdrisun] ' + JSON.stringify({ name, before: +before.toFixed(3), after: +after.toFixed(4),
    az: +found.azimuth.toFixed(3), el: +found.elevation.toFixed(3), irr: +irr.lum.toFixed(4), analytic: +ANALYTIC.toFixed(4), rel: +rel.toFixed(4) }));
  return { found, before, after, irr, rel };
}

test('tuning: golden-hour sun az 24 el 6.1 beats the brightest pixel', () => {
  const az = 24, u = az / 360 + 0.5;
  const res = run('tuning', dirFromUV(u, 6.1), [300, 300], 7);
  assert.ok(res.before > 10, `baseline should be fooled by the glint, got ${res.before}`);
  assert.ok(res.after < 0.1, `direction error ${res.after} deg`);
  assert.ok(Math.abs(res.found.azimuth - az) < 0.15 && Math.abs(res.found.elevation - 6.1) < 0.15);
  assert.ok(res.rel < 0.05, `irradiance off by ${(100 * res.rel).toFixed(2)} %`);
  assert.ok(res.found.color[0] > res.found.color[2], 'disk colour keeps the warm tint');
});

test('held-out: sun on the u seam (u 0.9985, el 40)', () => {
  const res = run('held-out-seam', dirFromUV(0.9985, 40), [700, 400], 11);
  assert.ok(res.after < 0.1, `direction error ${res.after} deg`);
  assert.ok(res.rel < 0.05, `irradiance off by ${(100 * res.rel).toFixed(2)} %`);
});
