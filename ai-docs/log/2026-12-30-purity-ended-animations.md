## [2026-12-30] change | tw purity: an animation that ends inside the clip is not carried state

`tw purity` blamed pages whose CSS animation, transition or `element.animate()` starts or ends inside the clip. Three causes, all mended:

- The second run took the clock back and forth with the samples. An animation that had ended stayed at its end, and one that a page timer starts began too late. Now the clock goes forward, frame by frame, in both runs. Only the drawing is out of order: on the second page each sample is drawn right after some other frame. Timers, events and changes for good (an element removed) are then the same in both runs.
- Chrome can hand over a screenshot before it has finished painting an HTML element that turns or grows. The first screenshot after a step was not final in 24 of 120 frames, the second always was. A sampled frame is now looked at until two screenshots in a row are equal.
- An animation could start again after its end, in `tw video` too. 1100 + 1300 ms end at 2400.0000000000005, so a frame at 2400 just missed the end. Chrome counts an animation as over from 0.001 ms before its end, and `finish()` from there does not last when the film's clock is ahead of real time. On a test page the medal was gone from every frame after its end at 10, 12.5 and 15 fps, and right at 20, 24, 25 and 30. The clock now counts the last 0.002 ms as the end.

A first design rewound ended animations instead. It was dropped: events came twice, removed elements stayed away, and Chrome paints some edges differently after an animation has been back and forth.

Older faults of `tw video`, seen on the way and still open:

- It takes one screenshot per frame, so two takes of a page with an element that turns or grows are not the same files: 19 of 96 frames differed, by a few edge pixels. A second screenshot would cost about 33 ms per frame.
- CSS and Web animations are late on a page whose `__tw.ready` waits for one of the page's own timers, by about the length of that wait, and two takes are not the same files. With a timer of 900 ms, 20 of 30 frames differed between two takes and a square stood at 109 px where 200 is right. In `scripts/lib/inject.mjs`, `waitFor` moves the timers on while the animations stand still, and the first `sideTo(0)` then takes the animations back by as much.
- An animation that a timer starts begins with the next frame, not at the timer's time, so it is up to one frame late.
- `animate()` followed at once by `reverse()` is shown at its end from the first frame. While the reversal is pending `playbackRate` still reads 1, so the clock runs it forward.
