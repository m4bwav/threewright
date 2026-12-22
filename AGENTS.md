# AGENTS.md

Rules for any AI agent (Claude Code, Copilot, Cursor, Codex) working in this repository. `CLAUDE.md` and `.github/copilot-instructions.md` only point here.

## What this is

A plugin: ten skills under `skills/`, a three.js knowledge base under `kb/`, verified starters under `templates/`, one CLI at `scripts/tw.mjs` (Node 22+, no dependencies), tests under `tests/`. The README has the layout and the CLI. Handoff, research, notes and the log are under `ai-docs/` (start with `ai-docs/HANDOFF.md`).

## Rules

- The knowledge base is the product. Edit `kb/**/*.md` by `kb/SCHEMA.md` and `ai-docs/notes/kb-authoring-brief.md`, then run `node scripts/tw.mjs kb validate --strict` and `node scripts/tw.mjs kb index`. Never edit `kb/INDEX.md` or `kb/index.json` by hand.
- Current means r188 (three 0.188.0). Old APIs live only in entries marked `status: legacy` with a closed `applies_to` range, and in `kb/rules/lint-rules.json`. After a three release, run `node scripts/tw.mjs deprecations` and `node scripts/tw.mjs versions --check`, then refresh through `threewright-curate` (procedure D). A unit test fails when a file still names the old release.
- Release numbers come from the installed source or npm tarballs (`npm pack three@0.<N>.0`), never from memory; research notes were wrong several times.
- Nothing is done until it is verified: a template or recipe passes `tw check` (and `tw lint`), and someone looked at one `tw shot`. Record where and how in `template.json` `verified` or the entry's Verify section.
- `scripts/tw.mjs` stays dependency-free and runs on Windows, macOS and Linux. Every CLI change has a test in `tests/`; run `npm test` in `dev/` before committing (browser tests skip when no Chrome is found). The development `package.json` and lockfile stay in `dev/`: a lockfile at the plugin root is a Claude directory hold.
- Every change is logged: the skill's `CHANGELOG.md` for skill or knowledge changes, the root `CHANGELOG.md` for the plugin version, a new file in `ai-docs/log/` for the session. Bump `.claude-plugin/plugin.json`, the root `plugin.json` and `dev/package.json` (with its lockfile) together: some hosts read the first, others the second, and a unit test fails when they differ. Knowledge additions are minor, fixes patch, breaking CLI or schema changes major. Rebuild `directory/` last (`python dev/build_directory.py`), tag `vX.Y.Z`, and publish a GitHub Release for the tag.
- `directory/` is a built copy for a plugin directory that takes no scripts. After a change under `skills/` or `kb/`, to `README.md` or to the version, run `python dev/build_directory.py`; a test fails while the copy is behind. Research notes, lessons and the other upkeep records alone may wait for the next rebuild. `dev/directory_copy.py` is the same file in seven plugins: change it in unity-agent, which has its tests, then copy it.
- Work on `main`; merge any side branch into it and delete the branch. Do not leave stray branches.
- No AI attribution anywhere: no Co-Authored-By trailers, no "generated with" lines in commits, PRs or files.
- Prose style in knowledge files: plain short sentences, no em dashes, say when something is unverified, date anything that may change.
