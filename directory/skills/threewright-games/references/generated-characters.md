# Generated characters: a rigged GLB into a playable three.js character

<!-- harvestwright: tripo-game-asset https://github.com/Tripo-Developer/tripo-hermes-plugin tier - 2026-12-01 -->

A text-to-3D or image-to-3D service (or a marketplace) hands you a rigged GLB with some clips. Its size, pivot, clip names and root motion are whatever the generator chose. Fix them once at load, then the game code never cares where the model came from. Method written fresh from notes on the Tripo game-asset skill (ideas only, no code reused). `tw glb-inspect` is tested, and steps 2 to 5 ran as written in a headless Chrome page on `Soldier.glb` (2026-12-01): bind height 1.800 with min Y 0, idle-to-run cross-fade playing, hips in place, no skinned mesh culled, no console errors.

## 1. Inspect first

```
node scripts/tw.mjs glb-inspect hero.glb          # add --json for the numbers, --strict to fail on warnings
```

It prints height and min Y (bind pose), `grounded: yes|no` (min Y within 1% of height), skinned mesh count, each clip with its duration and the root bone's horizontal travel in world metres (`ROOT MOTION` above 10% of height), the role map and the missing roles. Held-out check on three's `Soldier.glb` (r186): height 1.832, grounded, 2 skinned meshes, Idle 1.967 s, Run 0.7 s, Walk 1.033 s all in place (root travel 0.01 to 0.055 m), roles idle, walk, run; missing jump, attack, hit, die.

Before the rig, not after: ask the image or mesh generator for a T-pose with the arms out and the legs apart. With legs together or arms at the sides, neighbouring vertices get pinned to each other when the bones go in: an arm comes away from the chest and the mesh stretches as it walks. No loader code repairs that.

Export the skinned mesh once, and every other animation without the skin. Twenty-five clips exported whole are twenty-five copies of the mesh to download. Load the character file, then add the clips from the skinless files to the same mixer; the bone names must match.

## 2. Scale to a target height, feet at the origin

```js
const root = gltf.scene;
const box = new THREE.Box3().setFromObject(root);
const s = TARGET_HEIGHT / (box.max.y - box.min.y);
root.scale.setScalar(s);
box.setFromObject(root);
const c = box.getCenter(new THREE.Vector3());
root.position.set(-c.x, -box.min.y, -c.z);   // feet on y = 0, centred in x and z
const holder = new THREE.Group().add(root);  // move and turn the holder, never the model
```

Props: scale by height, or by the longest side for weapons and long items. Facing differs between generators (often +X or +Z forward): keep one yaw offset constant per model on the inner `root`, not in the controller.

## 3. Map roles to clips, with fallbacks

Match clip names by keyword, lower-cased, after any `Armature|` prefix: idle (idle, stand, breath, rest, wait), walk (walk, march, stroll, crawl, swim, sneak), run (run, sprint, jog, dash), jump (jump, leap, hop), attack (attack, punch, kick, slash, shoot, bite, strike, swing), hit (hit, hurt, damage, recoil, flinch), die (die, death, dead, faint, ko). Short words need word edges ("ko" is not "smoke"). Keep a manual override map for odd names, and put unmatched clips on number keys as emotes.

Fallbacks when a role is missing:
- idle: play walk at `timeScale = 0` (its first frame held).
- run: walk with `timeScale` about 1.6 and the higher speed.
- jump: no clip; a code arc on the holder (velocity up, gravity) over idle or walk.
- attack, hit, die: a short code tween (lunge, flash and knock back, fall and fade) until a clip exists.

Cross-fade between roles with `action.crossFadeTo(next, 0.2, false)`; one `AnimationMixer` per character, updated with the fixed-step `dt`.

## 4. Strip root motion so code moves the character

If `glb-inspect` says `ROOT MOTION`, the hips walk away from the holder and snap back each loop. Zero the horizontal part of the root bone's translation track at load, keep the vertical bob:

```js
for (const clip of gltf.animations) for (const t of clip.tracks) {
  if (!t.name.endsWith('.position') || !/hips|root|pelvis/i.test(t.name)) continue;
  const v = t.values, x0 = v[0], z0 = v[2];
  for (let i = 0; i < v.length; i += 3) { v[i] = x0; v[i + 2] = z0; }
}
```

Check the bone name `glb-inspect` printed and the armature's axes: a Mixamo-style armature is rotated, so its local Z may be world Y. Asking the generator for an "in place" animation avoids this step.

A walk that stops dead looks wrong even in place. Put a target point ahead of the character and ease the body toward it, so it slows into stops and leans into turns; when the ankles lock on a pivot, a foot IK pass on the planted foot is the next step.

Collide with a capsule or a convex hull, never the character's own triangles. (These four points: https://blog.comfy.org/p/we-built-a-multiplayer-3d-game-in, a multiplayer game built from photo-to-3D characters, 2026-12.)

## 5. Skinned meshes: frustumCulled = false

A skinned mesh's bounds are the bind pose; they do not follow the animation, so the character vanishes at screen edges. Set it per skinned mesh:

```js
root.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
```

For many characters, compute bounds per frame instead (`skinnedMesh.computeBoundingSphere()` is costly); a handful can skip culling.

## 6. LOD from the original

Decimate every LOD level from the original mesh, never from the previous level, or errors compound. Decimators often miss their face target (overshoot by about a quarter is common): re-count triangles of each level (`tw glb lod1.glb`) before accepting it, and keep the skin weights (a decimator that drops `JOINTS_0`/`WEIGHTS_0` gives a statue). Switch with `THREE.LOD` on the holder.

## Verify

`tw glb-inspect` prints grounded, in place and the roles you expect; in the page, `tw check --eval "..."` shows the holder at y 0 and the mixer's active action name changing with input; one `tw shot` with the character at a screen edge shows it is not culled.
