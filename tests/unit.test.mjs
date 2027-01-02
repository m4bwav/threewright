// Unit tests for the tw CLI modules. No browser, no network: node --test tests/*.test.mjs
// harvestwright: mrdoob-starter-kit-racing https://github.com/mrdoob/Starter-Kit-Racing tier - 2026-11-28
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';

import { parseArgs, list, nearest, parseSweep } from '../scripts/lib/args.mjs';
import { OPTIONS } from '../scripts/tw.mjs';
import { imageFit, parseSize, evalWithTarget, digestLogs, resolveTarget, deviceMetrics, parseInsets } from '../scripts/lib/page.mjs';
import { cmdSpec, quoteWin } from '../scripts/lib/proc.mjs';
import vm from 'node:vm';
import { hintsFor } from '../scripts/lib/hints.mjs';
import { safeJoin, contentType } from '../scripts/lib/serve.mjs';
import { parseCdnUrl, untar, findInstalled, packageFile } from '../scripts/lib/cdn.mjs';
import { compileRule, lintText, loadRules, stripComments, markdownCode, releaseIn, scanDeprecations, coveredBy, lintPaths } from '../scripts/lib/lint.mjs';
import { imageSize, parseGlb, loadModel, report } from '../scripts/lib/glb.mjs';
import { parseFrontmatter, parseRange, sections, tokens, emDashLine } from '../scripts/lib/kb.mjs';
import { compareVersions } from '../scripts/lib/versions.mjs';
import { cycleGrowth, abOrder, abCompare } from '../scripts/lib/runs.mjs';
import { errorContext, formatShaders } from '../scripts/lib/shaders.mjs';
import { glFlags, sandboxFlags, Connection, Page, devtoolsUrl, finish, launch } from '../scripts/lib/cdp.mjs';
import { pixelWarnings, encodePng } from '../scripts/lib/png.mjs';
import { parseActions, keyInfo } from '../scripts/lib/actions.mjs';
import { importSpecifiers, metaUrlAssets, resolveBare, vendorPage } from '../scripts/lib/vendor.mjs';
import { generateAssets, listTemplates } from '../scripts/lib/templates.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const tmp = () => mkdtempSync(join(tmpdir(), 'tw-test-'));

test('help lists glb --strict and its warning exit code', () => {
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), '--help'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /glb <file\.glb\|\.gltf> \[--strict\]/);
  assert.match(r.stdout, /--strict exits 1 on any warning/);
});

const python = ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import sys']).status === 0);
test('the directory/ copy is current', { skip: python ? false : 'no Python' }, () => {
  const r = spawnSync(python, [join(ROOT, 'dev/build_directory.py'), '--check'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('headless evals: a time limit ends everything a run started', { skip: python ? false : 'no Python' }, () => {
  const r = spawnSync(python, [join(ROOT, 'evals/headless/test_limits.py')], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('the plugin version is the same in every manifest and has a changelog heading', () => {
  // Hosts read different manifests: a file left behind hides every update from the hosts that read it.
  const versionOf = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8')).version;
  const version = versionOf('.claude-plugin/plugin.json');
  for (const p of ['plugin.json', 'dev/package.json', 'dev/package-lock.json', 'directory/.claude-plugin/plugin.json']) {
    assert.equal(versionOf(p), version, `${p} and .claude-plugin/plugin.json name different versions`);
  }
  assert.ok(readFileSync(join(ROOT, 'CHANGELOG.md'), 'utf8').includes(`\n## ${version} `), `CHANGELOG.md has no heading for ${version}`);
});

test('every file that names the current three.js release names the same one', () => {
  const read = (p) => readFileSync(join(ROOT, p), 'utf8');
  const { latest } = loadRules();
  const pin = JSON.parse(read('dev/package.json')).devDependencies.three;
  assert.equal(pin.split('.')[1], String(latest), 'dev/package.json against latest in kb/rules/lint-rules.json');
  for (const p of ['README.md', 'AGENTS.md']) assert.match(read(p), new RegExp(`r${latest}[ ,(]+three ${pin.replaceAll('.', '\\.')}`), p);
  for (const p of ['skills/threewright/references/build-rules.md', 'skills/threewright/evals/evals.json', 'evals/threewright/outcome-1/graders/judge.md']) {
    assert.ok(read(p).includes(`three@${pin}`), `${p} does not name three@${pin}`);
  }
  for (const t of listTemplates(ROOT)) {
    assert.equal(t.three, pin, `${t.path}/template.json`);
    for (const [, v] of read(`${t.path}/index.html`).matchAll(/\bthree@(\d+\.\d+\.\d+)/g)) assert.equal(v, pin, `${t.path}/index.html`);
    if (existsSync(join(ROOT, t.path, 'package.json'))) assert.equal(JSON.parse(read(`${t.path}/package.json`)).dependencies.three, pin, `${t.path}/package.json`);
  }
  for (const d of readdirSync(join(ROOT, 'tests/fixtures/pages'))) {
    const page = `tests/fixtures/pages/${d}/index.html`;
    if (!existsSync(join(ROOT, page))) continue;
    for (const [, v] of read(page).matchAll(/\bthree@(\d+\.\d+\.\d+)/g)) assert.equal(v, pin, page);
  }
  for (const d of readdirSync(join(ROOT, 'skills'))) {
    for (const [, v] of read(`skills/${d}/SKILL.md`).matchAll(/--target r(\d+)/g)) assert.equal(v, String(latest), `skills/${d}/SKILL.md`);
  }
});

test('args: flags, values, repeats, camelCase', () => {
  const a = parseArgs(['check', 'page', '--size', '640x360', '--json', '--views=front,top', '--section', 'a', '--section', 'b', '--reduced-motion'], { booleans: ['json', 'reduced-motion'] });
  assert.deepEqual(a._, ['check', 'page']);
  assert.equal(a.size, '640x360');
  assert.equal(a.json, true);
  assert.equal(a.reducedMotion, true);
  assert.deepEqual(a.section, ['a', 'b']);
  assert.deepEqual(list(a.views), ['front', 'top']);
  assert.deepEqual(parseSize('1280x720'), [1280, 720]);
  assert.throws(() => parseSize('big'));
});

// Three documented options (--max-share, --min-share, --max-callouts) had no effect from the day they were added: the
// parser hands out maxShare, and the code asked for a['max-share']. A mistyped option passed without a word as well.
test('options: help, list and code agree, the docs name real ones, a mistyped one is refused', () => {
  const files = ['scripts/tw.mjs', ...readdirSync(join(ROOT, 'scripts/lib')).map((f) => 'scripts/lib/' + f)].map((f) => readFileSync(join(ROOT, f), 'utf8'));
  const [tw] = files, help = tw.slice(tw.indexOf('const HELP'), tw.indexOf('`;', tw.indexOf('const HELP')));
  const code = files.join('\n').replace(help, '').replace(/export const OPTIONS = `[^`]*`/, '').replace(/const BOOLS = \[[^\]]*\]/, '');
  const camel = (k) => k.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
  assert.equal(new Set(OPTIONS).size, OPTIONS.length, 'an option is listed twice');
  for (const o of OPTIONS) assert.match(code, new RegExp(`\\ba\\.${camel(o)}\\b|['"]${camel(o)}['"]`), `no command reads --${o}`);
  assert.deepEqual([...help.matchAll(/--([a-z][a-z0-9-]*)/g)].map((m) => m[1]).filter((o) => !OPTIONS.includes(o)), [], 'in the help, not in OPTIONS');
  assert.doesNotMatch(code, /\ba\['[a-z0-9]+-[a-z0-9-]+'\]/, "the parser turns --max-share into maxShare: read a.maxShare");
  // `tw check dist --strict` in a text for agents: every option it names has to exist
  const docs = readdirSync(ROOT, { recursive: true }).map((f) => String(f).replaceAll('\\', '/')).filter((f) => /^(kb|skills|templates|README\.md)/.test(f) && f.endsWith('.md') && !/node_modules|(CHANGELOG|LEARNINGS|RESEARCH|TESTS)[\w-]*\.md$/.test(f));
  assert.ok(docs.length > 100, String(docs.length));
  const wrong = [];
  for (const f of docs) for (const [cmd] of readFileSync(join(ROOT, f), 'utf8').matchAll(/(?:\b(?:tw|TW)|tw\.mjs"?) [a-z][a-z-]+(?: [^`\n|;&]*)?/g)) {
    for (const [, o] of cmd.matchAll(/ --([a-z][a-z0-9-]*)/g)) if (!OPTIONS.includes(o)) wrong.push(`${f}: ${cmd}`);
  }
  assert.deepEqual(wrong, []);
  assert.equal(nearest('bugdet', OPTIONS), 'budget');
  assert.equal(nearest('max-shares', OPTIONS), 'max-share');
  assert.equal(nearest('nonsense-word', OPTIONS), null);
  const r = spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'size', join(ROOT, 'tests/fixtures/pages/input'), '--bugdet', '1'], { encoding: 'utf8' });
  assert.equal(r.status, 2);
  assert.equal(r.stderr.trim(), 'tw size: unknown option --bugdet; did you mean --budget?');
  assert.equal(r.stdout, '');
});

test('image tokens match the table in Claude vision docs (2026-09-26)', () => {
  const rows = [
    [200, 200, 'standard', 64, '200x200'], [1000, 1000, 'standard', 1296], [1092, 1092, 'standard', 1521],
    [1920, 1080, 'standard', 1560, '1456x819'], [2000, 1500, 'standard', 1564, '1269x952'], [3840, 2160, 'standard', 1560, '1456x819'],
    [1920, 1080, 'high', 2691, '1920x1080'], [2000, 1500, 'high', 3888], [3840, 2160, 'high', 4784, '2576x1449'],
    [1080, 1920, 'standard', 1560, '819x1456'],
  ];
  for (const [w, h, tier, tokens, size] of rows) {
    const r = imageFit(w, h, tier);
    assert.equal(r.tokens, tokens, `${w}x${h} ${tier}`);
    if (size) assert.equal(`${r.width}x${r.height}`, size, `${w}x${h} ${tier} size`);
  }
});

test('hints map common errors to one-line fixes', () => {
  assert.equal(hintsFor(['Uncaught TypeError: Failed to resolve module specifier "three". Relative references must start with'])[0].includes('import map'), true);
  assert.ok(hintsFor(["TypeError: Failed to execute 'createView' on 'GPUTexture': ... not of type 'GPUTextureComponentSwizzle'"])[0].includes('WebGPU'));
  assert.ok(hintsFor(['THREE.GLTFLoader: No DRACOLoader instance provided.'])[0].includes('DRACOLoader'));
  assert.deepEqual(hintsFor(['all good']), []);
});

test('serve: paths cannot escape the root', () => {
  const root = resolve('/srv/site');
  assert.equal(safeJoin(root, '/index.html'), join(root, 'index.html'));
  assert.equal(safeJoin(root, '/../etc/passwd'), null);
  assert.equal(safeJoin(root, '/%2e%2e/secret'), null);
  assert.equal(contentType('a.glb'), 'model/gltf-binary');
  assert.equal(contentType('a.mjs'), 'text/javascript; charset=utf-8');
});

test('cdp: flags for sandbox and GL modes', () => {
  assert.ok(glFlags('auto').includes('--enable-unsafe-swiftshader'));
  assert.ok(glFlags('swiftshader').includes('--use-angle=swiftshader'));
  assert.ok(glFlags('auto', true).includes('--enable-unsafe-webgpu'));
  assert.ok(glFlags('swiftshader', true, 'linux').includes('--use-vulkan=swiftshader'));
  assert.ok(!glFlags('gpu', true, 'linux').includes('--use-vulkan=swiftshader'));
  assert.ok(!glFlags('swiftshader', true, 'win32').includes('--use-vulkan=swiftshader'));
  assert.ok(Array.isArray(sandboxFlags()));
});

test('cdn: pinned URLs parse; ranges and other hosts do not map to files', () => {
  assert.deepEqual(parseCdnUrl('https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js'), { host: 'jsdelivr', name: 'three', version: '0.186.1', path: 'build/three.module.js' });
  assert.deepEqual(parseCdnUrl('https://unpkg.com/@pixiv/three-vrm@3.4.0/lib/three-vrm.module.js'), { host: 'unpkg', name: '@pixiv/three-vrm', version: '3.4.0', path: 'lib/three-vrm.module.js' });
  assert.equal(parseCdnUrl('https://cdn.jsdelivr.net/npm/three/build/three.module.js'), null);
  assert.equal(parseCdnUrl('https://esm.sh/three@0.186.1'), null);
});

test('cdn: untar reads npm tarballs and refuses paths outside the target', () => {
  const header = (name, size, type = '0') => {
    const h = Buffer.alloc(512);
    h.write(name, 0, 'utf8');
    h.write('0000644\0', 100); h.write('0000000\0', 108); h.write('0000000\0', 116);
    h.write(size.toString(8).padStart(11, '0') + '\0', 124);
    h.write('00000000000\0', 136); h.write('        ', 148); h.write(type, 156); h.write('ustar\0', 257); h.write('00', 263);
    let sum = 0; for (const b of h) sum += b;
    h.write(sum.toString(8).padStart(6, '0') + '\0 ', 148);
    return h;
  };
  const file = (name, text) => { const body = Buffer.from(text); const pad = Buffer.alloc((512 - (body.length % 512)) % 512); return Buffer.concat([header(name, body.length), body, pad]); };
  const tar = Buffer.concat([file('package/package.json', '{"name":"x","version":"1.0.0","module":"lib/x.js"}'), file('package/lib/x.js', 'export const x = 1;'), file('package/../../evil.js', 'bad'), Buffer.alloc(1024)]);
  const dir = tmp();
  try {
    const n = untar(tar, dir);
    assert.equal(n, 2);
    assert.equal(readFileSync(join(dir, 'lib/x.js'), 'utf8'), 'export const x = 1;');
    assert.equal(packageFile(dir, ''), join(dir, 'lib/x.js'));
    assert.equal(packageFile(dir, '../outside.js'), null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('cdn: findInstalled only accepts the exact version', () => {
  const dir = tmp();
  try {
    mkdirSync(join(dir, 'node_modules/three'), { recursive: true });
    writeFileSync(join(dir, 'node_modules/three/package.json'), '{"name":"three","version":"0.186.1"}');
    mkdirSync(join(dir, 'site/sub'), { recursive: true });
    assert.equal(findInstalled('three', '0.186.1', [join(dir, 'site/sub')]), join(dir, 'node_modules/three'));
    assert.equal(findInstalled('three', '0.185.1', [join(dir, 'site/sub')]), null);
    assert.equal(findInstalled('three', '^0.186.0', [join(dir, 'site/sub')]), null);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('lint rules: every sample matches and every ok text does not', () => {
  const { rules, latest } = loadRules();
  assert.ok(rules.length >= 40);
  const ids = new Set();
  for (const r of rules) {
    assert.ok(!ids.has(r.id), `duplicate ${r.id}`); ids.add(r.id);
    assert.ok(['removed', 'deprecated', 'pitfall'].includes(r.status), r.id);
    assert.ok(r.since <= latest, `${r.id} since`);
    assert.ok(lintText(r.sample, { rules: [r], release: 999 }).length > 0, `${r.id} sample`);
    if (r.ok) assert.equal(lintText(r.ok, { rules: [r], release: 999 }).length, 0, `${r.id} ok`);
  }
});

test('moved vertices: only a mesh that casts, without its own depth material, gets the note', () => {
  const r = loadRules().rules.find((x) => x.id === 'patched-vertex-without-shadow-material');
  const n = (s) => lintText(s, { rules: [r], release: 188 }).length;
  const patch = 'm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex> transformed.y += 1.0;"); };';
  assert.equal(n(patch), 0);                                          // nothing casts
  assert.equal(n(patch + 'sunLight.castShadow = true;'), 0);          // a light alone
  assert.equal(n(patch + 'body.castShadow = false;'), 0);
  assert.equal(n(patch + 'body.castShadow = true;'), 1);
  assert.equal(n(patch + 'body.castShadow = true; body.customDepthMaterial = d;'), 0);
  assert.equal(n('body.castShadow = true; m.onBeforeCompile = (s) => { "vec3 transformed = vec3(position);" };'), 0);
});

test('dithering on the renderer is the right way and gets no warning', () => {
  const r = loadRules().rules.find((x) => x.id === 'material-dithering-on-webgpu');
  const n = (s) => lintText("import * as THREE from 'three/webgpu';" + s, { rules: [r], release: 188 }).length;
  assert.equal(n('renderer.dithering = true;'), 0);
  assert.equal(n('this.renderer.dithering = true;'), 0);
  assert.equal(n('mat.dithering = true;'), 1);
  assert.equal(n('new THREE.MeshStandardNodeMaterial({ dithering: false });'), 0);
  assert.equal(n('new THREE.MeshStandardNodeMaterial({ color: 1, dithering: true });'), 1);
  assert.equal(n('(r as any).dithering = true; r.dithering = true;'), 0);   // a renderer under a short name
  assert.equal(n('new RetroPass({ dithering: true });'), 0);                // another effect's own option
});

test('lint: comments are ignored, URLs are not comments, releases gate rules', () => {
  const src = 'const a = 1; // new THREE.Geometry()\n/* renderer.outputEncoding */\nconst u = "https://unpkg.com/three@0.150.0/build/three.min.js";';
  const stripped = stripComments(src);
  assert.ok(!stripped.includes('Geometry'));
  assert.ok(stripped.includes('https://unpkg.com'));
  const { rules } = loadRules();
  const f = lintText(src, { rules, release: 186 });
  assert.deepEqual(f.map((x) => x.rule), ['umd-build']);
  assert.equal(f[0].severity, 'error');
  assert.equal(f[0].line, 3);
  // Clock is fine before r183 and a warning after.
  assert.equal(lintText('new THREE.Clock()', { rules, release: 182 }).length, 0);
  assert.equal(lintText('new THREE.Clock()', { rules, release: 183 })[0].severity, 'warn');
  // A deprecated API with a removal release becomes an error once removed.
  const enc = lintText('renderer.outputEncoding = x;', { rules, release: 155 })[0];
  assert.equal(enc.severity, 'warn');
  assert.equal(lintText('renderer.outputEncoding = x;', { rules, release: 170 })[0].severity, 'error');
});

test('lint: requires and unless scope rules to the right files', () => {
  const { rules } = loadRules();
  assert.equal(lintText('const b = d3.axisBottom().label("x");', { rules, release: 186 }).length, 0);
  assert.equal(lintText("import { uniform } from 'three/tsl'; uniform(1).label('x');", { rules, release: 186 })[0].rule, 'tsl-label');
  assert.equal(lintText('const m = new THREE.ShaderMaterial({});', { rules, release: 186 }).length, 0);
  const init = rules.find((r) => r.id === 'webgpu-before-init');
  assert.equal(lintText('const r = new THREE.WebGPURenderer(); await r.init();', { rules: [init], release: 186 }).length, 0);
  assert.equal(lintText('const r = new THREE.WebGPURenderer(); r.render(s, c);', { rules: [init], release: 186 }).length, 1);
});

test('lint: markdown only checks code fences, and skips fences marked legacy', () => {
  const md = 'Use `new THREE.Clock()` never.\n\n```js\nconst c = new THREE.Clock();\n```\n\n```js legacy\nrenderer.outputEncoding = THREE.sRGBEncoding;\n```\n';
  const code = markdownCode(md);
  assert.ok(code.includes('Clock'));
  assert.ok(!code.includes('outputEncoding'));
  const { rules } = loadRules();
  const f = lintText(md, { rules, release: 186, ext: '.md' });
  assert.deepEqual(f.map((x) => [x.rule, x.line]), [['clock', 4]]);
});

test('lint: the stale fixture page reports each stale line against r186', () => {
  const r = lintPaths([join(ROOT, 'tests/fixtures/lint/stale.html')], { target: 'r186' });
  const ids = r.results[0].findings.map((f) => f.rule);
  for (const id of ['umd-build', 'examples-js', 'encoding-api', 'physically-correct-lights', 'global-three-addon', 'clock', 'buffer-geometry-aliases']) assert.ok(ids.includes(id), id);
  assert.ok(!ids.includes('geometry-class'), 'the commented Geometry line is ignored');
  assert.ok(r.errors >= 5);
});

test('deprecations: markers are found, dated and matched to rules', () => {
  assert.equal(releaseIn('@deprecated since r183.'), 183);
  assert.equal(releaseIn("warn( 'x' ); // @deprecated, r177"), 177);
  assert.equal(releaseIn('@deprecated since 185.'), 185);
  const dir = tmp();
  try {
    mkdirSync(join(dir, 'src/core'), { recursive: true });
    writeFileSync(join(dir, 'src/core/Thing.js'), [
      '/**', ' * @deprecated since r190. Use Widget instead.', ' */', 'class Thing {', '', '\tconstructor() {', '', "\t\twarnOnce( 'Thing: \"Thing\" has been renamed to \"Widget\".' ); // @deprecated, r190", '', '\t}', '', '}', '',
      'class Clock {', '', '\tconstructor() {', "\t\twarn( 'Clock: This module has been deprecated. Please use THREE.Timer instead.' ); // @deprecated, r183", '\t}', '}',
    ].join('\n'));
    const found = scanDeprecations(dir);
    const thing = found.find((d) => d.symbol === 'Thing');
    assert.ok(thing, JSON.stringify(found));
    assert.equal(thing.release, 190);
    assert.match(thing.message, /renamed to "Widget"/);
    const { rules } = loadRules();
    assert.equal(coveredBy(rules, thing), null);
    assert.equal(coveredBy(rules, found.find((d) => (d.message || '').startsWith('Clock:'))).id, 'clock');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// A one-triangle GLB with a 2x1 PNG texture and a node transform.
function tinyGlb() {
  const png = Buffer.from('89504e470d0a1a0a0000000d4948445200000002000000010806000000f478d4fa0000000d49444154789c63f8cfc0f01f0005000201a3b2d8e10000000049454e44ae426082', 'hex');
  const pos = Buffer.from(new Float32Array([0, 0, 0, 2, 0, 0, 0, 1, 0]).buffer);
  const pad = (b, n = 4) => Buffer.concat([b, Buffer.alloc((n - (b.length % n)) % n)]);
  const bin = pad(Buffer.concat([pos, pad(png)]));
  const json = {
    asset: { version: '2.0', generator: 'tw test' },
    scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, scale: [2, 2, 2] }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 } }, doubleSided: true }],
    textures: [{ source: 0 }], images: [{ bufferView: 1, mimeType: 'image/png' }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [2, 1, 0] }],
    bufferViews: [{ buffer: 0, byteOffset: 0, byteLength: pos.length }, { buffer: 0, byteOffset: pos.length, byteLength: png.length }],
    buffers: [{ byteLength: bin.length }],
    extensionsUsed: ['KHR_draco_mesh_compression'],
  };
  const jb = pad(Buffer.from(JSON.stringify(json)), 4);
  const jsonChunk = Buffer.concat([Buffer.from(Uint32Array.of(jb.length, 0x4e4f534a).buffer), jb]);
  const binChunk = Buffer.concat([Buffer.from(Uint32Array.of(bin.length, 0x004e4942).buffer), bin]);
  const total = 12 + jsonChunk.length + binChunk.length;
  return Buffer.concat([Buffer.from(Uint32Array.of(0x46546c67, 2, total).buffer), jsonChunk, binChunk]);
}

test('glb: parses chunks, counts, texture pixels, bounds with node transforms, decoder needs', () => {
  const buf = tinyGlb();
  const { json, bin } = parseGlb(buf);
  assert.equal(json.asset.generator, 'tw test');
  assert.ok(bin.length > 36);
  const dir = tmp();
  try {
    const f = join(dir, 'tri.glb');
    writeFileSync(f, buf);
    const r = report(loadModel(f));
    assert.equal(r.triangles, 1);
    assert.equal(r.vertices, 3);
    assert.equal(r.drawCalls, 1);
    assert.equal(r.largestImage, 2);
    assert.deepEqual(r.bounds.size, [4, 2, 0]);
    assert.equal(r.doubleSided, 1);
    assert.ok(r.needs[0].startsWith('KHR_draco_mesh_compression'));
    assert.ok(r.warn.some((w) => w.includes('without normals')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
  assert.deepEqual(imageSize(Buffer.from('89504e470d0a1a0a0000000d49484452000000400000002008060000', 'hex')), { type: 'image/png', width: 64, height: 32 });
});

test('glb: a mesh reused by plain nodes costs a draw call per node, an instanced node one', () => {
  const dir = tmp();
  try {
    const f = join(dir, 'r.gltf');
    const plain = Array.from({ length: 60 }, (_, i) => ({ mesh: 0, translation: [i, 0, 0] }));
    writeFileSync(f, JSON.stringify({
      asset: { version: '2.0' }, extensionsUsed: ['EXT_mesh_gpu_instancing'],
      scene: 0, scenes: [{ nodes: plain.map((_, i) => i).concat([60]) }],
      nodes: plain.concat([{ mesh: 1, extensions: { EXT_mesh_gpu_instancing: { attributes: { TRANSLATION: 1 } } } }]),
      meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }, { primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ componentType: 5126, type: 'VEC3', count: 3, min: [0, 0, 0], max: [1, 1, 0] }, { componentType: 5126, type: 'VEC3', count: 40 }],
    }));
    const r = report(loadModel(f));
    assert.equal(r.drawCalls, 61);
    assert.equal(r.triangles, 100);
    assert.ok(r.warn.some((w) => w.startsWith('59 nodes repeat a mesh')), r.warn.join('; '));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('glb: bounds dequantize normalized KHR_mesh_quantization positions', () => {
  const dir = tmp();
  try {
    const f = join(dir, 'q.gltf');
    writeFileSync(f, JSON.stringify({
      asset: { version: '2.0' }, extensionsUsed: ['KHR_mesh_quantization'], extensionsRequired: ['KHR_mesh_quantization'],
      scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, scale: [2, 2, 2] }], meshes: [{ primitives: [{ attributes: { POSITION: 0 } }] }],
      accessors: [{ componentType: 5122, normalized: true, type: 'VEC3', count: 3, min: [-32767, 0, -32768], max: [32767, 32767, 0] }],
    }));
    assert.deepEqual(report(loadModel(f)).bounds.size, [4, 2, 2]);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('glb: warns on blended double-sided cards and texture sides that are not multiples of 4', () => {
  const dir = tmp();
  const png = (w, h) => { const b = Buffer.from('89504e470d0a1a0a0000000d494844520000000000000000080600000000000000', 'hex'); b.writeUInt32BE(w, 16); b.writeUInt32BE(h, 20); return b; };
  const model = (alphaMode, uri) => JSON.stringify({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }],
    meshes: [{ primitives: [{ attributes: { POSITION: 0 }, material: 0 }] }],
    materials: [{ alphaMode, doubleSided: true, pbrMetallicRoughness: { baseColorTexture: { index: 0 } } }],
    textures: [{ source: 0 }], images: [{ uri }],
    accessors: [{ componentType: 5126, type: 'VEC3', count: 3, min: [0, 0, 0], max: [1, 1, 0] }],
  });
  try {
    writeFileSync(join(dir, 'odd.png'), png(1002, 600));
    writeFileSync(join(dir, 'ok.png'), png(64, 32));
    writeFileSync(join(dir, 'cards.gltf'), model('BLEND', 'odd.png'));
    writeFileSync(join(dir, 'clean.gltf'), model('MASK', 'ok.png'));
    const bad = report(loadModel(join(dir, 'cards.gltf'))).warn;
    assert.ok(bad.some((w) => w.startsWith('1 material(s) are alphaMode BLEND and double-sided')), bad.join('; '));
    assert.ok(bad.some((w) => w.startsWith('1 texture(s) with a side that is not a multiple of 4')), bad.join('; '));
    const good = report(loadModel(join(dir, 'clean.gltf'))).warn;
    assert.ok(!good.some((w) => w.includes('BLEND') || w.includes('multiple of 4')), good.join('; '));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('pixels: a flat-shaded object on a background is not a blank canvas', () => {
  const base = { background: '#000000', meanLuma: 0.5 };
  assert.ok(pixelWarnings({ ...base, colours: 1, coverage: 0 })[0].includes('one flat colour'));
  assert.ok(pixelWarnings({ ...base, colours: 2, coverage: 0.0001 })[0].includes('one flat colour'));
  assert.deepEqual(pixelWarnings({ ...base, colours: 2, coverage: 0.09 }), []);
});

test('page: a query or hash on a local folder or file goes on the served URL', async () => {
  const dir = tmp();
  try {
    writeFileSync(join(dir, 'index.html'), '<!doctype html>');
    for (const [t, tail] of [[dir + '?model=x.glb', '/index.html?model=x.glb'], [join(dir, 'index.html') + '#top', '/index.html#top'], [dir, '/index.html']]) {
      const r = await resolveTarget(t);
      try { assert.ok(r.url.endsWith(tail), r.url); } finally { await r.server.close(); }
    }
    await assert.rejects(resolveTarget(join(dir, 'nope') + '?a=1'), /not found/);
    if (process.platform === 'win32') {
      // Git Bash leaves /c/... unconverted in an argument that holds a '?'
      const msys = '/' + dir[0].toLowerCase() + dir.slice(2).split(String.fromCharCode(92)).join('/') + '?m=1';
      const r = await resolveTarget(msys);
      try { assert.ok(r.url.endsWith('/index.html?m=1'), r.url); } finally { await r.server.close(); }
    }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('runs: leak cycles flag steady growth, not warm-up or flat counters', () => {
  const s = (g, t) => ({ geometries: g, textures: t, programs: 2, heapMB: 5 });
  const leak = cycleGrowth([s(1, 1), s(2, 1), s(3, 1), s(4, 1), s(5, 1)]);
  assert.equal(leak.leaks.length, 1);
  assert.ok(leak.leaks[0].startsWith('geometries grow by about 1 per cycle'));
  assert.deepEqual(cycleGrowth([s(1, 1), s(4, 3), s(4, 3), s(4, 3), s(4, 3)]).leaks, [], 'first-cycle warm-up is not a leak');
  assert.deepEqual(cycleGrowth([s(1, 1), s(2, 1), s(3, 1), s(2, 1), s(3, 1)]).leaks, [], 'falling back is not a steady leak');
  assert.equal(cycleGrowth([{ geometries: null }, { geometries: null }]).counters.geometries, undefined);
});

test('runs: perf --ab order alternates A B, B A and the fit takes a straight drift out', () => {
  assert.deepEqual(abOrder(1), ['A', 'B']);
  assert.deepEqual(abOrder(4).join(''), 'ABBAABBA');
  // Same page, frame time rising 0.3 ms a run: one A then one B would read as "B slower".
  const order = abOrder(4);
  const same = abCompare(order, order.map((_, i) => ({ p95: 12 + 0.3 * i })));
  assert.deepEqual([same.delta, same.noise, same.drift, same.verdict], [0, 0.05, 0.3, 'within noise'], 'nothing left over: the clock step alone sets the floor');
  assert.deepEqual(same.a.values, [12, 12.9, 13.2, 14.1]);
  // B really 2 ms slower under a 0.5 ms a run drift, with some run-to-run noise.
  const jitter = [0.1, -0.1, 0.05, -0.05, 0.1, 0, -0.1, 0.05];
  const slow = abCompare(order, order.map((p, i) => ({ p95: 12 + 0.5 * i + jitter[i] + (p === 'B' ? 2 : 0) })));
  assert.deepEqual([slow.delta, slow.noise, slow.drift, slow.verdict], [1.91, 0.15, 0.5, 'B slower']);
});

test('runs: two identical pages get a winner in 1 of 20 comparisons or fewer, and more rounds see smaller gaps', () => {
  let s = 12345;
  const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(2 * Math.PI * rnd());
  // Runs of 18 ms with 0.3 ms of run-to-run noise and a drift of up to 0.3 ms a run, read to 0.1 ms.
  const share = (rounds, gap, n = 1500) => {
    let named = 0;
    for (let k = 0; k < n; k++) {
      const order = abOrder(rounds), drift = rnd() * 0.3;
      const r = abCompare(order, order.map((p, i) => ({ p95: Math.round((18 + drift * i + (p === 'B' ? gap : 0) + 0.3 * gauss()) * 10) / 10 })));
      if (r.verdict !== 'within noise') named++;
    }
    return named / n;
  };
  for (const rounds of [2, 3, 4, 8]) assert.ok(share(rounds, 0) < 0.065, `identical pages, ${rounds} rounds`);
  const seen = [3, 4, 8].map((rounds) => share(rounds, 0.5));
  assert.ok(seen[0] < seen[1] && seen[1] < seen[2] && seen[2] > 0.75, `a 0.5 ms gap is seen in ${seen}`);
});

test('runs: abCompare calls a gap only past the noise floor, and needs two runs a page for one', () => {
  const order = abOrder(2); // A B B A
  const runs = (a1, b1, b2, a2) => [a1, b1, b2, a2].map((p95) => ({ p95, p50: p95 / 2 }));
  const slower = abCompare(order, runs(10, 13, 13.4, 10.2));
  assert.deepEqual([slower.a.median, slower.b.median, slower.delta, slower.noise, slower.verdict], [10.1, 13.2, 3.1, 2.86, 'B slower']);
  assert.equal(abCompare(order, runs(10, 8, 8.2, 10.1)).verdict, 'B faster');
  const tie = abCompare(order, runs(10, 10.5, 9.4, 11));
  assert.deepEqual([tie.delta, tie.noise, tie.verdict], [-0.55, 12.22, 'within noise'], 'four runs that differ by 1.6 ms say nothing about a 0.55 ms gap');
  const p50 = abCompare(order, runs(10, 13, 13.4, 10.2), 'p50');
  assert.deepEqual([p50.key, p50.delta], ['p50', 1.55]);
  const one = abCompare(abOrder(1), [{ p95: 10 }, { p95: 12 }]);
  assert.deepEqual([one.delta, one.noise, one.drift], [2, null, null]);
  assert.ok(one.verdict.startsWith('no noise floor'), one.verdict);
  assert.throws(() => abCompare(['A', 'A'], [{ p95: 1 }, { p95: 2 }]), /at least one run of each page/);
});

test('shaders: error lines get their source context, grouped by line', () => {
  const src = ['a', 'b', 'c', 'd', 'e', 'f'].join('NL');
  const ctx = errorContext(src.split('NL').join(String.fromCharCode(10)), "ERROR: 0:4: 'x' : undeclared identifier" + String.fromCharCode(10) + "ERROR: 0:4: 'constructor' : not enough data", 1);
  assert.deepEqual(ctx, ["line 4: 'x' : undeclared identifier; 'constructor' : not enough data", '     3 | c', '>    4 | d', '     5 | e']);
  const text = formatShaders({ backend: 'webgl', programs: [{ id: 1, type: 'ShaderMaterial', name: 'glow', usedTimes: 1, materials: [], linked: false, programLog: 'Fragment shader is not compiled.', vertex: { log: '', source: 'v' }, fragment: { log: '', source: 'f' } }] });
  assert.ok(text.includes('1 FAILED') && text.includes('program: Fragment shader is not compiled.'), text);
});

test('args: --sweep splits on the last lone =, keeping == and !=', () => {
  assert.deepEqual(parseSweep("find('knot').material.roughness=0, 0.5 ,1"), { lhs: "find('knot').material.roughness", values: ['0', '0.5', '1'] });
  assert.deepEqual(parseSweep("scene.children.find((o) => o.name == 'a').visible=true,false"), { lhs: "scene.children.find((o) => o.name == 'a').visible", values: ['true', 'false'] });
  assert.throws(() => parseSweep('roughness'), /--sweep needs/);
});

test('actions: parse the input burst language and map keys for CDP', () => {
  assert.deepEqual(parseActions('key KeyW 500; click 480,270; drag 10,20 30,40 5; wheel 5,5 -120; wait 100; type hi there; move 1.5,2'), [
    { op: 'key', key: 'KeyW', hold: 500 },
    { op: 'click', at: [480, 270], button: 'left' },
    { op: 'drag', from: [10, 20], to: [30, 40], steps: 5 },
    { op: 'wheel', at: [5, 5], dy: -120, dx: 0 },
    { op: 'wait', ms: 100 },
    { op: 'type', text: 'hi there' },
    { op: 'move', at: [1.5, 2] },
  ]);
  assert.deepEqual(keyInfo('w'), { key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87, text: 'w' });
  assert.equal(keyInfo('ArrowLeft').text, undefined);
  assert.equal(keyInfo('Space').key, ' ');
  assert.throws(() => parseActions('jump'), /unknown action/);
  assert.throws(() => parseActions('click 3'), /point x,y/);
  assert.throws(() => parseActions('key Frobnicate'), /unknown key/);
});

test('kb: frontmatter subset, release ranges, sections, tokens', () => {
  const { data, body } = parseFrontmatter('---\ntitle: "Color: management"\ntags: [color, "srgb, linear"]\nsources:\n  - https://a.example/x#frag\n  - https://b.example\napplies_to: ">=r152"\nstatus: current # comment\n---\n## Essentials\nx\n## Notes\n- 2026-09-26: y\n');
  assert.equal(data.title, 'Color: management');
  assert.deepEqual(data.tags, ['color', 'srgb, linear']);
  assert.deepEqual(data.sources, ['https://a.example/x#frag', 'https://b.example']);
  assert.equal(data.status, 'current');
  assert.deepEqual(Object.keys(sections(body)), ['Essentials', 'Notes']);
  assert.deepEqual(parseRange('>=r152'), { min: 152, max: Infinity });
  assert.deepEqual(parseRange('r150-r159'), { min: 150, max: 159 });
  assert.deepEqual(parseRange('<r152'), { min: 0, max: 151 });
  assert.equal(parseRange('recent'), null);
  assert.deepEqual(tokens('How do I load GLTF models with textures?'), ['load', 'gltf', 'model', 'texture']);
});

test('versions: semver comparison with prereleases', () => {
  assert.equal(compareVersions('0.185.1', '0.186.1'), -1);
  assert.equal(compareVersions('10.0.0', '9.9.9'), 1);
  assert.equal(compareVersions('10.0.0-alpha.1', '10.0.0'), -1);
  assert.equal(compareVersions('^0.186.1', '0.186.1'), 0);
});

test('versions: a package that npm says nothing about is not current', async () => {
  // A registry of our own: `down` names the packages it has no answer for, everything else is at `latest`
  const versions = async (down, latest, args) => {
    const server = createServer((req, res) => {
      const pkg = decodeURIComponent(req.url.replace(/^\/-\/package\/|\/dist-tags$/g, ''));
      const ok = req.url.endsWith('/dist-tags') && !down(pkg);
      res.writeHead(ok ? 200 : 503, { 'content-type': 'application/json' }).end(ok ? JSON.stringify({ latest }) : '{}');
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    const env = { ...process.env, npm_config_registry: `http://127.0.0.1:${server.address().port}`, npm_config_fetch_retries: '0' };
    const p = spawn(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'versions', ...args], { env });
    let out = '';
    p.stdout.on('data', (d) => { out += d; });
    const code = await new Promise((r) => p.on('close', r));
    server.close();
    return { code, out, last: out.trim().split('\n').pop() };
  };
  const three = (p) => p === 'three';
  let r = await versions(three, '0.0.1', ['--check']);
  assert.equal(r.code, 2, r.out);
  assert.match(r.last, /^NOT CHECKED: npm gave no version for 1 of \d+ packages \(three\)/);
  assert.doesNotMatch(r.out, /are current with npm/);
  r = await versions(three, '0.0.1', []);
  assert.equal(r.code, 0);
  r = await versions(three, '999.0.0', ['--check', '--json']);
  assert.equal(r.code, 1, 'a package that is behind is the finding');
  const report = JSON.parse(r.out);
  assert.equal(report.unknown, 1);
  assert.ok(report.behind > 5);
  r = await versions(three, '999.0.0', ['--check']);
  assert.match(r.out, /\d+ package\(s\) behind.*\nNOT CHECKED: .*\(three\)/);
  r = await versions(() => false, '0.0.1', ['--check']);
  assert.equal(r.code, 0, r.out);
  assert.match(r.last, /are current with npm$/);
});

test('eval: renderer, scene and camera come from the page globals, else from __tw.target()', () => {
  const target = { renderer: { info: { calls: 3 } }, scene: 's', camera: 'c' };
  const ctx = vm.createContext({});
  ctx.window = ctx;
  ctx.__tw = { target: () => target };
  assert.equal(vm.runInContext(evalWithTarget('renderer.info.calls'), ctx), 3);
  assert.equal(vm.runInContext(evalWithTarget('JSON.stringify([scene, camera])'), ctx), '["s","c"]');
  vm.runInContext('let camera = "page camera"', ctx); // top-level let is not on window
  assert.equal(vm.runInContext(evalWithTarget('camera'), ctx), 'page camera');
  assert.equal(vm.runInContext(evalWithTarget('1 + 1 // trailing comment'), ctx), 2);
  delete ctx.__tw;
  assert.equal(vm.runInContext(evalWithTarget('typeof renderer'), ctx), 'undefined');
});

test('proc: Windows gets one quoted command string with shell, others get args', () => {
  assert.deepEqual(cmdSpec('npm', ['view', 'three', '--json'], { stdio: 'pipe' }, 'linux'), ['npm', ['view', 'three', '--json'], { stdio: 'pipe' }]);
  assert.deepEqual(cmdSpec('npm', ['pack', 'three@0.186.1', 'a b'], {}, 'win32'), ['npm.cmd pack three@0.186.1 "a b"', [], { shell: true }]);
  assert.equal(quoteWin('say "hi"'), '"say ""hi"""');
});

test('digest: favicon 404 is noise, three deprecation warnings are singled out', () => {
  const d = digestLogs({
    console: [
      { type: 'warning', text: 'THREE.Clock: This module has been deprecated. Please use THREE.Timer instead.' },
      { type: 'warning', text: 'some library: deprecated option' },
    ],
    exceptions: [],
    network: [{ status: 404, url: 'http://127.0.0.1:5173/favicon.ico' }, { status: 404, url: 'http://127.0.0.1:5173/model.glb' }],
    counts: {},
  });
  assert.deepEqual(d.network, ['404 http://127.0.0.1:5173/model.glb']);
  assert.equal(d.deprecations.length, 1);
  assert.equal(d.warnings.length, 2);
});

test('kb: em dashes are found in prose, not in code fences', () => {
  const d = String.fromCharCode(0x2014);
  assert.equal(emDashLine(`# T\n\nplain line\n`), 0);
  assert.equal(emDashLine(`# T\n\`\`\`js\n// a ${d} b\n\`\`\`\nprose ${d} here\n`), 5);
});

test('runs: frame stats, luma grid and run comparison', async () => {
  const { frameStats, lumaGrid, compareRuns } = await import('../scripts/lib/runs.mjs');
  const f = frameStats([16, 16, 16, 17, 50]);
  assert.equal(f.frames, 5); assert.equal(f.p50, 16); assert.equal(f.max, 50); assert.equal(f.over33, 1);
  const img = { width: 4, height: 2, data: new Uint8Array(4 * 2 * 4).fill(255) };
  assert.deepEqual(lumaGrid(img, { cols: 2, rows: 1 }).data, [255, 255]);
  const base = { renderer: { drawCalls: 3, backend: 'WebGPU' }, scene: { meshes: 2, types: { Mesh: 2 } }, problems: ['old warning'], pixels: { meanLuma: 0.4, grid: { cols: 2, rows: 1, data: [10, 10] } } };
  assert.deepEqual(compareRuns(base, base), []);
  const after = { renderer: { drawCalls: 5, backend: 'WebGPU' }, scene: { meshes: 3, types: { Mesh: 3 } }, problems: ['new error'], pixels: { meanLuma: 0.5, grid: { cols: 2, rows: 1, data: [10, 200] } } };
  const c = compareRuns(base, after);
  assert.ok(c.includes('draw calls 3 -> 5 (+2)'), c.join('\n'));
  assert.ok(c.includes('Mesh 2 -> 3'));
  assert.ok(c.includes('NEW new error') && c.includes('gone old warning'));
  assert.ok(c.some((l) => l.startsWith('pixels: 50% of the frame changed · region x 0.5-1')), c.join('\n'));
});

test('vendor: import specifiers and import map resolution', () => {
  const src = `import * as THREE from 'three';\nimport { a } from "./a.js";\nexport { b } from './b.js';\nimport './side.js';\nconst m = await import('lenis');\nconst s = "import x from 'not-this'";`;
  assert.deepEqual(importSpecifiers(src).sort(), ['./a.js', './b.js', './side.js', 'lenis', 'three']);
  const imports = { three: 'https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js', 'three/addons/': 'https://cdn.jsdelivr.net/npm/three@0.186.1/examples/jsm/' };
  assert.equal(resolveBare('three', imports), imports.three);
  assert.equal(resolveBare('three/addons/controls/OrbitControls.js', imports), imports['three/addons/'] + 'controls/OrbitControls.js');
  assert.equal(resolveBare('gsap', imports), null);
});

test('vendor: copies only reached files, follows relative and mapped imports, rewrites the map', async () => {
  const dir = tmp();
  try {
    const pkg = join(dir, 'node_modules', 'fakelib');
    mkdirSync(join(pkg, 'addons'), { recursive: true });
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'fakelib', version: '1.2.3', module: 'main.js' }));
    writeFileSync(join(pkg, 'main.js'), "export * from './core.js';\n");
    writeFileSync(join(pkg, 'core.js'), 'export const x = 1;\n');
    writeFileSync(join(pkg, 'unused.js'), 'export const y = 2;\n');
    writeFileSync(join(pkg, 'addons', 'thing.js'), "import { x } from 'fakelib';\nexport const t = x;\n");
    const html = `<!doctype html><script type="importmap">
{ "imports": { "fakelib": "https://cdn.jsdelivr.net/npm/fakelib@1.2.3", "fakelib/addons/": "https://cdn.jsdelivr.net/npm/fakelib@1.2.3/addons/" } }
</script><script type="module">
// import 'fakelib/addons/commented.js';
import { t } from 'fakelib/addons/thing.js';
</script>`;
    writeFileSync(join(dir, 'index.html'), html);
    const r = await vendorPage(join(dir, 'index.html'), { roots: [dir], offline: true });
    assert.deepEqual(r.files.map((f) => f.file).sort(), ['vendor/fakelib@1.2.3/addons/thing.js', 'vendor/fakelib@1.2.3/core.js', 'vendor/fakelib@1.2.3/main.js']);
    assert.deepEqual(r.warnings, []);
    const out = readFileSync(join(dir, 'index.html'), 'utf8');
    assert.ok(out.includes('"fakelib": "./vendor/fakelib@1.2.3/main.js"'), out);
    assert.ok(out.includes('"fakelib/addons/": "./vendor/fakelib@1.2.3/addons/"'), out);
    assert.ok(!out.includes('cdn.jsdelivr.net'));
    const again = await vendorPage(join(dir, 'index.html'), { roots: [dir], offline: true });
    assert.equal(again.files.length, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('vendor: files a module fetches by new URL(..., import.meta.url) are copied, not scanned', async () => {
  assert.deepEqual(metaUrlAssets("const A = new URL( '../libs/dec/dec.wasm', import.meta.url ).toString();\n// new URL('./gone.js', import.meta.url)\nnew URL(\"./w.js\", import.meta.url);\nnew URL('https://x.org/a', import.meta.url);"), ['../libs/dec/dec.wasm', './gone.js', './w.js']);
  const dir = tmp();
  try {
    const pkg = join(dir, 'node_modules', 'fakelib');
    mkdirSync(join(pkg, 'loaders'), { recursive: true });
    mkdirSync(join(pkg, 'libs', 'dec'), { recursive: true });
    writeFileSync(join(pkg, 'package.json'), JSON.stringify({ name: 'fakelib', version: '1.2.3', module: 'main.js' }));
    writeFileSync(join(pkg, 'loaders', 'DecLoader.js'), "const WASM = new URL( '../libs/dec/dec.wasm', import.meta.url ).toString();\nconst JS = new URL( '../libs/dec/wrapper.js', import.meta.url ).toString();\nexport class DecLoader {}\n");
    writeFileSync(join(pkg, 'libs', 'dec', 'dec.wasm'), Buffer.from([0, 97, 115, 109]));
    writeFileSync(join(pkg, 'libs', 'dec', 'wrapper.js'), "var Module = {}; import('not-a-module');\n");
    writeFileSync(join(pkg, 'libs', 'dec', 'unused.wasm'), Buffer.from([0]));
    writeFileSync(join(dir, 'index.html'), `<script type="importmap">{ "imports": { "fakelib/": "https://cdn.jsdelivr.net/npm/fakelib@1.2.3/" } }</script>
<script type="module">import { DecLoader } from 'fakelib/loaders/DecLoader.js';</script>`);
    const r = await vendorPage(join(dir, 'index.html'), { roots: [dir], offline: true });
    assert.deepEqual(r.files.map((f) => f.file).sort(), ['vendor/fakelib@1.2.3/libs/dec/dec.wasm', 'vendor/fakelib@1.2.3/libs/dec/wrapper.js', 'vendor/fakelib@1.2.3/loaders/DecLoader.js']);
    assert.deepEqual(r.warnings, []);
    assert.ok(existsSync(join(dir, 'vendor', 'fakelib@1.2.3', 'libs', 'dec', 'dec.wasm')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('generateAssets writes a template asset the repository does not hold, once', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-gen-test-'));
  try {
    const t = listTemplates(ROOT).find((x) => x.name === 'splats');
    assert.deepEqual(await generateAssets(t, dir, ROOT), ['scene.splat']);
    assert.equal(readFileSync(join(dir, 'scene.splat')).length, 24000 * 32);
    assert.deepEqual(await generateAssets(t, dir, ROOT), []);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// tw look: graded copies of a render must score in order, and a fitted LUT must win back 15+ points.
test('look score ranks graded renders and the fitted LUT raises the score', async () => {
  const { lookScore, fitTransfer, buildLut, applyLut, rgbToOklab, oklabToRgb, lutToCube } = await import('../scripts/lib/look.mjs');
  // A synthetic "scene": dark blue sky gradient, an orange ball, light speckles; render and reference differ in layout.
  const scene = (shift) => {
    const width = 160, height = 100, data = Buffer.alloc(width * height * 4);
    for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
      const o = (y * width + x) * 4, dx = x - 60 - shift, dy = y - 50;
      let c = [10 + y / 4, 14 + y / 4, 30 + y / 3];
      if (dx * dx + dy * dy < 600) c = [230 - dy, 110 - dy, 50];
      if ((x * 7 + y * 13 + shift) % 97 === 0) c = [240, 235, 225];
      data[o] = c[0]; data[o + 1] = c[1]; data[o + 2] = c[2]; data[o + 3] = 255;
    }
    return { width, height, data };
  };
  const grade = (im, t) => {
    const d = Buffer.from(im.data);
    for (let o = 0; o < d.length; o += 4) {
      const [L, a, b] = rgbToOklab(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255);
      const v = oklabToRgb(0.5 + (L - 0.5) * (1 - 0.5 * t) + 0.12 * t, a * (1 - 0.6 * t) + 0.04 * t, b * (1 - 0.6 * t) - 0.06 * t);
      d[o] = v[0] * 255; d[o + 1] = v[1] * 255; d[o + 2] = v[2] * 255;
    }
    return { ...im, data: d };
  };
  const ref = scene(0), ren = scene(30);
  const scores = [0, 0.25, 0.5, 0.75, 1].map((t) => lookScore(grade(ren, t), ref).score);
  for (let i = 1; i < scores.length; i++) assert.ok(scores[i] < scores[i - 1], `scores not in order: ${scores}`);
  assert.ok(scores[0] > 80, `same grade, other layout should score high: ${scores[0]}`);
  const bad = grade(ren, 0.8), lut = buildLut(fitTransfer(bad, ref), 17);
  const after = lookScore(applyLut(bad, lut), ref).score, before = lookScore(bad, ref).score;
  assert.ok(after - before >= 15, `LUT gain ${before} -> ${after}`);
  assert.match(lutToCube(lut), /^TITLE .*\nLUT_3D_SIZE 17\n/);
});

// tw look --grid: one washed-out region barely moves the global score but must be the only cell flagged.
test('look --grid flags only the region that went grey', async () => {
  const { lookScore, regionGrid, rgbToOklab, oklabToRgb } = await import('../scripts/lib/look.mjs');
  const width = 160, height = 90, data = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const o = y * width * 4 + x * 4;
    data[o] = 60 + x; data[o + 1] = 90 + (y >> 1); data[o + 2] = 200 - x / 2; data[o + 3] = 255;
  }
  const ref = { width, height, data }, d = Buffer.from(data);
  for (let y = 0; y < height / 3; y++) for (let x = (width * 3) / 4; x < width; x++) {
    const o = y * width * 4 + x * 4, [L, a, b] = rgbToOklab(d[o] / 255, d[o + 1] / 255, d[o + 2] / 255);
    const v = oklabToRgb(L, a * 0.2, b * 0.2);
    d[o] = v[0] * 255; d[o + 1] = v[1] * 255; d[o + 2] = v[2] * 255;
  }
  const ren = { width, height, data: d }, g = regionGrid(ren, ref, 4, 3);
  assert.deepEqual(g.flagged, ['r1c4']);
  assert.ok(g.cells[3].flags.includes('too grey') && g.cells[3].chromaRatio < 0.4, JSON.stringify(g.cells[3]));
  assert.ok(lookScore(ren, ref).score > 80, 'global score should hide a one-cell problem');
  assert.deepEqual(regionGrid(ref, ref, 4, 3).flagged, []);
});

test('tw look CLI prints a score, writes the sheet and LUT, and fails below --min', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-look-'));
  const img = (r, g, b) => { const data = Buffer.alloc(32 * 32 * 4); for (let i = 0; i < data.length; i += 4) { data[i] = r + (i % 50); data[i + 1] = g; data[i + 2] = b; data[i + 3] = 255; } return encodePng({ width: 32, height: 32, data }); };
  writeFileSync(join(dir, 'a.png'), img(40, 60, 120)); writeFileSync(join(dir, 'b.png'), img(200, 120, 40));
  const tw = resolve(dirname(fileURLToPath(import.meta.url)), '../scripts/tw.mjs');
  const r = spawnSync(process.execPath, [tw, 'look', join(dir, 'a.png'), join(dir, 'b.png'), '--min', '90', '--sheet', join(dir, 's.png'), '--fit', join(dir, 'f.cube')], { encoding: 'utf8' });
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, /look score [\d.]+\/100 \(min 90\) FAIL/);
  assert.ok(existsSync(join(dir, 's.png')) && existsSync(join(dir, 'f.cube')));
  const wide = Buffer.alloc(64 * 32 * 4, 128); writeFileSync(join(dir, 'w.png'), encodePng({ width: 64, height: 32, data: wide }));
  const g = spawnSync(process.execPath, [tw, 'look', join(dir, 'a.png'), join(dir, 'w.png'), '--grid', '2x2'], { encoding: 'utf8' });
  assert.match(g.stdout, /CHECK grid: aspect differs/);
  assert.equal(spawnSync(process.execPath, [tw, 'look', join(dir, 'a.png'), join(dir, 'b.png'), '--grid', '0x3'], { encoding: 'utf8' }).status, 1);
  rmSync(dir, { recursive: true, force: true });
});

test('globe sphereMath: great-circle loops and arc crossings', async () => {
  const { latLonToUnit: ll, pointInSphericalPolygon: inside, arcIntersection } = await import('../templates/globe/sphereMath.mjs');
  const loop = [ll(10, 0), ll(10, 40), ll(40, 40), ll(40, 0)];
  assert.equal(inside(ll(25, 20), loop), true);
  assert.equal(inside(ll(5, 20), loop), false);
  // The 10N-to-10N edge is a great circle that bulges to about 10.63N at 20E,
  // so 10.5N is outside the loop although a latitude box would call it inside.
  assert.equal(inside(ll(10.5, 20), loop), false);
  assert.equal(inside(ll(10.8, 20), loop), true);
  assert.equal(inside(ll(-25, 200), loop), false); // far hemisphere
  const p = arcIntersection(ll(0, -10), ll(0, 10), ll(-10, 0), ll(10, 0));
  assert.ok(p && Math.abs(p[0] - 1) < 1e-9 && Math.abs(p[1]) < 1e-9 && Math.abs(p[2]) < 1e-9);
  assert.equal(arcIntersection(ll(0, -10), ll(0, 10), ll(5, 20), ll(10, 20)), null);
});

test('hit-effects GLSL blocks match the fixture page tw shaders compiles', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-shaders/references/hit-effects.md'), 'utf8');
  const page = readFileSync(join(ROOT, 'tests/fixtures/pages/hit-fx/index.html'), 'utf8');
  const blocks = [...md.matchAll(/```glsl\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.equal(blocks.length, 11);
  for (const b of blocks) assert.ok(page.includes(b), `fixture is missing or differs from block ${b.split('\n')[0]}`);
});

test('hit-effects TSL blocks match the fixture page, in order', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-shaders/references/hit-effects-tsl.md'), 'utf8');
  const page = readFileSync(join(ROOT, 'tests/fixtures/pages/hit-fx-tsl/index.html'), 'utf8');
  const blocks = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.equal(blocks.length, 7);
  assert.ok(page.includes(blocks.join('')), 'fixture module script differs from the md blocks joined in order');
});

test('clay-material makeClay block matches the fixture page', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-shaders/references/clay-material.md'), 'utf8');
  const page = readFileSync(join(ROOT, 'tests/fixtures/pages/clay/index.html'), 'utf8');
  const blocks = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.equal(blocks.length, 1);
  assert.ok(page.includes(blocks[0]), 'fixture makeClay differs from the md block');
  assert.match(blocks[0], /customProgramCacheKey = \(\) => 'clay-v1:' \+ variant/);
});

test('ray-tracing-in-shaders blocks match the fixture page', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-shaders/references/ray-tracing-in-shaders.md'), 'utf8');
  const page = readFileSync(join(ROOT, 'tests/fixtures/pages/ray-tracing/index.html'), 'utf8');
  const glsl = [...md.matchAll(/```glsl\n([\s\S]*?)```/g)].map((m) => m[1]);
  const js = [...md.matchAll(/```js\n([\s\S]*?)```/g)].map((m) => m[1]);
  assert.equal(glsl.length, 4);
  assert.equal(js.length, 1);
  assert.ok(page.includes(glsl.join('')), 'fixture shader differs from the glsl blocks joined in order');
  assert.ok(page.includes(js[0]), 'fixture makeAccumulator differs from the md block');
  for (const b of glsl) assert.ok(!b.includes('`'), 'a backtick in a glsl block ends the fixture template literal');
});

test('mobile-shell blocks match the fixture page and manifest', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-games/references/mobile-shell.md'), 'utf8');
  const dir = join(ROOT, 'tests/fixtures/pages/mobile-shell');
  const page = readFileSync(join(dir, 'index.html'), 'utf8');
  const get = (lang) => [...md.matchAll(new RegExp('```' + lang + '\\n([\\s\\S]*?)```', 'g'))].map((m) => m[1]);
  for (const b of [...get('html'), ...get('js')]) assert.ok(page.includes(b), `fixture differs from block ${b.split('\n')[0]}`);
  assert.equal(JSON.parse(get('json')[0]).orientation, 'landscape');
  assert.equal(readFileSync(join(dir, 'manifest.webmanifest'), 'utf8'), get('json')[0]);
});

// harvestwright: bellroot https://www.bellroot.fun/ tier A 2026-12-15
test('mobile-shell covers a landing page for a solo playtest', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-games/references/mobile-shell.md'), 'utf8');
  const sec = md.split('## Landing page for a solo playtest')[1].split('## Markup and style')[0];
  assert.match(sec, /harvestwright: bellroot/);
  for (const s of ['hidden', 'click handler', 'git rev-parse --short HEAD', 'release notes', 'aria-live="polite"', 'storage key per channel', 'Welcome back', 'never as a gate', 'src/quality.ts', '`locked`']) {
    assert.ok(sec.includes(s), `missing: ${s}`);
  }
  assert.ok(!sec.includes('```'), 'no fenced block here: fenced blocks in this file must match the fixture page');
  assert.ok(readFileSync(join(ROOT, 'templates/game-starter/src/quality.ts'), 'utf8').includes('locked: boolean'), 'the section relies on the quality state having a locked flag');
});

// harvestwright: five-keeps https://fivekeeps.com/ tier A 2026-12-08
test('mobile-shell covers a live match, iPhone full screen and the home-screen app', () => {
  const md = readFileSync(join(ROOT, 'skills/threewright-games/references/mobile-shell.md'), 'utf8');
  const sec = md.split('## Live matches, iPhone full screen and the home-screen app')[1].split('## Markup and style')[0];
  assert.match(sec, /harvestwright: five-keeps/);
  for (const s of ['does not pause', 'document.fullscreenEnabled', '(display-mode: fullscreen), (display-mode: standalone)', 'navigator.standalone', 'Reload button', 'never during one']) {
    assert.ok(sec.includes(s), `missing: ${s}`);
  }
  assert.ok(!sec.includes('```'), 'no fenced block here: fenced blocks in this file must match the fixture page');
});

// harvestwright: mrdoob-starter-kit-racing https://github.com/mrdoob/Starter-Kit-Racing tier - 2026-11-28
test('tw audio renders a DSP class offline and reports rms and zero crossings within 1%', () => {
  const tw = join(dirname(fileURLToPath(import.meta.url)), '..', 'scripts', 'tw.mjs');
  const fixture = join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'dsp', 'sine.mjs');
  const r = spawnSync(process.execPath, [tw, 'audio', fixture, '--export', 'Sine', '--set', 'hz=440,amp=0.5', '--set', 'hz=1000,amp=1', '--json'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr);
  const [a, b] = JSON.parse(r.stdout);
  assert.deepEqual(a.set, { hz: 440, amp: 0.5 });
  assert.ok(Math.abs(a.rms - 0.5 / Math.SQRT2) / (0.5 / Math.SQRT2) < 0.01, `rms ${a.rms}`);
  assert.ok(Math.abs(a.zcPerSec - 440) / 440 < 0.01, `zc ${a.zcPerSec}`);
  assert.ok(Math.abs(b.rms - Math.SQRT1_2) / Math.SQRT1_2 < 0.01 && Math.abs(b.zcPerSec - 1000) / 1000 < 0.01, JSON.stringify(b));
  assert.ok(a.cpuMsPerSec >= 0);
  const bad = spawnSync(process.execPath, [tw, 'audio', fixture, '--export', 'Nope'], { encoding: 'utf8' });
  assert.notEqual(bad.status, 0);
  assert.match(bad.stderr, /no export Nope/);
});

// harvestwright: lo-tw-touch https://github.com/kevintngo/cinderwatch (phone mode in tools/cdp.js, MIT; written fresh)
test('touch actions parse, and phone metrics carry an orientation', () => {
  assert.deepEqual(parseActions('tap 10,20; tap 1,2 300; swipe 0,0 100,0 160; pinch 50,60 40 120; rotate 844x390'), [
    { op: 'tap', at: [10, 20], hold: 50 }, { op: 'tap', at: [1, 2], hold: 300 },
    { op: 'swipe', from: [0, 0], to: [100, 0], ms: 160 }, { op: 'pinch', at: [50, 60], from: 40, to: 120 },
    { op: 'rotate', size: [844, 390] },
  ]);
  assert.throws(() => parseActions('rotate sideways'), /WxH/);
  assert.equal(deviceMetrics(390, 844, 2, true).screenOrientation.type, 'portraitPrimary');
  assert.equal(deviceMetrics(844, 390, 2, true).screenOrientation.angle, 90);
  assert.equal(deviceMetrics(960, 540, 1, false).screenOrientation, undefined);
  assert.deepEqual(parseInsets('47,0,34,0'), { top: 47, right: 0, bottom: 34, left: 0 });
  assert.throws(() => parseInsets('47,0'), /top,right,bottom,left/);
});

test('pack splits a page into import map, module entries and the rest, and flags unsafe payloads', async () => {
  const { splitPage, payloadProblems } = await import('../scripts/lib/pack.mjs');
  const p = splitPage('<head><script type="importmap">{"imports":{"three":"https://cdn.jsdelivr.net/npm/three@0.186.1/build/three.module.js"}}</script></head><body><script type="module" src="./main.js"></script><script type="module">import "three";</script></body>');
  assert.equal(p.imports.three.endsWith('three.module.js'), true);
  assert.deepEqual(p.modules, [{ src: './main.js' }, { code: 'import "three";' }]);
  assert.equal(/importmap|type="module"/.test(p.rest), false);
  assert.deepEqual(payloadProblems('var a=1;'), []);
  assert.equal(payloadProblems('x="</script>"').length, 1);
  assert.match(payloadProblems('import("https://esm.sh/x")')[0], /remote import/);
});

test('a browser command without an answer ends with an error, and so does a promise that never settles', async () => {
  const silent = new Connection({ addEventListener() {}, send() {} });
  await assert.rejects(silent.send('Page.enable', {}, undefined, 30), /^Error: Page\.enable: no answer from Chrome within 0\.03 s$/);
  assert.equal(silent.pending.size, 0);
  const page = new Page(silent, 'session', 'target');
  page.send = async (method, params, limit) => ({ result: { value: [method, params.timeout, limit] } });
  assert.deepEqual(await page.eval('1', { timeoutMs: 5000 }), ['Runtime.evaluate', 5000, 125000]);
});

test('a browser that does not start is stopped, and its profile folder goes', async () => {
  const dir = tmp(), keep = { ...process.env };
  const deaf = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: ['ignore', 'ignore', 'pipe'] });
  await assert.rejects(devtoolsUrl(deaf, 200), /Chrome did not start within 0\.2 s/);
  await finish(deaf, dir);
  assert.ok(!existsSync(dir), 'the folder is gone');
  if (deaf.exitCode === null && deaf.signalCode === null) await new Promise((r) => { deaf.once('exit', r); });
  const temp = tmp();
  Object.assign(process.env, { TW_CHROME: process.execPath, TEMP: temp, TMP: temp, TMPDIR: temp }); // node takes none of Chrome's options
  try {
    await assert.rejects(launch(), /Chrome exited early/);
    assert.deepEqual(readdirSync(temp), []);
  } finally {
    for (const k of ['TW_CHROME', 'TEMP', 'TMP', 'TMPDIR']) { if (k in keep) process.env[k] = keep[k]; else delete process.env[k]; }
    rmSync(temp, { recursive: true, force: true });
  }
});
