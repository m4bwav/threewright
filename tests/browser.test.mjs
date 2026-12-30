// End-to-end tests through headless Chrome: every template passes `tw check`,
// harvestwright: mrdoob-codevember-2026 https://github.com/mrdoob/codevember-2026 tier - 2026-11-28
// harvestwright: mrdoob-slop-newyork https://github.com/mrdoob/slop-newyork tier - 2026-11-28
// and broken fixture pages fail with the right message and hint.
// Skipped when no Chrome is found, when three is not installed (npm install in dev/),
// or with TW_SKIP_BROWSER=1. Pinned CDN files are served from node_modules or npm.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';
import { generateAssets, listTemplates } from '../scripts/lib/templates.mjs';
import { cmdSpec } from '../scripts/lib/proc.mjs';
import { decodePng, pixelStats } from '../scripts/lib/png.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TW = join(ROOT, 'scripts/tw.mjs');
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set'
  : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)'
    : !['node_modules', 'dev/node_modules'].some((d) => existsSync(join(ROOT, d, 'three/package.json'))) ? 'three is not installed (npm install in dev/)' : false;

function tw(...args) {
  const r = spawnSync(process.execPath, [TW, ...args], { encoding: 'utf8', timeout: 240000 });
  let json = null;
  try { json = JSON.parse(r.stdout); } catch { /* text mode */ }
  return { code: r.status, out: r.stdout, err: r.error ? `tw ${args[0]} was cut off (${r.error.message}); it had said: ${r.stderr}` : r.stderr, json };
}

// Templates with a build step (package.json) are checked by their own tests.
const pageTemplates = listTemplates(ROOT).filter((t) => existsSync(join(ROOT, t.path, 'index.html')) && !existsSync(join(ROOT, t.path, 'package.json')));
// Generated assets (model.glb, scene.splat) are not in git; write them in place, as tw new does in a copy.
if (!skip) for (const t of pageTemplates) await generateAssets(t, join(ROOT, t.path), ROOT);

for (const t of pageTemplates) {
  test(`template ${t.name} passes tw check`, { skip, timeout: 300000 }, () => {
    const r = tw('check', join(ROOT, t.path), '--json', '--size', '640x360');
    assert.ok(r.json, r.err || r.out);
    const problems = [...r.json.logs.exceptions, ...r.json.logs.errors, ...r.json.logs.network, ...(r.json.summary.warn || [])];
    assert.equal(r.json.ok, true, problems.join('\n'));
    assert.ok(r.json.summary.scene && r.json.summary.scene.meshes > 0, 'a scene with meshes was observed');
    assert.ok(r.json.summary.camera, 'a camera was observed');
    assert.equal(r.code, 0);
  });
}

// Templates with a build step: build, then check the built page. Runs only when the
// template's own node_modules exists (npm ci in the template folder), so a plain
// checkout stays fast.
const buildTemplates = listTemplates(ROOT).filter((t) => existsSync(join(ROOT, t.path, 'package.json')));
for (const t of buildTemplates) {
  const dir = join(ROOT, t.path);
  const noModules = !existsSync(join(dir, 'node_modules')) && `run npm ci in ${t.path} to test its build`;
  test(`template ${t.name} builds and its dist passes tw check`, { skip: skip || noModules, timeout: 600000 }, () => {
    const b = spawnSync(...cmdSpec('npm', ['run', 'build'], { cwd: dir, encoding: 'utf8', timeout: 300000 }));
    assert.equal(b.status, 0, (b.stdout || '') + (b.stderr || ''));
    const r = tw('check', join(dir, 'dist'), '--json', '--size', '640x360');
    assert.ok(r.json, r.err || r.out);
    const problems = [...r.json.logs.exceptions, ...r.json.logs.errors, ...r.json.logs.network, ...(r.json.summary.warn || [])];
    assert.equal(r.json.ok, true, problems.join('\n'));
    assert.ok(r.json.summary.scene && r.json.summary.scene.meshes > 0, 'a scene with meshes was observed');
  });
}

test('tw ends after its error: a page that never loads, an option that Chrome never sees', { skip, timeout: 120000 }, async () => {
  const server = createServer((q, r) => { if (q.url === '/') r.setHeader('content-type', 'text/html').end('<!doctype html><img src="/never.png">'); });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  const run = (...args) => new Promise((done) => {
    const p = spawn(process.execPath, [TW, 'check', `http://127.0.0.1:${server.address().port}/`, ...args], { stdio: ['ignore', 'ignore', 'pipe'] });
    let err = '';
    p.stderr.on('data', (d) => { err += d; });
    const cut = setTimeout(() => p.kill(), 50000);
    p.on('exit', (code) => { clearTimeout(cut); done({ code, err }); });
  });
  try {
    const [late, wrong] = await Promise.all([run('--timeout', '1000'), run('--color-scheme', 'blue')]);
    assert.match(late.err, /timed out waiting for Page\.loadEventFired/);
    assert.match(wrong.err, /--color-scheme takes light or dark/);
    assert.deepEqual([late.code, wrong.code], [1, 1], 'both ended by themselves');
  } finally { server.close(); server.closeAllConnections(); }
});

test('the black-mesh fixture is reported as rendering black', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/black-mesh'), '--json', '--size', '480x270');
  assert.equal(r.code, 1);
  assert.ok(r.json.summary.warn.some((w) => w.includes('render black')), JSON.stringify(r.json.summary.warn));
});

test('a landscape with a far moon and stars raises no bounds warnings', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/landscape'), '--json', '--size', '480x270');
  assert.equal(r.code, 0, JSON.stringify(r.json && r.json.summary.warn));
  assert.equal(r.json.summary.bounds.backdrop, 2);
});

test('a stale projection matrix is caught even when camera.aspect is right', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/stale-projection'), '--json', '--size', '480x270');
  assert.equal(r.code, 1);
  assert.ok(r.json.summary.warn.some((w) => w.includes('projection matrix still uses 1')), JSON.stringify(r.json.summary.warn));
});

test('video --capture canvas gets real frames from a render-on-demand page', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-frames-'));
  try {
    const r = tw('video', join(ROOT, 'templates/surface'), '--frames-dir', dir, '--frames', '3', '--fps', '10', '--capture', 'canvas', '--reduced-motion', '--size', '480x270', '--json');
    assert.equal(r.code, 0, r.err || r.out);
    for (let i = 0; i < 3; i++) {
      const s = pixelStats(decodePng(readFileSync(join(dir, `frame-0000${i}.png`))));
      assert.ok(s.coverage > 0.05 && s.colours > 50, `frame ${i} is blank: ${JSON.stringify(s)}`);
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('sheet --sweep draws one tile per value', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-sweep-'));
  try {
    const r = tw('sheet', join(ROOT, 'tests/fixtures/pages/input'), '--sweep', "find('box').position.x=-1,0,1", '--cols', '3', '--out', join(dir, 's.png'), '--json');
    assert.equal(r.code, 0, r.err || r.out);
    assert.equal(r.json.width, 1440);
    assert.equal(r.json.height, 270);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('video steps a page through its advanceTime(ms)', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-adv-'));
  try {
    const r = tw('video', join(ROOT, 'tests/fixtures/pages/advance-time'), '--frames-dir', dir, '--frames', '3', '--fps', '10', '--size', '320x180', '--json');
    assert.equal(r.code, 0, r.err || r.out);
    assert.equal(r.json.driver, 'page advanceTime()');
    const a = readFileSync(join(dir, 'frame-00000.png')), b = readFileSync(join(dir, 'frame-00002.png'));
    assert.ok(!a.equals(b), 'frames change as time advances');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('video steps timers, CSS and Web animations with the frame, and every take is the same', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'tests/fixtures/pages/page-clock'), dirs = [0, 1].map(() => mkdtempSync(join(tmpdir(), 'tw-clock-')));
  const frames = (d) => readdirSync(d).filter((f) => f.endsWith('.png')).sort().map((f) => readFileSync(join(d, f)));
  try {
    for (const d of dirs) {
      const r = tw('video', page, '--frames-dir', d, '--frames', '12', '--fps', '10', '--size', '320x180', '--json');
      assert.equal(r.code, 0, r.err || r.out);
    }
    const [a, b] = dirs.map(frames);
    assert.equal(a.length, 12);
    a.forEach((f, i) => assert.ok(f.equals(b[i]), `frame ${i} differs between two takes`));
  } finally { for (const d of dirs) rmSync(d, { recursive: true, force: true }); }
});

test('the stepped clock puts each kind of motion where its time says', { skip, timeout: 300000 }, async () => {
  const { openPage } = await import('../scripts/lib/page.mjs');
  const open = async (query, fn) => {
    const ctx = await openPage(join(ROOT, 'tests/fixtures/pages/page-clock') + query, { clock: true, size: '320x180' });
    try { await ctx.settle({ maxMs: 5000 }); return await fn((js) => ctx.page.eval(js)); } finally { await ctx.close(); }
  };
  await open('', async (js) => {
    const at = () => js('state()');
    let s = await at(); // the settle step: 16.667 ms
    assert.equal(s.ticks, 0);
    assert.equal(s.soon, 1, 'setTimeout(f, 0) ran while the page loaded');
    assert.ok(Math.abs(s.css - 1.667) < 0.01, `css ${s.css}`);
    assert.ok(Math.abs(s.waapi - 516.667) < 0.01, `a Web animation keeps the time its page gave it: ${s.waapi}`);
    assert.equal(s.paused, 0);
    await js('__tw.advance(500)');
    s = await at();
    assert.equal(s.ticks, 5);
    assert.deepEqual(s.order, ['50 at 50', '100 at 100', 'chain at 150']);
    assert.equal(s.never, 0, 'clearTimeout');
    assert.ok(Math.abs(s.css - 51.667) < 0.01, `css ${s.css}`);
    assert.ok(Math.abs(s.date - 516.667) < 1.01, `new Date() ${s.date}`);
    assert.equal(s.isDate, true);
    assert.equal(s.fadeEnds, 0);
    await js('__tw.advance(500)');
    await js('new Promise((r) => __tw.waitFor(() => state().fadeEnds, 2000).then(r))');
    s = await at();
    assert.equal(s.fadeEnds, 1, 'a CSS animation that ends says so');
    assert.equal(s.finished, 1, 'animation.finished resolves');
    await js('document.getElementById("paused").style.animationPlayState = "running"; __tw.advance(100); __tw.advance(100)');
    assert.ok((await at()).paused > 9.9 && (await at()).paused < 20.1, `a paused animation starts from its own time: ${(await at()).paused}`);
  });
  // A page whose ready promise waits for its own timer still opens.
  // No canvas on the page: nothing to wait for, so its timers have not moved either.
  await open('?bare', async (js) => assert.equal((await js('state()')).ticks, 0));
  await open('?late', async (js) => assert.equal(await js('!!document.querySelector("canvas")'), true, 'a scene that a timer builds is there'));
  await open('?ready', async (js) => assert.equal(await js('window.isReady'), true));
});

test('a page that draws its own frames gets its CSS and timers at the frame time, in any order', { skip, timeout: 300000 }, async () => {
  const { openPage } = await import('../scripts/lib/page.mjs');
  const { captureFrames } = await import('../scripts/lib/video.mjs');
  const ctx = await openPage(join(ROOT, 'tests/fixtures/pages/page-clock') + '?draws', { clock: true, size: '320x180' });
  try {
    await ctx.settle();
    const seen = {}, order = [11, 3, 1, 2, 0]; // #fade lasts 0.8 s: over on frame 11, on its way again on the others
    await captureFrames(ctx, { fps: 10, order, onFrame: async (_, i) => { seen[i] = [(await ctx.page.eval('state()')).css, Number(await ctx.page.eval('getComputedStyle(document.getElementById("fade")).opacity'))]; } });
    for (const i of order) {
      assert.ok(Math.abs(seen[i][0] - i * 10) < 0.01, `frame ${i}: ${seen[i]}`);
      assert.ok(Math.abs(seen[i][1] - Math.min(1, i / 8)) < 0.01, `frame ${i}, the fade: ${seen[i]}`);
    }
    // 625 ms at 1.5 times the speed end on frame 5 at 12 fps, whichever later frame came first: rounding must not decide.
    const hung = await ctx.page.eval(`(() => { const out = []; for (let i = 6; i <= 80; i++) {
      __tw.sideTo(0); const a = document.body.animate({ opacity: [1, 1] }, 625); a.playbackRate = 1.5; __tw.sideTo(0);
      for (const f of [i, 5]) __tw.sideTo(f * (1000 / 12)); if (a.playState !== 'finished') out.push(i); a.cancel(); } return out; })()`);
    assert.deepEqual(hung, [], 'first frames after which it still runs on frame 5');
    // What the page has cancelled since it ended stays cancelled.
    assert.equal(await ctx.page.eval(`(() => { __tw.sideTo(0); const a = document.body.animate({ opacity: [0, 1] }, 100);
      for (const t of [0, 200]) __tw.sideTo(t); a.cancel(); __tw.sideTo(50); return a.playState; })()`), 'idle');
  } finally { await ctx.close(); }
});

test('--actions sends trusted keys, clicks and wheel; --cycles passes a leak-free hook and flags a leak', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'tests/fixtures/pages/input');
  let r = tw('check', page, '--json', '--size', '480x270', '--actions', 'key KeyW 50; click 100,80; wheel 240,135 120', '--eval', '__events', '--cycles', '4');
  assert.equal(r.code, 0, r.out + r.err);
  assert.deepEqual(r.json.eval, ['down KeyW', 'up KeyW', 'pointerdown 100,80', 'wheel 1']);
  assert.deepEqual(r.json.cycles.leaks, []);
  r = tw('check', page, '--json', '--size', '480x270', '--cycles', '4', '--cycle', 'scene.add(new (find("box").constructor)(find("box").geometry.clone(), find("box").material))');
  assert.equal(r.code, 1);
  assert.ok(r.json.cycles.leaks.some((l) => l.startsWith('geometries grow')), JSON.stringify(r.json.cycles));
});

test('check fails when the --eval expression or the page\'s own text hook throws', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'tests/fixtures/pages/input');
  const run = (js) => tw('check', page, '--size', '320x180', '--eval', js);
  // a name the scene does not have: window.find used to answer false here, and the check passed without a word
  let r = run("find('nothere').material");
  assert.equal(r.code, 1, r.out + r.err);
  assert.match(r.out, /CHECK \(1\):\r?\n  --eval failed: TypeError: Cannot read properties of undefined \(reading 'material'\)\r?\n/);
  assert.match(r.out, /result: PROBLEMS FOUND/);
  assert.doesNotMatch(r.out, /^eval:/m);
  r = run("(() => { throw new Error('level not loaded') })()");
  assert.equal(r.code, 1);
  assert.match(r.out, /--eval failed: Error: level not loaded\r?\n/);
  // a value is printed and not judged; a list of statements still runs
  r = run('scene.children.length > 99');
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /^eval: false\r?$/m);
  assert.match(run('let a = 2; a * 3').out, /^eval: 6\r?$/m);
  assert.match(run('window.nothing').out, /^eval: null\r?$/m);
  r = run('(window.render_game_to_text = () => { throw new Error("no state yet") }, 1)');
  assert.equal(r.code, 1);
  assert.match(r.out, /render_game_to_text\(\) failed: Error: no state yet/);
});

test('check writes a shot, a labelled sheet and the tree from one launch', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-multi-'));
  try {
    const r = tw('check', join(ROOT, 'tests/fixtures/pages/input'), '--json', '--size', '480x270', '--tree', '--shot', join(dir, 'a.png'), '--sheet', join(dir, 'b.png'), '--labels');
    assert.equal(r.code, 0, r.out + r.err);
    assert.ok(r.json.tree.includes('Mesh "box"'), r.json.tree);
    assert.ok(statSync(join(dir, 'a.png')).size > 1000 && statSync(join(dir, 'b.png')).size > 1000);
    assert.ok(r.json.shot.labels.some((l) => l.startsWith('box ')), JSON.stringify(r.json.shot.labels));
    assert.ok(r.json.sheet.labels[0].startsWith('current: box'), JSON.stringify(r.json.sheet.labels));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tw shaders names the failing ShaderMaterial and its line', { skip, timeout: 300000 }, () => {
  const r = tw('shaders', join(ROOT, 'tests/fixtures/pages/bad-shader'), '--size', '480x270');
  assert.equal(r.code, 1);
  assert.ok(r.out.includes('FAILED #') && r.out.includes('"glow"') && r.out.includes("'glowColour' : undeclared identifier"), r.out);
});

test('a bare import without an import map gets the import-map hint', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/missing-import-map'), '--json', '--size', '480x270');
  assert.equal(r.code, 1);
  assert.ok(r.json.hints.some((h) => h.includes('import map')), JSON.stringify(r.json.hints));
});

test('sheet and shot write images and report their token cost', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-shot-'));
  try {
    const s = tw('sheet', join(ROOT, 'templates/html-importmap'), '--out', join(dir, 's.png'), '--json');
    assert.equal(s.code, 0, s.err);
    assert.equal(s.json.tokens, 700); // 960x540 -> 35 x 20 patches
    assert.ok(statSync(join(dir, 's.png')).size > 5000);
    const p = tw('shot', join(ROOT, 'templates/html-importmap'), '--out', join(dir, 'p.png'), '--size', '640x360', '--json');
    assert.equal(p.code, 0, p.err);
    assert.equal(p.json.tokens, 299); // 23 x 13 patches
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('shot stamps its view and --view reopens it', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-view-'));
  const page = join(ROOT, 'templates/html-importmap');
  try {
    const a = tw('shot', page, '--out', join(dir, 'a.png'), '--size', '480x270', '--json', '--eval', '(camera.position.set(4, 3, 6), camera.lookAt(0, 0, 0), 1)');
    assert.equal(a.code, 0, a.err);
    const v = JSON.parse(readFileSync(join(dir, 'a.png.view.json'), 'utf8'));
    assert.deepEqual(v.position, [4, 3, 6]);
    const b = tw('shot', page, '--out', join(dir, 'b.png'), '--size', '480x270', '--json', '--view', join(dir, 'a.png.view.json'));
    assert.equal(b.code, 0, b.err);
    assert.deepEqual(b.json.view.position, [4, 3, 6]);
    const d = tw('diff', join(dir, 'a.png'), join(dir, 'b.png'), '--json');
    assert.ok(d.json.share < 0.02, JSON.stringify(d.json));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('scene prints a compact tree of the main scene', { skip, timeout: 300000 }, () => {
  const r = tw('scene', join(ROOT, 'templates/html-importmap'));
  assert.equal(r.code, 0, r.err);
  assert.match(r.out, /^Scene/m);
  assert.match(r.out, /Mesh "knot"/);
});

test('splat bounds come from the splat cloud, not its quad geometry', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'templates/splats'), '--json', '--size', '480x270');
  assert.equal(r.code, 0, r.err || r.out);
  const [, sy] = r.json.summary.bounds.size.split(',').map(Number);
  assert.ok(sy > 1, 'splat scene has height: ' + r.json.summary.bounds.size);
});

test('check --eval binds renderer from the page even when it is module scoped', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'templates/html-importmap'), '--json', '--size', '480x270', '--eval', 'renderer.info.render.calls > 0');
  assert.equal(r.code, 0, r.err || r.out);
  assert.equal(r.json.eval, true);
});

test('perf prints frame percentiles', { skip, timeout: 300000 }, () => {
  const p = tw('perf', join(ROOT, 'templates/html-importmap'), '--seconds', '1', '--json', '--size', '480x270');
  assert.equal(p.code, 0, p.err || p.out);
  assert.ok(p.json.frames > 10 && p.json.p95 > 0, p.out);
});

test('an expression that fails says so at once: perf --fly, feel --player', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'tests/fixtures/pages/feel-3d');
  // it used to wait for 151 s and blame Chrome
  let t0 = Date.now(), r = tw('perf', page, '--seconds', '1', '--size', '320x180', '--fly', 'nothing.here = u');
  assert.equal(r.code, 1, r.out);
  assert.match(r.err, /--fly failed: nothing is not defined/);
  assert.ok(Date.now() - t0 < 60000, `${Date.now() - t0} ms`);
  r = tw('perf', page, '--seconds', '1', '--size', '320x180', '--fly');
  assert.equal(r.code, 1, r.out);
  assert.match(r.err, /the page has no window\.flyThrough\(u\)/);
  // a name the scene does not have: the camera check was left out and the result was OK
  r = tw('feel', page, '--seconds', '0.5', '--size', '320x180', '--player', "find('nobody')");
  assert.equal(r.code, 1, r.out);
  assert.match(r.out, /result: FAIL --player found nothing in any frame/);
});

test('perf --fly moves the camera and --target-ms gates p95', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'templates/html-importmap');
  const p = tw('perf', page, '--seconds', '1', '--json', '--size', '480x270', '--fly', 'camera.position.x = u * 3', '--target-ms', '1000');
  assert.equal(p.code, 0, p.err || p.out);
  assert.equal(p.json.fly, 'inline');
  assert.equal(p.json.targetOk, true, p.out);
  const f = tw('perf', page, '--seconds', '1', '--json', '--size', '480x270', '--target-ms', '0.001');
  assert.equal(f.code, 1, f.out);
  assert.equal(f.json.targetOk, false);
});

test('perf --ab runs two pages in A B, B A order and gives a verdict', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'templates/html-importmap');
  const p = tw('perf', page, '--ab', page, '--rounds', '2', '--seconds', '1', '--json', '--size', '480x270');
  assert.equal(p.code, 0, p.err || p.out);
  assert.equal(p.json.order, 'ABBA');
  assert.equal(p.json.a.values.length, 2);
  assert.equal(p.json.b.values.length, 2);
  assert.ok(['within noise', 'B faster', 'B slower'].includes(p.json.verdict), p.out);
  assert.equal(tw('perf', page, '--ab', page, '--target-ms', '16').code, 1);
});

test('--save then --against reports no changes on a static page', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-run-'));
  try {
    const file = join(dir, 'run.json');
    const page = join(ROOT, 'tests/fixtures/pages/input');
    const saved = tw('check', page, '--save', file, '--size', '480x270');
    assert.equal(saved.code, 0, saved.err || saved.out);
    const r = tw('check', page, '--against', file, '--json', '--size', '480x270');
    assert.equal(r.code, 0, r.err || r.out);
    assert.ok(r.json, r.err || r.out);
    assert.deepEqual(r.json.against.changes, []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('pixel stats measure the canvas on a scrolled page', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/scrolled'), '--json', '--size', '480x270');
  assert.equal(r.code, 0, r.out);
  assert.equal(r.json.pixels.background, '#202830');
  assert.ok(r.json.pixels.coverage > 0.05, JSON.stringify(r.json.pixels));
});

test('shot --eval changes the scene before the capture', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-eval-'));
  try {
    const page = join(ROOT, 'templates/html-importmap');
    const a = tw('shot', page, '--out', join(dir, 'a.png'), '--json', '--size', '480x270');
    const b = tw('shot', page, '--out', join(dir, 'b.png'), '--json', '--size', '480x270', '--eval', "find('knot').visible = false");
    assert.equal(b.code, 0, b.err);
    assert.ok(b.json.pixels.bbox.y0 > a.json.pixels.bbox.y0, `${JSON.stringify(a.json.pixels.bbox)} vs ${JSON.stringify(b.json.pixels.bbox)}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('hit-effects reference shaders all link', { skip, timeout: 300000 }, () => {
  const r = tw('shaders', join(ROOT, 'tests/fixtures/pages/hit-fx'), '--size', '480x270');
  assert.equal(r.code, 0, r.out + r.err);
  for (const name of ['shield', 'holes', 'outline', 'beam', 'blackhole']) assert.match(r.out, new RegExp(`"${name}" · linked`), r.out);
});

test('hit-effects TSL page renders on WebGPURenderer without errors', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/hit-fx-tsl'), '--size', '480x270');
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /result: OK/, r.out);
  assert.match(r.out, /meshes 4/, r.out);
  const pct = Number((r.out.match(/pixels: ([\d.]+)% differ/) || [])[1]);
  assert.ok(pct > 3, r.out);
});

test('clay material variants compile to separate programs', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/clay'), '--size', '480x270', '--eval', "renderer.info.programs.filter((p) => p.cacheKey.includes('clay-v1:')).length");
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /result: OK/, r.out);
  assert.match(r.out, /eval: 2\b/, r.out);
});

test('ray-tracing reference numbers hold on the fixture page', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/ray-tracing'), '--size', '480x270', '--eval', 'rtMeasure()');
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /result: OK/, r.out);
  const m = JSON.parse(JSON.parse(r.out.match(/eval: (".*")/)[1]));
  // Offset origins: no acne at the origin or 10,000 units out; a fixed tMin fails far out.
  assert.equal(m.acneOffsetAtOrigin, 0, r.out);
  assert.equal(m.acneOffsetAt1e4, 0, r.out);
  assert.ok(m.acneFixedAt1e4 > 0.05, r.out);
  // Stable sphere within 2% of the expected area; the textbook form is far off.
  assert.ok(Math.abs(m.sphereStablePx / m.sphereExpectedPx - 1) < 0.02, r.out);
  assert.ok(Math.abs(m.sphereNaivePx / m.sphereExpectedPx - 1) > 0.25, r.out);
  // Delta tracking escape share near exp(-1); running mean: 4x frames halves the spread.
  assert.ok(Math.abs(m.escapeShare - m.escapeExpected) < 0.01, r.out);
  assert.ok(Math.abs(m.noise64.mean - 0.5) < 0.01, r.out);
  assert.ok(Math.abs(m.noise16.spread / m.noise64.spread - 2) < 0.15, r.out);
});

test('mobile shell loads the game and hides its cards on a landscape desktop', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/mobile-shell'), '--size', '480x270', '--eval', "!document.getElementById('loading') && getComputedStyle(document.getElementById('rotate')).display === 'none'");
  assert.equal(r.code, 0, r.out + r.err);
  assert.match(r.out, /result: OK/, r.out);
  assert.match(r.out, /eval: true/, r.out);
});

// harvestwright: lo-tw-touch https://github.com/kevintngo/cinderwatch (phone mode in tools/cdp.js, MIT; written fresh)
test('--touch makes a phone: the turn-sideways card shows in portrait and hides after rotate', { skip, timeout: 300000 }, () => {
  const card = "getComputedStyle(document.getElementById('rotate')).display";
  const p = tw('check', join(ROOT, 'tests/fixtures/pages/mobile-shell'), '--size', '390x844', '--touch', '--eval', `[matchMedia('(pointer: coarse)').matches, ${card}]`);
  assert.ok(p.out.includes('eval: [true,"grid"]'), p.out + p.err);
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/mobile-shell'), '--size', '390x844', '--touch', '--actions', 'rotate 844x390', '--eval', card);
  assert.ok(r.out.includes('eval: "none"'), r.out + r.err);
});

test('tap, swipe and pinch arrive as touch events; --safe-area sets the insets', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/touch'), '--size', '390x844', '--touch', '--safe-area', '47,0,34,0',
    '--actions', 'tap 100,200; swipe 50,400 300,400; pinch 195,500 40 120', '--eval', 'JSON.stringify({ ...touchLog, inset: insetTop() })');
  const m = JSON.parse(JSON.parse(r.out.match(/eval: (.*)/)[1]));
  assert.equal(m.maxFingers, 2, r.out);
  assert.equal(m.gap0, 80); assert.equal(m.gap1, 240);
  assert.deepEqual(m.last, [300, 400]);
  assert.equal(m.starts, m.ends);
  assert.equal(m.inset, 47);
  const no = tw('check', join(ROOT, 'tests/fixtures/pages/touch'), '--actions', 'tap 100,200');
  assert.match(no.out + no.err, /needs the page opened with --touch/);
});

// harvestwright: 1y66rh1-render https://github.com/kevintngo/cinderwatch tier - 2026-11-28
// A hand-written post chain (world to a target, one quad to the canvas): the summary is the
// world's, and draw calls are summed over both render() calls of the frame. Before the fix
// this page read meshes 1, lights 0, draw calls 1 and an orthographic camera.
test('post-quad page: check and scene report the world scene, draw calls of the whole frame', { skip, timeout: 300000 }, () => {
  const page = join(ROOT, 'tests/fixtures/pages/post-quad');
  const r = tw('check', page, '--json', '--size', '640x360');
  assert.ok(r.json, r.err || r.out);
  assert.equal(r.json.ok, true, r.out);
  assert.equal(r.json.summary.scene.meshes, 40);
  assert.equal(r.json.summary.scene.lights, 2);
  assert.equal(r.json.summary.camera.type, 'PerspectiveCamera');
  assert.equal(r.json.summary.post, 1);
  assert.equal(r.json.summary.renderers[0].drawCalls, 41);
  assert.equal(r.json.summary.renderers[0].triangles, 482);
  const text = tw('check', page, '--size', '640x360').out;
  assert.match(text, /meshes 40 · lights 2/);
  assert.match(text, /post: 1 full-screen pass\(es\) per frame/);
  const tree = tw('scene', page).out;
  assert.match(tree, /Mesh "box-00"/);
  assert.match(tree, /and 39 more like it/);
  assert.match(tree, /post: 1 full-screen pass/);
  const perf = tw('perf', page, '--seconds', '1', '--json');
  assert.deepEqual(perf.json.drawCalls, [41, 41], perf.out);
});

// harvestwright: mrdoob-codevember-2026 https://github.com/mrdoob/codevember-2026 tier - 2026-11-28
const noFfmpeg = spawnSync(process.env.TW_FFMPEG || 'ffmpeg', ['-version']).status !== 0;
test('video --audio page muxes the page renderAudio() track; a page without the hook gets a clear error', { skip: skip || (noFfmpeg && 'no ffmpeg'), timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-aud-'));
  try {
    const out = join(dir, 'tone.mp4');
    const r = tw('video', join(ROOT, 'tests/fixtures/pages/page-audio'), '--out', out, '--seconds', '2', '--fps', '30', '--size', '320x180', '--audio', 'page', '--json');
    assert.equal(r.code, 0, r.err || r.out);
    assert.equal(r.json.audio.source, 'page renderAudio()');
    const p = spawnSync('ffprobe', ['-v', 'error', '-show_entries', 'stream=codec_type,duration', '-of', 'json', out], { encoding: 'utf8' });
    const streams = JSON.parse(p.stdout).streams;
    const audio = streams.filter((s) => s.codec_type === 'audio'), video = streams.find((s) => s.codec_type === 'video');
    assert.equal(audio.length, 1, 'one audio stream');
    assert.ok(Math.abs(Number(audio[0].duration) - Number(video.duration)) <= 1 / 30 + 0.03, `audio ${audio[0].duration}s vs video ${video.duration}s`);
    assert.ok(!existsSync(join(dir, 'tone.wav')) && !existsSync(join(dir, 'tone.noaudio.mp4')), 'temporary files removed');
    const bad = tw('video', join(ROOT, 'tests/fixtures/pages/advance-time'), '--out', join(dir, 'x.mp4'), '--frames', '2', '--audio', 'page');
    assert.notEqual(bad.code, 0);
    assert.match(bad.err + bad.out, /renderAudio/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// harvestwright: mrdoob-slop-newyork https://github.com/mrdoob/slop-newyork tier - 2026-11-28
test('perf --cull-report flags a map-wide instanced mesh and passes a local one', { skip, timeout: 300000 }, () => {
  const r = tw('perf', join(ROOT, 'tests/fixtures/pages/cull-instanced'), '--cull-report', '--json');
  assert.equal(r.code, 0, r.err || r.out);
  const by = Object.fromEntries(r.json.meshes.map((m) => [m.name, m]));
  assert.equal(by['props-citywide'].flag, true);
  assert.equal(by['props-plaza'].flag, false);
  assert.equal(r.json.flagged, 1);
  assert.equal(tw('perf', join(ROOT, 'tests/fixtures/pages/cull-instanced'), '--cull-report', '--strict').code, 1);
});

test('pack makes one file from the import-map template that renders from file://', { skip, timeout: 300000 }, async () => {
  const { findBundler } = await import('../scripts/lib/pack.mjs');
  if (!(await findBundler(ROOT))) return; // no rolldown or esbuild (npm install in dev/)
  const dir = mkdtempSync(join(tmpdir(), 'tw-pack-'));
  try {
    const out = join(dir, 'one.html');
    const r = tw('pack', join(ROOT, 'templates/html-importmap'), '--out', out, '--max-kb', '800', '--json');
    assert.equal(r.code, 0, r.out + r.err);
    assert.equal(r.json.problems.length, 0);
    assert.ok(r.json.fileCheck.coverage > 0.05);
    assert.equal(r.json.fileCheck.failed.length, 0);
    assert.doesNotMatch(readFileSync(out, 'utf8'), /type="importmap"|https:\/\/cdn/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('pencil hatching on held paper axes swims far less than screen-space hatching', { skip, timeout: 300000 }, () => {
  const r = tw('check', join(ROOT, 'tests/fixtures/pages/hatching'), '--json', '--size', '640x360', '--eval', 'JSON.stringify([window.__swim(0.1, 0), window.__swim(0, 0.1)])');
  assert.equal(r.code, 0, r.out + r.err);
  for (const s of JSON.parse(r.json.eval)) {
    assert.ok(s.held.compared > 20000);
    assert.ok(s.held.swim < 0.1, `held swim ${s.held.swim}`);
    assert.ok(s.screen.swim > 0.3, `screen swim ${s.screen.swim}`);
  }
});
