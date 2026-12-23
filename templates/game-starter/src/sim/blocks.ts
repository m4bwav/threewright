// Breakable blocks for a Rapier world: thousands of bricks that are fixed until something hits them. Not used
// by the starter's own level. Wiring and measurements: tw kb show rapier --section Examples.
// harvestwright: rezait00-archmage https://github.com/RezAIT00/Archmage tier - 2026-12-23
// Groups, freezing by replacement, waking ahead and the step budget are that game's ideas; written fresh from notes.
import type { Collider, EventQueue, RigidBody, World } from '@dimforge/rapier3d-compat';
import type { Rapier } from './game.ts';
import type { Vec3 } from './level.ts';

type Turn = { x: number; y: number; z: number; w: number };
const UPRIGHT: Turn = { x: 0, y: 0, z: 0, w: 1 };
const near = (a: Vec3, b: Vec3, d: number) => (a.x - b.x) ** 2 + (a.y - b.y) ** 2 + (a.z - b.z) ** 2 < d * d;

// Rapier 0.21 walks every body and collider in JavaScript after each step, and every collider after
// each removal, to find pieces that soft bodies made. Without soft bodies: switch it off.
export function skipSoftBodyWalk(world: World): World {
  if (world.softBodies.len()) throw new Error('this world has soft bodies and needs the walk');
  world.mapNewSoftBodies = () => {};
  world.colliders.unmapRemovedColliders = () => {};
  return world;
}

// Collision groups. LIGHT debris meets what stands, fixed or awake, and no other debris.
const member = (bit: number, meets = 0xffff) => (bit << 16) | meets;
const SOLID = member(1), AWAKE = member(2), LOOSE = member(4), DEBRIS = member(8), LIGHT = member(16, 1 | 2);

export interface Block {
  readonly half: Vec3;
  readonly density: number;
  body: RigidBody; // replaced when the block freezes: keep the block, not its body
  collider: Collider;
  group: Block[] | null;
  debris: boolean; // has left its place at some time
  home: Vec3; // where it was when it last became fixed
  loose: boolean; light: boolean; // has moved away from home since then; in the LIGHT group
  mark: Vec3 | null; // where it was at the last look for groups that go nowhere
}

export class StaticBlocks {
  maxGroup = 90; // a larger group is cut on a grid of `stretch` metres
  stretch = 14;
  gap = 0.05; // blocks closer than this touch
  push = 3; // a body wakes a block ahead when it could give that block this speed, m/s
  targetMs = 6; // for one step; Infinity makes the budget independent of the clock
  minMoving = 200; maxMoving = 3000; budget = 1000; // blocks
  moving = 0; stepMs = 0; // blocks awake now, and the smoothed step
  readonly awake = new Set<Block[]>(); // the groups being simulated: draw these again each frame
  readonly watched: { body: RigidBody; radius: number }[] = []; // the game's own fast bodies
  readonly byCollider = new Map<number, Block>();
  private tick = 0;
  private readonly R: Rapier; private readonly world: World;

  constructor(R: Rapier, world: World) { this.R = R; this.world = world; }

  add(half: Vec3, position: Vec3, rotation = UPRIGHT, density = 1): Block {
    const block = { half, density, group: null, debris: false } as unknown as Block;
    this.place(block, position, rotation);
    return block;
  }

  // Once, after the last add and before anything moves (it runs one step): touching blocks form a group.
  build(): void {
    this.world.step(); // the queries see colliders only after a step
    const cell = (b: Block) => { const p = b.body.translation(); return `${Math.floor(p.x / this.stretch)}:${Math.floor(p.z / this.stretch)}`; };
    const flood = (first: Block, cut: boolean) => {
      const group = (first.group = [first]), home = cell(first);
      for (const b of group) this.touching(b, (o) => { if (!o.group && (!cut || cell(o) === home)) { o.group = group; group.push(o); } });
      return group;
    };
    for (const b of [...this.byCollider.values()]) {
      if (b.group) continue;
      const group = flood(b, false);
      if (group.length <= this.maxGroup) continue;
      for (const m of group) m.group = null;
      for (const m of group) if (!m.group) flood(m, true);
    }
  }

  // Turn the block's group dynamic, then push the block. Never refused: only chain reactions wait for the budget.
  hit(block: Block, impulse: Vec3): void { this.thaw(block); block.body.applyImpulse(impulse, true); }

  // What stands on a waking block wakes with it, also from another group: a fixed block above would
  // hang in the air and clamp the ones below.
  thaw(block: Block): void {
    const group = (block.group ??= [block]);
    if (this.awake.has(group)) return;
    this.awake.add(group);
    for (const b of group) { // grows while it runs
      this.moving++; b.mark = null;
      b.collider.setCollisionGroups(b.debris ? LOOSE : AWAKE);
      b.body.setBodyType(this.R.RigidBodyType.Dynamic, true);
      const above = b.body.translation().y + this.gap;
      this.touching(b, (o) => {
        if (o.group === group || !o.body.isFixed() || o.body.translation().y < above) return;
        o.group?.splice(o.group.indexOf(o), 1);
        o.group = group; group.push(o);
      });
    }
  }

  // Take a block out, for example to put smaller pieces in its place. What stands on it wakes.
  remove(block: Block): void {
    this.thaw(block);
    block.group!.splice(block.group!.indexOf(block), 1);
    this.byCollider.delete(block.collider.handle); this.world.removeRigidBody(block.body);
  }

  // In place of world.step(), once per fixed tick.
  step(events?: EventQueue): void {
    this.tick++;
    for (const { body, radius } of this.watched) this.wakeAhead(body, radius, true);
    const start = performance.now(); this.world.step(events); this.tune(performance.now() - start);
    this.settle();
  }

  // How many blocks may move: shrinks while the smoothed step is over target, grows slowly when there is room.
  tune(ms: number): void {
    this.stepMs += (ms - this.stepMs) * 0.1;
    if (this.stepMs > this.targetMs) this.budget = Math.max(this.minMoving, Math.min(this.budget, this.moving) * 0.97);
    else if (this.stepMs < this.targetMs * 0.75) this.budget = Math.min(this.maxMoving, this.budget + 10);
  }

  private settle(): void {
    const over = this.moving > this.budget, look = this.tick % 60 === 0;
    this.moving = 0;
    for (const group of this.awake) {
      let still = true, stuck = look; // stuck: wedged and trembling, never asleep
      for (const b of group) {
        if (b.body.isSleeping()) continue;
        still = false; this.moving++;
        const p = b.body.translation();
        if (look) { stuck = stuck && b.mark !== null && near(p, b.mark, this.gap); b.mark = p; }
        if (!b.loose && !near(p, b.home, 0.3)) { b.loose = true; b.collider.setCollisionGroups(LOOSE); }
        if (!b.loose) continue;
        if (over && !b.light) { b.light = true; b.collider.setCollisionGroups(LIGHT); }
        if (!b.light && (this.moving + this.tick) % 2) this.wakeAhead(b.body, Math.max(b.half.x, b.half.y, b.half.z));
      }
      if (still || stuck) this.freeze(group);
    }
  }

  private freeze(group: Block[]): void {
    this.awake.delete(group);
    const standing = group.filter((b) => !b.loose);
    for (const b of group) {
      // A fresh body: one switched to fixed while awake stays on Rapier's active list (dimforge/rapier 1049).
      const p = b.body.translation(), q = b.body.rotation();
      this.byCollider.delete(b.collider.handle); this.world.removeRigidBody(b.body);
      b.group = b.loose ? [b] : standing; b.debris ||= b.loose;
      this.place(b, p, q);
    }
  }

  private place(b: Block, p: Vec3, q: Turn): void {
    const { R, world } = this;
    b.body = world.createRigidBody(R.RigidBodyDesc.fixed().setTranslation(p.x, p.y, p.z).setRotation(q));
    b.collider = world.createCollider(R.ColliderDesc.cuboid(b.half.x, b.half.y, b.half.z).setDensity(b.density).setCollisionGroups(b.debris ? DEBRIS : SOLID), b.body);
    this.byCollider.set(b.collider.handle, b);
    b.home = p; b.loose = b.light = false;
  }

  // A heavy, fast body is about to arrive: thaw what is in its way (0.05 s ahead). Debris does so only while there is room.
  private wakeAhead(body: RigidBody, radius: number, always = false): void {
    const p = body.translation(), v = body.linvel(), speed = Math.hypot(v.x, v.y, v.z);
    if (speed < 2.5 || (!always && this.moving > this.budget)) return;
    const reach = (speed * body.mass()) / this.push; // the heaviest block it can wake
    const x = v.x / 40, y = v.y / 40, z = v.z / 40;
    this.query({ x: p.x + x, y: p.y + y, z: p.z + z }, UPRIGHT, { x: radius + Math.abs(x), y: radius + Math.abs(y), z: radius + Math.abs(z) }, (o) => { if (o.body.mass() < reach) this.thaw(o); });
  }

  private touching(b: Block, visit: (other: Block) => void): void {
    const { x, y, z } = b.half, g = this.gap;
    this.query(b.body.translation(), b.body.rotation(), { x: x + g, y: y + g, z: z + g }, visit);
  }

  private query(p: Vec3, q: Turn, half: Vec3, visit: (block: Block) => void): void {
    const found: Block[] = [];
    this.world.intersectionsWithShape(p, q, new this.R.Cuboid(half.x, half.y, half.z), (c) => { const b = this.byCollider.get(c.handle); if (b) found.push(b); return true; });
    found.forEach(visit); // after the query: a visit changes the world
  }
}
