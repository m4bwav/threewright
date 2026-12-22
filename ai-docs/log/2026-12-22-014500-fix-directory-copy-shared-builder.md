## [2026-12-22] fix | `directory/` has no dead links, and a test says when it is behind

`directory/` is a copy of this plugin without scripts, for a plugin directory that takes none. It had 3 dead links, because it leaves out the files they point to.

- A link to a file that the copy leaves out now points at the full repository.
- Four files were behind since #103: the knowledge base's two indexes, the new recipe and the shaders skill. The copy is rebuilt.
- A test runs `python dev/build_directory.py --check`, which names each file that is behind. Research notes, lessons and other upkeep records alone do not fail it.
- The common part of the builder is the new `dev/directory_copy.py`, the same file in seven plugins. It has its tests in unity-agent. `dev/build_directory.py` keeps this repository's note, description and folders.

The rule for the next session is in AGENTS.md.
