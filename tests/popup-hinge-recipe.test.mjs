// harvestwright: xikhar-papercraft https://github.com/xikhar/papercraft tier A 2026-12-15
// Runs the first fence of kb/recipes/popup-hinge-spring.md in Node: the rise and fall land in the
// acceptance bands, one linear spring cannot (baseline), any frame rate gives the same motion, a
// fold reversed mid-rise is continuous, and the card never dips below the page.
// `node tests/popup-hinge-recipe.test.mjs --report` prints the numbers quoted in the entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const md = readFileSync(join(here, '..', 'kb', 'recipes', 'popup-hinge-spring.md'), 'utf8');
const fence = md.match(/```js\r?\n([\s\S]*?)```/)[1];
const file = join(mkdtempSync(join(tmpdir(), 'tw-hinge-')), 'popup-hinge.mjs');
writeFileSync(file, fence);
const { HINGE, makeHinge, foldHinge, stepHinge, HingeClock, stackDelays } = await import(pathToFileURL(file).href);

const H = 1 / HINGE.rate;

// A 240 Hz trace of one fold, `seconds` long, from rest.
function trace(opts, up = true, seconds = 2) {
  const s = makeHinge({ ...opts, up: !up });
  foldHinge(s, up ? 1 : 0);
  const out = [s.x];
  for (let i = 0; i < seconds * HINGE.rate; i++) { stepHinge(s); out.push(s.x); }
  return out;
}

// Baseline: one linear spring x'' = w^2 (1 - x) - 2 z w x' on the same 240 Hz step.
function linear(z, hz = 1.25, seconds = 3) {
  const w = 2 * Math.PI * hz; let x = 0, v = 0; const out = [0];
  for (let i = 0; i < seconds * HINGE.rate; i++) { v += (w * w * (1 - x) - 2 * z * w * v) * H; x += v * H; out.push(x); }
  return out;
}

// Rise numbers on a 90 degree fold: overshoot %, first upright s, reversals of 0.5 deg or more, within 1 % s.
function riseStats(tr, deg = 90) {
  let first = -1, peak = 0, reversals = 0, dir = 0, within = 0;
  for (let i = 1; i < tr.length; i++) {
    const d = Math.sign(tr[i] - tr[i - 1]);
    if (first < 0 && tr[i] >= 1) first = i * H;
    if (first >= 0 && d && dir && d !== dir && Math.abs(tr[i - 1] - 1) * deg >= 0.5) reversals++;
    if (d) dir = d;
    if (Math.abs(tr[i] - 1) > 0.01) within = (i + 1) * H;
    peak = Math.max(peak, tr[i]);
  }
  return { overshoot: 100 * (peak - 1), first, reversals, within };
}

// Fall numbers: time to lie still, largest rebound off the page (%), lowest value.
function fallStats(tr) {
  let rest = -1, low = Infinity, touched = false, rebound = 0;
  for (let i = 1; i < tr.length; i++) {
    low = Math.min(low, tr[i]);
    if (tr[i] === 0) touched = true; else if (touched) rebound = Math.max(rebound, 100 * tr[i]);
    if (rest < 0 && touched && tr[i] === 0 && tr.slice(i).every((x) => x === 0)) rest = i * H;
  }
  return { rest, rebound, low };
}

// Linear spring damping ratio that gives `os` overshoot (exact for a second-order step).
const zetaFor = (os) => { const l = Math.log(os); return -l / Math.sqrt(Math.PI ** 2 + l * l); };

// Sample a fold through the clock at `fps` (or a list of frame times), returning [time, p] pairs.
function viaClock(opts, dts) {
  const clock = new HingeClock(); const s = clock.add(makeHinge(opts)); clock.fold(s, 1, 0);
  const out = []; let t = 0;
  for (const dt of dts) { clock.update(dt); t += dt; out.push([t, s.p]); }
  return out;
}

const TUNING = [{ size: 0.3 }, { size: 0.7 }];
const HELD_OUT = { size: 0.5, stiffness: 0.6, wobble: 1.6 };

test('rise lands in the acceptance bands', () => {
  for (const opts of TUNING) {
    const r = riseStats(trace(opts));
    assert.ok(r.overshoot >= 8 && r.overshoot <= 15, `overshoot ${r.overshoot}`);
    assert.ok(r.first >= 0.18 && r.first <= 0.32, `first upright ${r.first}`);
    assert.ok(r.reversals >= 4 && r.reversals <= 6, `reversals ${r.reversals}`);
    assert.ok(r.within >= 0.6 && r.within <= 1.1, `within 1 % ${r.within}`);
  }
});

test('fall rests on the page with one small slap', () => {
  for (const opts of TUNING) {
    const f = fallStats(trace(opts, false));
    assert.ok(f.rest >= 0.4 && f.rest <= 0.85, `rest ${f.rest}`);
    assert.ok(f.rebound > 0 && f.rebound <= 3, `rebound ${f.rebound}`);
    assert.equal(f.low, 0);
  }
});

test('baseline: one linear spring cannot overshoot a little and still quiver', () => {
  const ours = riseStats(trace({ size: 0.3 }));
  const same = riseStats(linear(zetaFor(ours.overshoot / 100)));
  assert.ok(Math.abs(same.overshoot - ours.overshoot) < 0.5);
  assert.ok(same.reversals <= 2, `linear at ${same.overshoot.toFixed(1)} % made ${same.reversals} reversals`);
  let z = 0.6, lin;
  while ((lin = riseStats(linear(z))).reversals < 5) z -= 0.01;
  assert.ok(lin.overshoot > 25, `linear needs ${lin.overshoot.toFixed(1)} % for 5 reversals`);
});

test('the same motion at any frame rate', () => {
  const at = (fps) => viaClock({ size: 0.4 }, Array(fps * 2).fill(1 / fps));
  const ref = new Map(at(30).map(([t, p]) => [Math.round(t * 30), p]));
  for (const fps of [60, 120]) for (const [t, p] of at(fps)) {
    const k = Math.round(t * 30);
    if (Math.abs(t * 30 - k) < 1e-6) assert.ok(Math.abs(p - ref.get(k)) < 1e-12, `${fps} fps at ${t}`);
  }
  // A ragged frame time and 144 fps: compare at the shared step boundaries through the trace.
  const tr = trace({ size: 0.4 });
  let seed = 7; const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
  for (const dts of [Array(288).fill(1 / 144), Array.from({ length: 200 }, () => 0.004 + 0.03 * rnd())]) {
    for (const [t, p] of viaClock({ size: 0.4 }, dts)) {
      // The clock draws between the last two steps, so it trails the physics by one step (1/240 s).
      const step = t * HINGE.rate, i = Math.floor(step + 1e-6);
      if (i >= tr.length) break;
      const want = i === 0 ? tr[0] : tr[i - 1] + (tr[i] - tr[i - 1]) * Math.min(1, Math.max(0, step - i));
      assert.ok(Math.abs(p - want) < 1e-9, `t ${t}`);
    }
  }
});

test('a fold reversed mid-rise has no jump, and a huge or negative frame step is clamped', () => {
  const s = makeHinge({ size: 0.4 }); foldHinge(s, 1);
  let maxJump = 0;
  for (let i = 0; i < 400; i++) {
    if (i === 40) foldHinge(s, 0);
    const before = s.x; stepHinge(s); maxJump = Math.max(maxJump, Math.abs(s.x - before));
    assert.ok(s.x >= 0);
  }
  assert.ok(maxJump < 0.03, `largest step ${maxJump}`);
  assert.equal(s.x, 0);
  const clock = new HingeClock(); const h = clock.add(makeHinge({ size: 0.4 })); clock.fold(h, 1);
  clock.update(-1); assert.equal(h.p, 0);
  clock.update(5); assert.ok(clock.time <= 0.05 + 1e-12);
});

test('stack delays: the top of the flat stack leaves first, spread over the span', () => {
  assert.deepEqual(stackDelays(1), [0]);
  const d = stackDelays(4);
  assert.equal(d[0], 0); assert.ok(Math.abs(d[3] - 0.34) < 1e-12);
  for (let i = 1; i < d.length; i++) assert.ok(d[i] > d[i - 1]);
});

test('held out: a soft, floppy mid-size card still overshoots a little and quivers', () => {
  const r = riseStats(trace(HELD_OUT));
  assert.ok(r.overshoot >= 8 && r.overshoot <= 15, `overshoot ${r.overshoot}`);
  assert.ok(r.reversals >= 4, `reversals ${r.reversals}`);
  const lin = riseStats(linear(zetaFor(r.overshoot / 100)));
  assert.ok(lin.reversals <= 2);
  const at24 = viaClock(HELD_OUT, Array(24 * 2).fill(1 / 24)); // and it comes to rest through a 24 fps clock
  assert.equal(at24[at24.length - 1][1], 1);
});

if (process.argv.includes('--report')) {
  const row = (name, opts) => {
    const r = riseStats(trace(opts)), f = fallStats(trace(opts, false));
    const lin = riseStats(linear(zetaFor(r.overshoot / 100)));
    console.log(`${name}: overshoot ${r.overshoot.toFixed(1)} %, first upright ${r.first.toFixed(3)} s, reversals ${r.reversals}, within 1 % ${r.within.toFixed(3)} s; fall rest ${f.rest.toFixed(3)} s, rebound ${f.rebound.toFixed(1)} %; linear at the same overshoot: ${lin.reversals} reversals`);
  };
  row('size 0.3', TUNING[0]); row('size 0.7', TUNING[1]); row('held out', HELD_OUT);
  for (const target of [11, 15]) { const r = riseStats(linear(zetaFor(target / 100))); console.log(`linear ${target} % (zeta ${zetaFor(target / 100).toFixed(2)}): ${r.reversals} reversals`); }
  let z = 0.6, lin; while ((lin = riseStats(linear(z))).reversals < 5) z -= 0.01;
  console.log(`linear needs zeta ${z.toFixed(2)}, overshoot ${lin.overshoot.toFixed(1)} % for 5 reversals`);
  const ease = Array.from({ length: 481 }, (_, i) => { const t = Math.min(1, i / 240 / 0.5) - 1; return 1 + 2.70158 * t ** 3 + 1.70158 * t ** 2; });
  const e = riseStats(ease); console.log(`easeOutBack over 0.5 s: overshoot ${e.overshoot.toFixed(1)} %, reversals ${e.reversals}`);
}
