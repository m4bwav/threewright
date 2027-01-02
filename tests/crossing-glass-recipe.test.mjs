// harvestwright: modern-vulkan-cookbook-practical-techniques Kakkar and Maurer, The Modern Vulkan Cookbook, ch. 5 tier - 2027-01-01
// Runs the page of kb/recipes/crossing-glass-depth-peeling.md in headless Chrome. Two crossing panes are drawn a second
// time cut in halves that plain blending can sort, and the peeled picture must equal that one. Also: more layers never
// get worse, and the scene, its materials and the renderer come back as they were.
// `node tests/crossing-glass-recipe.test.mjs --report` prints the numbers.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../scripts/lib/cdp.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const page = readFileSync(join(ROOT, 'kb/recipes/crossing-glass-depth-peeling.md'), 'utf8').match(/```html\r?\n([\s\S]*?)```/)[1];
const skip = process.env.TW_SKIP_BROWSER ? 'TW_SKIP_BROWSER is set'
  : !findChrome() ? 'no Chrome or Chromium found (set TW_CHROME)'
    : !['node_modules', 'dev/node_modules'].some((d) => existsSync(join(ROOT, d, 'three/package.json'))) ? 'three is not installed (npm install in dev/)' : false;

function probe() {
  const { THREE, renderer, scene: demo, camera: demoCamera, peeled } = window.demo;
  renderer.setAnimationLoop(null);
  const W = 240, H = 160, out = {}, target = new THREE.WebGLRenderTarget(W, H, { type: THREE.FloatType });
  const grab = (draw) => { renderer.setRenderTarget(target); renderer.clear(); draw(); const b = new Float32Array(W * H * 4); renderer.readRenderTargetPixels(target, 0, 0, W, H, b); renderer.setRenderTarget(null); return b; };
  const apart = (a, b) => { let s = 0, top = 0; for (let i = 0; i < a.length; i++) if (i % 4 < 3) { const d = Math.abs(a[i] - b[i]); s += d; top = Math.max(top, d); } return [s / (W * H * 3), top]; };
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(40, W / H, 0.1, 50); scene.background = new THREE.Color(0.7, 0.75, 0.8);
  const pane = (colour, opacity, extra) => new THREE.MeshBasicMaterial({ color: colour, opacity, transparent: true, side: THREE.DoubleSide, depthWrite: false, ...extra });
  const red = pane(0xdd3322, 0.5, { depthWrite: true }), blue = pane(0x2244dd, 0.6), wide = new THREE.PlaneGeometry(2, 2), half = new THREE.PlaneGeometry(1, 2).translate(0.5, 0, 0);
  const whole = [[red, 0.3], [blue, 0.3 + Math.PI / 2]].map(([m, a]) => { const o = new THREE.Mesh(wide, m); o.rotation.y = a; return o; });
  const halves = [[red, 0.3], [red, 0.3 + Math.PI], [blue, 0.3 + Math.PI / 2], [blue, 0.3 - Math.PI / 2]].map(([m, a]) => { const o = new THREE.Mesh(half, m); o.rotation.y = a; return o; });
  scene.add(...whole, ...halves);
  const only = (list) => { for (const o of [...whole, ...halves]) o.visible = list.includes(o); };
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.3, 2.4, 0.3), new THREE.MeshBasicMaterial({ color: 0x555555 })); post.position.set(0.8, 0, 0.1); scene.add(post);
  out.cut = 0; out.plain = 0;
  const turn = (k, n = 8) => { const a = k / n * 2 * Math.PI + 0.1; cam.position.set(4 * Math.sin(a), 0.8, 4 * Math.cos(a)); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); };
  for (let k = 0; k < 8; k++) {
    turn(k); only(halves); // the half whose outer edge is farther from the camera lies behind
    halves.map((o) => [o, new THREE.Vector3(1, 0, 0).applyAxisAngle(new THREE.Vector3(0, 1, 0), o.rotation.y).distanceTo(cam.position)]).sort((a, b) => b[1] - a[1]).forEach(([o], i) => { o.renderOrder = i; });
    const truth = grab(() => renderer.render(scene, cam)); only(whole);
    out.plain = Math.max(out.plain, apart(truth, grab(() => renderer.render(scene, cam)))[0]);
    peeled.layers = 2; out.cut = Math.max(out.cut, apart(truth, grab(() => peeled.render(scene, cam)))[0]);
  }
  // nothing see-through: the same picture
  only([]); out.none = apart(grab(() => renderer.render(scene, cam)), grab(() => peeled.render(scene, cam)))[1]; only(whole);

  // the demo scene: error against 12 layers
  out.layers = []; const shot = (n) => { peeled.layers = n; return grab(() => peeled.render(demo, demoCamera)); };
  demoCamera.aspect = W / H; demoCamera.updateProjectionMatrix(); const all = []; for (const n of [0, 1, 2, 3, 4]) all.push([n, 0]);
  for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * Math.PI + 0.1; demoCamera.position.set(7 * Math.sin(a), 2.2, 7 * Math.cos(a)); demoCamera.lookAt(0, 0, 0); const best = shot(12); for (const r of all) r[1] += apart(best, shot(r[0]))[0] / 6; }
  out.layers = all.map((r) => r[1]);

  // everything is put back, also a material with its own shader patch, a hidden one, glow, and a pane that hangs on a solid thing
  const glow = new THREE.Mesh(wide, pane(0x335500, 1, { blending: THREE.AdditiveBlending })); glow.position.z = -1.5; scene.add(glow);
  const own = pane(0xffffff, 0.5); own.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\n gl_FragColor.rgb = vec3(0.0, 1.0, 0.0);'); };
  const child = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), own); child.position.set(-0.8, 1, 1.2); post.add(child);
  const hidden = new THREE.Mesh(wide, pane(0xff00ff, 1)); hidden.material.visible = false; hidden.position.z = 2; scene.add(hidden);
  const mixed = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), [0, 1, 2, 3, 4, 5].map((i) => (i % 2 ? pane(0xffaa00, 0.5) : new THREE.MeshBasicMaterial({ color: 0x113355 })))); mixed.position.y = -1; scene.add(mixed);
  const list = []; scene.traverse((o) => { for (const m of [o.material ?? []].flat()) list.push(m); });
  const state = () => JSON.stringify([list.map((m) => [m.visible, m.blending, m.depthWrite, m.depthTest, m.transparent, m.side]), renderer.autoClear, renderer.shadowMap.autoUpdate, renderer.getClearAlpha(), renderer.getClearColor(new THREE.Color()).getHex(), scene.background.getHex(), renderer.getRenderTarget() === target]);
  turn(0); renderer.setClearColor(0x123456, 0.25); renderer.autoClear = false; renderer.setRenderTarget(target); const before = state(); peeled.layers = 4; peeled.render(scene, cam); out.same = before === state(); renderer.setRenderTarget(null); renderer.autoClear = true;
  const seen = (o) => { const a = grab(() => peeled.render(scene, cam)); o.visible = false; const b = grab(() => peeled.render(scene, cam)); o.visible = true; return apart(a, b); };
  out.glow = seen(glow)[1]; out.child = seen(child)[1]; out.hidden = seen(hidden)[1]; out.mixed = seen(mixed)[1];
  const p = new THREE.Vector3().setFromMatrixPosition(child.matrixWorld).project(cam), at = (Math.floor((p.y + 1) / 2 * H) * W + Math.floor((p.x + 1) / 2 * W)) * 4, px = grab(() => peeled.render(scene, cam));
  out.green = px[at + 1] - Math.max(px[at], px[at + 2]);
  // glass and glow still cast their shadow on solid things, and a ShaderMaterial that writes main( void ) is peeled too
  const hall = new THREE.Scene(), lamp = new THREE.DirectionalLight(0xffffff, 3), floor = new THREE.Mesh(new THREE.PlaneGeometry(6, 6), new THREE.MeshLambertMaterial({ color: 0xffffff })); hall.background = new THREE.Color(0, 0, 0);
  lamp.position.set(0, 0, 5); lamp.castShadow = floor.receiveShadow = true; renderer.shadowMap.enabled = true; hall.add(lamp, floor);
  const shade = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'void main( void ) { gl_FragColor = vec4(0.0, 0.5, 1.0, 0.5); }' });
  for (const [i, m] of [pane(0xff0000, 0.3), pane(0x222222, 1, { blending: THREE.AdditiveBlending }), shade].entries()) { const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), m); o.position.set(i * 1.3 - 1.3, 0, 1); o.castShadow = true; hall.add(o); }
  cam.position.set(0, -4, 4); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(); const lit = grab(() => renderer.render(hall, cam)); out.shadow = apart(lit, grab(() => peeled.render(hall, cam)))[1];
  out.shade = 0; for (let i = 0; i < W * H; i++) if (lit[i * 4] < 0.02) out.shade++;
  // a raw GLSL 1 shader has no texelFetch: it is drawn with the deeper surfaces, as three draws it
  const raw = new THREE.RawShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'precision highp float; attribute vec3 position; uniform mat4 projectionMatrix, modelViewMatrix; void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'precision highp float; void main() { gl_FragColor = vec4(0.0, 0.5, 1.0, 0.5); }' });
  const old = new THREE.Scene(); old.background = new THREE.Color(0.5, 0.5, 0.5); old.add(new THREE.Mesh(wide, raw)); out.raw = apart(grab(() => renderer.render(old, cam)), grab(() => peeled.render(old, cam)))[1];
  out.error = renderer.getContext().getError(); peeled.dispose();
  return out;
}

function run() {
  const dir = mkdtempSync(join(tmpdir(), 'tw-glass-'));
  try {
    writeFileSync(join(dir, 'index.html'), page);
    const r = spawnSync(process.execPath, [join(ROOT, 'scripts/tw.mjs'), 'check', dir, '--json', '--size', '480x270', '--eval', `JSON.stringify((${probe})())`], { encoding: 'utf8', timeout: 200000 });
    const json = JSON.parse(r.stdout);
    return { ok: json.ok, json, m: JSON.parse(json.eval.value ?? json.eval) };
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

if (process.argv.includes('--report')) { const r = run(); console.log(r.ok, JSON.stringify(r.json.logs), JSON.stringify(r.m)); } else {
  test('crossing glass: the peeled picture equals panes cut so that plain blending can sort them', { skip, timeout: 240000 }, () => {
    const { ok, m, json } = run();
    assert.equal(ok, true, JSON.stringify(json.logs));
    assert.equal(m.error, 0);
    assert.ok(m.plain > 0.005, `plain sorting gets it wrong: ${m.plain}`);
    assert.ok(m.cut < 0.0005, `peeled against the cut panes: ${m.cut}`);
    assert.ok(m.none < 0.002, `a scene without glass is unchanged: ${m.none}`);
    for (let i = 1; i < m.layers.length; i++) assert.ok(m.layers[i] <= m.layers[i - 1] + 1e-5, `more layers, less error: ${m.layers}`);
    assert.ok(m.layers[2] < m.layers[0] / 5, `two layers: ${m.layers}`);
    assert.equal(m.same, true, 'materials, background, clear colour and target are put back');
    assert.ok(m.glow > 0.02 && m.child > 0.02 && m.mixed > 0.02, `glow ${m.glow}, pane on a solid thing ${m.child}, mixed materials ${m.mixed}`);
    assert.ok(m.shadow < 0.003 && m.shade > 300, `single panes and their shadows as three draws them: ${m.shadow}, ${m.shade}`);
    assert.ok(m.raw < 0.002, `a raw GLSL 1 material still shows: ${m.raw}`);
    assert.equal(m.hidden, 0, 'a material switched off stays off');
    assert.ok(m.green > 0.2, `the material's own shader patch still runs: ${m.green}`);
  });
}
