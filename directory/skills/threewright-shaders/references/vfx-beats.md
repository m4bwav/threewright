# VFX beats: anticipation, impact, aftermath

<!-- harvestwright: mm-vfx-anticipation-impact-aftermath https://github.com/majidmanzarpour/threejs-game-skills (MIT, majidmanzarpour) - 2026-11-28 -->

How to build a spell, hit or explosion so it reads as one event with weight. Timing grammar and shape list paraphrased from majidmanzarpour's MIT three.js game skills; the composer facts were checked in the three 0.186.1 source. The timings are start values, not measured on screen here: tune by eye.

## Five beats, one clock

Split the effect's total length into beats:

| Beat | Share of the effect | What shows |
| --- | --- | --- |
| Anticipation | 15-25% | gathering light, particles drawn inward, a low hum |
| Telegraph | 10-20% | where it will land: a ground decal, a line, a cone outline |
| Impact | a 50-110 ms dip, then a 1-3 frame peak | dim or pull in just before contact, then the brightest frame at 2.5-3x HDR |
| Payload | 30-45% | the effect doing its work: the beam, the burst, the field |
| Aftermath | 15-25% | cooling: embers, smoke, a scorch, light fading |

- An impact opens fast (30-70 ms) and closes slowly (400-1200 ms). A symmetric fade reads as a UI blink.
- The pre-impact dip is what makes the peak read as bright. Without it, the peak is just more of the same.
- Drive every layer (meshes, point light, bloom strength, camera kick, sound gain) from one pure function of the effect's age `t`. Layers fed by separate timers drift apart after a hitch or a paused tab.
- One peak per event. Flashes over 3 per second need the flash toggle (game-juice P-18).

## A different shape for each effect

When a kit has several effects, give each its own 3D shape family so they are not all a glowing ring: rail (straight beam), cone, cage (bars closing in), tendril, tether (two points joined), wave (expanding shell), swarm, drop (falls from above), dome, singularity (collapse to a point), fault line (crack along the ground), fractal arc (branching lightning). Pick the family from what the effect does: a pull is a singularity, a ward is a dome, a chain is a tether.

## Renderer facts (three 0.186.1)

- Bloom needs values above 1 to survive to the bloom pass. `EffectComposer` makes a `HalfFloatType` target by default in r186, and `UnrealBloomPass` uses HalfFloat targets inside. The trap is passing your own `WebGLRenderTarget` without a `type`: it defaults to `UnsignedByteType`, clamps at 1, and the 3x peak glows like plain white. `tw lint` warns on this (rule `bloom-8bit`). The source skill said the default composer clamps; that is not true of r186.
- Soft, depth-faded transparent layers (smoke, fog cards, shields meeting the ground) need the scene depth without themselves in it: render a depth pre-pass with the VFX group hidden (`group.visible = false`, render to a target with a `DepthTexture`, then show the group and sample that depth in the VFX material). Smoke that lies on the ground and needs no cards: `TW kb show ground-smoke-from-flat-fluid`. Lighting and transparency rules: [lighting-and-transparency.md](lighting-and-transparency.md).
- Additive layers need `depthWrite: false`; sort order then matters only between groups (`renderOrder`).

## Check

`tw lint src` for `bloom-8bit`. `tw feel dist --actions "..."` reads flash rate and shake for the impact beat. `tw shot` at the peak frame should show the brightest pixels clipped only in the effect's core.
