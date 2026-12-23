// The breakable blocks of src/sim/blocks.ts, in plain Node with Rapier.
// harvestwright: rezait00-archmage https://github.com/RezAIT00/Archmage tier - 2026-12-23
import { test } from 'node:test';
import assert from 'node:assert/strict';
import RAPIER, { type RigidBody, type World } from '@dimforge/rapier3d-compat';
import { StaticBlocks, skipSoftBodyWalk } from '../src/sim/blocks.ts';

await RAPIER.init();
const HALF = { x: 0.495, y: 0.25, z: 0.3 };

function makeWorld(): World {
  const world = new RAPIER.World({ x: 0, y: -9.81, z: 0 });
  world.createCollider(RAPIER.ColliderDesc.cuboid(200, 0.5, 200).setTranslation(0, -0.5, 0));
  return world;
}
function makeBlocks() {
  const world = skipSoftBodyWalk(makeWorld()), blocks = new StaticBlocks(RAPIER, world);
  blocks.targetMs = Infinity; // no wall clock in tests
  return { world, blocks };
}
const wall = (columns: number, rows: number) => Array.from({ length: columns * rows }, (_, i) => { const row = Math.floor(i / columns); return { x: (i % columns) + (row % 2) / 2, y: 0.25 + row * 0.5, z: 0 }; });
function sleeper(world: World, p: { x: number; y: number; z: number }): RigidBody {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(p.x, p.y, p.z));
  world.createCollider(RAPIER.ColliderDesc.cuboid(HALF.x, HALF.y, HALF.z), body);
  return body;
}
function shoot(world: World): RigidBody {
  const body = world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(50, 1.2, -5).setLinvel(0, 1.5, 18).setLinearDamping(0.5).setAngularDamping(2));
  world.createCollider(RAPIER.ColliderDesc.ball(0.6).setDensity(8), body);
  return body;
}
const active = (world: World) => { const list: RigidBody[] = []; world.forEachActiveRigidBody((b) => list.push(b)); return list; };

test('without the soft-body walk the simulation is the same and removals leave no stale wrappers', () => {
  const [a, b] = [makeWorld(), skipSoftBodyWalk(makeWorld())].map((world) => {
    const bodies = wall(12, 6).map((p) => sleeper(world, p));
    for (let i = 0; i < 90; i++) {
      if (i > 30 && i % 10 === 0) world.removeRigidBody(bodies[i - 30]);
      world.step();
    }
    const engine = RAPIER.World.restoreSnapshot(world.takeSnapshot());
    assert.deepEqual([world.bodies.len(), world.colliders.len()], [engine.bodies.len(), engine.colliders.len()]);
    return Buffer.from(world.takeSnapshot()).toString('base64');
  });
  assert.equal(a, b);
});

test('one shot wakes a stretch of a long wall, not all of it, and everything is fixed again after', () => {
  const plain = makeWorld();
  for (const p of wall(100, 6)) sleeper(plain, p);
  do plain.step(); while (active(plain).length);
  shoot(plain);
  let plainPeak = 0, peak = 0;
  for (let i = 0; i < 60; i++) { plain.step(); plainPeak = Math.max(plainPeak, active(plain).length); }
  assert.ok(plainPeak >= 600, `sleeping bodies: ${plainPeak} awake`);

  const { world, blocks } = makeBlocks(), bricks = wall(100, 6).map((p) => blocks.add(HALF, p));
  blocks.build();
  blocks.watched.push({ body: shoot(world), radius: 0.6 });
  for (let i = 0; i < 1200 && (i < 60 || blocks.awake.size); i++) { blocks.step(); peak = Math.max(peak, active(world).length); }
  assert.ok(peak > 60 && peak < 200 && bricks.filter((b) => b.debris).length >= 3, `${peak} awake`);
  assert.equal(blocks.awake.size, 0);
  assert.ok(bricks.every((b) => b.body.isFixed() && blocks.byCollider.get(b.collider.handle) === b));
  assert.ok(active(world).every((b) => !b.isFixed()), 'a fixed body on the active list costs time for good');
  assert.equal(world.bodies.len(), 601); // bricks and the ball: replaced bodies are gone
});

test('what stands on a block wakes with it, debris and blocks of the next group alike', () => {
  const { world, blocks } = makeBlocks();
  blocks.maxGroup = 1; // so that the cut at x = 14 runs between the pillars, and the lintel belongs to the right one
  const [left, right] = [13.4, 14.6].map((x) => blocks.add({ x: 0.2, y: 0.5, z: 0.3 }, { x, y: 0.5, z: 0 }));
  const lintel = blocks.add({ x: 0.9, y: 0.25, z: 0.3 }, { x: 14.01, y: 1.25, z: 0 });
  blocks.build();
  assert.ok(left.group !== right.group && right.group === lintel.group);
  const top = blocks.add(HALF, { x: 14, y: 2.5, z: 0 }); // added after build: a group of its own
  blocks.thaw(top);
  for (let i = 0; i < 300; i++) { if (top.body.isDynamic()) top.body.wakeUp(); blocks.step(); } // never asleep, yet it is fixed again
  assert.ok(top.debris && top.body.isFixed() && Math.abs(top.body.translation().y - 1.75) < 0.02);
  blocks.remove(left);
  assert.ok(lintel.body.isDynamic() && top.body.isDynamic() && right.body.isFixed());
  for (let i = 0; i < 300; i++) blocks.step();
  assert.ok(right.body.isFixed() && lintel.body.translation().y < 1.2 && top.body.translation().y < 1.6);
  assert.deepEqual([world.bodies.len(), blocks.byCollider.size, blocks.awake.size], [3, 3, 0]);
});

test('over the budget, a loose brick still holds up what stands on it', () => {
  const { blocks } = makeBlocks(), [low, top] = [0.25, 0.75].map((y) => blocks.add(HALF, { x: 0, y, z: 0 }));
  blocks.build();
  Object.assign(blocks, { targetMs: 0, minMoving: 0, budget: 0 });
  blocks.hit(low, { x: 0, y: 0, z: 0 });
  low.loose = true; // as if pushed out of its place
  let light = false;
  for (let i = 0; i < 40; i++) { blocks.step(); light ||= low.light; }
  assert.ok(light);
  assert.ok(top.body.translation().y > 0.7, `sank to ${top.body.translation().y}`);
});

test('the budget shrinks under load, keeps its floor and grows back', () => {
  const { blocks } = makeBlocks();
  Object.assign(blocks, { targetMs: 6, moving: 900 });
  for (let i = 0; i < 20; i++) blocks.tune(12);
  assert.ok(blocks.budget > 300 && blocks.budget < 900, `${blocks.budget}`);
  for (let i = 0; i < 200; i++) blocks.tune(12);
  assert.equal(blocks.budget, blocks.minMoving);
  for (let i = 0; i < 400; i++) blocks.tune(1);
  assert.equal(blocks.budget, blocks.maxMoving);
});
