// tw loopseam: does a rendered loop close? Reads a folder of PNG frames (tw video --frames-dir)
// and compares the wrap step (last frame back to the first) with the ordinary frame steps.
// harvestwright: lumenshaders https://github.com/Leonxlnx/lumenshaders tier A 2026-12-04 (perfect-loop idea, check written fresh)
//
// Step size = mean absolute luma change per pixel (0 to 1) between two frames. ratio = wrap step /
// median step. A loop that closes has ratio near 1. Above --max (default 2) the loop jumps at the
// wrap (the time or noise path does not return to its start). Below --min (default 0.25) the last
// frame repeats the first, so playback holds one frame at the wrap (the classic off-by-one: the
// loop should end one step short of a full period). Median step under --still (default 0.0005)
// means the clip barely moves and the check says so instead of judging.

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from './png.mjs';

const lumaPlane = ({ width, height, data }) => {
  const out = new Float32Array(width * height);
  for (let i = 0, p = 0; p < out.length; p++, i += 4) out[p] = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  return out;
};

export function stepSize(a, b) {
  if (a.length !== b.length) throw new Error('frames differ in size');
  let s = 0;
  for (let i = 0; i < a.length; i++) s += Math.abs(a[i] - b[i]);
  return s / a.length;
}

const med = (xs) => { const v = [...xs].sort((x, y) => x - y), m = v.length >> 1; return v.length % 2 ? v[m] : (v[m - 1] + v[m]) / 2; };

// planes: array of luma planes in play order. Returns the numbers and a verdict.
export function loopSeam(planes, { max = 2, min = 0.25, still = 0.0005 } = {}) {
  if (planes.length < 3) throw new Error('need at least 3 frames');
  const steps = [];
  for (let i = 1; i < planes.length; i++) steps.push(stepSize(planes[i - 1], planes[i]));
  const wrap = stepSize(planes[planes.length - 1], planes[0]);
  const median = med(steps);
  const r = (x) => Math.round(x * 1e5) / 1e5;
  if (median < still) return { frames: planes.length, median: r(median), wrap: r(wrap), ratio: null, verdict: 'static' };
  const ratio = wrap / median;
  const worst = steps.reduce((w, s, i) => (s > w.s ? { s, i: i + 1 } : w), { s: -1, i: 0 });
  const verdict = ratio > max ? 'jump' : ratio < min ? 'duplicate' : 'ok';
  return { frames: planes.length, median: r(median), wrap: r(wrap), ratio: Math.round(ratio * 100) / 100, maxStep: r(worst.s), maxStepAt: worst.i, verdict };
}

const NOTE = {
  ok: 'the wrap step looks like any other step: the loop closes',
  jump: 'the wrap step is much larger than a normal step: the loop does not return to its start',
  duplicate: 'the last frame repeats the first: playback holds a frame at the wrap; end one step short of the period',
  static: 'the frames barely change: nothing to judge',
};

export function formatSeam(x) {
  return `loopseam ${x.frames} frames: median step ${x.median}, wrap step ${x.wrap}` + (x.ratio == null ? '' : `, ratio ${x.ratio} (largest step ${x.maxStep} at frame ${x.maxStepAt})`) + `\n${x.verdict.toUpperCase()}: ${NOTE[x.verdict]}`;
}

export function cmdLoopSeam(a, print) {
  const dir = a._[1];
  if (!dir) throw new Error('usage: tw loopseam <frames-dir> [--max 2] [--min 0.25] [--still 0.0005] [--json]');
  const files = readdirSync(dir).filter((f) => /\.png$/i.test(f)).sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
  const planes = files.map((f) => lumaPlane(decodePng(readFileSync(join(dir, f)))));
  const opt = {};
  for (const k of ['max', 'min', 'still']) if (a[k] != null) opt[k] = Number(a[k]);
  const x = loopSeam(planes, opt);
  print(a.json ? JSON.stringify(x) : formatSeam(x));
  if (x.verdict === 'jump' || x.verdict === 'duplicate') process.exitCode = 1;
  return x;
}
