// tw explain: does an interactive explainer show the numbers its model computes, and do its
// callouts stay within budget, apart and on screen, at every step and variant?
// harvestwright: viz-sim-single-source https://github.com/Aaryan1524/Visualize tier - 2026-12-05
// Idea (MIT source, written fresh): one pure model function feeds the animation, the readouts and
// the challenge answers; a headless pass seeks every step and compares the DOM to the model.
//
// Page contract (see skills/threewright-docs/references/explainers.md):
//   window.__explain = { steps: N, seek(k), model() -> { key: number }, variants?: [...], setVariant?(v) }
//   <span data-readout="key">12.5 ms</span>   one per number shown to the reader
//   <div data-callout>...</div>               every label or callout chip
import { digestLogs, openPage } from './page.mjs';

// First number in a readout's text: "1,024 items" -> 1024, "-3.50 m/s" -> -3.5. Null when none.
export function parseReadout(text) {
  const m = /-?\d[\d,]*(?:\.\d+)?|-?\.\d+/.exec(String(text ?? '').replace(/−/g, '-'));
  if (!m) return null;
  const s = m[0].replace(/,/g, '');
  const dot = s.indexOf('.');
  return { value: Number(s), decimals: dot < 0 ? 0 : s.length - dot - 1 };
}

// A readout matches when the model value rounds to what is shown (half a unit of the last digit),
// plus an optional relative tolerance for pages that show approximations on purpose.
export function compareReadouts(model, readouts, { rel = 0 } = {}) {
  const out = [];
  for (const r of readouts) {
    const p = parseReadout(r.text);
    const want = model ? model[r.key] : undefined;
    if (typeof want !== 'number' || !Number.isFinite(want)) { out.push({ key: r.key, shown: r.text, problem: 'no-model', model: want ?? null }); continue; }
    if (!p) { out.push({ key: r.key, shown: r.text, problem: 'no-number', model: want }); continue; }
    const slack = 0.5 * 10 ** -p.decimals + rel * Math.abs(want) + 1e-9;
    if (Math.abs(p.value - want) > slack) out.push({ key: r.key, shown: r.text, problem: 'drift', model: want, diff: p.value - want });
  }
  return out;
}

const overlapArea = (a, b, pad) => {
  const w = Math.min(a.x + a.w, b.x + b.w) + pad - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) + pad - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
};

// Callout budget for one step: at most `max` visible, no two boxes overlapping (pad px apart),
// each fully inside the viewport.
export function checkCallouts(boxes, { width, height }, { max = 2, pad = 0 } = {}) {
  const problems = [];
  if (boxes.length > max) problems.push({ problem: 'over-budget', count: boxes.length, max });
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.x < 0 || b.y < 0 || b.x + b.w > width || b.y + b.h > height) problems.push({ problem: 'off-screen', id: b.id, box: [b.x, b.y, b.w, b.h].map(Math.round) });
    for (let j = i + 1; j < boxes.length; j++) {
      const area = overlapArea(b, boxes[j], pad);
      if (area > 0) problems.push({ problem: 'overlap', ids: [b.id, boxes[j].id], area: Math.round(area) });
    }
  }
  return problems;
}

// Deterministic fix-up a page can mirror: push overlapping boxes apart along the axis of least
// penetration, then clamp into the viewport. Returns new boxes; inputs are not changed.
export function relaxCallouts(boxes, { width, height }, { pad = 4, iterations = 40 } = {}) {
  const bs = boxes.map((b) => ({ ...b }));
  const clamp = (b) => {
    b.x = Math.min(Math.max(b.x, 0), Math.max(0, width - b.w));
    b.y = Math.min(Math.max(b.y, 0), Math.max(0, height - b.h));
  };
  bs.forEach(clamp);
  for (let it = 0; it < iterations; it++) {
    let moved = false;
    for (let i = 0; i < bs.length; i++) for (let j = i + 1; j < bs.length; j++) {
      const a = bs[i], b = bs[j];
      const ox = Math.min(a.x + a.w, b.x + b.w) + pad - Math.max(a.x, b.x);
      const oy = Math.min(a.y + a.h, b.y + b.h) + pad - Math.max(a.y, b.y);
      if (ox <= 0 || oy <= 0) continue;
      moved = true;
      if (ox < oy) {
        const s = (a.x + a.w / 2 <= b.x + b.w / 2 ? 1 : -1) * ox / 2;
        a.x -= s; b.x += s;
      } else {
        const s = (a.y + a.h / 2 <= b.y + b.h / 2 ? 1 : -1) * oy / 2;
        a.y -= s; b.y += s;
      }
      clamp(a); clamp(b);
    }
    if (!moved) break;
  }
  return bs;
}

// Runs in the page: one snapshot of model, readouts and visible callouts.
const SNAPSHOT = `(() => {
  const ex = window.__explain;
  const model = typeof ex.model === 'function' ? ex.model() : null;
  const readouts = [...document.querySelectorAll('[data-readout]')]
    .filter((e) => e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden')
    .map((e) => ({ key: e.dataset.readout, text: e.textContent.trim() }));
  const callouts = [...document.querySelectorAll('[data-callout]')].filter((e) => {
    const cs = getComputedStyle(e);
    return e.getClientRects().length && cs.visibility !== 'hidden' && Number(cs.opacity) > 0.05;
  }).map((e, i) => { const r = e.getBoundingClientRect(); return { id: e.dataset.callout || e.id || String(i), x: r.x, y: r.y, w: r.width, h: r.height }; });
  return JSON.stringify({ model, readouts, callouts });
})()`;

export async function cmdExplain(a, print, pageOpts) {
  const target = a._[1];
  if (!target) throw new Error('usage: tw explain <page> [--max-callouts 2] [--pad 0] [--rel 0] [--json]');
  const max = Number(a['max-callouts'] ?? 2), pad = Number(a.pad ?? 0), rel = Number(a.rel ?? 0);
  const ctx = await openPage(target, pageOpts(a));
  const report = { page: target, steps: 0, variants: [], checked: 0, readouts: 0, problems: [] };
  try {
    await ctx.settle();
    const meta = JSON.parse(await ctx.page.eval(`JSON.stringify(window.__explain ? { steps: window.__explain.steps, variants: window.__explain.variants || null } : null)`));
    if (!meta) throw new Error('page has no window.__explain (see skills/threewright-docs/references/explainers.md)');
    report.steps = Number(meta.steps) || 1;
    report.variants = meta.variants && meta.variants.length ? meta.variants : [null];
    for (const v of report.variants) {
      if (v !== null) await ctx.page.eval(`Promise.resolve(window.__explain.setVariant(${JSON.stringify(v)})).then(() => true)`, { timeoutMs: 10000 });
      for (let k = 0; k < report.steps; k++) {
        await ctx.page.eval(`Promise.resolve(window.__explain.seek(${k})).then(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => r(true)))))`, { timeoutMs: 10000 });
        const snap = JSON.parse(await ctx.page.eval(SNAPSHOT));
        report.checked++;
        report.readouts += snap.readouts.length;
        const where = { step: k, ...(v !== null ? { variant: v } : {}) };
        for (const p of compareReadouts(snap.model, snap.readouts, { rel })) report.problems.push({ ...where, ...p });
        for (const p of checkCallouts(snap.callouts, ctx, { max, pad })) report.problems.push({ ...where, ...p });
      }
    }
    const logs = digestLogs(ctx.logs);
    if (logs.exceptions && logs.exceptions.length) for (const e of logs.exceptions) report.problems.push({ problem: 'exception', text: e.split('\n')[0] });
  } finally { await ctx.close(); }
  report.result = report.problems.length ? 'FAIL' : 'OK';
  if (a.json) print(JSON.stringify(report, null, 2));
  else {
    print(`explain: ${report.checked} snapshots (${report.steps} steps x ${report.variants.length} variants), ${report.readouts} readouts`);
    for (const p of report.problems) {
      const at = `step ${p.step ?? '-'}${p.variant ? ' ' + p.variant : ''}`;
      if (p.problem === 'drift') print(`  ${at}: readout ${p.key} shows "${p.shown}", model ${p.model}`);
      else if (p.problem === 'no-model') print(`  ${at}: readout ${p.key} has no number in model()`);
      else if (p.problem === 'no-number') print(`  ${at}: readout ${p.key} "${p.shown}" has no number`);
      else if (p.problem === 'over-budget') print(`  ${at}: ${p.count} callouts visible, budget ${p.max}`);
      else if (p.problem === 'overlap') print(`  ${at}: callouts ${p.ids.join(' and ')} overlap (${p.area} px2)`);
      else if (p.problem === 'off-screen') print(`  ${at}: callout ${p.id} leaves the viewport ${JSON.stringify(p.box)}`);
      else print(`  ${p.problem}: ${p.text}`);
    }
    print(`result: ${report.result}`);
  }
  if (report.problems.length) process.exitCode = 1;
  return report;
}
