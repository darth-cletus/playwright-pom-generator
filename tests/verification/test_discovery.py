"""Exercise installed Vitest collection without executing any fixture modules."""

import json
from pathlib import Path
import re
import subprocess
from tempfile import TemporaryDirectory

ROOT = Path(__file__).resolve().parents[2]
VITEST = ROOT / "node_modules/vitest/vitest.mjs"


def collected(root, report, *options):
    subprocess.run(
        ["node", str(VITEST), "list", "--filesOnly", f"--json={report}", *options],
        cwd=root,
        check=True,
        timeout=60,
    )
    return [
        Path(row["file"]).resolve().relative_to(root.resolve()).as_posix()
        for row in json.loads(report.read_bytes())
    ]


def test_unit_collection_matches_maintained_files(tmp_path):
    expected = sorted(
        "tests/" + path.name
        for path in (ROOT / "tests").iterdir()
        if path.is_file() and re.fullmatch(r".+\.(test|spec)\.[cm]?[jt]sx?", path.name)
    )
    assert expected
    assert sorted(collected(ROOT, tmp_path / "unit.json")) == expected


def test_isolated_collection_ignores_copied_sources_and_generated_exports(tmp_path):
    legitimate = ["tests/new.test.ts", "tests/another.spec.js"]
    decoys = [
        prefix + "/tests/copied.test.ts"
        for prefix in (
            ".venv",
            "venv",
            "node_modules",
            "dist",
            "build",
            "release/verification",
            "extracted",
            "snapshots",
            "graphify-out",
            "coverage",
            "tmp",
            "tests/generated",
        )
    ]
    with TemporaryDirectory(dir=tmp_path) as scratch:
        root = Path(scratch)
        for name in legitimate + decoys + ["tests/browser/example.browser.ts"]:
            file = root / name
            file.parent.mkdir(parents=True, exist_ok=True)
            file.write_text("throw Error('discovery must not run this module')")
        actual = collected(
            root, tmp_path / "unit.json", "--config", str(ROOT / "vitest.config.ts")
        )
    assert sorted(actual) == sorted(legitimate)
