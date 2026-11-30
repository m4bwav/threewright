# 2026-11-29 directory refusal fixed with a skills-only folder

Claude directory refused v1.21.0 (automatic policy check): committed `.wiki-verify/` (credential-looking lines, unreadable files) and, for a non-Verified org, any .js/.mjs/.html/.py, AGENTS.md or CLAUDE.md. Fix: deleted `.wiki-verify/`, added `dev/build_directory.py` which writes `directory/` (Markdown, JSON, icon only; 197 files; `claude plugin validate directory` passes). The submission's folder is set to `directory/`. Rebuild `directory/` on every release or the listing drifts.
