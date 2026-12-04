// tw loopseam: synthetic loops from a field whose time input moves along a closed circle.
// harvestwright: lumenshaders https://github.com/Leonxlnx/lumenshaders tier A 2026-12-04 (written fresh)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { encodePng } from '../scripts/lib/png.mjs';
import { loopSeam } from '../scripts/lib/loopseam.mjs';

const TW = resolve(dirname(fileURLToPath(import.meta.url)), '../scripts/tw.mjs');

// A smooth field f(x, y, p) where p is a point on a circle of radius r: periodic in phase.
function frame(w, h, phase, { r = 1.5, k = 3 } = {}) {
  const px = r * Math.cos(phase), py = r * Math.sin(phase);
  const lum = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w * k, v = y / h * k;
    lum[y * w + x] = 0.5 + 0.25 * Math.sin(u * 2.1 + px + Math.sin(v * 1.7 + py)) * Math.cos(v * 1.3 - py + 0.5 * px);
  }
  return lum;
}

// mode ok: phase i/N; duplicate: i/(N-1) (last frame = first); jump: phase stops at 0.8 of a turn.
const clip = (w, h, n, mode, o) => Array.from({ length: n }, (_, i) =>
  frame(w, h, 2 * Math.PI * (mode === 'ok' ? i / n : mode === 'duplicate' ? i / (n - 1) : 0.8 * i / n), o));

test('tuning 64x36, 30 frames: ok, duplicate, jump and static are told apart', () => {
  const ok = loopSeam(clip(64, 36, 30, 'ok'));
  const dup = loopSeam(clip(64, 36, 30, 'duplicate'));
  const jump = loopSeam(clip(64, 36, 30, 'jump'));
  assert.equal(ok.verdict, 'ok'); assert.ok(ok.ratio > 0.7 && ok.ratio < 1.4, String(ok.ratio));
  assert.equal(dup.verdict, 'duplicate'); assert.equal(dup.ratio, 0);
  assert.equal(jump.verdict, 'jump'); assert.ok(jump.ratio > 3, String(jump.ratio));
  const still = loopSeam(Array.from({ length: 5 }, () => frame(16, 9, 0)));
  assert.equal(still.verdict, 'static');
  assert.throws(() => loopSeam([frame(4, 4, 0)]), /3 frames/);
});

test('held-out 96x54, 48 frames, other field scale, via the CLI and PNG files', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-loopseam-'));
  try {
    const out = {};
    for (const mode of ['ok', 'duplicate', 'jump']) {
      const d = join(dir, mode);
      mkdirSync(d);
      clip(96, 54, 48, mode, { r: 2.2, k: 5 }).forEach((lum, i) => {
        const data = Buffer.alloc(lum.length * 4);
        lum.forEach((l, p) => { const c = Math.round(Math.max(0, Math.min(1, l)) * 255); data[p * 4] = data[p * 4 + 1] = data[p * 4 + 2] = c; data[p * 4 + 3] = 255; });
        writeFileSync(join(d, `f${i}.png`), encodePng({ width: 96, height: 54, data }));
      });
      const r = spawnSync(process.execPath, [TW, 'loopseam', d, '--json'], { encoding: 'utf8' });
      out[mode] = { code: r.status, ...JSON.parse(r.stdout.trim().split('\n').pop()) };
    }
    console.log('held-out', JSON.stringify(out));
    assert.equal(out.ok.verdict, 'ok'); assert.equal(out.ok.code, 0);
    assert.equal(out.duplicate.verdict, 'duplicate'); assert.equal(out.duplicate.code, 1);
    assert.equal(out.jump.verdict, 'jump'); assert.equal(out.jump.code, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
