## [2026-12-30] change | tw purity: an animation that ends inside the clip is not carried state

The stepped clock forgot a CSS or Web animation once it had ended, so an earlier frame rendered after it showed the animation at its end. `tw purity` renders out of order and blamed the page. The clock now keeps when each one ended, and a step back sets it running again from there. `tw video` only goes forward and was never affected: 358 frames of seven clips are the same files before and after.

Two older faults of the same clock (`scripts/lib/inject.mjs`), seen on the way and still open. Both concern `tw video`:

- A page whose `__tw.ready` waits for one of its own timers gets its CSS and Web animations late, by about the length of that wait, and two takes are not the same files. With a timer of 900 ms, 20 of 30 frames differed between two takes and a square stood at 109 px where 200 is right. `waitFor` moves the timers on while the animations stand still, and the first `sideTo(0)` then takes the animations back by as much.
- `animate()` followed at once by `reverse()` is shown at its end from the first frame. While the reversal is pending `playbackRate` still reads 1, so the clock runs it forward.
