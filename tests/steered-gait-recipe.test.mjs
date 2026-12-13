// harvestwright: patch-wandering-house https://patch.gg/blendi/the-wandering-house tier B 2026-12-13
// Runs the stepper fence of kb/recipes/steered-foot-placement.md in Node: lead placement cuts leg
// stretch against a no-lead baseline, a diagonal pair always stands, feet settle home after a stop.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'steered-foot-placement.md'), 'utf8');
const fence = md.match(/```js\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-stepper-')), 'stepper.mjs');
writeFileSync(file, fence);
const { makeStepper, step, stretch, worldHome, approach } = await import(pathToFileURL(file).href);

const LEGS = [
  { home: [4, 5.5], group: 0 }, { home: [-4, -5.5], group: 0 },
  { home: [4, -5.5], group: 1 }, { home: [-4, 5.5], group: 1 },
];

// path(t) -> { speed, omega } ; returns worst stretch while moving, min planted pair, final settle.
function run(lead, path, seconds, ground = () => 0) {
  const st = makeStepper({ legs: LEGS, swingTime: 0.4, period: 1.1, lift: 1.3, lead });
  const b = { x: 0, z: 0, yaw: 0 }, dt = 1 / 60;
  let worst = 0, minPair = 2;
  for (let n = 0; n < seconds * 60; n++) {
    const { speed, omega } = path(n * dt);
    const vel = [Math.cos(b.yaw) * speed, Math.sin(b.yaw) * speed];
    step(st, b, vel, omega, dt, ground);
    b.x += vel[0] * dt; b.z += vel[1] * dt; b.yaw += omega * dt;
    if (speed > 0.05 && n > 120) worst = Math.max(worst, stretch(st, b));
    const pairs = [0, 1].filter((g) => st.legs.filter((L) => L.group === g).every((L) => L.swing < 0)).length;
    minPair = Math.min(minPair, pairs);
  }
  const settle = Math.max(...st.legs.map((L) => { const h = worldHome(b, L.home); return Math.hypot(L.foot[0] - h[0], L.foot[2] - h[1]); }));
  return { worst, minPair, settle };
}

test('tuning: straight walk at 3/s, lead beats no-lead stretch', () => {
  const p = () => ({ speed: 3, omega: 0 });
  const base = run(false, p, 10), lead = run(true, p, 10);
  console.log(`straight: stretch no-lead ${base.worst.toFixed(2)} lead ${lead.worst.toFixed(2)}`);
  assert.ok(lead.worst < base.worst * 0.6);
  assert.equal(lead.minPair, 1);
});

test('held-out: accelerating turn over bumps, then a stop', () => {
  const p = (t) => t < 12 ? { speed: Math.min(5, 1 + t * 0.6), omega: 0.4 * Math.sin(t * 0.7) } : { speed: 0, omega: 0 };
  const bumps = (x, z) => 0.8 * Math.sin(x * 0.3) * Math.cos(z * 0.25);
  const base = run(false, p, 15, bumps), lead = run(true, p, 15, bumps);
  console.log(`held-out: stretch no-lead ${base.worst.toFixed(2)} lead ${lead.worst.toFixed(2)} settle ${lead.settle.toFixed(2)}`);
  assert.ok(lead.worst < base.worst * 0.7);
  assert.equal(lead.minPair, 1);
  assert.ok(lead.settle <= 1.0001);
});

test('approach is frame-rate independent and rate limited', () => {
  let a = 0, b = 0;
  for (let i = 0; i < 60; i++) a = approach(a, 1, 1 / 60, 5);
  for (let i = 0; i < 240; i++) b = approach(b, 1, 1 / 240, 5);
  assert.ok(Math.abs(a - b) < 1e-9);
  assert.ok(approach(0, 10, 0.1, 1e6, 2) <= 0.2 + 1e-12);
});
