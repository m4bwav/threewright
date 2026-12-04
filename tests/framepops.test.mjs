// tw pops: synthetic clips with planted single-frame faults, cuts and steady motion.
// harvestwright: shanshui https://github.com/Leonxlnx/shanshui tier A 2026-12-04 (written fresh)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { encodePng } from '../scripts/lib/png.mjs';
import { framePops } from '../scripts/lib/framepops.mjs';

const TW = resolve(dirname(fileURLToPath(import.meta.url)), '../scripts/tw.mjs');

// A drifting field: t moves the pattern; seed picks another "shot".
function frame(w, h, t, { k = 3, seed = 0 } = {}) {
  const lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w * k + 0.04 * t + seed, v = y / h * k + seed * 1.7;
    lum[y * w + x] = 0.5 + 0.25 * Math.sin(u * 2.1 + Math.sin(v * 1.7 + 0.03 * t)) * Math.cos(v * 1.3 - 0.02 * t + seed);
  }
  return lum;
}
const meanLuma = (p) => p.reduce((s, v) => s + v, 0) / p.length;
// The luma-only flicker test (frame mean against the mean of its neighbours), the check a pop slips past.
const lumaFlicker = (planes, thr = 0.02) => planes.slice(1, -1).map((p, i) => Math.abs(meanLuma(p) - (meanLuma(planes[i]) + meanLuma(planes[i + 2])) / 2)).filter((d) => d > thr).length;

function clip(w, h, n, o, faults = {}) {
  return Array.from({ length: n }, (_, i) => {
    if (faults.wrongTime === i) return frame(w, h, i + 40, o);           // a frame from the wrong time
    if (faults.flash === i) return frame(w, h, i, o).map((v) => Math.min(1, v + 0.25));
    if (faults.half === i) { const f = frame(w, h, i, o); for (let p = 0; p < f.length / 2; p++) f[p] = 0.5; return f; } // texture not ready
    if (faults.cut != null && i >= faults.cut) return frame(w, h, i, { ...o, seed: 5 });
    return frame(w, h, i, o);
  });
}

test('tuning 64x36, 30 frames: steady motion and a cut pass, three kinds of pop are found', () => {
  const o = { k: 3 };
  assert.equal(framePops(clip(64, 36, 30, o)).verdict, 'ok');
  assert.equal(framePops(clip(64, 36, 30, o, { cut: 15 })).pops.length, 0);
  for (const [kind, at] of [['wrongTime', 10], ['flash', 20], ['half', 7]]) {
    const x = framePops(clip(64, 36, 30, o, { [kind]: at }));
    assert.deepEqual(x.pops.map((p) => p.frame), [at], kind);
  }
  // before: the luma flicker test misses the wrong-time frame (same brightness)
  assert.equal(lumaFlicker(clip(64, 36, 30, o, { wrongTime: 10 })), 0);
  assert.equal(framePops(clip(64, 36, 30, o, { flash: 20 }), { skip: [[18, 22]] }).pops.length, 0);
});

test('held-out 96x54, 48 frames, k 5, through the CLI', () => {
  const o = { k: 5 };
  const dir = mkdtempSync(join(tmpdir(), 'tw-pops-'));
  const run = (planes, extra = []) => {
    rmSync(dir, { recursive: true, force: true });
    const d = mkdtempSync(join(tmpdir(), 'tw-pops-'));
    planes.forEach((p, i) => {
      const rgba = Buffer.alloc(p.length * 4);
      for (let j = 0; j < p.length; j++) { const v = Math.round(p[j] * 255); rgba.set([v, v, v, 255], j * 4); }
      writeFileSync(join(d, `f${String(i).padStart(4, '0')}.png`), encodePng({ width: 96, height: 54, data: rgba }));
    });
    const r = spawnSync(process.execPath, [TW, 'pops', d, '--json', ...extra], { encoding: 'utf8' });
    rmSync(d, { recursive: true, force: true });
    return { code: r.status, x: JSON.parse(r.stdout.trim().split('\n').pop()) };
  };
  const ok = run(clip(96, 54, 48, o, { cut: 30 }));
  assert.equal(ok.code, 0); assert.equal(ok.x.pops.length, 0);
  const wrong = clip(96, 54, 48, o, { wrongTime: 33, half: 12 });
  assert.equal(lumaFlicker(wrong), 0, 'before: luma flicker sees none');
  const bad = run(wrong);
  assert.equal(bad.code, 1); assert.deepEqual(bad.x.pops.map((p) => p.frame), [12, 33]);
  console.log('held-out', JSON.stringify({ ok: ok.x, bad: bad.x }));
});
