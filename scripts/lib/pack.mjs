// tw pack: one self-contained HTML from an import-map page, so it opens from a
// file:// URL (a double-click, an email attachment, an itch.io single file) where
// module scripts with a src are blocked.
// harvestwright: lo-tw-pack https://www.reddit.com/r/threejs/comments/1y66rh1 tier - 2026-12-02
//
// The page's module scripts are bundled to one minified IIFE with the bundler the
// project already has (rolldown, else esbuild); bare imports resolve through the
// page's import map to node_modules, the tw cache or `npm pack` (as tw vendor does),
// never the CDN. Local stylesheets are inlined. The result is then opened from its
// file URL and must render with no failed requests.

import { existsSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { gzipSync } from 'node:zlib';
import { parseCdnUrl, packageFile } from './cdn.mjs';
import { packageDir, resolveBare } from './vendor.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const IMPORTMAP = /<script\b[^>]*\btype\s*=\s*["']importmap["'][^>]*>([\s\S]*?)<\/script>\s*/i;
const MODULE_SCRIPT = /<script\b([^>]*\btype\s*=\s*["']module["'][^>]*)>([\s\S]*?)<\/script>\s*/gi;
const STYLESHEET = /<link\b[^>]*\brel\s*=\s*["']stylesheet["'][^>]*>/gi;
const attr = (tag, name) => (tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i')) || [])[1];
const isBare = (s) => !/^(?:[a-z][\w+.-]*:|\/|\.\.?\/)/i.test(s) && !/^[a-zA-Z]:[\\/]/.test(s);

// Payload problems that make the single file unsafe or not self-contained.
export function payloadProblems(code) {
  const out = [];
  if (/<\/script/i.test(code)) out.push('the bundle contains a closing script tag');
  const http = code.match(/(?:\bfrom\s*|\bimport\s*\(\s*|\bimport\s*)["'`](https?:\/\/[^"'`]+)/);
  if (http) out.push(`a remote import is left: ${http[1]}`);
  return out;
}

// The page split into its parts: import map, module script entries (src or inline), the rest.
export function splitPage(html) {
  const map = html.match(IMPORTMAP);
  let imports = {};
  if (map) { try { imports = JSON.parse(map[1]).imports || {}; } catch (e) { throw new Error('import map is not valid JSON: ' + e.message); } }
  const modules = [];
  for (const m of html.matchAll(MODULE_SCRIPT)) modules.push(attr(m[1], 'src') ? { src: attr(m[1], 'src') } : { code: m[2] });
  const rest = html.replace(IMPORTMAP, '').replace(MODULE_SCRIPT, '');
  return { imports, modules, rest };
}

// rolldown or esbuild, looked up from the page folder upwards, then tw's dev/ and the game starter.
export async function findBundler(from, extra = []) {
  const dirs = [...extra, from, join(ROOT, 'dev'), join(ROOT, 'templates/game-starter')];
  for (const name of ['rolldown', 'esbuild']) {
    for (const d of dirs) {
      try {
        const file = createRequire(join(resolve(d), 'noop.js')).resolve(name);
        return { name, mod: await import(pathToFileURL(file).href), file };
      } catch { /* not here */ }
    }
  }
  return null;
}

export async function packPage(target, { out, bundlerDir, offline = false } = {}) {
  let file = resolve(target);
  if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
  if (!existsSync(file)) throw new Error(`not found: ${target}`);
  const dir = dirname(file);
  const { imports, modules, rest } = splitPage(readFileSync(file, 'utf8'));
  if (!modules.length) throw new Error('no <script type="module"> in the page: nothing to pack');
  const bundler = await findBundler(dir, bundlerDir ? [bundlerDir] : []);
  if (!bundler) throw new Error('no bundler found: npm i -D rolldown (or esbuild) in the project, or pass --bundler-dir <folder with node_modules>');

  const roots = [dir];
  const dirsSeen = new Map();
  async function fromUrl(url) {
    const ref = parseCdnUrl(url);
    if (!ref) throw new Error(`cannot pack a remote import that is not a pinned npm CDN URL: ${url}`);
    const key = ref.name + '@' + ref.version;
    if (!dirsSeen.has(key)) dirsSeen.set(key, await packageDir(ref, roots, offline));
    const pkg = dirsSeen.get(key);
    const f = pkg && packageFile(pkg, ref.path);
    if (!f) throw new Error(`${url}: not in node_modules, the tw cache or npm (exact version needed)`);
    return f;
  }
  async function resolveSpec(spec) {
    if (/^https?:/i.test(spec)) return fromUrl(spec);
    if (!isBare(spec)) return null;
    const to = resolveBare(spec, imports);
    if (!to) return null; // a package the bundler finds in node_modules itself
    return /^https?:/i.test(to) ? fromUrl(to) : resolve(dir, to.replace(/^\//, ''));
  }

  // One entry importing every module script in page order; inline scripts become temp files
  // next to the page so their relative imports still resolve.
  const temps = [];
  const stamp = `${process.pid}-${Date.now()}`;
  const lines = modules.map((m, i) => {
    if (m.src) return `import ${JSON.stringify(m.src.startsWith('.') || m.src.startsWith('/') ? m.src : './' + m.src)};`;
    const t = join(dir, `.tw-pack-${stamp}-${i}.mjs`);
    writeFileSync(t, m.code); temps.push(t);
    return `import ${JSON.stringify('./' + t.slice(dir.length + 1))};`;
  });
  const entry = join(dir, `.tw-pack-${stamp}-entry.mjs`);
  writeFileSync(entry, lines.join('\n') + '\n'); temps.push(entry);

  const t0 = Date.now();
  let code;
  try {
    if (bundler.name === 'rolldown') {
      const b = await bundler.mod.rolldown({ input: entry, logLevel: 'silent', plugins: [{ name: 'tw-importmap', async resolveId(spec) { return (await resolveSpec(spec)) || null; } }] });
      const { output } = await b.generate({ format: 'iife', minify: true });
      await b.close();
      code = output[0].code;
    } else {
      const r = await bundler.mod.build({ entryPoints: [entry], bundle: true, write: false, format: 'iife', minify: true, logLevel: 'silent',
        plugins: [{ name: 'tw-importmap', setup(b) { b.onResolve({ filter: /^(?![.]{0,2}\/)/ }, async (args) => { const p = await resolveSpec(args.path); return p ? { path: p } : undefined; }); } }] });
      code = r.outputFiles[0].text;
    }
  } finally { for (const t of temps) rmSync(t, { force: true }); }
  const ms = Date.now() - t0;

  const problems = payloadProblems(code);
  // Local stylesheets inline; remote ones stay links and are reported.
  const remoteCss = [];
  let html = rest.replace(STYLESHEET, (tag) => {
    const href = attr(tag, 'href');
    if (!href || /^(?:[a-z]+:)?\/\//i.test(href)) { remoteCss.push(href); return tag; }
    const css = resolve(dir, href.replace(/^\//, ''));
    return existsSync(css) ? `<style>${readFileSync(css, 'utf8')}</style>` : tag;
  });
  // The bundle runs where deferred module scripts ran: after the body is parsed.
  const tag = `<script>${code}</script>`;
  html = /<\/body>/i.test(html) ? html.replace(/<\/body>/i, () => tag + '\n</body>') : html + '\n' + tag + '\n';
  if (remoteCss.length) problems.push(`remote stylesheet(s) left as links: ${remoteCss.join(', ')}`);

  const outFile = resolve(out || join(dir, 'packed.html'));
  if (!problems.some((p) => p.startsWith('the bundle'))) writeFileSync(outFile, html);
  const bytes = Buffer.byteLength(html), gzip = gzipSync(html, { level: 9 }).length; // the level tw size counts with
  return { page: file, out: outFile, bundler: `${bundler.name} (${bundler.file})`, ms, bytes, gzip, modules: modules.length, problems };
}

// tw check on the file:// URL of the packed page: content pixels and no failed requests.
export function checkFromFile(outFile, tw) {
  const r = spawnSync(process.execPath, [tw, 'check', pathToFileURL(outFile).href, '--json', '--size', '640x360'], { encoding: 'utf8', timeout: 240000 });
  let j = null;
  try { j = JSON.parse(r.stdout); } catch { return { ok: false, why: (r.stderr || r.stdout || 'no output').trim().split('\n').slice(-3).join(' ') }; }
  const coverage = j.pixels ? j.pixels.coverage : 0;
  const failed = (j.logs && j.logs.network) || [];
  const errors = j.logs ? [...j.logs.exceptions, ...j.logs.errors] : [];
  return { ok: coverage > 0 && !failed.length && !errors.length, coverage, failed, errors: errors.slice(0, 3), meshes: j.summary && j.summary.scene ? j.summary.scene.meshes : undefined };
}

export async function cmdPack(a, print) {
  const target = a._[1];
  if (!target) throw new Error('usage: tw pack <page|dir> [--out one.html] [--bundler-dir dir] [--no-check]');
  const r = await packPage(target, { out: a.out, bundlerDir: a.bundlerDir || a['bundler-dir'], offline: !!a.offline });
  const tooBig = a.maxKb && r.bytes > Number(a.maxKb) * 1024;
  if (!r.problems.length && !a['no-check'] && !a.noCheck) r.fileCheck = checkFromFile(r.out, join(ROOT, 'scripts/tw.mjs'));
  r.ok = !r.problems.length && !tooBig && (!r.fileCheck || r.fileCheck.ok);
  print(r, a.json, (x) => [
    `packed ${x.modules} module script(s) with ${x.bundler.split(' ')[0]} in ${x.ms} ms -> ${x.out}`,
    `size: ${x.bytes.toLocaleString('en-US')} bytes, ${x.gzip.toLocaleString('en-US')} gzip${tooBig ? ` (over --max-kb ${a.maxKb})` : ''}`,
    ...x.problems.map((p) => 'FAIL ' + p),
    ...(x.fileCheck ? [x.fileCheck.why ? `file check: could not run (${x.fileCheck.why})`
      : `file check: ${(x.fileCheck.coverage * 100).toFixed(1)}% content pixels, ${x.fileCheck.failed.length} failed request(s), ${x.fileCheck.errors.length} error(s)${x.fileCheck.failed.length ? ' · ' + x.fileCheck.failed.slice(0, 3).map((f) => f.url).join(', ') : ''}${x.fileCheck.errors.length ? ' · ' + x.fileCheck.errors.map((e) => String(e.text || e).slice(0, 120)).join(' | ') : ''}`] : []),
    `result: ${x.ok ? 'OK' : 'FAIL'}`,
  ].join('\n'));
  if (!r.ok) process.exitCode = 1;
}
