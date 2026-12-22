// The window.__game hooks in plain Node, on a stand-in for the app (no browser, no Rapier).
// They are called from strings, so a wrong call has to throw: an unknown action used to press jump.
// harvestwright: openroom https://github.com/MiniMax-AI/OpenRoom tier - 2026-12-22
import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ActionFrame } from '../src/sim/game.ts';

// Loaded by a computed path, so tsconfig.node.json (which has no DOM types, on purpose) does not pull
// the browser code into its check. tsconfig.json checks both files.
const load = (path: string) => import(path);
(globalThis as unknown as Record<string, unknown>).window ??= globalThis;
const { Input, bindings } = await load('../src/input/actions.ts');
const { installHooks } = await load('../src/debug/hooks.ts');

// Runs `code` with the hooks as `g`, the way `tw check --eval` does. Returns the ticked frames and teleports.
function call(code: string) {
  const input = new Input();
  const frames: ActionFrame[] = [], teleports: unknown[] = [], restarts: unknown[] = [];
  const game = {
    tick: 0, seed: 1, mode: 'play',
    level: { spawn: { x: 0, y: 1, z: 0 }, pickups: [{ x: 5, y: 1, z: 5 }] },
    state: () => ({ player: { x: 0, y: 1, z: 0 } }), hash: () => 'h', eventsSince: () => [],
    teleport: (p: unknown) => { teleports.push(p); },
  };
  const app = {
    game: () => game, paused: () => true, setPaused() {}, record() {}, render() {}, frameMs: () => 0, manual: true, input,
    restart: (seed?: number) => { restarts.push(seed); },
    tick: (f?: ActionFrame) => { game.tick++; frames.push(f ?? input.sample()); },
  };
  new Function('g', code)(installHooks(app));
  return { frames, teleports, restarts, moved: frames.map((f) => [f.moveX, f.moveY, f.jump ? 1 : 0].join()).join(' ') };
}

test('ordinary calls still do what they did', () => {
  assert.equal(call("g.input.hold('right', 2); g.step(3)").moved, '1,0,0 1,0,0 0,0,0');
  assert.equal(call("g.input.hold('right', '1.9'); g.step(2)").moved, '1,0,0 0,0,0', 'numeric strings, whole ticks');
  assert.equal(call("g.input.hold('jump', 9); g.step(); g.input.hold('jump', 0); g.step(1)").moved, '0,0,1 0,0,0', '0 releases');
  assert.equal(call("g.input.hold('left', Infinity); g.step(3); g.input.clear(); g.step(1)").moved, '-1,0,0 -1,0,0 -1,0,0 0,0,0');
  assert.equal(call('g.input.set({ moveY: 3, moveX: undefined }); g.step(1); g.input.set({}); g.step(1)').moved, '0,1,0 0,0,0');
  assert.equal(call('g.step(0); g.step(-2); g.advance(-1); g.advance(0.05)').frames.length, 3);
  assert.deepEqual(call("g.goto('spawn'); g.goto(0); g.goto({ x: 1, y: 2, z: 3 })").teleports, [{ x: 0, y: 1, z: 0 }, { x: 5, y: 1, z: 5 }, { x: 1, y: 2, z: 3 }]);
  assert.deepEqual(call('g.restart(); g.restart(7); g.replay({ version: 1, seed: 9, frames: [] })').restarts, [undefined, 7, 9]);
});

test('every bound action presses its own input', () => {
  const seen = Object.keys(bindings).map((a) => call(`g.input.hold('${a}', 1); g.step(1)`).moved);
  assert.deepEqual(seen, ['-1,0,0', '1,0,0', '0,1,0', '0,-1,0', '0,0,1']);
});

test('a call that cannot be carried out throws and names what is allowed', () => {
  for (const [code, message] of [
    ["g.input.hold('up', 10)", /no action "up"; use left, right, forward, back, jump/],
    ["g.input.hold('toString', 10)", /no action/],
    ["g.input.hold(['right'], 10)", /no action/],
    ["g.input.hold('right')", /ticks needs a number, got undefined/],
    ["g.input.hold('right', NaN)", /ticks needs a number, got NaN/],
    ['g.input.set({ right: true })', /no field "right"; use moveX, moveY, jump/],
    ["g.input.set('right')", /needs an object with moveX, moveY, jump, got "right"/],
    ["g.input.set({ jump: 'false' })", /jump needs true or false, got "false"/],
    ["g.pause('off')", /__game.pause needs true or false/],
    ["g.input.set({ moveX: 'right' })", /moveX needs a number/],
    ["g.step('ten')", /__game.step needs a number/],
    ['g.step(Infinity)', /__game.step needs a number/],
    ['g.advance()', /__game.advance needs a number, got undefined/],
    ['g.goto({ x: 1, y: 2 })', /goto: z needs a number/],
    ["g.goto('pickup')", /no target "pickup"/],
    ["g.restart('abc')", /restart: seed needs a number/],
    ['g.replay({ frames: [] })', /log.seed needs a number/],
    ['g.replay({ seed: 9, frames: [{ moveX: 1 }, { right: true }] })', /replay: frame 1: no field "right"/],
    ["g.events('all')", /__game.events needs a number/],
  ] as const) assert.throws(() => call(code), message, code);
});
