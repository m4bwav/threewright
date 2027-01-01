// tw purity: is a frame of a clip the same picture whatever was rendered before it?
// harvestwright: rezait00-agent-demos https://github.com/RezAIT00/agent-demos repo - 2026-12-23
// Idea from the build notes in RezAIT00/agent-demos (no licence: method only, written fresh): render the frames again
// in another order on a fresh page and compare the pixels.
//
// Play order first, every frame up to the last sample, as tw video captures them, so carried state builds up. Then the
// samples alone on a fresh page, from the last to the first: none has an earlier frame behind it, all but one a later one.
// The clock cannot go back with them, because CSS animations, timers and their events are part of the film, so it stands
// in the middle of the clip, where a fade at either end covers nothing. A frame that differs depends on its past, or on
// the clock, or the page does not repeat itself.
// - The clock: play order with the clock standing there too. If that is no different, the samples once more, each at its
//   own time right after some other frame, for what the drawing itself sets going (a class with a transition).
// - Noise: the play order once more as at first. Carried state repeats exactly, noise does not.
// (Rendering one frame twice in a row cannot tell: a page that adds something per call changes then too.)

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { digestLogs, evalMessage, openPage } from './page.mjs';
import { makeRng } from './play.mjs';
import { decodePng, diffImages, encodePng } from './png.mjs';
import { captureFrames, pageDriver } from './video.mjs';

/** One frame from each of n equal parts of the clip, always with the first and the last, in play order. */
export function pickFrames(frames, n, rng) {
  const k = Math.min(n, frames), at = (i) => Math.floor((i * frames) / k);
  return Array.from({ length: k }, (_, i) => (i === 0 ? 0 : i === k - 1 ? frames - 1 : at(i) + Math.floor(rng() * (at(i + 1) - at(i)))));
}

/** Out of order: the last sample first, so every other one comes after a later frame, and none right after its own predecessor. */
export function scramble(samples, rng) {
  const rest = samples.slice(0, -1);
  for (let t = 0; t < 50; t++) {
    for (let i = rest.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    const order = [samples.at(-1), ...rest];
    if (!order.some((f, i) => f === order[i - 1] + 1)) return order;
  }
  return [...samples].reverse();
}

/** Two PNGs of one frame: largest channel difference (0 to 255), share of pixels over tol, and a picture of them. */
export function compare(a, b, tol = 0) {
  if (a.equals(b)) return { max: 0, share: 0 };
  const d = diffImages(decodePng(a), decodePng(b), { threshold: (tol + 0.5) / 255 });
  return { max: Math.round(d.maxDelta * 255), share: d.share, image: d.image };
}

/** differ: [{ frame, max }]; noise = the largest difference between two runs in play order, over all samples. */
export function judge(differ, { noise = 0, still = false } = {}) {
  if (!differ.length) return { verdict: still ? 'still' : 'ok', noise, carried: [] };
  // Two noisy runs differ by about the noise again, so only a clearly larger difference is put down to the order.
  const carried = differ.filter((d) => d.max > 2 * noise).map((d) => d.frame);
  return { verdict: carried.length ? 'carried' : 'noise', noise, carried };
}

export function formatPurity(r) {
  const n = r.samples.length, of = `${r.differ.length} of ${n} sampled frames`, most = Math.max(...r.differ.map((d) => d.max));
  const why = {
    ok: `OK ${n} sampled frames are the same in either order`,
    still: `NOT JUDGED: all ${n} samples are one and the same picture, in either order`,
    carried: `FAIL ${r.carried.length} of ${n} sampled frames depend on what was rendered before them: the page carries state from frame to frame`,
    noise: `FAIL ${of} differ, but the play order does not repeat itself either (up to ${r.noise} of 255): something random, the real clock or an asset that arrives late, not carried state. Seed it, or wait for it in __tw.ready${most <= 8 ? `, or let it pass with --tol ${most}` : ''}; then run again, since noise can hide carried state`,
  }[r.verdict];
  return [
    `purity: ${r.url} · ${n} of ${r.frames} frames at ${r.fps} fps, seed ${r.seed} · in play order, then ${r.order.slice(0, 12).join(' ')}${n > 12 ? ' ...' : ''}`,
    ...r.differ.slice(0, 20).map((d) => `  frame ${d.frame}: up to ${d.max} of 255 off on ${(d.share * 100).toPrecision(2)}% of the pixels${d.repeat > r.tol ? ` (${d.repeat} between two runs in play order)` : ''}`),
    ...(r.verdict === 'carried' && r.noise > r.tol ? [`note: the play order does not repeat itself exactly either, up to ${r.noise} of 255`] : []),
    ...(r.covered ? ['note: with the clock standing in the middle of the clip all samples look the same. If something covers the drawing there, a frame that needs an earlier one can go unnoticed'] : []),
    ...r.problems.slice(0, 3).map((s) => `page problem: ${s}`), ...(r.out ? [`wrote both pictures and their difference to ${r.out}`] : []),
    `result: ${why}`,
  ].join('\n');
}

// Render these frames in this order on a page of its own and keep the wanted ones. `hold`: the clock goes to that frame
// before anything is drawn, and stays. `before` names the frame to draw right before each one, at the same moment.
async function shoot(target, opts, { fps, mode, order, keep = order, hold, before }) {
  const ctx = await openPage(target, { ...opts, clock: true });
  try {
    await ctx.settle({ wait: 0 });
    const problems = () => { const l = digestLogs(ctx.logs); return [...l.exceptions, ...l.errors, ...l.network].map((s) => s.split('\n')[0]); };
    const { driver } = await pageDriver(ctx.page, fps), shots = new Map();
    if (driver !== 'renderFrame') throw new Error(`cannot judge ${ctx.url}: it has no window.__tw.renderFrame(i, fps), and a page driven by ${driver === 'clock' ? 'the clock' : 'advanceTime'} only goes forward${problems().map((s) => `\npage problem: ${s}`).slice(0, 3).join('')}`);
    if (hold) await ctx.page.eval(`(async () => { const tw = window.__tw; for (let k = 0; k <= ${hold}; k++) tw.sideTo(k * ${1000 / fps});
      await tw.nextFrame(); await tw.nextFrame(); tw.sideTo = tw.nextFrame = () => true; })()`);
    if (before) await ctx.page.eval(`(() => { const tw = window.__tw, draw = tw.renderFrame, before = ${JSON.stringify(before)};
      tw.renderFrame = async (i, fps) => { await draw.call(tw, before[i], fps); return draw.call(tw, i, fps); }; })()`);
    // Chrome can hand over a picture before it has finished painting an HTML element that turns or grows, a few edge
    // pixels off and not the same ones each time. Time stands still here, so look again until two in a row are equal.
    const painted = async (png) => {
      for (let k = 0; k < 5 && mode !== 'canvas'; k++) {
        const next = Buffer.from((await ctx.page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false })).data, 'base64');
        if (next.equals(png)) break;
        png = next;
      }
      return png;
    };
    let done = 0;
    await captureFrames(ctx, { fps, mode, order, onFrame: async (png, i) => { done++; if (keep.includes(i)) shots.set(i, await painted(png)); } })
      .catch((e) => { throw Object.assign(new Error(`frame ${order[done]}: ${evalMessage(e)}`), { byPage: /^page eval failed/.test(e.message) }); });
    return { shots, url: ctx.url, problems: problems() };
  } finally {
    await ctx.close().catch(() => {});
  }
}

export async function cmdPurity(a, print, pageOpts) {
  process.exitCode = 2; // until there is a verdict, nothing was judged
  if (!a._[1]) throw new Error('usage: tw purity <page> [--seconds 5 | --frames N] [--fps 30] [--samples 12] [--seed 1] [--tol 1] [--capture canvas] [--out dir] [--json]');
  const num = (key, otherwise, ok, what) => {
    const v = a[key] === undefined ? otherwise : a[key] === true ? NaN : Number(a[key]);
    if (!ok(v)) throw new Error(`--${key} takes ${what}, not ${a[key]}`);
    return v;
  };
  const over0 = (v) => v > 0 && v < Infinity, from = (lo) => (v) => Number.isInteger(v) && v >= lo;
  const fps = num('fps', 30, over0, 'a number above 0');
  const frames = num('frames', Math.round(num('seconds', 5, over0, 'a number above 0') * fps), from(1), 'a whole number of at least 1');
  const samples = num('samples', 12, from(2), 'a whole number of at least 2'), seed = num('seed', 1, from(0), 'a whole number of at least 0');
  // One step of 255 on a stray pixel is rounding on the GPU: a page that carries nothing showed it between two equal runs.
  const tol = num('tol', 1, (v) => v >= 0 && v < 255, 'a channel difference from 0 to 254');
  if (frames < 2) throw new Error('a clip of one frame has no order to test');
  const rng = makeRng(seed), picked = pickFrames(frames, samples, rng), mix = scramble(picked, rng);
  // Drawn right before each sample: its neighbour in a shuffled order; the last before the first, the first before the last.
  const before = Object.fromEntries(mix.map((f, k) => [f, f ? mix[k - 1] ?? 0 : frames - 1])), order = [...picked].reverse(), last = frames - 1, hold = Math.ceil(last / 2);
  const run = (o) => shoot(a._[1], pageOpts(a), { fps, mode: a.capture || 'page', ...o }), upTo = (f) => Array.from({ length: f + 1 }, (_, i) => i);

  const play = await run({ order: upTo(last), keep: picked });
  const other = (o, drawn) => run(o).catch((e) => {
    if (!e.byPage) throw e;
    process.exitCode = 1;
    throw new Error(`FAIL the clip renders in play order but not in the order ${drawn.slice(0, 12).join(' ')}: ${e.message}`);
  });
  const apart = (a, b) => picked.map((frame) => ({ frame, pair: [a.shots.get(frame), b.shots.get(frame)], ...compare(a.shots.get(frame), b.shots.get(frame), tol) })).filter((d) => d.max > tol);
  const back = await other({ order, hold }, order), unlike = apart(play, back).length > 0, same = (r) => picked.every((f) => r.shots.get(f).equals(r.shots.get(0)));
  let differ = unlike ? apart(await run({ order: upTo(last), keep: picked, hold }), back) : [], noise = 0;
  const covered = unlike && !differ.length && same(back);
  if (unlike && !differ.length) differ = apart(play, await other({ order: picked, before }, picked.flatMap((f) => [before[f], f])));
  if (differ.length) {
    const again = await run({ order: upTo(last), keep: picked }), repeat = (f) => compare(play.shots.get(f), again.shots.get(f)).max;
    for (const d of differ) d.repeat = repeat(d.frame);
    noise = Math.max(...picked.map(repeat));
  }
  const out = differ.length && a.out ? String(a.out) : null;
  if (out) {
    mkdirSync(out, { recursive: true });
    for (const d of differ) for (const [name, png] of [['play', d.pair[0]], ['mixed', d.pair[1]], ['diff', encodePng(d.image)]]) writeFileSync(join(out, `frame-${String(d.frame).padStart(5, '0')}-${name}.png`), png);
  }
  const still = same(play);
  const r = { url: play.url, frames, fps, seed, tol, samples: picked, order, differ: differ.map(({ image, pair, ...d }) => d), ...judge(differ, { noise, still }), covered, problems: play.problems, out };
  print(r, a.json, formatPurity);
  process.exitCode = { ok: 0, still: 2 }[r.verdict] ?? 1;
}
