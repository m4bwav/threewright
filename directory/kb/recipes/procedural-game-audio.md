---
title: Procedural game audio (engine synth, impacts, shared reverb) testable in Node
slug: procedural-game-audio
kind: recipe
summary: Synthesise a car engine from rpm and load, pre-render seeded impact one-shots, send everything to one convolver, and keep the DSP in a plain class so tw audio can render and measure it in Node.
tags: [audio, web-audio, audioworklet, engine, synth, impacts, reverb, convolver, procedural, sfx]
applies_to: ">=r152"
status: current
renderer: both
last_verified: 2026-11-28
sources: [https://github.com/mrdoob/Starter-Kit-Racing, https://developer.mozilla.org/en-US/docs/Web/API/AudioWorkletProcessor, https://developer.mozilla.org/en-US/docs/Web/API/ConvolverNode]
related: [capture-stills-and-video, agent-tooling]
template: html-importmap
---

<!-- harvestwright: mrdoob-starter-kit-racing https://github.com/mrdoob/Starter-Kit-Racing tier - 2026-11-28 -->

# Procedural game audio (engine synth, impacts, shared reverb) testable in Node

## Goal

Game sound with no sample files: an engine that follows rpm and throttle live, collision sounds that never repeat exactly, one shared space for all of it, and DSP an agent can check by numbers instead of by ear.

## Code

The rule that makes it testable: the DSP is a plain class, and the AudioWorklet only wraps it.

```js
// engine-core.js: no Web Audio types inside, so Node can import it.
export class EngineCore {
  constructor(sampleRate) { this.sr = sampleRate; this.crank = 0; this.rpm = 800; this.load = 0; }
  process(out, n, rpm, load) {
    const kr = 1 - Math.exp(-1 / (0.040 * this.sr)), kl = 1 - Math.exp(-1 / (0.060 * this.sr));
    for (let i = 0; i < n; i++) {
      this.rpm += (rpm - this.rpm) * kr; this.load += (load - this.load) * kl;  // per-sample smoothing
      this.crank = (this.crank + this.rpm / 60 / 2 / this.sr) % 1;              // one cycle = 720 degrees
      out[i] = this.cylinders(this.crank, this.rpm, this.load);                  // pulses, noise, filters
    }
  }
}

// engine-worklet.js: the thin wrapper.
import { EngineCore } from './engine-core.js';
registerProcessor('engine', class extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'rpm', defaultValue: 800 }, { name: 'load', defaultValue: 0 }]; }
  core = new EngineCore(sampleRate);
  process(_, [[out]], p) { this.core.process(out, out.length, p.rpm[0], p.load[0]); return true; }
});
```

Engine layers (four cylinders, four-stroke; values from the kit, tune by ear):

| layer | what | numbers |
|---|---|---|
| firing | each cylinder fires once per cycle at slightly uneven offsets with fixed gains, giving the half-order lope | offsets 0, 0.21, 0.495, 0.72 of the cycle; gains 0.92 to 1.08; jitter a few percent |
| pulse | a damped chirp per firing from a wavetable, crossfaded to a rounder pulse as load drops, plus a band-passed noise burst | |
| fuel rule | combustion follows fuel, not volume: high rpm at zero load nearly silences firing, leaving mechanics and sparse overrun pops on the firing grid | fuel cut halves the level (rms 0.35 to 0.18 at 6000 rpm) |
| exhaust | a feedback comb whose feedback follows valve state, then a tanh shaper and fixed formants | |
| tone | a lowpass that tracks rpm, a short-comb muffler | |
| valvetrain | a 3 to 9 kHz layer that skips the lowpass | |

Impacts: render the one-shots once at start into AudioBuffers (two hardness sets x three seeds), then each hit picks a random buffer and varies playback rate and tone. Layers: a broadband crash burst, noise through broad, heavily damped resonators (380 to 2950 Hz reads as a dull crunch, not a clang), gravel crackle, a low knock, debris chips. Seed the noise so a given hit is reproducible.

Space: one `ConvolverNode` with a short outdoor impulse response; each source sends into it at its own level (about 0.11 engine, 0.15 skid, 0.35 impacts) so everything sits in one place.

Measure without a browser:

```sh
node scripts/tw.mjs audio js/engine-core.js --export EngineCore --set rpm=1000,load=0.2 --set rpm=6000,load=1 --set rpm=6000,load=0
node scripts/tw.mjs audio js/engine-core.js --export EngineCore --set rpm=3000,load=1 --wav listen.wav
```

## Verify

- `tw audio` prints rms, peak, zero crossings per second and CPU ms per second of audio for each `--set` (the second half of the render, so smoothing does not skew it; `--from 0` measures all). Expect rms to rise with load, zero crossings to rise with rpm, the fuel-cut row near half the full-load rms, and CPU well under real time (the kit's engine: 0.6 to 1.1% of real time in Node 24, 2026-11-28).
- Exceptions in `process` or NaN samples (rms prints NaN) mean a filter state blew up; clamp feedback below 1.
- In the page, `tw check` reports no errors after the worklet loads (`audioWorklet.addModule` needs a served page, which tw provides).

## Notes

- 2026-11-28: method from mrdoob/Starter-Kit-Racing (MIT) EngineWorklet, ImpactSound and Audio, written fresh; the code above is a skeleton, not the kit's synth. `tw audio` on the kit's own EngineCore reproduced the evaluator's numbers exactly (1000 rpm load 0.2: rms 0.089, 1542 zc/s; 6000 rpm load 0: rms 0.176).
