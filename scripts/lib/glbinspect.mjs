// tw glb-inspect: is a rigged GLB ready to drive as a game character?
// harvestwright: tripo-game-asset https://github.com/Tripo-Developer/tripo-hermes-plugin tier - 2026-12-01
// Bounds and grounding, clip roles by keyword, root-bone translation per clip, skinned mesh count.
import { loadModel } from './glb.mjs';

const COMPONENTS = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const READ = { 5120: ['readInt8', 1, 127], 5121: ['readUInt8', 1, 255], 5122: ['readInt16LE', 2, 32767], 5123: ['readUInt16LE', 2, 65535], 5125: ['readUInt32LE', 4, 0], 5126: ['readFloatLE', 4, 0] };

export const ROLES = {
  idle: ['idle', 'stand', 'breath', 'rest', 'wait'],
  walk: ['walk', 'march', 'stroll', 'crawl', 'swim', 'sneak'],
  run: ['run', 'sprint', 'jog', 'dash'],
  jump: ['jump', 'leap', 'hop'],
  attack: ['attack', 'punch', 'kick', 'slash', 'shoot', 'bite', 'strike', 'swing'],
  hit: ['hit', 'hurt', 'damage', 'recoil', 'flinch'],
  die: ['die', 'death', 'dead', 'faint', 'ko'],
};

function readAccessor(model, i) {
  const a = (model.json.accessors || [])[i];
  if (!a || a.bufferView === undefined) return null;
  const v = model.json.bufferViews[a.bufferView], buf = model.buffers[v.buffer];
  if (!buf) return null;
  const [fn, size, norm] = READ[a.componentType], n = COMPONENTS[a.type] || 1;
  const stride = v.byteStride || size * n, base = (v.byteOffset || 0) + (a.byteOffset || 0);
  const out = [];
  for (let e = 0; e < a.count; e++) {
    const row = [];
    for (let c = 0; c < n; c++) { const x = buf[fn](base + e * stride + c * size); row.push(a.normalized && norm ? Math.max(x / norm, -1) : x); }
    out.push(row);
  }
  return out;
}

// One clip may match several roles ("hit" in "attack_hit"); first matching role in ROLES order wins per clip,
// and per role the shortest matching name wins (plain "Run" over "Run_Fast").
export function matchRoles(names) {
  const roles = {};
  for (const name of names) {
    const low = name.toLowerCase().replace(/^.*\|/, '');
    for (const [role, words] of Object.entries(ROLES)) {
      if (words.some((w) => (w.length <= 3 ? new RegExp(`(^|[^a-z])${w}([^a-z]|$)`).test(low) : low.includes(w)))) {
        if (!roles[role] || name.length < roles[role].length) roles[role] = name;
        break;
      }
    }
  }
  return { roles, missing: Object.keys(ROLES).filter((r) => !roles[r]) };
}

export function inspect(model) {
  const { json } = model;
  const nodes = json.nodes || [], acc = json.accessors || [];
  // Bounds come from the glb report's walk: reuse it so both commands agree.
  const parent = new Map();
  nodes.forEach((n, i) => (n.children || []).forEach((c) => parent.set(c, i)));
  const skinnedNodes = nodes.filter((n) => n.mesh !== undefined && n.skin !== undefined);
  const skinned = skinnedNodes.reduce((s, n) => s + ((json.meshes[n.mesh] || {}).primitives || []).length, 0);

  // Root bone: the skin's joint with no parent among the joints (the hips), plus its non-joint ancestors.
  const rootBones = new Set();
  for (const s of json.skins || []) {
    const joints = new Set(s.joints || []);
    for (const j of joints) if (!joints.has(parent.get(j))) {
      rootBones.add(j);
      for (let p = parent.get(j); p !== undefined; p = parent.get(p)) rootBones.add(p);
    }
  }
  const height = boundsOf(model).size[1] || 1;
  // Keys are in the parent's space (often a 0.01-scaled, X-rotated armature): move deltas to world before measuring.
  const world = (i) => { let m = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; for (let p = i; p !== undefined; p = parent.get(p)) m = mul(local(nodes[p]), m); return m; };
  const toWorld = (node, d) => { const p = parent.get(node); if (p === undefined) return d; const m = world(p); return [0, 1, 2].map((k) => m[k] * d[0] + m[4 + k] * d[1] + m[8 + k] * d[2]); };
  const clips = (json.animations || []).map((an, idx) => {
    let duration = 0, travel = 0, net = null, rootNode = null;
    for (const ch of an.channels || []) {
      const s = an.samplers[ch.sampler];
      const inp = acc[s.input];
      if (inp && inp.max) duration = Math.max(duration, inp.max[0]);
      if (ch.target.path !== 'translation' || !rootBones.has(ch.target.node)) continue;
      const out = readAccessor(model, s.output);
      if (!out || !out.length) continue;
      const step = s.interpolation === 'CUBICSPLINE' ? 3 : 1, off = step === 3 ? 1 : 0;
      const keys = out.filter((_, k) => k % step === off).map((k) => toWorld(ch.target.node, k));
      const f = keys[0], l = keys[keys.length - 1];
      let m = 0;
      for (const k of keys) m = Math.max(m, Math.hypot(k[0] - f[0], k[2] - f[2]));
      if (m > travel || rootNode === null) { travel = m; net = [l[0] - f[0], l[1] - f[1], l[2] - f[2]]; rootNode = nodes[ch.target.node].name || `node ${ch.target.node}`; }
    }
    return { name: an.name || `clip ${idx}`, duration: +duration.toFixed(3), rootNode, rootTravel: +travel.toFixed(4), rootNet: net && net.map((x) => +x.toFixed(4)), inPlace: travel <= 0.1 * height };
  });
  const { roles, missing } = matchRoles(clips.map((c) => c.name));
  const b = boundsOf(model);
  const warn = [];
  if (!skinned) warn.push('no skinned mesh: not a rigged character');
  if (Math.abs(b.min[1]) > 0.01 * b.size[1]) warn.push(`pivot not at the feet: min Y ${b.min[1].toFixed(3)} (height ${b.size[1].toFixed(3)}); offset by -minY on load`);
  for (const c of clips) if (!c.inPlace) warn.push(`clip "${c.name}" moves the root ${c.rootTravel} (> 10% of height): strip root translation so code moves the character`);
  for (const r of ['idle', 'walk', 'run']) if (!roles[r] && clips.length) warn.push(`no ${r} clip: needs a fallback`);
  return { file: model.file, height: +b.size[1].toFixed(4), min: b.min.map((x) => +x.toFixed(4)), max: b.max.map((x) => +x.toFixed(4)), grounded: Math.abs(b.min[1]) <= 0.01 * b.size[1], skinnedMeshes: skinned, skins: (json.skins || []).length, clips, roles, missing, warn, note: 'bounds are the bind pose, before skinning' };
}

function boundsOf(model) {
  if (model._bounds) return model._bounds;
  const { json } = model, nodes = json.nodes || [], acc = json.accessors || [];
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const sceneRoots = (json.scenes && json.scenes[json.scene ?? 0] || {}).nodes || [];
  const visit = (i, m) => {
    const n = nodes[i];
    if (!n) return;
    const w = mul(m, local(n));
    // three.js skins with the node's world matrix at bind time, so the same walk holds for skinned meshes.
    if (n.mesh !== undefined) for (const p of json.meshes[n.mesh].primitives || []) {
      const a = acc[p.attributes.POSITION];
      if (!a || !a.min) continue;
      for (let c = 0; c < 8; c++) {
        const v = [c & 1 ? a.max[0] : a.min[0], c & 2 ? a.max[1] : a.min[1], c & 4 ? a.max[2] : a.min[2]];
        for (let k = 0; k < 3; k++) { const x = w[k] * v[0] + w[4 + k] * v[1] + w[8 + k] * v[2] + w[12 + k]; min[k] = Math.min(min[k], x); max[k] = Math.max(max[k], x); }
      }
    }
    for (const c of n.children || []) visit(c, w);
  };
  for (const r of sceneRoots) visit(r, [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
  if (min[0] === Infinity) min.fill(0), max.fill(0);
  return (model._bounds = { min, max, size: max.map((x, k) => x - min[k]) });
}

function local(n) {
  if (n.matrix) return n.matrix;
  const [tx, ty, tz] = n.translation || [0, 0, 0], [x, y, z, w] = n.rotation || [0, 0, 0, 1], [sx, sy, sz] = n.scale || [1, 1, 1];
  return [(1 - 2 * (y * y + z * z)) * sx, 2 * (x * y + w * z) * sx, 2 * (x * z - w * y) * sx, 0, 2 * (x * y - w * z) * sy, (1 - 2 * (x * x + z * z)) * sy, 2 * (y * z + w * x) * sy, 0, 2 * (x * z + w * y) * sz, 2 * (y * z - w * x) * sz, (1 - 2 * (x * x + y * y)) * sz, 0, tx, ty, tz, 1];
}

function mul(a, b) {
  const o = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k];
  return o;
}

export function formatInspect(r) {
  const L = [`${r.file}`, `height ${r.height}  min [${r.min.join(', ')}]  max [${r.max.join(', ')}]  grounded: ${r.grounded ? 'yes' : 'no'}  (${r.note})`,
    `skinned meshes ${r.skinnedMeshes}  skins ${r.skins}  clips ${r.clips.length}`];
  for (const c of r.clips) L.push(`  clip ${c.name}  ${c.duration}s  root ${c.rootNode ?? '-'} travel ${c.rootTravel}${c.rootNet ? ` net [${c.rootNet.join(', ')}]` : ''}  ${c.inPlace ? 'in place' : 'ROOT MOTION'}`);
  L.push(`roles: ${Object.entries(r.roles).map(([k, v]) => `${k}=${v}`).join('  ') || 'none'}`);
  L.push(`missing roles: ${r.missing.join(', ') || 'none'}`);
  for (const w of r.warn) L.push(`warning: ${w}`);
  return L.join('\n');
}

export function cmdGlbInspect(a, print) {
  const files = a._.slice(1);
  if (!files.length) throw new Error('give a .glb or .gltf file');
  const out = files.map((f) => inspect(loadModel(f)));
  print(out.length === 1 ? out[0] : out, a.json, (x) => [].concat(x).map(formatInspect).join('\n\n'));
  if (a.strict && out.some((r) => r.warn.length)) process.exitCode = 1;
}
