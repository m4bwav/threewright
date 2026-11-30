# 2026-11-29 directory refusal fixed with a skills-only folder

Claude directory refused v1.21.0 (automatic policy check): committed `.wiki-verify/` (credential-looking lines, unreadable files) and, for a non-Verified org, any .js/.mjs/.html/.py, AGENTS.md or CLAUDE.md. Fix: deleted `.wiki-verify/`, added `dev/build_directory.py` which writes `directory/` (Markdown, JSON, icon only; 197 files; `claude plugin validate directory` passes). The submission's folder is set to `directory/`. Rebuild `directory/` on every release or the listing drifts.

Follow-up: `*.png` in .gitignore hid the icon; `!directory/.claude-plugin/icon.png` added (PR #54). Old submission (id 1341ab59, root path) withdrawn because the portal cannot change a submission's path; new submission from m4bwav/threewright path `directory`, branch main, commit 5f9b793, validation passed with 21 warnings (left for reviewers), submitted 2026-11-29 and waiting on the security scan.
