"""Build directory/: the Markdown/JSON-only copy of threewright submitted to the Claude directory.

The directory accepts only Markdown, text, JSON, YAML and raster images from
non-Verified organizations, so the CLI, templates, tests and evals stay in the
full repository. Run: python dev/build_directory.py
"""
import json
import shutil
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "directory"
ALLOWED = {".md", ".txt", ".json", ".yaml", ".yml", ".png", ".jpg", ".jpeg", ".gif", ".webp"}
SKIP_NAMES = {"agents.md", "claude.md", "claude.local.md"}

NOTE = """# threewright (directory edition)

Skills and the three.js knowledge base only. The zero-dependency CLI
(`scripts/tw.mjs`), the verified starter templates, tests and evals live in the
full repository: https://github.com/m4bwav/threewright. Where a skill says
`TW <command>` or names `templates/`, clone that repository and run it from
there; everything else works as is.

"""


def copy_tree(src: Path, dst: Path) -> int:
    n = 0
    for f in src.rglob("*"):
        if not f.is_file() or f.suffix.lower() not in ALLOWED or f.name.lower() in SKIP_NAMES:
            continue
        if f.stat().st_size > 250_000:
            raise SystemExit(f"too big for the directory: {f}")
        if f.suffix.lower() in {".md", ".txt", ".json", ".yaml", ".yml"}:
            b = f.read_bytes()
            try:
                b.decode("utf-8")
            except UnicodeDecodeError as e:
                raise SystemExit(f"not UTF-8 (the directory refuses it): {f}: {e}")
            if b"\0" in b:
                raise SystemExit(f"NUL byte (the directory refuses it): {f}")
        t = dst / f.relative_to(src)
        t.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(f, t)
        n += 1
    return n


def main() -> None:
    if OUT.exists():
        shutil.rmtree(OUT)
    (OUT / ".claude-plugin").mkdir(parents=True)
    n = copy_tree(ROOT / "skills", OUT / "skills") + copy_tree(ROOT / "kb", OUT / "kb")
    meta = json.loads((ROOT / ".claude-plugin/plugin.json").read_text(encoding="utf-8"))
    meta["description"] = (
        "Evergreen three.js skills for AI agents: current r186 APIs (WebGL, WebGPU, TSL) and a knowledge "
        "base of topics, scenarios, libraries, recipes and rules with release ranges so stale advice stays "
        "labelled legacy. The headless check CLI and starter templates are in the GitHub repository."
    )
    (OUT / ".claude-plugin/plugin.json").write_text(json.dumps(meta, indent=2) + "\n", encoding="utf-8")
    shutil.copy2(ROOT / ".claude-plugin/icon.png", OUT / ".claude-plugin/icon.png")
    shutil.copy2(ROOT / "LICENSE", OUT / "LICENSE")
    readme = (ROOT / "README.md").read_text(encoding="utf-8")
    (OUT / "README.md").write_text(NOTE + readme, encoding="utf-8")
    total = sum(1 for p in OUT.rglob("*") if p.is_file())
    if total > 512:
        raise SystemExit(f"{total} files, over the 512 limit")
    print(f"directory/: {total} files ({n} from skills and kb)")


if __name__ == "__main__":
    main()
