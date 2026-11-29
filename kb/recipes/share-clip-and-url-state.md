---
title: Share button with a live WebCodecs clip and scene state in the URL hash
slug: share-clip-and-url-state
kind: recipe
summary: A user-facing Share button that records five seconds of the live canvas with WebCodecs into an MP4 and puts the scene in a base64url hash that rebuilds it on load.
tags: [share, webcodecs, videoencoder, mp4, url-hash, base64url, permalink, record]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-11-28
sources: [https://github.com/mrdoob/toys, https://developer.mozilla.org/en-US/docs/Web/API/VideoEncoder, https://developer.mozilla.org/en-US/docs/Web/API/CompressionStream]
related: [capture-stills-and-video]
template: html-importmap
---

<!-- harvestwright: mrdoob-toys https://github.com/mrdoob/toys tier - 2026-11-28 -->

# Share button with a live WebCodecs clip and scene state in the URL hash

## Goal

Let a person share what they made: a short MP4 of the live scene and a link that rebuilds it. This is for the user in the browser. Agent-made clips use `tw video` instead (offline, exact clock).

## Code

```js
// Five seconds of the canvas, paced by the wall clock, encoded as H.264.
async function recordClip(renderer, seconds = 5, fps = 30) {
  if (!('VideoEncoder' in window)) return null;                // caller falls back to a link-only share
  const src = renderer.domElement;
  const w = Math.min(1280, src.width) & ~1, h = Math.round(w * src.height / src.width) & ~1;
  const copy = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = copy.getContext('2d');
  const chunks = [];
  const enc = new VideoEncoder({ output: (c, meta) => chunks.push({ c, meta }), error: (e) => console.warn(e) });
  enc.configure({ codec: 'avc1.640028', width: w, height: h, bitrate: 8e6, framerate: fps });
  const t0 = performance.now();
  for (let i = 0; i < seconds * fps; i++) {
    while (performance.now() - t0 < (i * 1000) / fps) await new Promise(requestAnimationFrame);
    g.drawImage(src, 0, 0, w, h);                               // after the frame rendered, same task
    const frame = new VideoFrame(copy, { timestamp: (i * 1e6) / fps });
    enc.encode(frame, { keyFrame: i % fps === 0 });              // one keyframe a second
    frame.close();
  }
  await enc.flush();
  return chunks;                                                // wrap in MP4 with a muxer
}

// Scene state in the hash: JSON, base64url, cleared after loading.
const toHash = (state) => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(state))))
  .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
function fromHash() {
  if (location.hash.length < 2) return null;
  const b = atob(location.hash.slice(1).replace(/-/g, '+').replace(/_/g, '/'));
  history.replaceState(null, '', location.pathname + location.search);
  return JSON.parse(new TextDecoder().decode(Uint8Array.from(b, (ch) => ch.charCodeAt(0))));
}
```

- Container: the encoder gives raw H.264 chunks. Wrap them with a small MP4 muxer (the three.js editor ships one; `mp4-muxer` on npm is another) and offer the Blob with `navigator.share({ files })` or a download link.
- Render with `preserveDrawingBuffer` off and draw the copy right after `renderer.render` in the same task, or the canvas reads blank.
- Keep the hash small: browsers and chat apps cut long URLs. Store parameters, not meshes; past a few KB compress with `CompressionStream('deflate-raw')` before base64url.
- Autosave the same JSON to `localStorage` (in try/catch) so a reload keeps work.

## Verify

- `tw check page/` reports no errors with the share code loaded. Then in a real browser: Share produces an MP4 that `ffprobe` reports as 5 s H.264 at even dimensions, and opening the copied URL rebuilds the same scene and leaves no hash in the address bar.
- Unverified in a page here (2026-11-28): written from reading mrdoob/toys (MIT), not run.

## Notes

- 2026-11-28: from mrdoob/toys (MIT) share flow: copy to a 2D canvas capped at 1280 px with even sizes, wall-clock pacing, H.264 high profile at 8 Mbps, keyframe each second, link-only fallback when VideoEncoder is missing or errors. Written fresh; no code reused.
