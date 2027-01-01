// tw purity: the choice and the order of the frames, the verdict rules, then one page that is right or wrong in a known way.
// harvestwright: rezait00-agent-demos https://github.com/RezAIT00/agent-demos repo - 2026-12-23
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { makeRng } from '../scripts/lib/play.mjs';
import { encodePng } from '../scripts/lib/png.mjs';
import { compare, judge, pickFrames, scramble } from '../scripts/lib/purity.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = join(ROOT, 'tests/fixtures/pages/purity/index.html');
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set' : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)' : false;

test('pickFrames and scramble: first and last frame in, last one rendered first, never a frame after its own predecessor', () => {
  for (let seed = 0; seed < 40; seed++) for (const [frames, n] of [[2, 12], [3, 3], [9, 12], [60, 12], [61, 2], [1000, 30]]) {
    const rng = makeRng(seed), s = pickFrames(frames, n, rng), o = scramble(s, rng), at = `seed ${seed}, ${n} of ${frames}`;
    assert.equal(s.length, Math.min(frames, n), at);
    assert.ok(s[0] === 0 && s.at(-1) === frames - 1 && s.every((f, i) => !i || f > s[i - 1]), `${at}: ${s}`);
    assert.deepEqual([...o].sort((x, y) => x - y), s, at);
    assert.equal(o[0], frames - 1, at);
    assert.ok(!o.some((f, i) => f === o[i - 1] + 1), `${at}: ${o}`);
  }
  const order = (seed) => { const r = makeRng(seed); return scramble(pickFrames(300, 12, r), r).join(); };
  assert.equal(order(5), order(5));
  assert.notEqual(order(5), order(6));
});

test('judge: carried state, noise, noise over carried state, a clip that stands still', () => {
  assert.equal(judge([]).verdict, 'ok');
  assert.equal(judge([], { still: true }).verdict, 'still');
  assert.deepEqual(judge([{ frame: 4, max: 1 }]), { verdict: 'carried', noise: 0, carried: [4] });
  assert.equal(judge([{ frame: 4, max: 3 }, { frame: 9, max: 4 }], { noise: 2 }).verdict, 'noise');
  assert.deepEqual(judge([{ frame: 4, max: 3 }, { frame: 9, max: 90 }], { noise: 3 }), { verdict: 'carried', noise: 3, carried: [9] });
  const png = (v) => encodePng({ width: 2, height: 1, data: Buffer.from([10, 10, 10, 255, 10, v, 10, 255]) });
  assert.deepEqual(compare(png(10), png(10)), { max: 0, share: 0 });
  for (const [tol, share] of [[0, 0.5], [2, 0.5], [3, 0]]) { const d = compare(png(10), png(13), tol); assert.equal(d.max, 3); assert.equal(d.share, share, `tol ${tol}`); }
});

const runOn = (page, mode, ...args) => spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'purity', mode ? `${page}?mode=${mode}` : page, '--size', '320x180', '--seconds', '2', '--fps', '10', ...args], { encoding: 'utf8', timeout: 240000 });
const run = (mode, ...args) => runOn(PAGE, mode, ...args);

test('tw purity refuses numbers it cannot use, and a clip of one frame, before it opens a browser', () => {
  for (const [args, say] of [[['--samples', '0'], /--samples takes a whole number of at least 2, not 0/], [['--samples', '-3'], /not -3/], [['--samples', '2.5'], /not 2.5/], [['--samples'], /--samples takes/],
    [['--tol', '300'], /--tol takes/], [['--fps', '0'], /--fps takes/], [['--frames', '-1'], /--frames takes/], [['--frames', '1'], /one frame has no order/]]) {
    const r = run('pure', ...args);
    assert.match(r.stderr, say, args.join(' '));
    assert.equal(r.status, 2, args.join(' '));
    assert.equal(r.stdout, '');
  }
});

// What is wrong with the page, the exit code, the result line, and the frames it must name (fps 10, 20 frames, all of them samples).
for (const [mode, code, say, frames] of [
  ['pure', 0, /result: OK 20 sampled/],
  ['smooth', 1, /result: FAIL \d+ of 20 sampled frames depend on what was rendered before/, (f) => f.length > 15],
  ['latch', 1, /result: FAIL/, (f) => f.join() === '0,1,2,3,4,5,6,7,8,9,10'], // right after the flag is set, wrong before it
  // Frames that need an earlier one to have been drawn: a set-up in frame 0, an object built in frames 5 to 9, a colour set in 7 and 8.
  ['setup', 1, /result: FAIL 19 of 20/, (f) => f.join() === '1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19'],
  ['chapter', 1, /result: FAIL 10 of 20/, (f) => f.join() === '10,11,12,13,14,15,16,17,18,19'],
  ['window', 1, /result: FAIL 18 of 20/, (f) => !f.includes(7) && !f.includes(8)],
  ['noise', 1, /does not repeat itself either \(up to [1-3] of 255\).*not carried state/, (f) => f.length === 20],
  ['both', 1, /note: the play order does not repeat itself exactly/, (f) => f.length > 15],
]) {
  test(`tw purity on a page that is ${mode}: exit ${code}`, { skip, timeout: 250000 }, () => {
    const r = run(mode, '--samples', '20');
    assert.equal(r.status, code, r.stdout + r.stderr);
    assert.match(r.stdout, say);
    if (frames) { const f = [...r.stdout.matchAll(/^ {2}frame (\d+):/gm)].map((m) => Number(m[1])); assert.ok(frames(f), `named: ${f}`); }
  });
}

test('tw purity: a CSS animation, a transition or element.animate() that starts or ends inside the clip is not carried state, and hides none', { skip, timeout: 250000 }, () => {
  const page = join(ROOT, 'tests/fixtures/pages/purity-css/index.html');
  let r = runOn(page, '', '--samples', '8'); // the clock has to go through the frames that are left out
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /result: OK 8 sampled/);
  for (const mode of ['state', 'class']) { // state: in the drawing; class: in a transition that the drawing sets off
    r = runOn(page, mode, '--samples', '8');
    assert.equal(r.status, 1, mode + r.stdout + r.stderr);
    assert.match(r.stdout, /result: FAIL \d+ of 8 sampled frames depend on what was rendered before/);
  }
});

test('tw purity: --tol lets noise pass, one step of 255 passes unless it is 0, and what it could not judge is never a pass', { skip, timeout: 900000 }, () => {
  for (const [mode, tol, code] of [['noise', ['--tol', '4'], 0], ['step', [], 0], ['step', ['--tol', '0'], 1]]) assert.equal(run(mode, '--samples', '3', ...tol).status, code, `${mode} ${tol}`);
  for (const [mode, code, say] of [['still', 2, /NOT JUDGED/], ['nohook', 2, /cannot judge .*no window\.__tw\.renderFrame/], ['broken', 2, /page problem: TypeError/], ['order', 1, /renders in play order but not in the order 19 .*frame 0 has to come first/]]) {
    const r = run(mode, '--samples', '3');
    assert.equal(r.status, code, `${mode}: ${r.stdout}${r.stderr}`);
    assert.match(r.stdout + r.stderr, say);
  }
});
