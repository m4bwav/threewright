# Procedural legged locomotion

<!-- harvestwright: mm-procedural-legged-locomotion https://github.com/majidmanzarpour/threejs-procedural-spider (MIT, majidmanzarpour) - 2026-11-28 -->

A spider, crab or mech that walks over uneven ground without walk clips. Method paraphrased from majidmanzarpour's MIT threejs-procedural-spider; not built or measured here. Judge a gait by eye in a running page (`tw shot` a few frames apart, or `tw video`).

1. **Home points and re-stepping.** Each leg has a home point fixed under its hip in body space. Each tick, project home onto the ground (down raycast). When the planted foot is further than a step distance from that point, start a step: the foot moves to the new point along an arc that rises by a step height at mid-swing. Let only alternate legs (or one leg per side group) swing at once, so the body always stands on a tripod.
2. **Body from the planted feet.** Fit a support plane to the planted feet: centre at their average, normal by Newell's method over the foot polygon. Set the body's tilt from that normal and its height from the centre plus a down raycast. Do not pull the body up toward high feet by default: on wall crests it makes the body float. Push the body only for side intrusions (a wall into the flank).
3. **Two-bone IK with a pole.** Each leg is two bones solved by the law of cosines from hip to foot target; a pole vector (above and outward from the hip) picks the knee's side so knees never flip.
4. **Second-order smoothing.** Smooth body position and tilt with a second-order spring set by frequency, damping and initial response, not a lerp; guard the step size (split or clamp a large `dt`) so a hitch does not make it explode. Run it in the fixed tick (Step 2, rule 1).

Feet that slide read as weightless (game-juice locomotion row). The planted foot must stay put in world space until its next step.

For a body the player steers (speed changes, turns on the spot, stops), land each foot where its home point will be halfway through the next stance, from velocity and turn rate: kb recipe `steered-foot-placement` (measured: about a third of the leg stretch of landing on the current home point).

For a walk on a known path that must render frame-exact (a film shot, out-of-order capture), use the stateless duty-factor cycle instead: kb recipe `stateless-gait-cycle`.
