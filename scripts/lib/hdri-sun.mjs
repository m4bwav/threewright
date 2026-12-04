// Find the sun in an equirect HDR and measure its irradiance, for matching a DirectionalLight / SunLight.
// harvestwright: casa-ocaso https://github.com/Leonxlnx/casa-ocaso tier A 2026-12-04
// Method after Leonxlnx/casa-ocaso tools/process_hdri.py (MIT), written fresh; the centroid window and
// the sky ring wrap across the u seam (the source clamps there and splits a sun near u = 0 or 1).
//
// Input: Float32Array (or any array) of linear RGB, 3 floats per pixel, rows top to bottom, width w,
// height h (2:1). Mapping matches three.js equirect UVs: u = atan2(z, x) / 2pi + 0.5, v = asin(y) / pi + 0.5,
// row 0 is v = 1 (straight up). azimuth is in degrees from +X toward +Z, elevation from the horizon.

const lumOf = (rgb, i) => 0.2126 * rgb[3 * i] + 0.7152 * rgb[3 * i + 1] + 0.0722 * rgb[3 * i + 2];
const DEG = Math.PI / 180;

export function pixelDir(x, y, w, h) {
  const u = (x + 0.5) / w, v = 1 - (y + 0.5) / h;
  const phi = (u - 0.5) * 2 * Math.PI, el = (v - 0.5) * Math.PI;
  return [Math.cos(el) * Math.cos(phi), Math.sin(el), Math.cos(el) * Math.sin(phi)];
}

export function dirToAngles(d) {
  return { azimuth: Math.atan2(d[2], d[0]) / DEG, elevation: Math.asin(Math.max(-1, Math.min(1, d[1]))) / DEG };
}

export function angleBetweenDeg(a, b) {
  const c = a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  return Math.acos(Math.max(-1, Math.min(1, c))) / DEG;
}

// Separable Gaussian blur of a luminance plane: wraps in x (the seam), clamps in y.
function blur(lum, w, h, sigma) {
  const r = Math.ceil(3 * sigma), k = [];
  let s = 0;
  for (let i = -r; i <= r; i++) { const v = Math.exp(-(i * i) / (2 * sigma * sigma)); k.push(v); s += v; }
  for (let i = 0; i < k.length; i++) k[i] /= s;
  const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let i = -r; i <= r; i++) a += k[i + r] * lum[y * w + (((x + i) % w) + w) % w];
    tmp[y * w + x] = a;
  }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    let a = 0;
    for (let i = -r; i <= r; i++) a += k[i + r] * tmp[Math.min(h - 1, Math.max(0, y + i)) * w + x];
    out[y * w + x] = a;
  }
  return out;
}

// Iterate pixels within capDeg of dir, wrapping across the seam. cb(index, cosAngle, solidAngle).
function forCap(w, h, dir, capDeg, cb) {
  const { azimuth, elevation } = dirToAngles(dir);
  const cosCap = Math.cos(capDeg * DEG);
  const y0 = Math.max(0, Math.floor((0.5 - (elevation + capDeg) / 180) * h) - 1);
  const y1 = Math.min(h - 1, Math.ceil((0.5 - (elevation - capDeg) / 180) * h) + 1);
  const dOmegaRow = (2 * Math.PI / w) * (Math.PI / h);
  const cx = (azimuth / 360 + 0.5) * w;
  for (let y = y0; y <= y1; y++) {
    const lat = (0.5 - (y + 0.5) / h) * Math.PI, cl = Math.cos(lat);
    const half = cl < 1e-6 ? w / 2 : Math.min(w / 2, Math.ceil(capDeg / 360 * w / Math.max(cl, 1e-3)) + 2);
    for (let dx = -half; dx <= half; dx++) {
      const x = ((Math.floor(cx) + dx) % w + w) % w;
      const d = pixelDir(x, y, w, h);
      const c = d[0] * dir[0] + d[1] * dir[1] + d[2] * dir[2];
      if (c >= cosCap) cb(y * w + x, c, dOmegaRow * cl);
    }
  }
}

// findSun: blur luminance (sigma in px, kills single hot pixels such as sea glints), argmax, then the
// luminance-weighted centroid of direction vectors over pixels above half the local raw peak in a
// (2*win+1)^2 window around the argmax that wraps across the u seam.
export function findSun(rgb, w, h, { sigma = 2, win = 8, diskDeg = 0.3 } = {}) {
  const n = w * h, lum = new Float32Array(n);
  for (let i = 0; i < n; i++) lum[i] = lumOf(rgb, i);
  const b = blur(lum, w, h, sigma);
  let best = 0;
  for (let i = 1; i < n; i++) if (b[i] > b[best]) best = i;
  const bx = best % w, by = (best - bx) / w;
  const cells = [];
  let peak = 0;
  for (let dy = -win; dy <= win; dy++) {
    const y = by + dy;
    if (y < 0 || y >= h) continue;
    for (let dx = -win; dx <= win; dx++) {
      const i = y * w + ((bx + dx) % w + w) % w;
      cells.push(i);
      if (lum[i] > peak) peak = lum[i];
    }
  }
  const d = [0, 0, 0];
  for (const i of cells) {
    if (lum[i] < 0.5 * peak) continue;
    const x = i % w, p = pixelDir(x, (i - x) / w, w, h);
    const wt = lum[i] * Math.cos(Math.asin(p[1])); // solid-angle weight per pixel
    d[0] += wt * p[0]; d[1] += wt * p[1]; d[2] += wt * p[2];
  }
  const len = Math.hypot(d[0], d[1], d[2]);
  const dir = [d[0] / len, d[1] / len, d[2] / len];
  // Disk colour: mean RGB within diskDeg, at least the nearest pixel.
  const color = [0, 0, 0];
  let m = 0;
  forCap(w, h, dir, Math.max(diskDeg, 180 / h), (i) => { color[0] += rgb[3 * i]; color[1] += rgb[3 * i + 1]; color[2] += rgb[3 * i + 2]; m++; });
  if (m) for (let c = 0; c < 3; c++) color[c] /= m;
  return { dir, ...dirToAngles(dir), color, peak };
}

// sunIrradiance: sum of (L - sky) * cos * dOmega over a cap of capDeg around dir, per channel, where sky is
// the per-channel median of a ring ringDeg[0]..ringDeg[1] around the sun (wrapping the seam). Returns
// linear RGB irradiance on a surface facing the sun, its luminance, and the subtracted sky radiance.
export function sunIrradiance(rgb, w, h, dir, { capDeg = 1.5, ringDeg = [2, 3] } = {}) {
  const ring = [[], [], []];
  const cosIn = Math.cos(ringDeg[0] * DEG);
  forCap(w, h, dir, ringDeg[1], (i, c) => { if (c <= cosIn) for (let k = 0; k < 3; k++) ring[k].push(rgb[3 * i + k]); });
  const sky = ring.map((a) => { if (!a.length) return 0; a.sort((p, q) => p - q); return a[a.length >> 1]; });
  const e = [0, 0, 0];
  forCap(w, h, dir, capDeg, (i, c, dO) => { for (let k = 0; k < 3; k++) e[k] += (rgb[3 * i + k] - sky[k]) * c * dO; });
  return { rgb: e, lum: 0.2126 * e[0] + 0.7152 * e[1] + 0.0722 * e[2], sky };
}

// Brightest raw pixel, the naive baseline the tests compare against.
export function brightestPixelDir(rgb, w, h) {
  let best = 0, bl = -Infinity;
  for (let i = 0; i < w * h; i++) { const l = lumOf(rgb, i); if (l > bl) { bl = l; best = i; } }
  const x = best % w;
  return pixelDir(x, (best - x) / w, w, h);
}
