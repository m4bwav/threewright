// harvestwright: walking-block https://github.com/Leonxlnx/walking-block tier - 2026-12-04
// Runs the gait fence of kb/recipes/stateless-gait-cycle.md in Node: planted feet do not slide,
// support never drops, the path is continuous, the knee keeps bone lengths, order does not matter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'stateless-gait-cycle.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-gait-')), 'gait.mjs');
writeFileSync(file, fence);
const { makeGait, alternatingPhases, foot, knee, footfalls } = await import(pathToFileURL(file).href);

function rig({ perSide, xs, halfWidth, period, duty, stride, lift }) {
  const phases = alternatingPhases(perSide);
  const legs = phases.map((phase, i) => {
    const side = i < perSide ? 1 : -1, x = xs[i % perSide];
    return { hip: [x, 0, side * halfWidth / 2], home: [x, side * halfWidth], phase };
  });
  return makeGait({ period, duty, stride, lift, legs });
}

// Baseline: the common sinusoidal swing (foot = home + stride/2 cos, lifted on half the cycle),
// body at the speed that covers one stride per half cycle. Counted "planted" where y == 0.
function sineFoot(g, i, t) {
  const u = (t / g.period + g.legs[i].phase) % 1;
  const c = Math.cos(2 * Math.PI * u), s = Math.sin(2 * Math.PI * u);
  const speed = g.stride / (0.5 * g.period);
  return { x: speed * t + g.legs[i].home[0] + (g.stride / 2) * c, y: Math.max(0, -s) * g.lift, planted: s >= 0 };
}

function measure(g, footFn, cycles = 3, steps = 3000) {
  const n = g.legs.length, dt = (cycles * g.period) / steps;
  const anchor = new Array(n).fill(null);
  let slip = 0, minSupport = n, jump = 0;
  const prev = new Array(n).fill(null);
  for (let s = 0; s <= steps; s++) {
    const t = s * dt;
    let support = 0;
    for (let i = 0; i < n; i++) {
      const f = footFn(g, i, t);
      if (f.planted) {
        support++;
        if (anchor[i] === null) anchor[i] = f.x;
        slip = Math.max(slip, Math.abs(f.x - anchor[i]));
      } else anchor[i] = null;
      if (prev[i]) jump = Math.max(jump, Math.hypot(f.x - prev[i].x, f.y - prev[i].y));
      prev[i] = f;
    }
    minSupport = Math.min(minSupport, support);
  }
  return { slip, minSupport, maxStepPerSample: jump, dt };
}

function kneeErr(g) {
  let err = 0;
  for (let s = 0; s < 500; s++) {
    const t = s * 0.013 * g.period;
    for (let i = 0; i < g.legs.length; i++) {
      const f = foot(g, i, t), hip = [g.speed * t + g.legs[i].hip[0], g.lift * 2.5, g.legs[i].hip[2]];
      const a = g.lift * 2, b = g.lift * 2, target = [f.x, f.y, f.z];
      const reach = Math.hypot(target[0] - hip[0], target[1] - hip[1], target[2] - hip[2]);
      if (reach >= a + b || reach <= Math.abs(a - b)) continue;
      const k = knee(hip, target, [0, 1, 0], a, b);
      const da = Math.hypot(k[0] - hip[0], k[1] - hip[1], k[2] - hip[2]);
      const db = Math.hypot(target[0] - k[0], target[1] - k[1], target[2] - k[2]);
      err = Math.max(err, Math.abs(da - a) / a, Math.abs(db - b) / b);
      assert.ok(k[1] >= Math.min(hip[1], target[1]) - 1e-9, 'knee bends toward the pole');
    }
  }
  return err;
}

function orderFree(g) {
  const ts = Array.from({ length: 200 }, (_, i) => i * 0.0371 * g.period);
  const forward = ts.map((t) => g.legs.map((_, i) => foot(g, i, t)));
  const order = ts.map((_, i) => i).sort((a, b) => ((a * 7919) % 200) - ((b * 7919) % 200));
  for (const j of order) assert.deepEqual(g.legs.map((_, i) => foot(g, i, ts[j])), forward[j]);
  return true;
}

function report(name, g) {
  const ours = measure(g, foot), base = measure(g, sineFoot);
  const r = { name, oursSlip: ours.slip, sineSlip: base.slip, minSupport: ours.minSupport,
    maxStepPerSample: ours.maxStepPerSample, kneeRelErr: kneeErr(g), orderFree: orderFree(g) };
  console.log(`[gait] ${JSON.stringify(r)}`);
  return { r, ours, g };
}

test('tuning: 8 legs, period 6, duty 0.7, stride 12', () => {
  const { r, ours, g } = report('tuning-8', rig({ perSide: 4, xs: [-18, -6, 6, 18], halfWidth: 16, period: 6, duty: 0.7, stride: 12, lift: 4 }));
  assert.ok(r.oursSlip < 1e-9, `planted feet slide ${r.oursSlip}`);
  assert.ok(r.sineSlip > 1, 'baseline should slide');
  assert.ok(r.minSupport >= 4);
  assert.ok(r.maxStepPerSample < 3 * g.speed * ours.dt * 4, 'no teleport');
  assert.ok(r.kneeRelErr < 1e-9);
  assert.equal(footfalls(g, 1.3, 1).every((h) => h.age < 1), true);
});

test('held-out: 6-leg tripod, period 1.2, duty 0.6, stride 0.5', () => {
  const { r, ours, g } = report('heldout-6', rig({ perSide: 3, xs: [-0.4, 0, 0.4], halfWidth: 0.5, period: 1.2, duty: 0.6, stride: 0.5, lift: 0.15 }));
  assert.ok(r.oursSlip < 1e-9);
  assert.ok(r.minSupport >= 3);
  assert.ok(r.maxStepPerSample < 3 * g.speed * ours.dt * 4);
  assert.ok(r.kneeRelErr < 1e-9);
});

test('duty outside (0, 1) is refused', () => {
  assert.throws(() => makeGait({ period: 1, duty: 1, stride: 1, lift: 1, legs: [] }));
});
