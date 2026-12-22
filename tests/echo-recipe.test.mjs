// harvestwright: luckystrike-dj-trainer https://www.theluckystrike.co.uk/writing/dj-trainer tier - 2026-12-22
// Runs the echo fence of kb/recipes/procedural-game-audio.md in headless Chrome on one click and reads the
// sample index of every repeat. The same echo with extra = 0 is the baseline and drifts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const echo = readFileSync(join(ROOT, 'kb/recipes/procedural-game-audio.md'), 'utf8').match(/```js\r?\n(\/\/ echo\.js[\s\S]*?)```/)[1];
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set' : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)' : false;

const page = `<!doctype html><meta charset="utf-8"><title>echo</title><script type="module">
import { loopExtra, createEcho } from './echo.js';
async function repeats(sampleRate, samples, extra) {
  const ctx = new OfflineAudioContext(1, samples * 6 + 1024, sampleRate);
  const one = ctx.createBuffer(1, 1, sampleRate);
  one.getChannelData(0)[0] = 1;
  const click = new AudioBufferSourceNode(ctx, { buffer: one });
  const e = createEcho(ctx, { seconds: samples / sampleRate, feedback: 0.9, extra });
  click.connect(e.input); e.output.connect(ctx.destination); click.start();
  const out = (await ctx.startRendering()).getChannelData(0), at = [];
  out.forEach((v, i) => { if (v > 0.25) at.push(i); });
  return at.slice(0, 5).map((v, i) => v - samples * (i + 1)); // samples late, per repeat
}
window.result = (async () => {
  const out = { extra: {}, fixed: {}, naive: {} };
  for (const rate of [44100, 48000]) {
    const extra = out.extra[rate] = await loopExtra(rate);
    for (const samples of [128, 129, 600, 11025, 22500]) {
      out.fixed[rate + '/' + samples] = await repeats(rate, samples, extra);
      out.naive[rate + '/' + samples] = await repeats(rate, samples, 0);
    }
  }
  // Too short for any browser, whatever extra was measured (0 is what Firefox measures).
  out.short = [[100, 0], [127, 0], [127, 128], [0, 0], [-1, 0], [NaN, 0]].map(([samples, extra]) => {
    try { createEcho(new OfflineAudioContext(1, 1, 48000), { seconds: samples / 48000, extra }); return samples + ' accepted'; } catch (e) { return e.name; }
  });
  return JSON.stringify(out);
})();
</script>`;

test('echo recipe: every repeat lands on its sample; without the measured correction it drifts', { skip, timeout: 300000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-echo-'));
  try {
    writeFileSync(join(dir, 'index.html'), page);
    writeFileSync(join(dir, 'echo.js'), echo);
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'check', dir, '--json', '--size', '320x180', '--eval', 'window.result'], { encoding: 'utf8', timeout: 240000 });
    const json = JSON.parse(r.stdout), m = JSON.parse(json.eval.value ?? json.eval);
    for (const [name, late] of Object.entries(m.fixed)) assert.deepEqual(late, [0, 0, 0, 0, 0], name);
    for (const [name, late] of Object.entries(m.naive)) assert.deepEqual(late, [0, 1, 2, 3, 4].map((k) => k * m.extra[name.split('/')[0]]), name);
    assert.deepEqual(m.short, Array(6).fill('RangeError'));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
