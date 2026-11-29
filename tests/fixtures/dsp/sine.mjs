// harvestwright: mrdoob-starter-kit-racing https://github.com/mrdoob/Starter-Kit-Racing tier - 2026-11-28
// Fixture DSP for tw audio: a sine at hz with amplitude amp. RMS must be amp / sqrt(2), zero crossings hz per second.
export class Sine {
  constructor(sampleRate) { this.sr = sampleRate; this.phase = 0; }
  process(out, n, hz = 440, amp = 1) {
    for (let i = 0; i < n; i++) {
      out[i] = amp * Math.sin(this.phase * 2 * Math.PI);
      this.phase = (this.phase + hz / this.sr) % 1;
    }
  }
}
