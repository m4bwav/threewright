## [2026-12-29] change | tw versions says when npm did not answer (1.48.2)

With the registry unreachable `tw versions --check` listed 39 packages as unknown, called the knowledge base current and exited 0. Now it names what was not checked and exits 2. The test starts a small registry of its own, so it needs no network.
