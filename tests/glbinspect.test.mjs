// harvestwright: tripo-game-asset https://github.com/Tripo-Developer/tripo-hermes-plugin tier - 2026-12-01
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadModel } from '../scripts/lib/glb.mjs';
import { inspect, matchRoles } from '../scripts/lib/glbinspect.mjs';

// A one-triangle skinned character, 1 m tall, feet at y = yMin; "Walk" moves the hips `walk` metres in z.
function rigged(yMin, walk) {
  const f = (a) => Buffer.from(new Float32Array(a).buffer);
  const parts = [
    f([0, yMin, 0, 0.2, yMin, 0, 0, yMin + 1, 0]), // positions
    Buffer.from(new Uint8Array([0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]).buffer), // joints
    f([1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0]), // weights
    f([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]), // inverse bind
    f([0, 1]), // times
    f([0, 0, 0, 0, 0, walk]), // walk translation
    f([0, 0, 0, 0, 0, 0]), // idle translation
  ];
  let off = 0;
  const views = parts.map((p) => { const v = { buffer: 0, byteOffset: off, byteLength: p.length }; off += p.length; return v; });
  const json = {
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0, 1] }],
    nodes: [{ name: 'Body', mesh: 0, skin: 0 }, { name: 'Hips' }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0, JOINTS_0: 1, WEIGHTS_0: 2 } }] }],
    skins: [{ joints: [1], inverseBindMatrices: 3 }],
    accessors: [
      { bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, yMin, 0], max: [0.2, yMin + 1, 0] },
      { bufferView: 1, componentType: 5121, count: 3, type: 'VEC4' },
      { bufferView: 2, componentType: 5126, count: 3, type: 'VEC4' },
      { bufferView: 3, componentType: 5126, count: 1, type: 'MAT4' },
      { bufferView: 4, componentType: 5126, count: 2, type: 'SCALAR', min: [0], max: [1] },
      { bufferView: 5, componentType: 5126, count: 2, type: 'VEC3' },
      { bufferView: 6, componentType: 5126, count: 2, type: 'VEC3' },
    ],
    bufferViews: views, buffers: [{ byteLength: off }],
    animations: [
      { name: 'Walk', samplers: [{ input: 4, output: 5 }], channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }] },
      { name: 'Armature|Idle', samplers: [{ input: 4, output: 6 }], channels: [{ sampler: 0, target: { node: 1, path: 'translation' } }] },
    ],
  };
  const pad = (b, c) => Buffer.concat([b, Buffer.alloc((4 - (b.length % 4)) % 4, c)]);
  const j = pad(Buffer.from(JSON.stringify(json)), 0x20), bin = pad(Buffer.concat(parts), 0);
  const head = Buffer.alloc(12); head.writeUInt32LE(0x46546c67, 0); head.writeUInt32LE(2, 4); head.writeUInt32LE(12 + 8 + j.length + 8 + bin.length, 8);
  const ch = (len, type) => { const b = Buffer.alloc(8); b.writeUInt32LE(len, 0); b.writeUInt32LE(type, 4); return b; };
  return Buffer.concat([head, ch(j.length, 0x4e4f534a), j, ch(bin.length, 0x004e4942), bin]);
}

test('glb-inspect: offset pivot and walking root are flagged, roles mapped', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-gi-'));
  try {
    const p = join(dir, 'bad.glb');
    writeFileSync(p, rigged(0.5, 1.2));
    const r = inspect(loadModel(p));
    assert.equal(r.skinnedMeshes, 1);
    assert.equal(r.height, 1);
    assert.equal(r.grounded, false);
    assert.deepEqual(r.roles, { walk: 'Walk', idle: 'Armature|Idle' });
    assert.ok(r.missing.includes('run') && r.missing.includes('die'));
    const walk = r.clips.find((c) => c.name === 'Walk');
    assert.equal(walk.duration, 1);
    assert.equal(walk.rootNode, 'Hips');
    assert.ok(Math.abs(walk.rootTravel - 1.2) < 1e-4 && walk.inPlace === false);
    assert.ok(r.warn.some((w) => w.includes('pivot')) && r.warn.some((w) => w.includes('"Walk"')));

    const q = join(dir, 'good.glb');
    writeFileSync(q, rigged(0, 0.05));
    const g = inspect(loadModel(q));
    assert.equal(g.grounded, true);
    assert.ok(g.clips.every((c) => c.inPlace));
    assert.ok(!g.warn.some((w) => w.includes('pivot') || w.includes('root')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('glb-inspect: role keywords need word edges for short words', () => {
  const { roles } = matchRoles(['Run_Fast', 'Run', 'Hit_React', 'Smoke', 'Death']);
  assert.deepEqual(roles, { run: 'Run', hit: 'Hit_React', die: 'Death' });
});
