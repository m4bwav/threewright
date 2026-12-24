// harvestwright: rezait00-the-city-stands-up https://github.com/RezAIT00/the-city-stands-up tier - 2026-12-23
// Runs the first fence of kb/recipes/body-pushed-water.md in Node. `--report` prints the numbers quoted in the entry.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const md = readFileSync(new URL('../kb/recipes/body-pushed-water.md', import.meta.url), 'utf8');
const { makeSheet, bakeSheet } = await import(`data:text/javascript,${encodeURIComponent(md.match(/```js\r?\n([\s\S]*?)```/)[1])}`);
const report = (...line) => process.argv.includes('--report') && console.log(...line);
const grid = (nx, nz, depth = () => -8, more = {}) => makeSheet({ nx, nz, dx: 1, bed: Float32Array.from({ length: nx * nz }, (_, c) => depth(c % nx, Math.floor(c / nx))), ...more });
const total = (h) => h.reduce((a, b) => a + b, 0), ball = (t) => [[48, -14 + Math.min(t, 3) * 5, 48, 6]];
test('water at rest stays at rest round an island and a body, and a bad step or sphere does nothing', () => {
  const land = (i, k) => -6 + 9 * Math.exp(-((i - 40) ** 2 + (k - 30) ** 2) / 90) + 0.8 * Math.sin(i * 0.7);
  const body = [[15, -1, 15, 4], [18, -1, 15, 4], [15, 6, 40, 3], [900, 0, 0, 5]], s = grid(64, 64, land).place(body);
  for (let f = 0; f < 300; f++) s.step(1 / 60, body);
  s.step(-1 / 60, []); s.step(1 / 60, [...body, [30, NaN, 9, 4]]);
  assert.equal(Math.max(...s.u.map(Math.abs), ...s.v.map(Math.abs)), 0);
});
test('waves over a reef make or lose no water and stay above the ground, and a sunk ball lifts the level by its volume', () => {
  const reef = (i) => (i < 60 ? -8 : 0.3 * Math.sin(i * 1.3) - 0.1), s = grid(96, 96, reef), top = new Float32Array(9216), water = () => total(s.h) - total(s.solid), before = water(), pool = grid(48, 48), room = 36 * Math.PI; let lifted = 0;
  for (let f = 1; f <= 480; f++) {
    s.step(1 / 60, ball(f / 60)); pool.step(1 / 60, f <= 240 ? [[24, -4, 24, 3]] : []); if (f === 240) lifted = total(pool.eta) / room;
    assert.ok(s.surface(top).every((y, c) => (s.h[c] > 1e-3 ? y >= reef(c % 96) - 1e-5 : y < reef(c % 96)))); // a dry cell is drawn under the ground
  }
  const drift = Math.abs(water() / before - 1), left = total(pool.eta) / room;
  report('volume drift', drift, 'level lifted / ball volume', lifted.toFixed(4), 'after it left', left.toFixed(4));
  assert.ok(drift < 1e-6 && Math.abs(lifted - 1) < 0.01 && Math.abs(left) < 0.01);
});
test('spheres that overlap count once, in any order, wherever they are on the grid', () => {
  const s = grid(24, 24), fill = (...body) => s.place(body).solid.slice(), a = [9, -4, 12, 3], b = [12, -4, 12, 3], inside = [13, -3, 12, 1], both = fill(a, b, inside);
  assert.ok(fill(inside, b, a).every((d, c) => Math.abs(d - both[c]) < 1e-5) && Math.abs(total(both) / (60.75 * Math.PI) - 1) < 0.01); // two balls less their lens
  assert.ok(Math.abs(total(fill([12, 0, 12, 3], [12, 4, 12, 3])) / (18 * Math.PI) - 1) < 0.01); // half out of the water, the other above it
  for (const r of [1, 2]) {
    const v = Array.from({ length: 400 }, (_, j) => total(fill([11 + j / 200, -4, 11 + j * 7 % 400 / 400, r])) / (4 / 3 * Math.PI * r ** 3)), [low, high] = [Math.min(...v), Math.max(...v)];
    report(2 * r, 'cells across: pushed / true volume', low.toFixed(3), 'to', high.toFixed(3)); assert.ok(low > 0.96 && high < 1.04);
  }
});
test('a leg that wades on the bed does not throw the water up, and a rim lets a ring out', () => {
  const leg = (go) => Array.from({ length: 12 }, (_, j) => [8 + go * 0.8, -5 + j * 0.65, 7 + go * 0.6, 1.3]), s = grid(80, 64, () => -5, { dx: 0.4, rim: 5 }).place(leg(0));
  const back = [0, 0], tubs = [0, 6].map((rim) => grid(48, 48, undefined, { rim })); let peak = 0;
  for (let f = 1; f <= 480; f++) {
    const t = f / 60, now = leg(1.5 * (t < 1.5 ? t * t / 3 : t - 0.75)), [x, , z] = now[0]; s.step(1 / 60, now);
    s.eta.forEach((e, c) => { if (Math.hypot((c % 80 + 0.5) * 0.4 - x, (Math.floor(c / 80) + 0.5) * 0.4 - z) > 1.3) peak = Math.max(peak, Math.abs(e)); });
    tubs.forEach((tub, j) => { tub.step(1 / 60, [[24, -4, 24, Math.min(1, t * 2) * 3]]); if (t > 4) back[j] = Math.max(back[j], Math.abs(tub.eta[1176])); });
  }
  report('leg at 1.5 m/s: highest or deepest beside it', peak.toFixed(2), '; ring back from the edge: rim 0', back[0].toFixed(3), 'rim 6', back[1].toFixed(3));
  assert.ok(peak < 0.6 && back[1] < back[0] / 3);
});
test('a crest travels at the speed its depth sets', () => {
  for (const [name, depth] of [['8 m', () => -8], ['8 to 2 m', (i) => -8 + 6 * Math.min(1, Math.max(0, (i - 60) / 100))]]) {
    const s = grid(160, 120, depth), best = [[0, 0], [0, 0]]; let theory = 0;
    for (let f = 1; f <= 60 * 16; f++) {
      s.step(1 / 60, [[30, -4, 60, Math.min(1, f / 30) * 3.2]]); [70, 130].forEach((i, g) => { const e = s.eta[60 * 160 + i]; if (e > best[g][0] * 1.0001) best[g] = [e, f / 60]; });
    }
    for (let i = 70; i < 130; i++) theory += 1 / Math.sqrt(9.81 * -depth(i + 0.5));
    const took = best[1][1] - best[0][1]; report(name, 'crest', took.toFixed(2), 's, theory', theory.toFixed(2), 's');
    assert.ok(Math.abs(took / theory - 1) < 0.04, name);
  }
});
test('baked film: any order gives the same frames, close to the live run', () => {
  const live = grid(96, 96).place(ball(0)), at = bakeSheet(grid(96, 96), { seconds: 8, body: ball }), truth = new Float32Array(96 * 96);
  const forward = Array.from({ length: 241 }, (_, f) => at(f / 30).slice()); let worst = 0, sum = 0;
  for (let j = 0; j < 241; j++) { const f = j * 89 % 241; assert.deepEqual(at(f / 30), forward[f]); }
  for (let f = 1; f <= 480; f++) { live.step(1 / 60, ball(f / 60)); live.surface(truth); at(f / 60).forEach((y, c) => { const e = Math.abs(y - truth[c]); worst = Math.max(worst, e); sum += e; }); }
  report('bake error: worst', worst.toFixed(4), 'mean', (sum / 480 / truth.length).toFixed(5));
  assert.ok(worst < 0.02 && sum / 480 / truth.length < 0.001);
});
