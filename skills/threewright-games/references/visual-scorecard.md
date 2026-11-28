# Visual scorecard: premium and showcase tiers

<!-- harvestwright: mm-visual-scorecard-anchors https://github.com/majidmanzarpour/threejs-game-skills (MIT, majidmanzarpour) - 2026-11-28 -->

A grade for how good a game looks in play, with a tier the done report can state. Rubric and thresholds paraphrased from majidmanzarpour's MIT three.js game skills; written fresh. `tw score` does the arithmetic. Pair it with the blind critic in [render-critic.md](render-critic.md): the critic finds defects, the scorecard says how far the whole is from premium.

## Score

Grade only shots of active play at 640x360 or larger (`tw shot --metrics --json`), never a title screen or a showroom camera. Score each category 0 to 3 (halves allowed):

| Category | 1 | 2 | 3 |
| --- | --- | --- | --- |
| art-direction | parts from different styles | one style held | a style you would recognise from one frame |
| hero | a primitive or a placeholder | a modelled, animated character | silhouette and motion that read at thumbnail size |
| obstacles | boxes | modelled props | props that say what they do before you touch them |
| interactables | same look as scenery | marked by colour or outline | marked by shape, motion and light together |
| world | a flat arena | an authored kit | layered depth: foreground, play space, backdrop |
| materials | flat colours | PBR or a consistent toon set | wear, variation and texture at play distance |
| lighting | one default light | a key light with shadows | lighting that guides the eye to the play path |
| vfx | none or one glow | effects for the main events | effects with beats ([threewright-shaders vfx-beats](../../threewright-shaders/references/vfx-beats.md)) |
| ui | debug text | a styled HUD | a HUD that stays out of the play path and matches the art |
| performance | no numbers | renderer numbers on one machine | numbers before and after the graphics work |

Make calibration anchors from our own games (one shot each at about 1, 2 and 3) and keep them beside the game; the source's anchor images are not reused.

## Tiers

- premium: every category at least 2 and a mean of at least 2.3.
- showcase: premium, six or more categories at 3, a mean of at least 2.7, and before/after performance numbers (`"performanceBeforeAfter": true`).
- Automatic failures put the game below premium whatever the scores: `placeholder-hero` (a placeholder with glow on it), `debug-hud`, `fog-for-geometry` (fog or bloom hiding missing geometry), `ui-over-play`, `no-real-input` (never played with real keys or touch), `no-active-play-shot`, `no-renderer-numbers` (graphics work with no draw calls or frame time).

## Run it

```json
{ "categories": { "art-direction": 2, "hero": 2.5, "obstacles": 2, "interactables": 2, "world": 3, "materials": 2, "lighting": 2.5, "vfx": 2, "ui": 2, "performance": 2 },
  "failures": [], "performanceBeforeAfter": false }
```

`TW score scores.json --look shot.json --min premium` prints the tier, the mean, what blocks the next tier, and `CHECK` lines where the look numbers argue against a score above 2: entropy under 3.0 bits or one colour over 60% against world and materials, edge density under 0.04 against world and hero, contrast under 60 against lighting. The look numbers are advisory; a `CHECK` asks for a second look, not a lower score by rule. Exit 1 below `--min`, 2 on a bad card.
