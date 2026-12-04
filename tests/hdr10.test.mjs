// harvestwright: room-at-dawn https://github.com/Leonxlnx/room-at-dawn tier - 2026-12-04
// tw video --hdr10 encode path: synthetic scene-linear float frames through scripts/lib/hdr.mjs and ffmpeg.
// Checks the stream tags and HDR10 side data with ffprobe, and decodes patches back to 10-bit codes:
// SDR white (1.0 = 203 nits) must land on limited code 573, a 1000-nit patch on 723 (both +/-2).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pqEncode, gradePixel, halfTable, encodeHdr10, frameFromHook } from '../scripts/lib/hdr.mjs';
import { hasFfmpeg } from '../scripts/lib/video.mjs';
import { findChrome } from '../scripts/lib/cdp.mjs';

const here = dirname(fileURLToPath(import.meta.url));

const ff = process.env.TW_FFMPEG || 'ffmpeg';
const probe = ff.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
const canEncode = hasFfmpeg() && /libx265/.test(spawnSync(ff, ['-hide_banner', '-encoders'], { encoding: 'utf8' }).stdout || '');
const W = 64, H = 64;

function flat(value, channels = 4) {
  const data = new Float32Array(W * H * channels);
  for (let p = 0; p < W * H; p++) { data[p * channels] = data[p * channels + 1] = data[p * channels + 2] = value; if (channels === 4) data[p * channels + 3] = 1; }
  return { width: W, height: H, data, channels };
}

// Mean luma code over the centre 16x16 of the first frame, as 10-bit limited range.
function centreY(file) {
  const r = spawnSync(ff, ['-v', 'error', '-i', file, '-frames:v', '1', '-f', 'rawvideo', '-pix_fmt', 'yuv420p10le', '-'], { maxBuffer: 1 << 24 });
  assert.equal(r.status, 0, String(r.stderr));
  const y = r.stdout; let sum = 0, n = 0;
  for (let j = 24; j < 40; j++) for (let i = 24; i < 40; i++) { sum += y.readUInt16LE((j * W + i) * 2); n++; }
  return sum / n;
}

test('hdr10 math: PQ anchors and 709 to 2020 keeps white', () => {
  assert.ok(Math.abs(pqEncode(10000) - 1) < 1e-9);
  assert.ok(Math.abs(pqEncode(100) - 0.5081) < 1e-3);
  const w = gradePixel(1, 1, 1);
  for (const c of w) assert.ok(Math.abs(c - pqEncode(203)) < 1e-5);
  assert.ok(Math.abs(halfTable()[0x3c00] - 1) < 1e-9 && halfTable()[0x4000] === 2);
});

test('hdr10 float16 hook frames decode', () => {
  const u = new Uint16Array(W * H * 4).fill(0x3c00);
  const f = frameFromHook({ width: W, height: H, format: 'float16', channels: 4, data: Buffer.from(u.buffer).toString('base64') });
  assert.ok(f.data instanceof Uint16Array && f.data.length === W * H * 4);
});

test('hdr10 encode: tags, side data, 203-nit white on code 573', { skip: !canEncode && 'ffmpeg with libx265 not found' }, async () => {
  const out = join(mkdtempSync(join(tmpdir(), 'tw-hdr10-')), 'white.mp4');
  await encodeHdr10([flat(1), flat(1)], { out, fps: 30 });
  const p = spawnSync(probe, ['-v', 'error', '-select_streams', 'v:0', '-show_streams', '-show_frames', '-read_intervals', '%+#1', '-of', 'json', out], { encoding: 'utf8' });
  assert.equal(p.status, 0, p.stderr);
  const j = JSON.parse(p.stdout), s = j.streams[0];
  console.log('ffprobe stream:', s.codec_name, s.pix_fmt, s.color_range, s.color_space, s.color_transfer, s.color_primaries);
  assert.equal(s.codec_name, 'hevc'); assert.equal(s.pix_fmt, 'yuv420p10le');
  assert.equal(s.color_transfer, 'smpte2084'); assert.equal(s.color_primaries, 'bt2020'); assert.equal(s.color_space, 'bt2020nc');
  const sd = (j.frames[0].side_data_list || []).map((d) => d.side_data_type);
  console.log('first-frame side data:', JSON.stringify(j.frames[0].side_data_list));
  assert.ok(sd.includes('Mastering display metadata'), sd.join());
  assert.ok(sd.includes('Content light level metadata'), sd.join());
  const cll = j.frames[0].side_data_list.find((d) => d.side_data_type === 'Content light level metadata');
  assert.equal(cll.max_content, 1000); assert.equal(cll.max_average, 180);
  const y = centreY(out);
  console.log('203-nit patch Y code:', y);
  assert.ok(Math.abs(y - 573) <= 2, `got ${y}`);
});

// Held out while the grade was tuned on the 203-nit patch.
test('hdr10 encode: 1000-nit patch on code 723', { skip: !canEncode && 'ffmpeg with libx265 not found' }, async () => {
  const out = join(mkdtempSync(join(tmpdir(), 'tw-hdr10-')), 'k.mp4');
  await encodeHdr10([flat(1000 / 203, 3)], { out, fps: 30 });
  const y = centreY(out);
  console.log('1000-nit patch Y code:', y);
  assert.ok(Math.abs(y - 723) <= 2, `got ${y}`);
});

// End to end through the CLI: a page hands back a float32 buffer from window.__tw.renderFrameHDR.
test('tw video --hdr10 reads float frames from the page', { skip: (!canEncode && 'ffmpeg with libx265 not found') || (!findChrome() && 'no Chrome found') || (process.env.TW_SKIP_BROWSER && 'TW_SKIP_BROWSER is set'), timeout: 120000 }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tw-hdr10-page-'));
  writeFileSync(join(dir, 'hdr.html'), `<!doctype html><html><body><script>
window.__tw = window.__tw || {};
window.__tw.renderFrameHDR = () => { const a = new Float32Array(${W * H * 4}).fill(1); const b = new Uint8Array(a.buffer); let s = '';
  for (let k = 0; k < b.length; k += 8192) s += String.fromCharCode.apply(null, b.subarray(k, k + 8192));
  return { width: ${W}, height: ${H}, format: 'float32', channels: 4, data: btoa(s) }; };
</script></body></html>`);
  const out = join(dir, 'page.mp4');
  const r = spawnSync(process.execPath, [join(here, '..', 'scripts', 'tw.mjs'), 'video', join(dir, 'hdr.html'), '--hdr10', '--out', out, '--frames', '2'], { encoding: 'utf8' });
  assert.equal(r.status, 0, r.stderr + r.stdout);
  assert.ok(Math.abs(centreY(out) - 573) <= 2);
});
