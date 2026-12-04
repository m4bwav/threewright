// tw pops: single-frame pops in a rendered clip. Reads a folder of PNG frames (tw video --frames-dir)
// and flags any frame that differs from both neighbours while the neighbours agree with each other.
// harvestwright: shanshui https://github.com/Leonxlnx/shanshui tier A 2026-12-04 (frame-forensics idea, check written fresh)
//
// Step = mean absolute luma change per pixel (0 to 1), as in tw loopseam. For frame i, in = step(i-1, i),
// out = step(i, i+1), across = step(i-1, i+1). A pop is min(in, out) > --ratio (default 2) * across +
// --floor (default 0.004). A cut does not trip it (the frame after a cut matches the next one) and steady
// motion does not either (across is about twice a single step). What it catches: one frame where a
// texture was not ready, a shader recompiled, a state flipped for a frame, or a frame from the wrong
// time, even when the frame's average brightness is normal, which a luma flicker check cannot see.
// --skip a-b,c-d leaves frame ranges out (planned flashes or strobe effects).

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodePng } from './png.mjs';
import { stepSize } from './loopseam.mjs';

const lumaPlane = ({ width, height, data }) => {
  const out = new Float32Array(width * height);
  for (let i = 0, p = 0; p < out.length; p++, i += 4) out[p] = (0.2126 * data[i] + 0.7152 * data[i + 1] + 0.0722 * data[i + 2]) / 255;
  return out;
};

const parseSkip = (s) => (s ? String(s).split(',').map((r) => { const [a, b] = r.split('-').map(Number); return [a, Number.isFinite(b) ? b : a]; }) : []);

// planes: luma planes in play order. Returns every pop with its numbers.
export function framePops(planes, { ratio = 2, floor = 0.004, skip = [] } = {}) {
  if (planes.length < 3) throw new Error('need at least 3 frames');
  const r = (x) => Math.round(x * 1e5) / 1e5;
  const steps = [];
  for (let i = 1; i < planes.length; i++) steps.push(stepSize(planes[i - 1], planes[i]));
  const pops = [];
  for (let i = 1; i < planes.length - 1; i++) {
    if (skip.some(([a, b]) => i >= a && i <= b)) continue;
    const spike = Math.min(steps[i - 1], steps[i]);
    if (spike <= floor) continue;
    const across = stepSize(planes[i - 1], planes[i + 1]);
    if (spike > ratio * across + floor) pops.push({ frame: i, spike: r(spike), across: r(across), score: Math.round((spike / Math.max(across, 1e-6)) * 10) / 10 });
  }
  const sorted = [...steps].sort((x, y) => x - y);
  return { frames: planes.length, median: r(sorted[sorted.length >> 1]), pops, verdict: pops.length ? 'pop' : 'ok' };
}

export function formatPops(x) {
  const head = `pops ${x.frames} frames: median step ${x.median}, ${x.pops.length} pop${x.pops.length === 1 ? '' : 's'}`;
  const rows = x.pops.map((p) => `  frame ${p.frame}: step ${p.spike} in and out, neighbours ${p.across} apart (x${p.score})`);
  const tail = x.pops.length ? 'POP: a frame unlike both neighbours; open it and fix what flipped for one frame' : 'OK: no single-frame pops';
  return [head, ...rows, tail].join('\n');
}

export function cmdPops(a, print) {
  const dir = a._[1];
  if (!dir) throw new Error('usage: tw pops <frames-dir> [--ratio 2] [--floor 0.004] [--skip a-b,c-d] [--json]');
  const files = readdirSync(dir).filter((f) => /\.png$/i.test(f)).sort((x, y) => x.localeCompare(y, undefined, { numeric: true }));
  const planes = files.map((f) => lumaPlane(decodePng(readFileSync(join(dir, f)))));
  const opt = { skip: parseSkip(a.skip) };
  for (const k of ['ratio', 'floor']) if (a[k] != null) opt[k] = Number(a[k]);
  const x = framePops(planes, opt);
  print(a.json ? JSON.stringify(x) : formatPops(x));
  if (x.pops.length) process.exitCode = 1;
  return x;
}
