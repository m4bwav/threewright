// tw audio: render a page's DSP class offline in Node and measure it, no browser and no ears.
// harvestwright: mrdoob-starter-kit-racing https://github.com/mrdoob/Starter-Kit-Racing tier - 2026-11-28
// Contract (from the kit's "DSP in a plain class, the worklet only wraps it" rule, MIT, written fresh):
//   new Class(sampleRate); instance.process(buffer, n, ...params) fills buffer[0..n) with samples.
// Params are passed in --set order: --set rpm=3000,load=1 calls process(buf, 128, 3000, 1).

import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export function parseSet(src) {
  return String(src).split(',').map((s) => s.trim()).filter(Boolean).map((kv) => {
    const i = kv.indexOf('=');
    if (i < 1) throw new Error(`--set needs k=v pairs, got "${kv}"`);
    const v = Number(kv.slice(i + 1));
    if (!Number.isFinite(v)) throw new Error(`--set ${kv}: value is not a number`);
    return [kv.slice(0, i), v];
  });
}

// RMS, peak and positive-going zero crossings per second over samples[from..].
export function measure(samples, sampleRate, from = 0) {
  let s = 0, peak = 0, zc = 0;
  for (let i = from; i < samples.length; i++) {
    const v = samples[i];
    s += v * v; peak = Math.max(peak, Math.abs(v));
    if (i > from && samples[i - 1] < 0 && v >= 0) zc++;
  }
  const n = samples.length - from;
  return { rms: Math.sqrt(s / n), peak, zcPerSec: (zc * sampleRate) / n };
}

export function wav16(samples, sampleRate) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(sampleRate, 24);
  b.writeUInt32LE(sampleRate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36);
  b.writeUInt32LE(samples.length * 2, 40);
  for (let i = 0; i < samples.length; i++) b.writeInt16LE(Math.round(Math.max(-1, Math.min(1, samples[i])) * 32767), 44 + i * 2);
  return b;
}

export async function renderDsp({ module, exportName, params, seconds = 1, sampleRate = 48000, block = 128 }) {
  const mod = await import(pathToFileURL(resolve(module)).href);
  const Cls = exportName ? mod[exportName] : mod.default;
  if (typeof Cls !== 'function') throw new Error(`${module} has no export ${exportName || 'default'} (exports: ${Object.keys(mod).join(', ') || 'none'})`);
  const dsp = new Cls(sampleRate);
  if (typeof dsp.process !== 'function') throw new Error(`${exportName || 'default'} has no process(buffer, n, ...params) method`);
  const n = Math.round(seconds * sampleRate), out = new Float32Array(n);
  const t0 = process.hrtime.bigint();
  for (let i = 0; i < n; i += block) { const len = Math.min(block, n - i); dsp.process(out.subarray(i, i + len), len, ...params); }
  const cpuMs = Number(process.hrtime.bigint() - t0) / 1e6;
  return { samples: out, cpuMs };
}

export async function cmdAudio(a, print) {
  const module = a._[1];
  if (!module) throw new Error('usage: tw audio <module.js> --export <Class> --set k=v,... [--set ...] [--seconds 1] [--rate 48000] [--wav out.wav]');
  const sets = a.set === undefined ? [[]] : [].concat(a.set).map(parseSet);
  const seconds = Number(a.seconds || 1), sampleRate = Number(a.rate || 48000);
  const rows = [];
  for (const [k, set] of sets.entries()) {
    const { samples, cpuMs } = await renderDsp({ module, exportName: a.export, params: set.map(([, v]) => v), seconds, sampleRate });
    // Skip the first half so attack and smoothing do not skew the numbers (--from 0 measures all).
    const from = Math.floor(samples.length * Number(a.from ?? 0.5));
    const m = measure(samples, sampleRate, from);
    const row = { set: Object.fromEntries(set), ...m, cpuMsPerSec: cpuMs / seconds, realtime: cpuMs / 1000 / seconds };
    if (a.wav) {
      const path = sets.length > 1 ? String(a.wav).replace(/(\.wav)?$/i, `-${k + 1}.wav`) : String(a.wav);
      writeFileSync(path, wav16(samples, sampleRate)); row.wav = resolve(path);
    }
    rows.push(row);
  }
  print(rows, a.json, (rs) => rs.map((r) => `${Object.entries(r.set).map(([k, v]) => `${k}=${v}`).join(' ') || '(no params)'}: rms ${r.rms.toFixed(3)} peak ${r.peak.toFixed(3)} zc/s ${Math.round(r.zcPerSec)} cpu ${r.cpuMsPerSec.toFixed(1)} ms per 1 s (${(r.realtime * 100).toFixed(1)}% of real time)${r.wav ? ' wav ' + r.wav : ''}`).join('\n'));
}
