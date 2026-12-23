`tw check` says that a page loads and draws. The five commands on this page say whether a game holds up while somebody plays it: `play`, `feel`, `clearance`, `score` and `review`. The first three open the page in headless Chrome; `score` and `review` only read files.

The examples run on the repository's own test pages (`tests/fixtures/pages`). Most have a planted fault, so you can see what a finding looks like. Sections marked "recorded" hold times that change a little from run to run.

| Question | Command | Since |
|---|---|---|
| Can it be played for a minute without a crash or a dead end? | [`play`](#play) | 1.10.0 |
| Does it answer input fast, and are flashes and shakes in bounds? | [`feel`](#feel) | 1.11.0 |
| Do moving things pass through each other? | [`clearance`](#clearance) | 1.46.0 |
| How good does it look, category by category? | [`score`](#score) | 1.18.0 |
| What does somebody see who did not build it? | [`review`](#review) | 1.40.0 |

## What the page should offer

`play` reads the game's state from the first of these that exists: the expression you pass with `--state`, `__game.snapshot()`, `__game.state()`, or `render_game_to_text()`. With none of them it compares frames instead. Position is read from `x`, `y`, `z`, from `pos` or from `position`, and score from `score` or `points`, also inside a `player` object. The `game-starter` [template](Templates) has all the hooks.

## play

### A bot with a goal (recorded)

A bot is a module that exports `decide(state, ctx)`. It gets the state on every tick and answers with an action, with `done <why>`, with `fail <why>`, or with nothing. This one jumps once, checks that the jump arrived, and walks right until it has passed `x` 200:

<!-- outputs: skip (a file, tests/fixtures/pages/play-bot/bot.mjs) -->
```js
export function init(ctx) { ctx.jumped = false; }

export function decide(state, ctx) {
  if (!ctx.jumped) { ctx.jumped = true; return 'key Space 30'; }
  if (state.jumps < 1) return 'fail Space did not register';
  if (state.x > 200) return 'done reached x ' + state.x;
  if (ctx.t > 8) return 'fail never reached x 200';
  return 'key KeyD 200';
}
```

```sh
tw play play-clean/ --bot goal-bot.mjs --seconds 15 --out run1
```

```text
{{play bot (recorded)|noexit}}
```

Actions use the grammar of `--actions`: `key KeyD 200` holds a key for 200 ms, `click 480,270` clicks. `trace.jsonl` has one line per decision and `result.json` the outcome.

### A random player (recorded)

`--monkey` presses random keys and clicks. The same `--seed` gives the same actions. The page below throws an error on the tenth jump, which nobody notices in a short try:

```sh
tw play play-throw/ --monkey --keys Space --tick 50 --seconds 25 --stuck 0 --seed 1 --out run2
```

```text
{{play monkey crash (recorded)|noexit}}
```

`--keys` limits the keys it presses, `--tick` is the time between decisions in milliseconds, and `--stuck 0` switches off the check for a state that never changes. `fail.png` shows the moment of the fault.

### Walking against a wall (recorded)

A softlock is a game that still runs and still takes input while nothing moves on. The bot below holds the right arrow, and the page has a wall in the way:

```sh
tw play "play-track/?wall" --bot play-track/bot.mjs --seconds 4 --softlock 1 --out run3
```

```text
{{play softlock (recorded)|noexit}}
```

Every run reports softlock windows of three seconds; `--softlock S` makes one of S seconds end the run as a failure.

### The same run with slower hands (recorded)

`--delays 0,300` plays once with an instant reaction and once with 300 ms between decision and input. If both runs end alike, the difficulty may be decoration:

```sh
tw play play-hazard/ --bot play-hazard/bot.mjs --seconds 5 --delays 0,300 --out run4
```

```text
{{play delays (recorded)|noexit}}
```

### How a run can end

| Status | Meaning | Exit code |
|---|---|---|
| `done` | the bot said so | 0 |
| `timeout` | the run lasted its full time | 0 |
| `fail` | the bot said so | 1 |
| `crash` | an uncaught error, or the tab died | 1 |
| `stuck` | the state (or the picture) did not change for `--stuck` seconds, no animation frame came for 2 s, or the page stopped answering | 1 |
| `softlock` | with `--softlock S`: input goes in and nothing moves for S seconds | 1 |

An uncaught error makes the exit code 1 whatever the status is. With `--delays`, a slower run that ends in `fail` is a reading and not a fault: the exit code is 1 only when the fastest run fails, or when any run crashes, gets stuck or ends in a softlock.

## feel

`feel` steps the page on a virtual clock and reads every frame, so the numbers do not depend on how fast the machine is. The example is a chase camera with a pillar that hides the player for a second:

```sh
tw feel feel-3d/ --seconds 5 --actions "wait 3000; key KeyP 50" --player "find('player')"
```

```text
{{feel|noexit}}
```

- `response` is the time from the key press to the first change in the picture, in frames and milliseconds. On a three.js page it also gives the time until the camera has left its path by 0.05 and by 0.5 units. No change within a second fails.
- `freezes` are identical frames in the middle of motion, which is how a hit-stop shows. `flashes` fail above three in any second.
- `shake` gives each burst its length and its size, in the scene's units and in pixels.
- `camera hides player` needs `--player`. It fails above 2% of the frames, or when one stretch lasts longer than a second.

Exit code 1 here, because of the pillar. For a Canvas 2D game use `--box name=x,y,w,h` for the parts of the picture to watch and `--pixels` for the shake. `--out dir` writes every frame's numbers to `feel.json`.

## clearance

`clearance` steps the page's clock and measures, in every frame, how close moving things come to each other or how deep they overlap. Name each one with `--body`: a name in the scene, or an expression that returns the object. Every body is also measured against every other mesh.

```sh
tw clearance clearance/ --body frog --body a="find('duck-a')" --body b="find('duck-b')" --body c="find('duck-c')" --seconds 4
```

```text
{{clearance|noexit}}
```

It found three planted faults, two of them in pairs nobody had listed: the frog sinks into a hinge, and a duck passes through a gate. The page's corrected version:

```sh
tw clearance "clearance/?clean" --body frog --body a="find('duck-a')" --body b="find('duck-b')" --body c="find('duck-c')" --seconds 4
```

```text
{{clearance clean|noexit}}
```

- An overlap fails when it is deeper than 2% of the body (`--depth` sets another limit). `--gap 0.1` also asks for that much air, and `--max-step` limits how far a body may move in one frame.
- `--allow frog+ground,water` leaves out a pair, or everything called `water`.
- It judges the frames it sampled. When a body moves more than half its size in one frame, a note says so: raise `--fps`.
- A closest distance is measured between convex hulls, so a hollow shape counts as filled and the true gap can be larger.

## score

`score` reads a scorecard that somebody filled in: ten categories from 0 to 3, judged on pictures of active play.

<!-- outputs: skip (a file you write) -->
```json
{
  "categories": {
    "art-direction": 2, "hero": 3, "obstacles": 2, "interactables": 2, "world": 2,
    "materials": 2, "lighting": 3, "vfx": 1, "ui": 2, "performance": 3
  },
  "failures": []
}
```

```sh
tw score scores.json --min premium
```

```text
{{score|noexit}}
```

`premium` needs a 2 or better everywhere and a mean of 2.3. `showcase` needs six threes, a mean of 2.7 and performance numbers from before and after. A name in `failures` (a placeholder hero, a debug HUD, a UI that covers the play path and four more) overrides the scores. With `--look shot.json`, from `tw shot --metrics --json`, it also names scores above 2 that the picture's own numbers contradict. Exit code 1 below `--min`.

## review

Whoever built a scene is a poor judge of it. `review brief` writes two tasks for two fresh readers who have not seen the work:

```sh
tw review brief views --code site/index.html --subject "a blue knot on a round floor" --out review
```

```text
{{review brief|noexit}}
```

`concept.md` gives the code and two pictures and asks for facts about the real thing first. `visual.md` gives only the four pictures (`light`, `dark`, `mid`, `final`), without the code or the subject. Both readers answer in `review.json`. Before they have answered:

```sh
tw review check review/review.json
```

```text
{{review unanswered|noexit}}
```

With both answers in, one of them naming a knot that hangs above the floor:

```text
{{review fix|noexit}}
```

The result is `OK`, `FIX`, `STOP` after the second round, or `INVALID` when an answer is missing or malformed, or when a picture or the code changed after the brief was written. Exit code 0 only for `OK`.

## A reasonable order

1. `tw check dist/` first. A page with errors is not worth playing.
2. `tw play dist/ --monkey --seconds 60 --seed 1`, and again with seeds 2 and 3.
3. A bot that finishes a level: `tw play dist/ --bot bot.mjs --delays 0,300 --softlock 2`.
4. `tw feel` with the moves that matter, then `tw clearance` for the things that move.
5. `tw shot dist/ --metrics` in active play, then `score` and `review`.

`threewright-games` keeps this as a checklist, with the evidence each line needs: [done-checklist.md](https://github.com/m4bwav/threewright/blob/main/skills/threewright-games/references/done-checklist.md).
