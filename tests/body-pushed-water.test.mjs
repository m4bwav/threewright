// harvestwright: rezait00-the-city-stands-up https://github.com/RezAIT00/the-city-stands-up tier - 2026-12-23
// Runs the first fence of kb/recipes/body-pushed-water.md in Node. `--report` prints the numbers quoted in the entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const md = readFileSync(new URL('../kb/recipes/body-pushed-water.md', import.meta.url), 'utf8');
const { makeSheet, bakeSheet } = await import(`data:text/javascript,${encodeURIComponent(md.match(/```js\r?\n([\s\S]*?)```/)[1])}`);
const report = (...line) => process.argv.includes('--report') && console.log(...line);
const bedOf = (nx, nz, depth) => Float32Array.from({ length: nx * nz }, (_, c) => depth(c % nx, Math.floor(c / nx)));
const total = (h) => h.reduce((a, b) => a + b, 0);
const ball = (t) => [[48, -14 + Math.min(t, 3) * 5, 48, 6]];

test('water at rest stays at rest over bumps and round an island, also with a body in it', () => {
  const bed = bedOf(64, 64, (i, k) => -6 + 9 * Math.exp(-((i - 40) ** 2 + (k - 30) ** 2) / 90) + 0.8 * Math.sin(i * 0.7));
  const s = makeSheet({ nx: 64, nz: 64, dx: 1, bed }), body = [[15, -1, 15, 4], [18, -1, 15, 4], [15, 6, 40, 3], [900, 0, 0, 5]];
  s.place(body);
  for (let f = 0; f < 300; f++) s.step(1 / 60, body);
  assert.equal(Math.max(...s.u.map(Math.abs), ...s.v.map(Math.abs)), 0);
});

test('a rising ball makes no water, and a sunk one lifts the level by its volume', () => {
  const s = makeSheet({ nx: 96, nz: 96, dx: 1, bed: bedOf(96, 96, () => -8) }), before = total(s.h);
  for (let f = 1; f <= 480; f++) { s.step(1 / 60, ball(f / 60)); assert.ok(s.h.every((d) => d >= 0)); }
  const drift = Math.abs(total(s.h) / before - 1);
  s.step(1 / 60, [[48, -4, 48, 3]]);
  const lifted = total(s.eta) / (4 / 3 * Math.PI * 27);
  report('volume drift', drift, 'level lifted / ball volume', lifted);
  assert.ok(drift < 1e-6 && Math.abs(lifted - 1) < 0.05);
});

test('a crest travels at the speed its depth sets', () => {
  for (const [name, depth] of [['8 m', () => -8], ['8 to 2 m', (i) => -8 + 6 * Math.min(1, Math.max(0, (i - 60) / 100))]]) {
    const s = makeSheet({ nx: 160, nz: 120, dx: 1, bed: bedOf(160, 120, depth) }), best = [[0, 0], [0, 0]];
    for (let f = 1; f <= 60 * 16; f++) {
      s.step(1 / 60, [[30, -4, 60, Math.min(1, f / 30) * 3.2]]);
      [70, 130].forEach((i, g) => { const e = s.eta[60 * 160 + i]; if (e > best[g][0] * 1.0001) best[g] = [e, f / 60]; });
    }
    let theory = 0; for (let i = 70; i < 130; i++) theory += 1 / Math.sqrt(9.81 * -depth(i + 0.5));
    report(name, 'crest', (best[1][1] - best[0][1]).toFixed(2), 's, theory', theory.toFixed(2), 's');
    assert.ok(Math.abs((best[1][1] - best[0][1]) / theory - 1) < 0.04, name);
  }
});

test('baked film: any order gives the same frames, close to the live run', () => {
  const make = () => makeSheet({ nx: 96, nz: 96, dx: 1, bed: bedOf(96, 96, () => -8) }), live = make(), at = bakeSheet(make(), { seconds: 8, body: ball });
  const forward = Array.from({ length: 241 }, (_, f) => at(f / 30).slice()), truth = new Float32Array(96 * 96);
  for (let j = 0; j < 241; j++) { const f = j * 89 % 241; assert.deepEqual(at(f / 30), forward[f]); }
  let worst = 0, sum = 0; live.place(ball(0));
  for (let f = 1; f <= 480; f++) { live.step(1 / 60, ball(f / 60)); live.surface(truth); at(f / 60).forEach((y, c) => { const e = Math.abs(y - truth[c]); worst = Math.max(worst, e); sum += e; }); }
  report('bake error: worst', worst.toFixed(3), 'mean', (sum / 480 / truth.length).toFixed(5));
  assert.ok(worst < 0.3 && sum / 480 / truth.length < 0.001);
});
