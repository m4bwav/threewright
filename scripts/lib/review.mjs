// tw review: two fresh-context verifiers with disjoint inputs, and a gate on what they return.
// harvestwright: viz-split-verifiers https://github.com/Aaryan1524/Visualize tier A 2026-12-05
//
// A builder that looks at its own screenshots grades what it meant to draw. So the review is
// split between two read-only agents that never saw the build:
//   concept   gets the code and config plus two shots (light, mid). It must first write 3 to 5
//             real-world facts the scene cannot break (how the thing is built, moves, connects),
//             then try to falsify the scene against them.
//   visual    gets only the four shots (light, dark, mid, final): no code, no file names of code,
//             no subject notes from the builder. It grades silhouette, proportion, grounding and
//             contact, label clearance and contrast in both themes.
// Each returns { pass, blockers[], nits[] } (concept also facts[]). Blockers send the work back:
// fix, re-shoot, re-review, at most 2 rounds. Nits are logged and never block.
//
//   brief  <shots-dir> --code a.js,b.json [--subject "..."] [--out dir] [--round 1]
//          writes concept.md, visual.md and review.json (inputs with sha256, empty verdicts)
//   check  <review.json>   validates the verdicts and that no shot changed since the brief;
//          prints result: OK | FIX (round n of 2) | STOP (max rounds) | INVALID, exits 1 unless OK
// Methods only from the source (MIT), written fresh.

import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';

export const VIEWS = ['light', 'dark', 'mid', 'final'];
export const CONCEPT_VIEWS = ['light', 'mid'];
export const MAX_ROUNDS = 2;

export const sha256 = (file) => createHash('sha256').update(readFileSync(file)).digest('hex');

// Pick one image per view: the file whose base name contains the view word (first match by name).
export function findShots(dir) {
  const files = readdirSync(dir).filter((f) => /\.(png|jpe?g|webp)$/i.test(f)).sort();
  const shots = {}, missing = [];
  for (const v of VIEWS) {
    const hit = files.find((f) => new RegExp(`(^|[^a-z])${v}([^a-z]|$)`, 'i').test(f.replace(/\.[^.]+$/, '')));
    if (hit) shots[v] = resolve(dir, hit); else missing.push(v);
  }
  return { shots, missing };
}

export function conceptPrompt({ subject, code, shots }) {
  return [
    '# Concept and physics review (read-only, fresh context)',
    '',
    'You did not build this scene. Open only the files listed. Do not edit anything.',
    subject ? `Subject: ${subject}` : 'Subject: infer it from the code.',
    '',
    'Code and config:', ...code.map((f) => `- ${f}`),
    'Screenshots:', ...CONCEPT_VIEWS.map((v) => `- ${v}: ${shots[v]}`),
    '',
    'Step 1, before reading closely: write 3 to 5 non-negotiable real-world facts about the subject',
    '(how its parts are arranged, connect, move, scale). Facts about the real thing, not about this code.',
    'Step 2: try to falsify the scene against each fact, in the code and in the shots. Invented or',
    'stylized geometry where the real part has a known layout is a blocker. Wrong numbers, units,',
    'motion direction or labels are blockers. Taste is a nit.',
    '',
    'Reply with JSON only:',
    '{"pass": true|false, "facts": ["..."], "blockers": [{"issue": "...", "where": "file:line or view", "fix": "..."}], "nits": ["..."]}',
    'pass is true only when blockers is empty.',
  ].join('\n');
}

export function visualPrompt({ shots }) {
  return [
    '# Visual review (read-only, fresh context, images only)',
    '',
    'You did not build this scene and you get no code. Open only these four images:',
    ...VIEWS.map((v) => `- ${v}: ${shots[v]}`),
    '',
    'Grade what is on screen: readable silhouette, believable proportions, parts grounded and',
    'touching where they should (nothing floating or sunk), labels and callouts clear of the subject',
    'and of each other, contrast and legibility in both the light and dark shots, and the final shot',
    'reading as a finished state. Anything a viewer would misread is a blocker; polish is a nit.',
    '',
    'Reply with JSON only:',
    '{"pass": true|false, "blockers": [{"issue": "...", "where": "view and area", "fix": "..."}], "nits": ["..."]}',
    'pass is true only when blockers is empty.',
  ].join('\n');
}

export function makeBrief({ shotsDir, code, subject, round = 1 }) {
  const { shots, missing } = findShots(shotsDir);
  if (missing.length) throw new Error(`missing shot(s) for view: ${missing.join(', ')} (name files with light, dark, mid, final)`);
  if (!code.length) throw new Error('--code needs at least one file (model, config)');
  for (const f of code) if (!existsSync(f)) throw new Error(`code file not found: ${f}`);
  const codeAbs = code.map((f) => resolve(f));
  const concept = conceptPrompt({ subject, code: codeAbs, shots });
  const visual = visualPrompt({ shots });
  // Disjointness: the visual brief must not name any code file or the subject text.
  const leaks = codeAbs.filter((f) => visual.includes(f) || visual.includes(basename(f)));
  if (subject && visual.includes(subject)) leaks.push('subject');
  if (leaks.length) throw new Error('visual brief leaks: ' + leaks.join(', '));
  const review = {
    schema: 'tw-review/1', round, max_rounds: MAX_ROUNDS,
    inputs: {
      code: codeAbs.map((f) => ({ file: f, sha256: sha256(f) })),
      shots: Object.fromEntries(VIEWS.map((v) => [v, { file: shots[v], sha256: sha256(shots[v]) }])),
    },
    concept: null, visual: null,
  };
  return { concept, visual, review };
}

// Returns { status, problems[], blockers, nits }. status: OK | FIX | STOP | INVALID.
export function checkReview(review, { baseDir = '.' } = {}) {
  const problems = [];
  if (!review || review.schema !== 'tw-review/1') problems.push('schema is not tw-review/1');
  const round = Number(review && review.round);
  if (!Number.isInteger(round) || round < 1 || round > MAX_ROUNDS) problems.push(`round must be an integer from 1 to ${MAX_ROUNDS}`);
  const inputs = (review && review.inputs) || {};
  for (const v of VIEWS) if (!inputs.shots || !inputs.shots[v]) problems.push(`inputs.shots.${v} missing`);
  for (const [kind, list] of [['shot', Object.values(inputs.shots || {})], ['code', inputs.code || []]]) {
    for (const it of list) {
      const f = resolve(baseDir, it.file || '');
      if (!existsSync(f)) problems.push(`${kind} gone: ${it.file}`);
      else if (sha256(f) !== it.sha256) problems.push(`${kind} changed since the brief: ${it.file} (re-shoot means a new brief and a new review)`);
    }
  }
  let blockers = 0, nits = 0;
  for (const name of ['concept', 'visual']) {
    const v = review && review[name];
    if (!v || typeof v !== 'object') { problems.push(`${name} verdict missing`); continue; }
    if (typeof v.pass !== 'boolean') problems.push(`${name}.pass must be true or false`);
    if (!Array.isArray(v.blockers)) problems.push(`${name}.blockers must be a list`);
    if (!Array.isArray(v.nits)) problems.push(`${name}.nits must be a list`);
    if (Array.isArray(v.blockers)) v.blockers.forEach((x, i) => {
      const ok = (typeof x === 'string' && x.trim()) || (x && typeof x === 'object' && !Array.isArray(x)
        && typeof x.issue === 'string' && x.issue.trim()
        && ['where', 'fix'].every((k) => x[k] === undefined || typeof x[k] === 'string'));
      if (!ok) problems.push(`${name}.blockers[${i}] must be a string or {issue, where, fix} with string fields`);
    });
    if (Array.isArray(v.nits)) v.nits.forEach((x, i) => {
      if (typeof x !== 'string') problems.push(`${name}.nits[${i}] must be a string`);
    });
    const b = Array.isArray(v.blockers) ? v.blockers.length : 0;
    blockers += b; nits += Array.isArray(v.nits) ? v.nits.length : 0;
    if (v.pass === true && b) problems.push(`${name} says pass with ${b} blocker(s)`);
    if (v.pass === false && !b) problems.push(`${name} says fail with no blocker named`);
    if (name === 'concept') {
      if (v.facts !== undefined && !Array.isArray(v.facts)) problems.push('concept.facts must be a list');
      if (Array.isArray(v.facts)) v.facts.forEach((x, i) => {
        if (typeof x !== 'string' || !x.trim()) problems.push(`concept.facts[${i}] must be a non-empty string`);
      });
      const n = Array.isArray(v.facts) ?v.facts.filter((s) => typeof s === 'string' && s.trim()).length : 0;
      if (n < 3 || n > 5) problems.push(`concept.facts needs 3 to 5 facts, has ${n}`);
    }
    if (name === 'visual' && v.facts) problems.push('visual verdict carries facts: the visual reviewer saw more than images');
  }
  const status = problems.length ? 'INVALID' : blockers === 0 ? 'OK' : round >= MAX_ROUNDS ? 'STOP' : 'FIX';
  return { status, round: Number.isInteger(round) ? round : null, problems, blockers, nits };
}

export function formatCheck(r) {
  const head = r.status === 'FIX' ? `result: FIX (round ${r.round} of ${MAX_ROUNDS}): fix, re-shoot, run brief --round ${r.round + 1}`
    : r.status === 'STOP' ? `result: STOP (max rounds ${MAX_ROUNDS}): report the open blockers to the user`
    : `result: ${r.status}`;
  return [head, `blockers: ${r.blockers}  nits: ${r.nits}`, ...r.problems.map((p) => '  ' + p)].join('\n');
}

export async function cmdReview(a, print) {
  const sub = a._[1];
  if (sub === 'brief') {
    const dir = a._[2];
    if (!dir) throw new Error('review brief <shots-dir> --code a.js,b.json [--subject "..."] [--out dir] [--round 1]');
    const code = String(a.code || '').split(',').map((s) => s.trim()).filter(Boolean);
    const out = resolve(String(a.out || dir));
    const { concept, visual, review } = makeBrief({ shotsDir: dir, code, subject: a.subject ? String(a.subject) : '', round: Number(a.round || 1) });
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'concept.md'), concept + '\n');
    writeFileSync(join(out, 'visual.md'), visual + '\n');
    writeFileSync(join(out, 'review.json'), JSON.stringify(review, null, 2) + '\n');
    const r = { out, files: ['concept.md', 'visual.md', 'review.json'], round: review.round };
    print(r, a.json, () => `wrote ${out}: concept.md, visual.md, review.json (round ${review.round})\n` +
      'send concept.md and visual.md to two fresh read-only agents at once (a different model when you can),\n' +
      'put their JSON in review.json as "concept" and "visual", then run: tw review check ' + join(out, 'review.json'));
    return;
  }
  if (sub === 'check') {
    const f = a._[2];
    if (!f) throw new Error('review check <review.json>');
    let review;
    try { review = JSON.parse(readFileSync(f, 'utf8')); } catch (e) { review = null; }
    const r = checkReview(review, { baseDir: dirname(resolve(f)) });
    print(r, a.json, formatCheck);
    if (r.status !== 'OK') process.exitCode = 1;
    return;
  }
  throw new Error('review brief|check (see tw help)');
}
