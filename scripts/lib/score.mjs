// tw score: tier a game's visual scorecard. Ten categories scored 0-3 from active-play shots,
// automatic failures that override the scores, and the advisory look numbers from
// `tw shot --metrics` (or `tw check --metrics --json`) as evidence against scores above 2.
// harvestwright: mm-visual-scorecard-anchors https://github.com/majidmanzarpour/threejs-game-skills (MIT, majidmanzarpour) - 2026-11-28
// Rubric, thresholds and failure list from that MIT skill's visual scorecard, written fresh
// from notes; no code or anchor images from the source.
import { readFileSync } from 'node:fs';
import { LOOK_LIMITS } from './png.mjs';

export const CATEGORIES = ['art-direction', 'hero', 'obstacles', 'interactables', 'world', 'materials', 'lighting', 'vfx', 'ui', 'performance'];
export const FAILURES = {
  'placeholder-hero': 'the hero is a placeholder shape with glow on it',
  'debug-hud': 'the HUD is debug cards or raw text panels',
  'fog-for-geometry': 'fog or bloom stands in for missing geometry',
  'ui-over-play': 'UI covers the play path',
  'no-real-input': 'nobody played it with real input',
  'no-active-play-shot': 'no screenshot of active play (title or showroom shots only)',
  'no-renderer-numbers': 'graphics work without renderer numbers (draw calls, frame time)',
};
export const TIERS = ['below-premium', 'premium', 'showcase'];
const PREMIUM_MEAN = 2.3, SHOWCASE_MEAN = 2.7, SHOWCASE_THREES = 6;

// Look numbers that argue against a score above 2, and the categories they speak to.
const CONTRADICTIONS = [
  { test: (l) => l.entropy < LOOK_LIMITS.entropy, why: (l) => `colour entropy ${l.entropy} < ${LOOK_LIMITS.entropy}`, cats: ['world', 'materials'] },
  { test: (l) => l.dominant > LOOK_LIMITS.dominant, why: (l) => `dominant colour share ${l.dominant} > ${LOOK_LIMITS.dominant}`, cats: ['world', 'materials'] },
  { test: (l) => l.edges < LOOK_LIMITS.edges, why: (l) => `edge density ${l.edges} < ${LOOK_LIMITS.edges}`, cats: ['world', 'hero'] },
  { test: (l) => l.contrast < LOOK_LIMITS.contrast, why: (l) => `contrast ${l.contrast} < ${LOOK_LIMITS.contrast}`, cats: ['lighting'] },
];

// The look block may be the object itself, or sit under .look in a tw shot / tw check JSON result.
export function findLook(j) {
  if (!j || typeof j !== 'object') return null;
  if (typeof j.entropy === 'number') return j;
  if (j.look) return findLook(j.look);
  for (const v of Object.values(j)) if (v && typeof v === 'object') { const l = findLook(v); if (l) return l; }
  return null;
}

export function scoreCard(card, look = null) {
  const errors = [];
  const cats = card.categories || {};
  for (const k of Object.keys(cats)) if (!CATEGORIES.includes(k)) errors.push(`unknown category "${k}" (use: ${CATEGORIES.join(', ')})`);
  for (const k of CATEGORIES) {
    const v = cats[k];
    if (typeof v !== 'number' || v < 0 || v > 3) errors.push(`category "${k}" needs a score from 0 to 3`);
  }
  const failures = Array.isArray(card.failures) ? card.failures : Object.keys(card.failures || {}).filter((k) => card.failures[k]);
  for (const f of failures) if (!FAILURES[f]) errors.push(`unknown failure "${f}" (use: ${Object.keys(FAILURES).join(', ')})`);
  if (errors.length) return { errors };

  const scores = CATEGORIES.map((k) => cats[k]);
  const mean = Math.round(scores.reduce((s, v) => s + v, 0) / scores.length * 1000) / 1000;
  const threes = scores.filter((v) => v >= 3).length;
  const below2 = CATEGORIES.filter((k) => cats[k] < 2);
  const perfEvidence = !!card.performanceBeforeAfter;

  const premium = !failures.length && !below2.length && mean >= PREMIUM_MEAN;
  const showcase = premium && threes >= SHOWCASE_THREES && mean >= SHOWCASE_MEAN && perfEvidence;
  const tier = showcase ? 'showcase' : premium ? 'premium' : 'below-premium';

  // What stands between this card and the next tier.
  const blocking = [];
  if (tier === 'below-premium') {
    for (const f of failures) blocking.push(`automatic failure: ${f} (${FAILURES[f]})`);
    for (const k of below2) blocking.push(`${k} ${cats[k]} < 2`);
    if (mean < PREMIUM_MEAN) blocking.push(`mean ${mean} < ${PREMIUM_MEAN}`);
  } else if (tier === 'premium') {
    if (threes < SHOWCASE_THREES) blocking.push(`${threes} categories at 3, showcase needs ${SHOWCASE_THREES}: raise ${SHOWCASE_THREES - threes} of ${CATEGORIES.filter((k) => cats[k] < 3).join(', ')}`);
    if (mean < SHOWCASE_MEAN) blocking.push(`mean ${mean} < ${SHOWCASE_MEAN}`);
    if (!perfEvidence) blocking.push('no before/after performance evidence (performanceBeforeAfter: true)');
  }

  const contradicted = [];
  if (look) for (const c of CONTRADICTIONS) if (c.test(look)) for (const k of c.cats) if (cats[k] > 2) contradicted.push({ category: k, score: cats[k], evidence: c.why(look) });

  return { tier, mean, threes, failures, blocking, contradicted, look: look ? { entropy: look.entropy, dominant: look.dominant, edges: look.edges, contrast: look.contrast } : null };
}

export function formatScore(r) {
  const L = [`tier: ${r.tier} · mean ${r.mean} · ${r.threes} at 3`];
  for (const b of r.blocking) L.push(`blocks next tier: ${b}`);
  for (const c of r.contradicted) L.push(`CHECK ${c.category} ${c.score} is contradicted by ${c.evidence} (advisory)`);
  if (!r.look) L.push('no look numbers: add "look" to the card or pass --look with tw shot --metrics --json output');
  return L.join('\n');
}

export async function cmdScore(a, print) {
  const file = a._[1];
  if (!file) { console.error('usage: tw score <scores.json> [--look shot.json] [--min premium|showcase] [--json]'); process.exitCode = 2; return; }
  if (a.min && !TIERS.includes(a.min)) { console.error(`--min must be premium or showcase`); process.exitCode = 2; return; }
  let card, look = null;
  try {
    card = JSON.parse(readFileSync(file, 'utf8'));
    look = a.look ? findLook(JSON.parse(readFileSync(a.look, 'utf8'))) : findLook(card.look);
  } catch (e) { console.error(`cannot read: ${e.message}`); process.exitCode = 2; return; }
  const r = scoreCard(card, look);
  if (r.errors) { console.error(r.errors.join('\n')); process.exitCode = 2; return; }
  print(r, a.json, formatScore);
  if (a.min && TIERS.indexOf(r.tier) < TIERS.indexOf(a.min)) process.exitCode = 1;
}
