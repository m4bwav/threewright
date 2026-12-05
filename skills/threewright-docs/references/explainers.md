# Interactive explainers: one model, checked readouts, few callouts

<!-- harvestwright: viz-sim-single-source https://github.com/Aaryan1524/Visualize tier - 2026-12-05 -->

For a figure that teaches a mechanism step by step (a pendulum, a cache, a projectile, a sorting pass) with numbers on screen, sliders, variants or a "now you try" question. Idea from Aaryan1524/Visualize (MIT), written fresh.

## One model feeds everything

1. Write one pure function `simModel(params, variant, t)` that returns every number the page shows. No DOM, no randomness, no clock other than `t`.
2. The animation, every readout, every callout text with a number, and the answer of any challenge question call that function. Never type a number into the narration or HTML by hand: copy-pasted numbers are what drift when a parameter changes.
3. Unit-test the model in Node (`node --test`): the reference values the narration talks about, `t = 0` and a missing `t` give finite numbers, and the challenge answer equals the model output for its parameters.

## Page contract for `tw explain`

```js
window.__explain = {
  steps: STEPS.length,
  seek(k) { step = k; render(); },          // may return a promise
  model: () => simModel(STEPS[step], variant), // the numbers the current step should show
  variants: ['earth', 'moon'],               // optional
  setVariant(v) { variant = v; render(); },  // optional, with variants
};
```

Mark each shown number `<span data-readout="range">` (the key is the model's key) and each label or chip `data-callout="name"`. A readout passes when the model value rounds to the digits shown; `--rel 0.05` allows deliberate approximations.

`TW explain <page>` seeks every step of every variant and fails on: a readout that differs from `model()`, a readout key the model lacks, more than `--max-callouts` (default 2) visible callouts, two callouts overlapping (`--pad 4` to demand a gap), a callout leaving the viewport. `--json` for the full report.

## Callout budget and placement

- At most two callouts per step; dim or hide the rest of the figure's labels while a step has focus, and reveal parts step by step rather than all at once.
- Place chips away from the viewport centre, then separate overlapping boxes along the axis of least overlap and clamp them inside the viewport; repeat until nothing moves. `relaxCallouts(boxes, viewport)` in `scripts/lib/explain.mjs` is a tested reference for that loop (about 20 lines to mirror in the page).
- Re-run `TW explain` after resizing the figure: a chip that fits at 960x540 can leave a phone viewport (`--size 390x844`).
