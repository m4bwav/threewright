`tw video` records a page frame by frame, so the file has exactly the frames you asked for, however slow the machine is. This page covers recording, the two checks for finished frames (`loopseam` and `pops`) and sound. Recording needs Chrome and [ffmpeg](Install-Ffmpeg); the checks and `tw audio` need neither.

## Record a turntable

```sh
tw new video-turntable turn
```

```text
{{new turntable|noexit}}
```

```sh
tw video turn/ --out turn3.mp4 --seconds 3 --fps 10 --frames-dir frames
```

```text
{{video turntable|noexit}}
```

`driver page renderFrame()` means that the page draws each frame itself, through `window.__tw.renderFrame(i, fps)`. That is the best case: frame 17 is the same picture on every run. A page may define `advanceTime(ms)` instead. With neither, `tw` replaces the page's clock (`driver virtual clock`) and steps it.

A page that moves by timers or CSS is stepped too (since 1.48.0): `setTimeout`, `setInterval`, `new Date()`, CSS animations and transitions, and `element.animate()`. This page has a caption that fades in by CSS and a counter on `setInterval`:

```html
<style>
  @keyframes in { from { opacity: 0; transform: translateX(-80px); } }
  h1 { margin: 20px; animation: in 1s ease-out; }
</style>
<h1>Frame by frame</h1>
<p><span id="n">0</span> parts</p>
<script>
  let n = 0;
  setInterval(() => { document.getElementById('n').textContent = ++n; }, 100);
</script>
```

![the frames at 0.2, 0.6 and 2 seconds: the caption fades in, the counter stands at 2, 6 and 20](images/stepped-clock.png)

At 0.2, 0.6 and 2 seconds the counter stands at 2, 6 and 20. Record it twice and the two files are the same. The page's time starts with its first frame, so the fade is in the film from its start. Not stepped: `<video>`, `<audio>`, SVG `<animate>`, workers, iframes, and `Math.random()` without a seed.

- Formats: `.mp4`, `.webm`, `.gif` and `.mov`. `--alpha` keeps the background transparent and needs `.webm` or `.mov`.
- `--frames-dir d` also keeps the PNG frames, which the two checks below read.
- `--capture canvas` records the canvas without the HTML on top of it.
- `--hdr10` (1.33.0) writes 10-bit HDR when the page returns light values from `window.__tw.renderFrameHDR(i, fps)`. The recipe is in `tw kb search hdr10`.

## Does the loop close?

`loopseam` (1.37.0) compares the step from the last frame back to the first with an ordinary step:

```sh
tw loopseam frames
```

```text
{{loopseam|noexit}}
```

The same turntable takes three seconds for a turn. Recorded for two seconds only, it jumps at the end:

```sh
tw video turn/ --out turn2.mp4 --seconds 2 --fps 10 --frames-dir short
tw loopseam short
```

```text
{{loopseam jump|noexit}}
```

A ratio above 2 is a `JUMP`. Below 0.25 it is a `DUPLICATE`: the last frame equals the first, so the loop holds still for one frame, and the fix is to record one frame less. Both exit with 1.

## Is there a wrong frame in the middle?

`pops` (1.38.0) looks for a frame that differs from both of its neighbours while they agree with each other. On the good recording:

```sh
tw pops frames
```

```text
{{pops|noexit}}
```

With one frame replaced by a picture without the model:

```sh
tw pops broken
```

```text
{{pops one frame|noexit}}
```

`--skip 40-44` leaves out a flash that is meant to be there. A cut is not a pop, because the frames after it agree with each other. Exit code 1 when a pop was found. The smallest difference it reports is 0.004 of the brightness range, averaged over the picture (`--floor`), so a very small object that is missing for one frame can pass.

## Sound

`--audio file.wav` adds a sound file. `--audio page` (1.20.0) asks the page for its own sound: `window.__tw.renderAudio(seconds, sampleRate)` returns a WAV that the page has rendered with an `OfflineAudioContext`, so picture and sound come from the same clock.

```sh
tw video page-audio/ --out tone.mp4 --seconds 1 --fps 10 --audio page
```

```text
{{video page audio|noexit}}
```

To check a synthesizer without a browser, `tw audio` runs its class in Node. It expects a constructor that takes the sample rate and a `process(buffer, n, ...params)` method:

```sh
tw audio sine.mjs --export Sine --set hz=440,amp=0.5 --set hz=880,amp=1
```

```text
{{audio dsp|noexit}}
```

The two lines are a sine at half and at full level: the level (`rms`), the highest sample (`peak`), the zero crossings per second, which are the pitch of a pure tone, and the processor time for one second of sound. `--wav f.wav` writes the sound to a file.

## More

- `tw kb show video-and-turntables` has the file sizes that common places accept (Budgets).
- `threewright-video` is the [skill](The-Skills) that plans and records a clip.
