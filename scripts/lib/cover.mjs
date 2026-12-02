// Coverage-greedy view choice for tw sheet --views auto:N.
// harvestwright: hsl-cover https://github.com/humansensinglab/CoVeR tier - 2026-12-01
// Idea from CoVeR (arXiv 2609.08345): keep the images that add the most newly seen surface,
// not near-duplicates. Applied here at the view level: sample the surface, test each sample's
// visibility from 64 sphere directions with an orthographic depth buffer, then pick greedily.

const NAMES = {
  front: [0, 0, 1], back: [0, 0, -1], right: [1, 0, 0], left: [-1, 0, 0], top: [0, 1, 0], bottom: [0, -1, 0],
};
for (const z of ['front', 'back']) for (const x of ['right', 'left']) for (const y of ['top', 'bottom']) {
  NAMES[`${z}-${x}-${y}`] = norm([NAMES[x][0], NAMES[y][1], NAMES[z][2]]);
}

function norm(v) { const l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];

export function parseAuto(s) {
  const m = /^auto(?::(\d+))?$/i.exec(String(s || '').trim());
  if (!m) return null;
  const n = Number(m[1] || 3);
  if (!(n >= 1 && n <= 16)) throw new Error('--views auto:N takes N from 1 to 16');
  return n;
}

export function nearestName(d) {
  let best = 'front', bd = -2;
  for (const [k, v] of Object.entries(NAMES)) { const c = dot(d, v); if (c > bd + 1e-9) { bd = c; best = k; } }
  return best;
}

// Fibonacci sphere directions; front (+z) is added by pick() itself.
export function sphereDirs(n = 64) {
  const out = [], g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y), t = g * i;
    out.push([Math.cos(t) * r, y, Math.sin(t) * r]);
  }
  return out;
}

function rng(seed) {
  return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// tris: flat array of world positions, 9 numbers per triangle. Returns area-uniform samples.
export function sampleSurface(tris, count = 6000, seed = 1) {
  const nt = Math.floor(tris.length / 9), cum = new Float64Array(nt), nrm = [];
  let total = 0;
  for (let i = 0; i < nt; i++) {
    const o = i * 9, e1 = [tris[o + 3] - tris[o], tris[o + 4] - tris[o + 1], tris[o + 5] - tris[o + 2]];
    const e2 = [tris[o + 6] - tris[o], tris[o + 7] - tris[o + 1], tris[o + 8] - tris[o + 2]];
    const c = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
    const a = Math.hypot(c[0], c[1], c[2]) / 2;
    total += a; cum[i] = total; nrm.push(norm(c));
  }
  const rand = rng(seed), pts = [];
  if (!(total > 0)) return pts;
  for (let k = 0; k < count; k++) {
    const r = rand() * total;
    let lo = 0, hi = nt - 1;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (cum[mid] < r) lo = mid + 1; else hi = mid; }
    let u = rand(), v = rand();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const o = lo * 9, w = 1 - u - v;
    pts.push({ p: [0, 1, 2].map((j) => w * tris[o + j] + u * tris[o + 3 + j] + v * tris[o + 6 + j]), n: nrm[lo] });
  }
  return pts;
}

function basis(d) {
  const up = Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
  const u = norm([up[1] * d[2] - up[2] * d[1], up[2] * d[0] - up[0] * d[2], up[0] * d[1] - up[1] * d[0]]);
  const v = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]];
  return [u, v];
}

// Which samples does an orthographic camera at +d (looking along -d) see? Depth buffer of res^2.
export function visibleFrom(tris, pts, d, { res = 256 } = {}) {
  const [u, v] = basis(d), nt = Math.floor(tris.length / 9);
  let cx = 0, cy = 0, cz = 0;
  for (const s of pts) { cx += s.p[0]; cy += s.p[1]; cz += s.p[2]; }
  const c = pts.length ? [cx / pts.length, cy / pts.length, cz / pts.length] : [0, 0, 0];
  let rad = 1e-9;
  for (let i = 0; i < tris.length; i += 3) rad = Math.max(rad, Math.hypot(tris[i] - c[0], tris[i + 1] - c[1], tris[i + 2] - c[2]));
  const px = (2 * rad) / res, zb = new Float32Array(res * res).fill(-Infinity);
  const proj = (x, y, z) => { const q = [x - c[0], y - c[1], z - c[2]]; return [(dot(q, u) + rad) / px, (dot(q, v) + rad) / px, dot(q, d)]; };
  for (let t = 0; t < nt; t++) {
    const o = t * 9, a = proj(tris[o], tris[o + 1], tris[o + 2]), b = proj(tris[o + 3], tris[o + 4], tris[o + 5]), e = proj(tris[o + 6], tris[o + 7], tris[o + 8]);
    const area = (b[0] - a[0]) * (e[1] - a[1]) - (e[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-12) continue;
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], e[0]))), x1 = Math.min(res - 1, Math.ceil(Math.max(a[0], b[0], e[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], e[1]))), y1 = Math.min(res - 1, Math.ceil(Math.max(a[1], b[1], e[1])));
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const sx = x + 0.5, sy = y + 0.5;
      const w0 = ((b[0] - sx) * (e[1] - sy) - (e[0] - sx) * (b[1] - sy)) / area;
      const w1 = ((e[0] - sx) * (a[1] - sy) - (a[0] - sx) * (e[1] - sy)) / area;
      const w2 = 1 - w0 - w1;
      if (w0 < 0 || w1 < 0 || w2 < 0) continue;
      const z = w0 * a[2] + w1 * b[2] + w2 * e[2], k = y * res + x;
      if (z > zb[k]) zb[k] = z;
    }
  }
  const seen = new Uint8Array(pts.length), eps = 2 * px;
  pts.forEach((s, i) => {
    if (dot(s.n, d) <= 0.02) return;
    const [x, y, z] = proj(s.p[0], s.p[1], s.p[2]);
    const ix = Math.min(res - 1, Math.max(0, Math.floor(x))), iy = Math.min(res - 1, Math.max(0, Math.floor(y)));
    if (z >= zb[iy * res + ix] - eps) seen[i] = 1;
  });
  return seen;
}

// Coverage (% of surface seen from any candidate) after each view of a list of directions.
function cumulative(sets, reach, idx) {
  const got = new Uint8Array(reach.length), out = [];
  let n = 0;
  for (const j of idx) { sets[j].forEach((s, i) => { if (s && !got[i]) { got[i] = 1; n++; } }); out.push(Math.round((1000 * n) / Math.max(1, reach.count)) / 10); }
  return out;
}

// Greedy: front first, then the candidate adding most newly seen samples. fixed: names to score too.
export function pickViews(tris, n, { candidates = 64, samples = 6000, res = 256, fixed = [] } = {}) {
  const pts = sampleSurface(tris, samples);
  const dirs = [NAMES.front, ...sphereDirs(candidates)], names = [];
  for (const f of fixed) if (NAMES[f]) { names.push(f); dirs.push(norm(NAMES[f])); }
  const sets = dirs.map((d) => visibleFrom(tris, pts, d, { res }));
  const reach = new Uint8Array(pts.length);
  sets.forEach((s) => s.forEach((x, i) => { if (x) reach[i] = 1; }));
  reach.count = reach.reduce((a, b) => a + b, 0);
  const got = new Uint8Array(pts.length), chosen = [0];
  sets[0].forEach((x, i) => { if (x) got[i] = 1; });
  while (chosen.length < Math.min(n, candidates + 1)) {
    let best = -1, gain = -1;
    for (let j = 1; j <= candidates; j++) {
      if (chosen.includes(j)) continue;
      let g = 0; sets[j].forEach((x, i) => { if (x && !got[i]) g++; });
      if (g > gain) { gain = g; best = j; }
    }
    chosen.push(best); sets[best].forEach((x, i) => { if (x) got[i] = 1; });
  }
  const cov = cumulative(sets, reach, chosen);
  const views = chosen.map((j, k) => ({ label: k === 0 ? 'front' : `~${nearestName(dirs[j])}`, dir: dirs[j].map((x) => Math.round(x * 1e4) / 1e4), coverage: cov[k] }));
  const fixedIdx = names.map((_, k) => candidates + 1 + k);
  return { views, coverage: cov[cov.length - 1], fixed: names.length ? { views: names, coverage: cumulative(sets, reach, fixedIdx) } : undefined, samples: pts.length };
}
