"""Offline negative fixtures for the bounded extractor; no provider access."""
import importlib.util
import io
from pathlib import Path
import tarfile
import tempfile
import unittest
from unittest.mock import patch

SCRIPT = Path(__file__).resolve().parents[1] / "scripts" / "github-pilot-extract.py"
spec = importlib.util.spec_from_file_location("pilot_extract", SCRIPT)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)

class ArchiveTests(unittest.TestCase):
    def attempt(self, entries, failure=True):
        with tempfile.TemporaryDirectory() as d:
            root = Path(d)
            archive = root / "a.tar.gz"
            with tarfile.open(archive, "w:gz") as tar:
                for name, kind, body in entries:
                    entry = tarfile.TarInfo(name)
                    entry.type = kind
                    if kind == tarfile.REGTYPE:
                        entry.size = len(body)
                        tar.addfile(entry, io.BytesIO(body))
                    else:
                        entry.linkname = "../outside"
                        tar.addfile(entry)
            target = root / "out"
            target.mkdir()
            if failure:
                with self.assertRaises((ValueError, OSError)):
                    mod.extract(archive, target)
            else:
                mod.extract(archive, target)
                self.assertEqual((target / "dist/index.html").read_bytes(), b"html")

    def test_valid_fixed_layout(self):
        self.attempt([("dist/index.html", tarfile.REGTYPE, b"html"),
                      ("bundle/index.js", tarfile.REGTYPE, b"worker")] +
                     [(name, tarfile.REGTYPE, b"{}") for name in sorted(mod.FILES)], False)

    def test_bad_paths_and_types(self):
        for name, kind in [("../escape", tarfile.REGTYPE),
                           ("/absolute", tarfile.REGTYPE),
                           ("dist/../escape", tarfile.REGTYPE),
                           ("dist/link", tarfile.SYMTYPE),
                           ("dist/link", tarfile.LNKTYPE),
                           ("dist/fifo", tarfile.FIFOTYPE),
                           ("secret.txt", tarfile.REGTYPE)]:
            with self.subTest(name=name, kind=kind):
                self.attempt([(name, kind, b"x")])

    def test_total_and_component_budget(self):
        fixtures = [("dist/index.html", tarfile.REGTYPE, b"html"),
                    ("bundle/index.js", tarfile.REGTYPE, b"worker")] + [
                    (name, tarfile.REGTYPE, b"{}") for name in sorted(mod.FILES)]
        with patch.object(mod, "LIMIT", 15):
            self.attempt(fixtures)
        with patch.object(mod, "DIST_LIMIT", 3):
            self.attempt(fixtures)
        with patch.object(mod, "BUNDLE_LIMIT", 5):
            self.attempt(fixtures)
        with patch.object(mod, "LIMIT", 16):
            self.attempt(fixtures, False)

    def test_duplicates(self):
        self.attempt([("dist/index.html", tarfile.REGTYPE, b"one"),
                      ("dist/index.html", tarfile.REGTYPE, b"two")])

if __name__ == "__main__":
    unittest.main()
