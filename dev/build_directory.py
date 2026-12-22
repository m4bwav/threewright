"""Build directory/, the Markdown and JSON copy of threewright for a plugin directory that takes no scripts.

Run: python dev/build_directory.py           rebuild it
     python dev/build_directory.py --check   name each file of it that is behind

directory_copy.py does the work. Here is what this repository sets for itself.
"""
import sys

from directory_copy import Copy

NOTE = """# threewright (directory edition)

Skills and the three.js knowledge base only. The zero-dependency CLI
(`scripts/tw.mjs`), the verified starter templates, tests and evals live in the
full repository: https://github.com/m4bwav/threewright. Where a skill says
`TW <command>` or names `templates/`, clone that repository and run it from
there; everything else works as is.

"""
DESCRIPTION = (
    "Evergreen three.js skills for AI agents: current APIs (WebGL, WebGPU, TSL) and a knowledge base of topics, "
    "scenarios, libraries, recipes and rules with release ranges so stale advice stays labelled legacy. The "
    "headless check CLI and starter templates are in the GitHub repository."
)

if __name__ == "__main__":
    sys.exit(Copy(NOTE, DESCRIPTION, trees=("skills", "kb")).main(sys.argv[1:]))
