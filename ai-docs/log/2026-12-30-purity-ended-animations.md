## [2026-12-30] change | tw purity: an animation that ends inside the clip is not carried state

The stepped clock forgot a CSS or Web animation once it had ended, so an earlier frame rendered after it showed the animation at its end. `tw purity` renders out of order and blamed the page. The clock now keeps when each one ended, and a step back sets it running again from there. `tw video` only goes forward and was never affected: 358 frames of seven clips are the same files before and after.

A second cause gave the same false alarm: Chrome can hand over a screenshot before it has finished painting an HTML element that turns or grows. The first screenshot after a step was not final in 24 of 120 frames, the second always was. `tw purity` now takes screenshots of a sampled frame until two in a row are equal.

Four older faults, seen on the way and still open:

- `tw video` takes one screenshot per frame, so two takes of a page with such an element are not the same files: 19 of 96 frames differed, by a few edge pixels. A second screenshot would cost about 33 ms per frame.
- `tw video` shows CSS and Web animations late on a page whose `__tw.ready` waits for one of the page's own timers, by about the length of that wait, and two takes are not the same files. With a timer of 900 ms, 20 of 30 frames differed between two takes and a square stood at 109 px where 200 is right. In `scripts/lib/inject.mjs`, `waitFor` moves the timers on while the animations stand still, and the first `sideTo(0)` then takes the animations back by as much.
- An animation that one of the page's own timers starts inside the clip begins with the next frame, not at the timer's time. `tw video` shows it up to one frame late. `tw purity` jumps, so there it can be much later, and the page is still blamed: 16 of 20 frames in a test page, none with a `delay` in place of the timer. The recipe `capture-stills-and-video` says so.
- `animate()` followed at once by `reverse()` is shown at its end from the first frame. While the reversal is pending `playbackRate` still reads 1, so the clock runs it forward.
