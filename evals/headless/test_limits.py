"""At a time limit everything a run started is ended, not only the shell or claude.cmd. tests/unit.test.mjs runs this file."""
import os
import subprocess
import sys
import tempfile
import time
import unittest
from unittest import mock

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import grade  # noqa: E402
import run  # noqa: E402


class Limits(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.dir = folder.name
        self.dots = os.path.join(self.dir, 'dots')
        beat = self.write('beat.py', "import sys, time\nfor _ in range(200):\n    with open(sys.argv[1], 'a') as f: f.write('.')\n    time.sleep(0.1)\n")
        self.line = subprocess.list2cmdline([sys.executable, beat, self.dots])  # adds a dot ten times a second for 20 s

    def write(self, name, text):
        path = os.path.join(self.dir, name)
        with open(path, 'w', encoding='utf-8') as f:
            f.write(text)
        os.chmod(path, 0o755)
        return path

    def ends_in_time(self, call):
        t = time.time()
        got = call()
        self.assertLess(time.time() - t, 12)
        size = os.path.getsize(self.dots)
        time.sleep(0.6)
        self.assertEqual(os.path.getsize(self.dots), size, 'the program goes on')
        return got

    def test_command_of_the_grader(self):
        """npm test and npm run build start node behind a shell."""
        self.assertEqual(self.ends_in_time(lambda: grade.sh(self.line, cwd=self.dir, timeout=2)), ('timeout', ''))

    def test_claude_session(self):
        """A session that went on after its limit kept spending, and changed the workspace while it was graded."""
        claude = self.write('claude.cmd', f'@echo started\n@{self.line}\n') if os.name == 'nt' else self.write('claude', f'#!/bin/sh\necho started\n{self.line}\n')
        trace = os.path.join(self.dir, 'trace.jsonl')
        with mock.patch.object(run, 'RUN_SECONDS', 2):
            self.assertEqual(self.ends_in_time(lambda: run.session([claude, '-p', 'hi'], self.dir, trace)), 'timeout')
        with open(trace, encoding='utf-8') as f:
            self.assertEqual(f.read().strip(), 'started')


if __name__ == '__main__':
    unittest.main()
