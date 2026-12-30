// Deterministic frame capture and encoding.
// Time is virtual: each frame advances the page clock by exactly 1/fps seconds,
// or calls the page's own window.__tw.renderFrame(i, fps) or window.advanceTime(ms) when it defines one.
// harvestwright: mrdoob-codevember-2026 https://github.com/mrdoob/codevember-2026 tier - 2026-11-28 (--audio page: offline page audio, muxed)

import { spawn, spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { extname, join, resolve } from 'node:path';

export function hasFfmpeg(bin = process.env.TW_FFMPEG || 'ffmpeg') {
  try { return spawnSync(bin, ['-version'], { encoding: 'utf8' }).status === 0; } catch { return false; }
}

// ffmpeg arguments for an output file, chosen by extension.
// Input frames are sRGB PNGs; outputs are tagged BT.709 so players do not wash them out.
export function ffmpegArgs({ fps, out, crf = 18, scale, audio, alpha = false, loop = true }) {
  const ext = extname(out).toLowerCase();
  const input = ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-i', '-'];
  if (audio) input.push('-i', audio);
  const vf = [];
  if (scale) vf.push(`scale=${scale}:flags=lanczos`);
  let codec;
  if (ext === '.gif') {
    const pre = vf.length ? vf.join(',') + ',' : '';
    return [...input, '-filter_complex', `[0:v]${pre}split[a][b];[a]palettegen=stats_mode=diff[p];[b][p]paletteuse=dither=sierra2_4a`, '-loop', loop ? '0' : '-1', out];
  } else if (ext === '.webm') {
    // Tagged BT.709 like the MP4, so players do not guess the colour space.
    vf.push('scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv');
    codec = ['-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', String(Math.max(crf + 12, 24)), '-row-mt', '1', '-pix_fmt', alpha ? 'yuva420p' : 'yuv420p',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709'];
    if (audio) codec.push('-c:a', 'libopus');
  } else if (ext === '.mov') {
    codec = ['-c:v', 'prores_ks', '-profile:v', alpha ? '4444' : '3', '-pix_fmt', alpha ? 'yuva444p10le' : 'yuv422p10le'];
    if (audio) codec.push('-c:a', 'pcm_s16le');
  } else {
    vf.push('scale=trunc(iw/2)*2:trunc(ih/2)*2:out_color_matrix=bt709:out_range=tv');
    codec = ['-c:v', 'libx264', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p',
      '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart',
      // ffmpeg 9.0.1 (gyan.dev build) left primaries and transfer unset despite the flags above; write them into the stream.
      '-bsf:v', 'h264_metadata=colour_primaries=1:transfer_characteristics=1:matrix_coefficients=1'];
    if (audio) codec.push('-c:a', 'aac', '-b:a', '192k');
  }
  if (ext === '.webm' || ext === '.mov') { /* no forced even size needed for these */ }
  return [...input, ...(vf.length ? ['-vf', vf.join(',')] : []), ...codec, ...(audio ? ['-shortest'] : []), out];
}

// Drivers, first found wins: the page's __tw.renderFrame(i, fps), then the
// advanceTime(ms) game convention (it steps the simulation and draws), then tw's virtual clock.
export async function pageDriver(page, fps, start = 0) {
  const driver = await page.eval('typeof (window.__tw && window.__tw.renderFrame) === "function" ? "renderFrame" : typeof window.advanceTime === "function" ? "advanceTime" : "clock"');
  const dt = 1000 / fps;
  const stepJs = (i) => (driver === 'renderFrame' ? `window.__tw.sideTo(${i * dt}); await window.__tw.renderFrame(${i}, ${fps});`
    : driver === 'advanceTime' ? `window.__tw.sideTo(${start * 1000 + (i + 1) * dt}); await window.advanceTime(${dt});` : `window.__tw.advance(${dt});`);
  return { driver, dt, stepJs };
}

export async function captureFrames(ctx, { frames, fps, mode = 'page', onFrame, start = 0, order = Array.from({ length: frames }, (_, i) => i) }) {
  const { page } = ctx;
  const { driver, dt, stepJs } = await pageDriver(page, fps, start);
  // Frame 0 is the state at t = start; the settle step already ran one frame.
  if (start > 0 && driver === 'clock') await page.eval(`window.__tw.advance(${start * 1000}), true`);
  if (start > 0 && driver === 'advanceTime') await page.eval(`Promise.resolve(window.advanceTime(${start * 1000})).then(() => true)`);
  let far = -1; // the last frame the clock has been at
  for (const i of order) {
    // Out of order the clock still goes there frame by frame, so what a timer or the end of an animation starts on
    // the way begins in the frame it begins in when the clip plays.
    if (driver === 'renderFrame') while (far < i - 1) await page.eval(`window.__tw.sideTo(${++far * dt}), window.__tw.nextFrame()`);
    far = Math.max(far, i);
    let png;
    if (mode === 'canvas') {
      const url = await page.eval(`(async () => { const n = window.__tw.screenRenders; ${stepJs(i)} return window.__tw.capture('image/png', undefined, n); })()`);
      if (!url) throw new Error('no renderer canvas found for canvas capture; use --capture page');
      png = Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
    } else {
      await page.eval(`(async () => { ${stepJs(i)} return true; })()`);
      const { data } = await page.send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
      png = Buffer.from(data, 'base64');
    }
    await onFrame(png, i);
  }
  return { driver };
}

export async function recordVideo(ctx, { out, frames, fps, mode, crf, scale, audio, alpha, framesDir, start }) {
  const outAbs = out ? resolve(out) : null;
  let ff = null, ffErr = '';
  if (outAbs) {
    const args = ffmpegArgs({ fps, out: outAbs, crf, scale, audio, alpha });
    ff = spawn(process.env.TW_FFMPEG || 'ffmpeg', args, { stdio: ['pipe', 'ignore', 'pipe'] });
    ff.stderr.on('data', (d) => { ffErr += d.toString(); });
  }
  if (framesDir) mkdirSync(framesDir, { recursive: true });
  // Chrome paints an opaque white page behind the canvas; alpha needs it transparent
  // (the page must also clear with alpha: new WebGLRenderer({ alpha: true }) and no CSS background).
  if (alpha) await ctx.page.send('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  const t0 = Date.now();
  const res = await captureFrames(ctx, {
    frames, fps, mode, start,
    onFrame: async (png, i) => {
      if (framesDir) writeFileSync(join(framesDir, `frame-${String(i).padStart(5, '0')}.png`), png);
      if (ff && !ff.stdin.write(png)) await new Promise((r) => ff.stdin.once('drain', r));
      if (process.stderr.isTTY && i % 10 === 0) process.stderr.write(`\rframe ${i + 1}/${frames}`);
    },
  });
  if (process.stderr.isTTY) process.stderr.write('\r');
  let code = 0;
  if (ff) {
    ff.stdin.end();
    code = await new Promise((r) => ff.on('close', r));
    if (code !== 0) throw new Error('ffmpeg failed: ' + ffErr.slice(-800));
  }
  return { out: outAbs, frames, fps, seconds: frames / fps, wallSeconds: (Date.now() - t0) / 1000, driver: { renderFrame: 'page renderFrame()', advanceTime: 'page advanceTime()', clock: 'virtual clock' }[res.driver] };
}

// --audio page: the page renders its own Web Audio offline over the same timeline as the frames.
// Contract: window.__tw.renderAudio(seconds, sampleRate) returns (or resolves to) a WAV file as base64,
// with or without a data: prefix. Idea from mrdoob/codevember-2026 day 18 (MIT), written fresh.
export async function pageHasAudioHook(ctx) {
  return ctx.page.eval('typeof (window.__tw && window.__tw.renderAudio) === "function"');
}

export async function renderPageAudio(ctx, { seconds, sampleRate = 48000 }) {
  const b64 = await ctx.page.eval(`Promise.resolve(window.__tw.renderAudio(${seconds}, ${sampleRate}))`, { timeoutMs: 60000 + seconds * 5000 });
  if (typeof b64 !== 'string' || !b64.length) throw new Error('window.__tw.renderAudio must return a WAV file as a base64 string');
  const wav = Buffer.from(b64.slice(b64.indexOf(',') + 1), 'base64');
  if (wav.toString('ascii', 0, 4) !== 'RIFF' || wav.toString('ascii', 8, 12) !== 'WAVE') throw new Error('window.__tw.renderAudio did not return WAV bytes (no RIFF/WAVE header)');
  return wav;
}

// Copy the video stream, encode the WAV (AAC for MP4, Opus for WebM, PCM for MOV), stop at the shorter one.
export function muxAudio(videoIn, wavIn, out) {
  const ext = extname(out).toLowerCase();
  const ac = ext === '.webm' ? ['-c:a', 'libopus'] : ext === '.mov' ? ['-c:a', 'pcm_s16le'] : ['-c:a', 'aac', '-b:a', '192k'];
  const r = spawnSync(process.env.TW_FFMPEG || 'ffmpeg', ['-y', '-hide_banner', '-loglevel', 'error', '-i', videoIn, '-i', wavIn,
    '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', ...ac, '-shortest', ...(ext === '.mp4' ? ['-movflags', '+faststart'] : []), out], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error('ffmpeg audio mux failed: ' + (r.stderr || '').slice(-800));
}
