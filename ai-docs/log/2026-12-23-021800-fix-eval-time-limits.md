## [2026-12-23] fix | A headless eval run that reaches its time limit is ended with everything it started

`subprocess.run(timeout=)` ends only the first process. In `evals/headless/run.py` that is `claude.cmd` on Windows: a run marked `timeout` after 25 minutes went on behind it, kept spending, and changed its workspace while it was graded. In `grade.py` it is the shell in front of `npm test` and `npm run build`, and there the grader waited until the command was done.

- `evals/headless/run_limited.py` is new, a copy from pythonwright 0.2.0. `run.py` and `grade.py` use it for every command with a limit.
- `evals/headless/test_limits.py` checks both with a program of 20 s and a limit of 2 s; `tests/unit.test.mjs` runs it when Python is there. Before the fix the grader's command came back after 20.3 s, and the claude stand-in was still at work.
- No version: the harness is for developers, nothing in the plugin changed.
