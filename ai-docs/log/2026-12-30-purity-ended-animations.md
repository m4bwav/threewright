## [2026-12-30] change | tw purity: an animation that ends inside the clip is not carried state

`tw purity` blamed pages whose CSS animation, transition or `element.animate()` starts or ends inside the clip. Three causes, all mended:

- The second run took the clock back and forth with the samples. An animation that had ended stayed at its end, and one that a page timer starts began too late. Now the clock stands in the middle of the clip while the samples are drawn from the last to the first, so no sample has an earlier frame behind it. If a picture differs, the clock may be the reason. Two more runs tell: play order with the clock standing there too, and each sample at its own time right after some other frame, for a transition that the drawing itself sets off.
- Chrome can hand over a screenshot before it has finished painting an HTML element that turns or grows. The first screenshot after a step was not final in 24 of 120 frames, the second always was. A sampled frame is now looked at until two screenshots in a row are equal.
- An animation could start again after its end, in `tw video` too. 1100 + 1300 ms end at 2400.0000000000005, so a frame at 2400 just missed the end. Chrome counts an animation as over from 0.001 ms before its end, and `finish()` from there does not last when the film's clock is ahead of real time. On a test page the medal was gone from every frame after its end at 10, 12.5 and 15 fps, and right at 20, 24, 25 and 30. The clock now counts the last 0.002 ms as the end.

Two designs were dropped. The first rewound ended animations: events came twice, removed elements stayed away, and Chrome paints some edges differently after an animation has been back and forth. The second let the clock run forward and drew each sample after some other frame: it passed pages where a frame needs an earlier one to have been drawn (a set-up done in frame 0, an object built in an earlier chapter), because earlier samples had always been drawn before.

What the check still cannot see: a fault that shows only between the samples, and one that is covered on the page in the middle of the clip. If all samples look the same there, it says so.

Older faults of `tw video`, seen on the way and still open:

- It takes one screenshot per frame, so two takes of a page with an element that turns or grows are not the same files: 19 of 96 frames differed, by a few edge pixels. A second screenshot would cost about 33 ms per frame.
- CSS and Web animations are late on a page whose `__tw.ready` waits for one of the page's own timers, by about the length of that wait, and two takes are not the same files. With a timer of 900 ms, 20 of 30 frames differed between two takes and a square stood at 109 px where 200 is right. In `scripts/lib/inject.mjs`, `waitFor` moves the timers on while the animations stand still, and the first `sideTo(0)` then takes the animations back by as much.
- An animation that a timer starts begins with the next frame, not at the timer's time, so it is up to one frame late.
- `animate()` followed at once by `reverse()` is shown at its end from the first frame. While the reversal is pending `playbackRate` still reads 1, so the clock runs it forward.
