"""Hidden media are unhidden and renamed in the same run.

Run: python tests/test_hidden_media.py
Uses disposable files only; message boxes are intercepted, never shown.
"""
import ctypes
import pathlib
import sys
import tempfile
import unittest
from unittest import mock

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parents[1]))
import shuffles  # noqa: E402

CASES = {"all hidden": ("a.jpg", "b.mov"), "some hidden": ("a.jpg", "b.mov", "seen.webm")}


class HiddenMediaTests(unittest.TestCase):
    def check(self, run):
        for label, names in CASES.items():
            with self.subTest(label), tempfile.TemporaryDirectory(prefix="shuffles-test-") as folder:
                target = pathlib.Path(folder) / "Trip"
                target.mkdir()
                for name in names:
                    (target / name).write_text(name)
                    if not name.startswith("seen"):
                        shuffles.set_hidden(target / name)
                run(target)
                media = [p for p in target.iterdir() if p.suffix in (".jpg", ".mov", ".webm")]
                self.assertEqual(sorted(p.name for p in media),
                                 sorted(f"trip-1{pathlib.Path(n).suffix}" for n in names))
                self.assertFalse(any(shuffles.is_hidden(p) for p in media))

    def test_menu_run(self):
        def run(target):
            with mock.patch.object(shuffles, "msgbox"), \
                    mock.patch.object(ctypes.windll.user32, "MessageBoxW"), \
                    mock.patch.object(sys, "argv", ["shuffles.py", str(target)]):
                shuffles.main()
        self.check(run)

    def test_quiet_run(self):
        self.check(lambda target: self.assertTrue(shuffles.run_core(target.resolve())["success"]))


if __name__ == "__main__":
    unittest.main(verbosity=2)
