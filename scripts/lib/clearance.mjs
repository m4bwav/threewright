// tw clearance: do moving things pass through each other? Every pair of bodies, and every body against every other mesh.
// harvestwright: luckystrike-duck-down https://www.theluckystrike.co.uk/writing/duck-down blog - 2026-12-22
// Idea from Mark Jenkins's write-up: clearance minima over a whole loop, and the fault its checks missed (a frog
// sinking into the block under a springboard, a pair nobody had measured). Written fresh; no code was published.
// Per frame and pair: bounding boxes, then the distance between the convex hulls of the parts (GJK: a hollow shape
// reads as filled, so the gap is a lower bound), then, only where hulls overlap, the triangles. Depth of an
// overlap = the shortest move along a world axis that frees the body. Measured at the sampled frames only.

import { evalWithTarget, digestLogs, openPage } from './page.mjs';
import { parseActions } from './actions.mjs';
import { sendEvent, timeline } from './feel.mjs';
import { pageDriver } from './video.mjs';

// The next functions also run inside the page (their source is injected): no imports, no outer names.

/** Point nearest the origin on the hull of 1 to 4 points: { p, keep } with the points that carry it. */
export function nearestOnSimplex(W) {
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  let best = null;
  for (let mask = 1; mask < 1 << W.length; mask++) {
    const S = W.filter((_, i) => mask >> i & 1), n = S.length - 1, o = S[0];
    const E = S.slice(1).map((s) => [s[0] - o[0], s[1] - o[1], s[2] - o[2]]);
    const M = E.map((e) => [...E.map((f) => dot(e, f)), -dot(e, o)]);
    for (let c = 0; c < n; c++) { // Gauss-Jordan on the Gram matrix (positive definite, so no pivoting); a flat simplex gives NaN weights
      for (let k = 0; k < n; k++) if (k !== c) { const f = M[k][c] / M[c][c]; for (let j = c; j <= n; j++) M[k][j] -= f * M[c][j]; }
    }
    const l = E.map((_, i) => M[i][n] / M[i][i]);
    if (!l.every((v) => v >= 0) || l.reduce((s, v) => s + v, 0) > 1) continue;
    const p = [0, 1, 2].map((k) => o[k] + E.reduce((s, e, i) => s + l[i] * e[k], 0)), d = dot(p, p);
    if (!best || d < best.d) best = { d, p, keep: S };
  }
  return best;
}

/** Distance between the convex hulls of two flat xyz arrays; 0 when they overlap. */
export function hullDistance(A, B) {
  const far = (P, x, y, z) => { let b = 0, m = -Infinity; for (let i = 0; i < P.length; i += 3) { const v = P[i] * x + P[i + 1] * y + P[i + 2] * z; if (v > m) { m = v; b = i; } } return b; };
  let v = [A[0] - B[0], A[1] - B[1], A[2] - B[2]], W = [];
  for (let n = 0; n < 40; n++) {
    const vv = v[0] * v[0] + v[1] * v[1] + v[2] * v[2];
    if (vv < 1e-14) return 0;
    const i = far(A, -v[0], -v[1], -v[2]), j = far(B, v[0], v[1], v[2]);
    const w = [A[i] - B[j], A[i + 1] - B[j + 1], A[i + 2] - B[j + 2]];
    if (vv - (v[0] * w[0] + v[1] * w[1] + v[2] * w[2]) <= 1e-7 * vv || W.some((q) => q[0] === w[0] && q[1] === w[1] && q[2] === w[2])) return Math.sqrt(vv);
    const s = nearestOnSimplex([...W, w]);
    if (!s || s.keep.length === 4) return 0;
    v = s.p; W = s.keep;
  }
  return Math.hypot(...v);
}

/** Does segment p-q cross triangle abc? Touching (an end on the plane) does not count. All flat arrays with offsets. */
export function segmentCrosses(P, p, q, T, a, b, c, sx, sy, sz) {
  const px = P[p] + sx, py = P[p + 1] + sy, pz = P[p + 2] + sz, dx = P[q] + sx - px, dy = P[q + 1] + sy - py, dz = P[q + 2] + sz - pz;
  const ux = T[b] - T[a], uy = T[b + 1] - T[a + 1], uz = T[b + 2] - T[a + 2], vx = T[c] - T[a], vy = T[c + 1] - T[a + 1], vz = T[c + 2] - T[a + 2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const wx = px - T[a], wy = py - T[a + 1], wz = pz - T[a + 2], h = nx * wx + ny * wy + nz * wz, k = nx * dx + ny * dy + nz * dz;
  if (!(h * (h + k) < 0)) return false;
  const t = -h / k, x = wx + t * dx, y = wy + t * dy, z = wz + t * dz, nn = nx * nx + ny * ny + nz * nz;
  const s = ((uy * z - uz * y) * nx + (uz * x - ux * z) * ny + (ux * y - uy * x) * nz) / nn; // weight of c
  const r = ((y * vz - z * vy) * nx + (z * vx - x * vz) * ny + (x * vy - y * vx) * nz) / nn; // weight of b
  return s >= 0 && r >= 0 && s + r <= 1;
}

/** Closed surface: with corners welded by position, every edge is shared an even number of times. */
export function isClosed({ v, tri, box }) {
  const grid = 1e5 / Math.hypot(box[3] - box[0], box[4] - box[1], box[5] - box[2]), edges = new Map();
  const corner = (i) => [0, 1, 2].map((k) => Math.round((v[i + k] - box[k]) * grid)).join();
  for (let i = 0; i < tri.length; i += 3) [0, 1, 2].map((k) => corner(tri[i + k])).forEach((p, k, c) => {
    const e = [p, c[(k + 1) % 3]].sort().join('|');
    if (p !== c[(k + 1) % 3]) edges.set(e, (edges.get(e) || 0) + 1);
  });
  return [...edges.values()].every((n) => n % 2 === 0);
}

/** Surfaces of part A, moved by s, against part B: 'cross', 'inside' (one wholly in the other, itself closed) or null. */
export function surfaces(A, B, s = [0, 0, 0]) {
  const near = (P, sh, Q, qs) => { // triangles of P that reach Q's box
    const out = [], hit = (k, x, y, z) => Math.max(x, y, z) >= Q.box[k] + qs[k] - sh[k] && Math.min(x, y, z) <= Q.box[k + 3] + qs[k] - sh[k];
    for (let i = 0; i < P.tri.length; i += 3) {
      const [a, b, c] = [P.tri[i], P.tri[i + 1], P.tri[i + 2]];
      if (hit(0, P.v[a], P.v[b], P.v[c]) && hit(1, P.v[a + 1], P.v[b + 1], P.v[c + 1]) && hit(2, P.v[a + 2], P.v[b + 2], P.v[c + 2])) out.push(a, b, c);
    }
    return out;
  };
  const zero = [0, 0, 0], back = s.map((x) => -x), a = near(A, s, B, zero), b = near(B, zero, A, s);
  const edges = (P, p, T, t, x, y, z) => {
    for (let i = 0; i < p.length; i += 3) for (let j = 0; j < t.length; j += 3) for (let e = 0; e < 3; e++) if (segmentCrosses(P, p[i + e], p[i + (e + 1) % 3], T, t[j], t[j + 1], t[j + 2], x, y, z)) return true;
    return false;
  };
  if (edges(A.v, a, B.v, b, ...s) || edges(B.v, b, A.v, a, ...back)) return 'cross';
  const within = (P, T, x, y, z) => { // odd crossings on a skewed ray to outside T's box; an open tube or cup holds nothing
    if (!(T.tri.closed ??= isClosed(T))) return false;
    const o = [P.v[0], P.v[1], P.v[2], T.box[3] + 1.137 - x, T.box[4] + 2.311 - y, T.box[5] + 0.773 - z];
    let n = 0;
    for (let i = 0; i < T.tri.length; i += 3) if (segmentCrosses(o, 0, 3, T.v, T.tri[i], T.tri[i + 1], T.tri[i + 2], x, y, z)) n++;
    return n % 2 === 1;
  };
  return within(A, B, ...s) || within(B, A, ...back) ? 'inside' : null;
}

/** In the page: reads the scene once per call and returns { bodies, pairs, rest } for this frame. */
function makeTracker(names, objects, scene, opts) {
  const tmp = new scene.position.constructor(), DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const owner = (o) => { for (; o; o = o.parent) { const i = objects.indexOf(o); if (i >= 0) return i; } return -1; };
  const label = (m) => { const n = []; for (let o = m; o && o !== scene; o = o.parent) if (o.name) n.unshift(o.name); return n.slice(-2).join('/') || m.geometry.type; };
  const cache = new Map(), worst = new Map();
  const parts = (m) => { // world-space parts of a mesh, one per instance, rebuilt only when something moved
    const { id, index, attributes: { position: pos } } = m.geometry, M = m.isInstancedMesh ? new m.matrixWorld.constructor() : null, list = [];
    const key = [...m.matrixWorld.elements, id, pos.version, ...(m.morphTargetInfluences || []), M && m.instanceMatrix.version, M && m.count].join();
    if (!m.isSkinnedMesh && cache.get(m)?.key === key) return cache.get(m).list;
    const n3 = index ? index.count : pos.count, tri = cache.get(m.geometry) || Array.from({ length: n3 - n3 % 3 }, (_, i) => 3 * (index ? index.getX(i) : i));
    for (let n = 0; n < (M ? m.count : 1); n++) {
      if (M) { m.getMatrixAt(n, M); M.premultiply(m.matrixWorld); }
      const v = new Float64Array(pos.count * 3), box = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
      for (let i = 0; i < pos.count; i++) {
        if (m.getVertexPosition) m.getVertexPosition(i, tmp); else tmp.fromBufferAttribute(pos, i);
        tmp.applyMatrix4(M || m.matrixWorld);
        [tmp.x, tmp.y, tmp.z].forEach((p, k) => { v[i * 3 + k] = p; if (p < box[k]) box[k] = p; if (p > box[k + 3]) box[k + 3] = p; });
      }
      if (box[0] <= box[3]) list.push({ v, tri, box, label: label(m) });
    }
    cache.set(m.geometry, tri).set(m, { key, list });
    return list;
  };
  const boxGap = (a, b) => Math.hypot(...[0, 1, 2].map((k) => Math.max(0, a[k] - b[k + 3], b[k] - a[k + 3])));
  // Depth of an overlap, looked for only when it can beat the worst so far (every shift by that much still overlaps).
  const depthOf = (id, A, B, tol) => {
    const free = (r) => DIRS.some((d) => !surfaces(A, B, d.map((x) => x * r)));
    const top = worst.get(id) || tol;
    if (free(top)) return top === tol || free(tol) ? 0 : top;
    let hi = top * 2;
    while (!free(hi) && hi < 1e6 * tol) hi *= 2;
    for (let i = 0, lo = hi / 2; i < 6; i++) { const mid = (lo + hi) / 2; if (free(mid)) hi = mid; else lo = mid; }
    worst.set(id, hi);
    return hi;
  };
  const compare = (id, As, Bs, tol, cap) => {
    const r = { gap: Infinity, depth: 0, inside: false };
    for (const A of As) for (const B of Bs) {
      const far = boxGap(A.box, B.box);
      if (far > r.gap || far >= cap) continue; // a gap of 0 skips nothing: the next part may cross for real
      const g = hullDistance(A.v, B.v);
      r.gap = Math.min(r.gap, g);
      const s = g === 0 && surfaces(A, B), d = s ? depthOf(id + B.label, A, B, tol) : 0;
      if (d > r.depth) { r.depth = d; r.inside = s === 'inside'; }
    }
    return r;
  };
  return () => {
    scene.updateMatrixWorld();
    const mine = names.map(() => []), rest = new Map();
    scene.traverseVisible((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position) return;
      const i = owner(o), name = label(o);
      if (i < 0 && opts.allow.some((x) => name.split('/').includes(x))) return;
      if (o.isBatchedMesh) throw new Error(`${name} is a BatchedMesh, whose instances cannot be read here: use separate meshes${i < 0 ? `, or leave it out with --allow ${name.split('/').pop()}` : ''}`);
      if (i >= 0) mine[i].push(...parts(o)); else rest.set(name, [...(rest.get(name) || []), ...parts(o)]);
    });
    const boxes = mine.map((ps) => ps.reduce((b, p) => b.map((x, k) => (k < 3 ? Math.min : Math.max)(x, p.box[k])), [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity]));
    const size = boxes.map((b) => Math.hypot(b[3] - b[0], b[4] - b[1], b[5] - b[2]));
    const tol = (...i) => opts.depth ?? 0.02 * Math.min(...i.map((k) => size[k]));
    const out = { bodies: Object.fromEntries(boxes.map((b, i) => [names[i], mine[i].length ? { c: [0, 1, 2].map((k) => (b[k] + b[k + 3]) / 2), size: size[i] } : null])), pairs: [], rest: [], others: [...rest.values()].reduce((n, l) => n + l.length, 0) };
    for (let i = 0; i < names.length; i++) {
      for (let j = i + 1; j < names.length; j++) if (mine[i].length && mine[j].length) out.pairs.push({ a: names[i], b: names[j], ...compare(`${i}+${j}`, mine[i], mine[j], tol(i, j), Infinity) });
      for (const [name, ps] of rest) { const c = compare(`${i}:`, mine[i], ps, tol(i), size[i]); if (c.gap < Infinity) out.rest.push({ a: names[i], b: name, ...c }); }
    }
    return out;
  };
}

/** Per-frame readings to minima, overlaps, steps and a verdict. */
export function summarise(frames, { fps, gap = 0, maxStep = Infinity, allow = [] }) {
  const at = (i) => Math.round(((i + 1) / fps) * 100) / 100, pairs = new Map(), steps = new Map(), fail = [], notes = [], held = [];
  frames.forEach((f, i) => {
    for (const [list, listed] of [[f.pairs, true], [f.rest, false]]) for (const p of list) {
      const id = `${p.a}+${p.b}`, r = pairs.get(id) || { a: p.a, b: p.b, listed, gap: Infinity, gapAt: 0, depth: 0, depthAt: 0, where: null, frames: 0, from: null, inside: 0 };
      pairs.set(id, r);
      if (p.gap < r.gap) { r.gap = p.gap; r.gapAt = at(i); }
      if (p.depth > 0) { r.frames++; r.from ??= at(i); if (p.inside) r.inside++; }
      if (p.depth > r.depth) { r.depth = p.depth; r.depthAt = at(i); r.where = f.bodies[p.a].c.map((x) => Math.round(x * 100) / 100); }
    }
    for (const [k, b] of Object.entries(f.bodies)) {
      const was = i && frames[i - 1].bodies[k], s = steps.get(k) || { step: 0, at: 0, size: Infinity };
      if (b) s.size = Math.min(s.size, b.size);
      const d = b && was ? Math.hypot(...b.c.map((x, j) => x - was.c[j])) : 0;
      if (d > s.step) { s.step = d; s.at = at(i); }
      steps.set(k, s);
    }
  });
  const rows = [...pairs.values()].map((r) => {
    const allowed = [`${r.a}+${r.b}`, `${r.b}+${r.a}`].some((x) => allow.includes(x)), holds = r.inside === frames.length;
    if (holds) held.push(`${r.a} and ${r.b}`);
    else if (r.depth && !allowed) fail.push(`${r.a} overlaps ${r.b} by ${r.depth.toPrecision(3)} at ${r.depthAt} s${r.listed ? '' : ' (not a listed pair)'}`);
    else if (r.listed && !allowed && r.gap < gap) fail.push(`${r.a} and ${r.b} come within ${r.gap.toPrecision(3)} at ${r.gapAt} s (--gap ${gap})`);
    return { ...r, allowed, holds };
  });
  if (held.length) notes.push(`one inside the other in every frame, read as a room and not judged: ${held.join(', ')}`);
  for (const [k, s] of steps) {
    if (s.step > maxStep) fail.push(`${k} jumps ${s.step.toPrecision(3)} in one frame at ${s.at} s (--max-step ${maxStep})`);
    else if (s.step > s.size / 2) notes.push(`${k} moves ${s.step.toPrecision(3)} in one frame at ${s.at} s, over half its size: raise --fps, a pass between samples would not show`);
  }
  return { pairs: rows, steps: Object.fromEntries(steps), notes, fail, ok: !fail.length };
}

export function formatClearance(r) {
  const found = r.pairs.filter((p) => !p.listed && p.depth && !p.holds);
  const row = (p) => `  ${p.a} + ${p.b}: ${p.depth ? `OVERLAP ${p.depth.toPrecision(3)} deep at ${p.depthAt} s, ${p.frames} frame(s) from ${p.from} s, ${p.a} centred at ${p.where.join(', ')}` : `closest ${p.gap === 0 ? '0 (hulls overlap, surfaces do not)' : p.gap.toPrecision(3)} at ${p.gapAt} s`}${p.allowed ? ' (allowed)' : ''}`;
  return [
    `clearance: ${r.url} · ${r.names.length} bodies, ${r.others} other parts · ${r.frames} frames at ${r.fps} fps (${r.driver})`,
    ...r.pairs.filter((p) => p.listed).map(row),
    ...(found.length ? ['not listed, found in the scene:', ...found.map(row)] : []),
    `largest step: ${Object.entries(r.steps).map(([k, s]) => `${k} ${s.step.toPrecision(3)} at ${s.at} s`).join(' · ')}`,
    ...r.notes.map((n) => `note: ${n}`), ...r.problems.slice(0, 3).map((s) => `page problem: ${s}`),
    r.ok ? 'result: OK (at the sampled frames)' : `result: FAIL ${r.fail.slice(0, 12).join('; ')}${r.fail.length > 12 ? `; and ${r.fail.length - 12} more` : ''}`,
  ].join('\n');
}

const number = (a, key, flag, fallback, min) => {
  const v = a[key] === undefined ? fallback : a[key] === true ? NaN : Number(a[key]);
  if (v !== undefined && !(v >= min && v < Infinity)) throw new Error(`${flag} takes a number of at least ${min}`);
  return v;
};

export async function cmdClearance(a, print, pageOpts) {
  if (!a._[1] || !a.body) throw new Error('usage: tw clearance <page> --body frog [--body duck="<js>"] [--seconds 5] [--fps 30] [--gap 0] [--depth D] [--max-step S] [--allow frog+ground,water] [--actions "..."] [--json]');
  const bodies = [].concat(a.body).map((s) => { const m = String(s).match(/^([\w-]+)=(.+)$/s); return m ? { name: m[1], js: m[2] } : { name: String(s), js: `find(${JSON.stringify(String(s))})` }; });
  const names = bodies.map((b) => b.name);
  if (new Set(names).size < names.length) throw new Error('two --body flags share a name');
  const allow = [].concat(a.allow || []).flatMap((s) => String(s).split(',')).map((s) => s.trim()).filter(Boolean);
  const fps = number(a, 'fps', '--fps', 30, 1), seconds = number(a, 'seconds', '--seconds', 5, 0.1);
  const opts = { gap: number(a, 'gap', '--gap', 0, 0), maxStep: number(a, 'maxStep', '--max-step', undefined, 0), depth: number(a, 'depth', '--depth', undefined, 1e-9) };
  const total = Math.max(2, Math.round(seconds * fps)), events = timeline(parseActions(a.actions || ''));
  const ctx = await openPage(a._[1], { ...pageOpts(a), clock: true });
  try {
    await ctx.settle({ wait: 0 });
    const setup = await ctx.page.eval(`(() => {
      ${[nearestOnSimplex, hullDistance, segmentCrosses, isClosed, surfaces, makeTracker].map(String).join('\n')}
      const { scene } = window.__tw.target();
      if (!scene) return { error: 'no three.js scene was rendered' };
      const objects = [${bodies.map((b) => evalWithTarget(b.js)).join(', ')}], names = ${JSON.stringify(names)};
      const bad = names.filter((_, i) => !objects[i] || !objects[i].isObject3D);
      if (bad.length) { const all = new Set(); scene.traverse((o) => o.name && all.add(o.name)); return { error: 'no object for ' + bad.join(', ') + '; named objects: ' + ([...all].slice(0, 40).join(', ') || 'none (use name="<js>")') }; }
      window.__twClearance = makeTracker(names, objects, scene, ${JSON.stringify({ allow, depth: opts.depth })});
      return {};
    })()`);
    if (setup.error) throw new Error(setup.error);
    const { driver, stepJs } = await pageDriver(ctx.page, fps), frames = [];
    for (let i = 0, e = 0; i < total; i++) {
      for (; e < events.length && events[e].t <= (i * 1000) / fps; e++) await sendEvent(ctx.page, events[e]);
      frames.push(JSON.parse(await ctx.page.eval(`(async () => { ${stepJs(i)} return JSON.stringify(window.__twClearance()); })()`)));
    }
    const empty = names.filter((n) => frames.every((f) => !f.bodies[n]));
    if (empty.length) throw new Error(`no visible mesh in ${empty.join(', ')} in any frame`);
    const logs = digestLogs(ctx.logs), r = { url: ctx.url, names, frames: total, fps, driver, others: Math.max(...frames.map((f) => f.others)), problems: [...logs.exceptions, ...logs.errors].map((s) => s.split('\n')[0]), ...summarise(frames, { fps, allow, ...opts }) };
    print(r, a.json, formatClearance);
    if (!r.ok) process.exitCode = 1;
  } finally {
    await ctx.close().catch(() => {});
  }
}
