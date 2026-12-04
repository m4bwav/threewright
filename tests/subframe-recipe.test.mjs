// harvestwright: issen https://github.com/Leonxlnx/issen tier - 2026-12-04
// Runs the first fence of kb/recipes/subframe-motion-blur.md in Node on a scripted point that pans,
// whips and cuts. Baseline: 4 samples, shutter opening at the frame start, no clamp to the shot.
// Measures samples landing in another shot, lag of the blur centroid behind the sharp frame, and the
// widest gap between neighbouring copies. Method after Leonxlnx/issen (MIT), written fresh.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'subframe-motion-blur.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-subframe-')), 'subframe.mjs');
writeFileSync(file, fence);
const { shotAt, shutterTimes, samplesFor, speedPxPerFrame, sampleWeight } = await import(pathToFileURL(file).href);

const smooth = (a, b, x) => { const u = Math.min(1, Math.max(0, (x - a) / (b - a))); return u * u * (3 - 2 * u); };

// Each shot is its own motion; a cut jumps the point elsewhere, as a real cut does.
function film(shots, moves) {
  return (t) => {
    const s = shotAt(shots, t), k = shots.indexOf(s), m = moves[k], u = t - s.start;
    return [m.x0 + m.vx * u + m.whip * smooth(m.w0, m.w1, u), m.y0 + m.vy * u];
  };
}

// Baseline A: shutter opens at the frame start. Baseline B: centred but not clamped to the shot.
function openTimes(frame, fps, n, shutter) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(frame / fps + (i / n) * shutter / fps);
  return out;
}
function centredTimes(frame, fps, n, shutter) {
  const out = [];
  for (let i = 0; i < n; i++) out.push(frame / fps + ((i + 0.5) / n - 0.5) * shutter / fps);
  return out;
}

function measure(name, { fps, shutter, shots, moves, maxGapPx = 1, cap = 32 }) {
  const px = film(shots, moves);
  const frames = Math.round(shots[shots.length - 1].end * fps);
  const run = (timesFor) => {
    let leaks = 0, lag = 0, gap = 0, samples = 0;
    for (let f = 0; f < frames; f++) {
      const tc = f / fps, home = shotAt(shots, tc);
      const ts = timesFor(f, tc);
      samples += ts.length;
      leaks += ts.filter((t) => shotAt(shots, t) !== home).length;
      const half = shutter / (2 * fps);
      const inside = tc - half >= home.start && tc + half < home.end;
      // Lag and gaps only on frames whose whole shutter lies inside the shot; lag only where motion is steady.
      const p = ts.map(px);
      if (inside && ts.length > 1) {
        const a = px(tc - shutter / fps), b = px(tc + shutter / fps), m = px(tc);
        if (Math.abs(a[0] + b[0] - 2 * m[0]) + Math.abs(a[1] + b[1] - 2 * m[1]) < 1e-6) {
          const cx = p.reduce((a, q) => a + q[0], 0) / p.length, cy = p.reduce((a, q) => a + q[1], 0) / p.length;
          const c = px(tc);
          lag = Math.max(lag, Math.hypot(cx - c[0], cy - c[1]));
        }
        for (let i = 1; i < p.length; i++) {
          const cap_ = ts.length >= cap ? 0 : Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
          gap = Math.max(gap, cap_);
        }
      }
    }
    return { leaks, lagPx: lag, gapPx: gap, samples };
  };
  const before = run((f) => openTimes(f, fps, 4, shutter));
  const centred = run((f) => centredTimes(f, fps, 4, shutter));
  const after = run((f, tc) => shutterTimes(f, { fps, shutter, shots,
    samples: samplesFor(speedPxPerFrame(px, tc, fps), { shutter, maxGapPx, max: cap }) }));
  const r = { name, frames, before, centred, after };
  console.log(`[subframe] ${JSON.stringify(r)}`);
  return r;
}

test('tuning: 60 fps, 180 degree shutter, pan, whip, cut', () => {
  const r = measure('tuning', { fps: 60, shutter: 0.5,
    shots: [{ start: 0, end: 2 }, { start: 2, end: 3.5 }, { start: 3.5, end: 5 }],
    moves: [{ x0: 200, y0: 540, vx: 120, vy: 0, whip: 0, w0: 0, w1: 1 },
            { x0: 300, y0: 400, vx: 0, vy: 30, whip: 1500, w0: 0.4, w1: 0.9 },
            { x0: 960, y0: 540, vx: -700, vy: 0, whip: 0, w0: 0, w1: 1 }] });
  assert.equal(r.after.leaks, 0);
  assert.ok(r.centred.leaks > 0);
  assert.ok(r.after.lagPx < 1e-6, `lag ${r.after.lagPx}`);
  assert.ok(r.before.lagPx > 1);
  assert.ok(r.after.gapPx < 1.5 && r.before.gapPx > 5, `gap ${r.after.gapPx}`);
});

test('held-out: 24 fps, 270 degree shutter, four shots, faster whip', () => {
  const r = measure('heldout', { fps: 24, shutter: 0.75,
    shots: [{ start: 0, end: 1.5 }, { start: 1.5, end: 2.25 }, { start: 2.25, end: 4 }, { start: 4, end: 6 }],
    moves: [{ x0: 960, y0: 300, vx: 0, vy: 80, whip: 0, w0: 0, w1: 1 },
            { x0: 100, y0: 540, vx: 50, vy: 0, whip: 3000, w0: 0.1, w1: 0.5 },
            { x0: 1500, y0: 900, vx: -300, vy: -120, whip: 0, w0: 0, w1: 1 },
            { x0: 960, y0: 540, vx: 0, vy: 0, whip: 0, w0: 0, w1: 1 }] });
  assert.equal(r.after.leaks, 0);
  assert.ok(r.centred.leaks > 0);
  assert.ok(r.before.lagPx > 1);
  assert.ok(r.after.lagPx < 1e-6);
});

test('edges: one sample, static point, weights, clamp at a cut', () => {
  assert.deepEqual(shutterTimes(30, { fps: 60, samples: 1 }), [0.5]);
  assert.equal(samplesFor(0), 1);
  assert.equal(samplesFor(1e6), 32);
  assert.equal(samplesFor(10, { shutter: 0.5, maxGapPx: 1 }), 5);
  assert.equal(sampleWeight(4), 0.25);
  const shots = [{ start: 0, end: 1 }, { start: 1, end: 2 }];
  const ts = shutterTimes(60, { fps: 60, samples: 8, shutter: 1, shots });
  assert.ok(ts.every((t) => t >= 1), 'first frame of a shot never samples the shot before');
  assert.equal(shotAt([], 1), null);
});
