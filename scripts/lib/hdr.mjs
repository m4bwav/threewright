// tw video --hdr10: grade scene-linear float frames to HDR10 (PQ, BT.2020) and encode 10-bit HEVC.
// harvestwright: room-at-dawn https://github.com/Leonxlnx/room-at-dawn tier - 2026-12-04
// Method after Leonxlnx/room-at-dawn (MIT), written fresh.
//
// Contract: the page renders into a float target and defines window.__tw.renderFrameHDR(i, fps), which
// returns (or resolves to) { width, height, data, format: 'float32' | 'float16', channels: 3 | 4 }.
// data is base64 of the raw little-endian buffer, rows top to bottom, scene-linear BT.709 (sRGB primaries)
// after the page's own tone map, with 1.0 = SDR reference white = 203 nits (ITU-R BT.2408).
// tw does the rest in Node: 709 to 2020 primaries, SMPTE ST 2084 (PQ), Y'CbCr 10-bit to ffmpeg libx265
// yuv420p10le with bt2020/smpte2084 tags, HDR10 SEI (mastering display, content light level).

import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

export const SDR_WHITE_NITS = 203;

// SMPTE ST 2084 inverse EOTF: absolute luminance in nits to a 0..1 signal.
const M1 = 2610 / 16384, M2 = 2523 / 4096 * 128, C1 = 3424 / 4096, C2 = 2413 / 4096 * 32, C3 = 2392 / 4096 * 32;
export function pqEncode(nits) {
  const y = Math.min(Math.max(nits / 10000, 0), 1) ** M1;
  return ((C1 + C2 * y) / (1 + C3 * y)) ** M2;
}

// BT.709 to BT.2020 primaries on linear light (ITU-R BT.2087).
export const M709_TO_2020 = [
  0.627404, 0.329283, 0.043313,
  0.069097, 0.919540, 0.011362,
  0.016391, 0.088013, 0.895595,
];

// One linear BT.709 pixel (1.0 = 203 nits) to three PQ signals in BT.2020. peak clamps nits (default 10000).
export function gradePixel(r, g, b, { white = SDR_WHITE_NITS, peak = 10000 } = {}) {
  const m = M709_TO_2020, out = [0, 0, 0];
  for (let k = 0; k < 3; k++) {
    const v = (m[k * 3] * r + m[k * 3 + 1] * g + m[k * 3 + 2] * b) * white;
    out[k] = pqEncode(Math.min(Math.max(v, 0), peak));
  }
  return out;
}

// Half float (IEEE 754 binary16) to number, via a 65536-entry table built once.
let HALF = null;
export function halfTable() {
  if (HALF) return HALF;
  HALF = new Float32Array(65536);
  for (let h = 0; h < 65536; h++) {
    const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023;
    HALF[h] = e === 0 ? s * 2 ** -14 * (f / 1024) : e === 31 ? (f ? NaN : s * Infinity) : s * 2 ** (e - 15) * (1 + f / 1024);
  }
  return HALF;
}

// A frame (Float32Array or Uint16Array of halves, 3 or 4 channels) to a yuv420p10le Buffer:
// BT.2020 non-constant luminance Y'CbCr, 10-bit limited range (Y 64..940, C 64..960), chroma averaged 2x2.
// Done here rather than in swscale, which read 2 codes high on a flat 203-nit patch (575 for 573).
const KR = 0.2627, KB = 0.0593, KG = 1 - KR - KB;
export function gradeFrame({ width, height, data, channels = 4 }, opts = {}) {
  const half = data instanceof Uint16Array ? halfTable() : null;
  const w = width & ~1, h = height & ~1, cw = w / 2, ch = h / 2;
  if ((width | height) & 1 && !gradeFrame.warned) { gradeFrame.warned = true; process.stderr.write(`tw: HDR10 needs even sizes (4:2:0); ${width}x${height} is cropped to ${w}x${h}\n`); }
  const out = Buffer.alloc((w * h + 2 * cw * ch) * 2);
  const cb = new Float64Array(cw * ch), cr = new Float64Array(cw * ch);
  const q = (v) => Math.min(1023, Math.max(0, Math.round(v)));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * width + x) * channels;
    const r = half ? half[data[i]] : data[i], g = half ? half[data[i + 1]] : data[i + 1], b = half ? half[data[i + 2]] : data[i + 2];
    const [R, G, B] = gradePixel(r || 0, g || 0, b || 0, opts);
    const Y = KR * R + KG * G + KB * B;
    out.writeUInt16LE(q(64 + 876 * Y), (y * w + x) * 2);
    const c = (y >> 1) * cw + (x >> 1);
    cb[c] += (B - Y) / (2 * (1 - KB)) / 4; cr[c] += (R - Y) / (2 * (1 - KR)) / 4;
  }
  const u0 = w * h * 2, v0 = u0 + cw * ch * 2;
  for (let c = 0; c < cw * ch; c++) { out.writeUInt16LE(q(512 + 896 * cb[c]), u0 + c * 2); out.writeUInt16LE(q(512 + 896 * cr[c]), v0 + c * 2); }
  return out;
}

// Decode the page hook's reply into a frame for gradeFrame.
export function frameFromHook(x) {
  if (!x || !x.width || !x.height || typeof x.data !== 'string') throw new Error('renderFrameHDR must return { width, height, data: base64, format, channels }');
  const buf = Buffer.from(x.data.slice(x.data.indexOf(',') + 1), 'base64');
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.length);
  const data = x.format === 'float16' ? new Uint16Array(ab) : new Float32Array(ab);
  const channels = x.channels || 4;
  if (data.length < x.width * x.height * channels) throw new Error(`renderFrameHDR data too short: ${data.length} values for ${x.width}x${x.height}x${channels}`);
  return { width: x.width, height: x.height, data, channels };
}

// Display P3 D65 primaries and a 1000-nit mastering display, in x265's units (0.00002 xy, 0.0001 nits).
export const MASTER_DISPLAY_P3_1000 = 'G(13250,34500)B(7500,3000)R(34000,16000)WP(15635,16450)L(10000000,1)';

export function hdr10FfmpegArgs({ fps, out, width, height, crf = 18, maxCll = '1000,180', masterDisplay = MASTER_DISPLAY_P3_1000 }) {
  const x265 = ['hdr10=1', 'hdr10-opt=1', 'repeat-headers=1', 'colorprim=bt2020', 'transfer=smpte2084', 'colormatrix=bt2020nc',
    `master-display=${masterDisplay}`, `max-cll=${maxCll}`, 'log-level=error'].join(':');
  return ['-y', '-hide_banner', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'yuv420p10le', '-s', `${width & ~1}x${height & ~1}`, '-framerate', String(fps), '-i', '-',
    '-c:v', 'libx265', '-preset', 'medium', '-crf', String(crf), '-pix_fmt', 'yuv420p10le', '-tag:v', 'hvc1',
    '-color_primaries', 'bt2020', '-color_trc', 'smpte2084', '-colorspace', 'bt2020nc', '-color_range', 'tv',
    '-x265-params', x265, ...(out.toLowerCase().endsWith('.mp4') ? ['-movflags', '+faststart'] : []), out];
}

// Encode frames (an async iterable or array of gradeFrame inputs) to an HDR10 file.
export async function encodeHdr10(frames, { out, fps = 30, crf, maxCll, masterDisplay, grade = {} }) {
  const outAbs = resolve(out);
  let ff = null, ffErr = '', n = 0, size = null;
  for await (const f of frames) {
    if (!ff) {
      size = [f.width, f.height];
      ff = spawn(process.env.TW_FFMPEG || 'ffmpeg', hdr10FfmpegArgs({ fps, out: outAbs, width: f.width, height: f.height, crf, maxCll, masterDisplay }), { stdio: ['pipe', 'ignore', 'pipe'] });
      ff.stderr.on('data', (d) => { ffErr += d.toString(); });
    }
    if (f.width !== size[0] || f.height !== size[1]) throw new Error(`frame ${n} is ${f.width}x${f.height}, first was ${size.join('x')}`);
    if (!ff.stdin.write(gradeFrame(f, grade))) await new Promise((r) => ff.stdin.once('drain', r));
    n++;
  }
  if (!ff) throw new Error('no frames to encode');
  ff.stdin.end();
  const code = await new Promise((r) => ff.on('close', r));
  if (code !== 0) throw new Error('ffmpeg HDR10 encode failed: ' + ffErr.slice(-800));
  return { out: outAbs, frames: n, fps, seconds: n / fps, width: size[0], height: size[1], hdr10: { primaries: 'bt2020', transfer: 'smpte2084', pixFmt: 'yuv420p10le', maxCll: maxCll || '1000,180', masterDisplay: masterDisplay || MASTER_DISPLAY_P3_1000 } };
}

export async function pageHasHdrHook(ctx) {
  return ctx.page.eval('typeof (window.__tw && window.__tw.renderFrameHDR) === "function"');
}

// Browser side: pull float frames from the page hook, one per step.
export async function* pageHdrFrames(ctx, { frames, fps }) {
  for (let i = 0; i < frames; i++) {
    yield frameFromHook(await ctx.page.eval(`Promise.resolve(window.__tw.renderFrameHDR(${i}, ${fps}))`));
    if (process.stderr.isTTY && i % 10 === 0) process.stderr.write(`\rframe ${i + 1}/${frames}`);
  }
  if (process.stderr.isTTY) process.stderr.write('\r');
}
