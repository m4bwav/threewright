// tw palette: colour lock check. Structure stays neutral (greys and near-greys); saturated colour is kept for
// the focus part and the forces (flow, heat, current), so the eye goes to them. Counts the saturated hue
// families in a render and fails when there are more than the accent budget, or when saturated pixels cover
// more of the frame than --max-share (structure painted in colour).
// harvestwright: viz-colour-lock https://github.com/Aaryan1524/Visualize tier - 2026-12-05
// Idea from Aaryan1524/Visualize (MIT): four monochrome structure tokens, saturated accents only for focus
// and invisible forces. The counting below is threewright's own (OKLCh chroma, 5-degree hue bins).

import { readFileSync } from 'node:fs';
import { decodePng } from './png.mjs';
import { rgbToOklab } from './look.mjs';

const BIN = 5, NB = 360 / BIN;

/** Hue families of the saturated pixels of a decoded PNG ({width, height, data RGBA}). */
export function paletteFamilies(img, { chroma = 0.08, minShare = 0.003, merge = 30, maxSide = 320 } = {}) {
  const step = Math.max(1, Math.ceil(Math.max(img.width, img.height) / maxSide));
  const bins = new Array(NB).fill(0), sums = Array.from({ length: NB }, () => [0, 0, 0]);
  let n = 0, sat = 0;
  for (let y = 0; y < img.height; y += step) for (let x = 0; x < img.width; x += step) {
    const i = (y * img.width + x) * 4;
    if (img.data[i + 3] < 128) continue;
    n++;
    const r = img.data[i], g = img.data[i + 1], b = img.data[i + 2];
    const [, A, B] = rgbToOklab(r / 255, g / 255, b / 255);
    if (Math.hypot(A, B) < chroma) continue;
    sat++;
    const k = Math.floor((((Math.atan2(B, A) * 180 / Math.PI) + 360) % 360) / BIN) % NB;
    bins[k]++; sums[k][0] += r; sums[k][1] += g; sums[k][2] += b;
  }
  if (!n) throw new Error('the image has no opaque pixels');
  // Smooth over 10 degrees each side: narrow enough that a faint accent beside a strong one (amber next to
  // orange) keeps its own peak, wide enough that a colour lying across a bin edge has one peak, not two.
  const at = (k) => bins[(k + NB) % NB];
  const sm = bins.map((v, k) => at(k - 2) + 2 * at(k - 1) + 3 * v + 2 * at(k + 1) + at(k + 2));
  // peaks: local maxima of the smoothed histogram holding at least minShare of the frame
  let peaks = [];
  for (let k = 0; k < NB; k++) {
    const l = sm[(k + NB - 1) % NB], r = sm[(k + 1) % NB];
    if (sm[k] > 0 && sm[k] >= l && sm[k] > r) peaks.push(k);
  }
  // Distances run between the mean hues of the peaks, not their bins, so `merge` does not depend on bin edges.
  const meanHue = (k) => {
    let sum = 0, w = 0;
    for (let d = -2; d <= 2; d++) { sum += d * at(k + d); w += at(k + d); }
    return ((k + 0.5 + sum / w) * BIN + 360) % 360;
  };
  const dist = (p, q) => { const d = Math.abs(p - q) % 360; return Math.min(d, 360 - d); };
  // each bin joins its nearest peak; peaks closer than `merge` degrees fold into the stronger one
  peaks.sort((p, q) => sm[q] - sm[p]);
  const kept = [];
  for (const p of peaks) if (!kept.some((q) => dist(meanHue(p), meanHue(q)) < merge)) kept.push(p);
  const fam = kept.map((p) => ({ hue: meanHue(p), count: 0, rgb: [0, 0, 0] }));
  for (let k = 0; k < NB; k++) {
    if (!bins[k] || !fam.length) continue;
    const h = (k + 0.5) * BIN;
    const f = fam.reduce((best, q) => (dist(h, q.hue) < dist(h, best.hue) ? q : best));
    f.count += bins[k]; for (let c = 0; c < 3; c++) f.rgb[c] += sums[k][c];
  }
  const hex = (f) => '#' + f.rgb.map((v) => Math.round(v / f.count).toString(16).padStart(2, '0')).join('');
  const families = fam.filter((f) => f.count / n >= minShare)
    .map((f) => ({ hue: +f.hue.toFixed(1), share: +(f.count / n).toFixed(4), hex: hex(f) }))
    .sort((p, q) => q.share - p.share);
  return { pixels: n, saturatedShare: +(sat / n).toFixed(4), families };
}

/** Verdict for one image against the accent budget. */
export function colourLock(img, { accents = 2, maxShare = 0.25, ...opts } = {}) {
  const r = paletteFamilies(img, opts);
  const problems = [];
  if (r.families.length > accents) problems.push({ problem: 'too-many-accents', count: r.families.length, max: accents });
  if (r.saturatedShare > maxShare) problems.push({ problem: 'saturated-structure', share: r.saturatedShare, max: maxShare });
  return { ...r, accents, maxShare, problems, result: problems.length ? 'FAIL' : 'OK' };
}

export async function cmdPalette(a, print, shoot) {
  const target = a._[1];
  if (!target) throw new Error('usage: tw palette <page|shot.png> [--accents 2] [--max-share 0.25] [--chroma 0.08] [--min-share 0.003] [--json]');
  const png = /\.png$/i.test(target) ? readFileSync(target) : await shoot(target);
  const report = { file: target, ...colourLock(decodePng(png), {
    accents: Number(a.accents ?? 2), maxShare: Number(a['max-share'] ?? 0.25),
    chroma: Number(a.chroma ?? 0.08), minShare: Number(a['min-share'] ?? 0.003),
  }) };
  if (a.json) print(JSON.stringify(report, null, 2));
  else {
    print(`palette: ${report.families.length} saturated hue families (budget ${report.accents}), saturated ${(report.saturatedShare * 100).toFixed(1)}% of the frame (max ${(report.maxShare * 100).toFixed(0)}%)`);
    for (const f of report.families) print(`  ${f.hex} hue ${f.hue} share ${(f.share * 100).toFixed(1)}%`);
    for (const p of report.problems) print(p.problem === 'too-many-accents'
      ? `  ${p.count} accent families, budget ${p.max}: keep structure grey, colour only the focus part and the forces`
      : `  saturated pixels cover ${(p.share * 100).toFixed(1)}% (max ${(p.max * 100).toFixed(0)}%): structure is painted in colour`);
    print(`result: ${report.result}`);
  }
  if (report.problems.length) process.exitCode = 1;
  return report;
}
