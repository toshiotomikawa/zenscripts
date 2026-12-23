"""A run that fails halfway leaves every file under its original name.

Run: python tests/test_aliases.py
Uses disposable files only; no registry or installed copy involved.
"""
import pathlib
import random
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import aliases  # noqa: E402

# Originals that are also final names, so restoring has to free them first.
NAMES = ["01.jpg", "02.jpg", "03.mov", "holiday.webm", "cat.png"]


class RollbackTests(unittest.TestCase):
    def run_failing(self, failing_call):
        """Make the nth rename raise, then return what the folder holds."""
        real_rename = pathlib.Path.rename
        calls = 0

        def rename(path, target):
            nonlocal calls
            calls += 1
            if calls == failing_call:
                raise PermissionError("simulated lock")
            return real_rename(path, target)

        with tempfile.TemporaryDirectory(prefix="aliases-test-") as folder:
            target = pathlib.Path(folder)
            for name in NAMES:
                (target / name).write_text(name)
            with mock.patch.object(pathlib.Path, "rename", rename):
                with self.assertRaises(RuntimeError):
                    aliases.alias_media(target, random.Random(1))
            return {p.name: p.read_text() for p in target.iterdir()}

    def test_every_possible_failure_restores_the_originals(self):
        # Calls 1-5 move to temporary names, 6-10 give the final names.
        for failing_call in range(1, 2 * len(NAMES) + 1):
            with self.subTest(failing_call=failing_call):
                self.assertEqual(self.run_failing(failing_call), {n: n for n in NAMES})


if __name__ == "__main__":
    unittest.main(verbosity=2)
