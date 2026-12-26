// Open a three.js page in headless Chrome and collect what an agent needs to
// verify it, as text first (errors, scene summary) and images only on request.

import { existsSync, statSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { launch } from './cdp.mjs';
import { serve } from './serve.mjs';
import { injectScript } from './inject.mjs';
import { createCdnResolver } from './cdn.mjs';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Claude's image cost (Anthropic vision docs, checked 2026-09-26): one visual token
// per 28x28 patch, ceil(w/28) * ceil(h/28). Larger images are first scaled down,
// keeping the aspect ratio, to the largest size within the tier's long-edge and
// token limits: "high" is Claude 4.7 and later (2576 px, 4784 tokens), "standard"
// every other model (1568 px, 1568 tokens). TW_IMAGE_TIER picks the default.
export const IMAGE_TIERS = { high: { edge: 2576, tokens: 4784 }, standard: { edge: 1568, tokens: 1568 } };
const patches = (w, h) => Math.ceil(w / 28) * Math.ceil(h / 28);

export function imageFit(w, h, tier = process.env.TW_IMAGE_TIER || 'high') {
  const t = IMAGE_TIERS[tier] || IMAGE_TIERS.high;
  if (Math.max(w, h) <= t.edge && patches(w, h) <= t.tokens) return { width: w, height: h, tokens: patches(w, h), scaled: false };
  const long = Math.max(w, h), ratio = Math.min(w, h) / long;
  for (let L = Math.min(long, t.edge); L > 0; L--) {
    const S = Math.max(1, Math.round(L * ratio));
    if (patches(L, S) <= t.tokens) {
      const [W, H] = w >= h ? [L, S] : [S, L];
      return { width: W, height: H, tokens: patches(W, H), scaled: true };
    }
  }
  return { width: 1, height: 1, tokens: 1, scaled: true };
}

export function imageTokens(w, h, tier) { return imageFit(w, h, tier).tokens; }

export function parseSize(s, fallback = [960, 540]) {
  if (!s) return fallback;
  const m = String(s).match(/^(\d+)\s*[x×,]\s*(\d+)$/i);
  if (!m) throw new Error(`bad size "${s}", expected WIDTHxHEIGHT such as 960x540`);
  return [Number(m[1]), Number(m[2])];
}

// Turn a file path or URL into something the browser can load.
export async function resolveTarget(target, root) {
  if (/^(https?|data|about|file):/i.test(target)) return { url: target, server: null, base: null };
  // A query or hash after a local path (page/?model=x.glb, page.html#view) goes on the served URL.
  let suffix = '';
  // Git Bash converts /c/... to C:/... for native programs, but not in an argument holding
  // a '?', so a path with a query string arrives in MSYS form.
  if (process.platform === 'win32') target = target.replace(/^\/([a-zA-Z])\//, '$1:/');
  const q = target.match(/^(.*?)([?#].*)$/);
  if (q && !existsSync(resolve(target)) && existsSync(resolve(q[1]))) { target = q[1]; suffix = q[2]; }
  const file = resolve(target);
  if (!existsSync(file)) throw new Error(`not found: ${target}`);
  const isDir = statSync(file).isDirectory();
  const base = resolve(root || (isDir ? file : dirname(file)));
  const rel = relative(base, isDir ? resolve(file, 'index.html') : file);
  if (rel.startsWith('..')) throw new Error(`--root ${base} must contain ${file}`);
  const server = await serve(base);
  return { url: server.url + '/' + rel.split(sep).join('/') + suffix, server, base };
}

export function deviceMetrics(width, height, dpr, mobile) {
  const m = { width, height, deviceScaleFactor: dpr, mobile: !!mobile };
  if (mobile) m.screenOrientation = width > height ? { type: 'landscapePrimary', angle: 90 } : { type: 'portraitPrimary', angle: 0 };
  return m;
}

// --safe-area top,right,bottom,left in CSS px (env(safe-area-inset-*)).
export function parseInsets(s) {
  const v = String(s).split(',').map(Number);
  if (v.length !== 4 || v.some((n) => !Number.isFinite(n) || n < 0)) throw new Error(`--safe-area takes top,right,bottom,left such as 47,0,34,0 (got "${s}")`);
  const [top, right, bottom, left] = v;
  return { top, right, bottom, left };
}

export async function openPage(target, opts = {}) {
  const [width, height] = parseSize(opts.size, [960, 540]);
  const dpr = Number(opts.dpr || 1);
  const { url, server, base } = await resolveTarget(target, opts.root);
  let browser;
  const close = async () => {
    if (browser) await browser.close();
    if (server) await server.close();
  };
  try {
    browser = await launch({ width, height, gl: opts.gl || 'auto', webgpu: !!opts.webgpu, headless: !opts.headed });
    return await loadPage({ browser, close, url, server, base, width, height, dpr }, opts);
  } catch (e) {
    await close(); // an open browser or server would keep tw from ending after its error
    throw e;
  }
}

async function loadPage({ browser, close, url, server, base, width, height, dpr }, opts) {
  const page = await browser.newPage();
  const cdn = createCdnResolver({ mode: opts.cdn || process.env.TW_CDN || 'auto', roots: [base] });
  const logs = { console: [], exceptions: [], network: [], counts: {} };
  const inflight = new Set();
  let lastNet = Date.now();
  const push = (arr, item, max = 200) => { if (arr.length < max) arr.push(item); };

  page.on('Runtime.consoleAPICalled', (p) => {
    const text = p.args.map((a) => (a.value !== undefined ? (typeof a.value === 'string' ? a.value : JSON.stringify(a.value)) : a.description || a.type)).join(' ');
    const key = p.type + ':' + text.slice(0, 200);
    logs.counts[key] = (logs.counts[key] || 0) + 1;
    if (logs.counts[key] === 1) push(logs.console, { type: p.type, text: text.slice(0, 600) });
  });
  page.on('Runtime.exceptionThrown', (p) => {
    const d = p.exceptionDetails;
    push(logs.exceptions, ((d.exception && d.exception.description) || d.text || '').split('\n').slice(0, 5).join('\n'));
  });
  page.on('Log.entryAdded', (p) => {
    const e = p.entry;
    if (e.level === 'error' || e.level === 'warning') {
      const key = 'log:' + e.text.slice(0, 200);
      logs.counts[key] = (logs.counts[key] || 0) + 1;
      if (logs.counts[key] === 1) push(logs.console, { type: e.level === 'error' ? 'error' : 'warning', text: (e.text + (e.url ? ' ' + e.url : '')).slice(0, 600), source: e.source });
    }
  });
  const urls = new Map();
  page.on('Network.requestWillBeSent', (p) => { inflight.add(p.requestId); urls.set(p.requestId, p.request.url); lastNet = Date.now(); });
  page.on('Network.loadingFinished', (p) => { inflight.delete(p.requestId); lastNet = Date.now(); });
  page.on('Network.loadingFailed', (p) => {
    inflight.delete(p.requestId); lastNet = Date.now();
    if (!p.canceled) push(logs.network, { failed: p.errorText, url: urls.get(p.requestId) });
  });
  page.on('Network.responseReceived', (p) => {
    if (p.response.status >= 400) push(logs.network, { status: p.response.status, url: p.response.url });
  });

  await page.send('Runtime.enable');
  await page.send('Log.enable');
  await page.send('Network.enable');
  await page.send('Page.enable');
  // --touch: a phone. Mobile metrics with a matching orientation and touch emulation, so
  // (pointer: coarse), (hover: none) and orientation queries match and touch actions arrive.
  const touch = !!opts.touch;
  await page.send('Emulation.setDeviceMetricsOverride', deviceMetrics(width, height, dpr, touch));
  if (touch) await page.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  if (opts.safeArea) {
    if (!touch) throw new Error('--safe-area needs --touch');
    await page.send('Emulation.setSafeAreaInsetsOverride', { insets: parseInsets(opts.safeArea) })
      .catch((e) => { throw new Error(`--safe-area: this Chrome has no safe-area override (${e.message})`); });
  }
  const media = [];
  if (opts.reducedMotion) media.push({ name: 'prefers-reduced-motion', value: 'reduce' });
  if (opts.colorScheme) {
    if (!['light', 'dark'].includes(opts.colorScheme)) throw new Error(`--color-scheme takes light or dark, not ${opts.colorScheme}`);
    media.push({ name: 'prefers-color-scheme', value: opts.colorScheme });
  }
  if (media.length) await page.send('Emulation.setEmulatedMedia', { features: media });
  await page.send('Page.addScriptToEvaluateOnNewDocument', { source: injectScript({ clock: !!opts.clock }) });
  if (cdn.enabled) {
    page.on('Fetch.requestPaused', (p) => { cdn.handle(page, p); });
    await page.send('Fetch.enable', { patterns: cdn.patterns });
  }

  const loaded = page.waitFor('Page.loadEventFired', opts.timeout || 60000);
  await page.send('Page.navigate', { url });
  await loaded;

  const ctx = {
    browser, page, server, logs, url, width, height, dpr, cdn, touch,
    async networkIdle(quietMs = 500, maxMs = 20000) {
      const t0 = Date.now();
      while (Date.now() - t0 < maxMs) {
        if (inflight.size === 0 && Date.now() - lastNet >= quietMs) return true;
        await sleep(100);
      }
      return false;
    },
    // Wait for assets, the page's own ready promise and a few real frames.
    async settle({ wait = 1000, maxMs = 30000 } = {}) {
      await ctx.networkIdle(500, maxMs);
      const hasReady = await page.eval('!!(window.__tw && window.__tw.ready && typeof window.__tw.ready.then === "function")');
      if (hasReady && opts.clock) await page.eval(`(() => { let done = false; const end = () => { done = true; }; window.__tw.ready.then(end, end); return window.__tw.waitFor(() => done, ${maxMs}); })()`, { timeoutMs: maxMs + 5000 });
      else if (hasReady) await page.eval('Promise.race([window.__tw.ready, new Promise(r => setTimeout(r, ' + maxMs + '))]).then(() => true)', { timeoutMs: maxMs + 5000 });
      if (!opts.clock) await sleep(wait);
      else {
        // three.js is loaded, nothing is drawn yet and timers are waiting: the scene may be built by one of them.
        await page.eval('window.__THREE__ && window.__tw.waiting() && !window.__tw.renderCalls && !document.querySelector("canvas") ? window.__tw.waitFor(() => document.querySelector("canvas"), 1000).then(() => true) : true');
        await page.eval('window.__tw.advance(16.667), true');
      }
      await ctx.networkIdle(300, 5000);
    },
    close,
  };
  return ctx;
}

// `check --eval`: bind renderer, scene and camera for the expression. A page's own
// global wins; otherwise the main ones tw observed (most pages keep them module scoped).
// The object literal is evaluated at global scope so typeof sees top-level let/const.
export function evalWithTarget(expr) {
  const g = (n) => `${n}: typeof ${n} !== 'undefined' ? ${n} : undefined`;
  // The newline lets an expression end in a // comment; find(name) is scene.getObjectByName.
  return `((__t, __g) => ((renderer, scene, camera) => ((find) => (${expr}\n))((n) => scene && scene.getObjectByName(n)))(`
    + `__g.renderer ?? __t.renderer, __g.scene ?? __t.scene, __g.camera ?? __t.camera))(`
    + `(window.__tw && window.__tw.target && window.__tw.target()) || {}, { ${g('renderer')}, ${g('scene')}, ${g('camera')} })`;
}

// Evaluate an expression with renderer, scene, camera and find bound. Only text that does not parse that way (a list
// of statements) runs again as it stands: a second try after any other error could hide it, because outside the
// wrapper find is the browser's own window.find, which answers false for a name the scene does not have.
export async function evalInPage(page, expr) {
  try { return await page.eval(evalWithTarget(expr)); } catch (e) {
    if (!/^page eval failed: SyntaxError/.test(e.message)) throw e;
    return page.eval(expr);
  }
}

// The message of a failed evaluation in one line; of its stack only the lines that point into the page's own files.
export const evalMessage = (e) => String(e.message).replace(/^page eval failed: /, '').split(' | ').filter((l, i) => !i || l.includes('://')).map((l) => l.trim()).join(' ');

export function writeDataUrl(dataUrl, out) {
  const b64 = dataUrl.slice(dataUrl.indexOf(',') + 1);
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, Buffer.from(b64, 'base64'));
}

export async function screenshot(ctx, out, { canvasOnly = false, alpha = false, quality: q } = {}) {
  if (alpha) await ctx.page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  let clip;
  if (canvasOnly) {
    const r = await ctx.page.eval('(() => { const t = window.__tw && window.__tw.target && window.__tw.target(); const c = (t && t.renderer && t.renderer.domElement) || document.querySelector("canvas"); if (!c) return null; const b = c.getBoundingClientRect(); return { x: b.x + scrollX, y: b.y + scrollY, width: b.width, height: b.height }; })()');
    if (r && r.width > 0) clip = { ...r, scale: 1 };
  }
  // .jpg/.jpeg and .webp write that format (quality --quality, default 82), e.g. for posters.
  const ext = String(out).toLowerCase().match(/\.(jpe?g|webp)$/);
  const format = ext ? (ext[1] === 'webp' ? 'webp' : 'jpeg') : 'png';
  const quality = format === 'png' ? undefined : Number(q || 82);
  const { data } = await ctx.page.send('Page.captureScreenshot', { format, ...(quality ? { quality } : {}), ...(clip ? { clip } : {}), captureBeyondViewport: false });
  mkdirSync(dirname(resolve(out)), { recursive: true });
  writeFileSync(out, Buffer.from(data, 'base64'));
  const w = clip ? Math.round(clip.width * ctx.dpr) : ctx.width * ctx.dpr;
  const h = clip ? Math.round(clip.height * ctx.dpr) : ctx.height * ctx.dpr;
  const fit = imageFit(w, h);
  return { file: out, width: w, height: h, tokens: fit.tokens, seenAs: fit.scaled ? `${fit.width}x${fit.height}` : undefined };
}

// Console lines that are driver chatter, not problems in the page.
export const NOISE = [
  /Program Info Log:(\s|\S)*warning X\d{4}/, // D3D compiler precision notes via ANGLE on Windows
  /GPU stall due to ReadPixels/,
  /Automatic fallback to software WebGL has been deprecated/,
  /\[\.WebGL-[0-9a-fx]+\]GL Driver Message \(OpenGL, Performance/,
];
export const isNoise = (text) => NOISE.some((re) => re.test(text));

// Collapse the collected logs to the lines worth an agent's attention.
export function digestLogs(logs) {
  const count = (e) => logs.counts[e.type + ':' + e.text.slice(0, 200)] || logs.counts['log:' + e.text.slice(0, 200)] || 1;
  const fmt = (e) => (count(e) > 1 ? `${e.text} (x${count(e)})` : e.text);
  const real = logs.console.filter((e) => !isNoise(e.text));
  const noise = logs.console.length - real.length;
  const errors = real.filter((e) => e.type === 'error' || e.type === 'assert').map(fmt);
  const warnings = real.filter((e) => e.type === 'warning' || e.type === 'warn').map(fmt);
  // Browsers ask for /favicon.ico on their own; a 404 there is not the page's fault.
  const favicon = (n) => n.status === 404 && /^[^?#]*\/favicon\.ico([?#]|$)/.test(n.url || '');
  const network = logs.network.filter((n) => !favicon(n));
  // three's own deprecation warnings ("THREE.X: .y has been deprecated") mean stale API use.
  const deprecations = warnings.filter((w) => /^THREE\./.test(w) && /deprecat/i.test(w));
  return { exceptions: logs.exceptions, errors, warnings, deprecations, network: network.map((n) => (n.status ? `${n.status} ${n.url}` : `${n.failed} ${n.url || ''}`.trim())), noise: noise + logs.network.length - network.length };
}
