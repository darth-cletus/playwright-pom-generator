import os
import subprocess
import sys
import tempfile
import zipfile
from pathlib import Path
from xml.etree.ElementTree import parse

archive, base_url, revision, expected = sys.argv[1:]
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    with zipfile.ZipFile(archive) as package:
        package.extractall(root)
    existing = not (root / "requirements.txt").exists()
    if existing:
        (root / "tests" / "conftest.py").write_text(
            """import os
import pytest
from playwright.sync_api import sync_playwright

@pytest.fixture
def workflow_page():
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page()
        page.goto(os.environ["POM_BASE_URL"])
        yield page
        browser.close()
""",
            encoding="utf-8",
        )
    env = dict(
        os.environ,
        POM_BASE_URL=base_url
        + {"popup": "/record-opener", "spa": "/record-spa"}.get(
            expected, "/product-search/v" + revision
        ),
        POM_PRODUCT="Laptop",
        POM_SEARCH_TERM="Laptop",
        POM_MONITOR="Monitor",
        POM_KEYBOARD="Keyboard",
        POM_ABSENT="Unavailable",
        POM_ONE="2" if expected == "wrong" else "1",
        POM_ZERO="0",
        PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
        PYTEST_ADDOPTS="",
    )
    result = subprocess.run(
        [sys.executable, "-m", "pytest", "-q", "--junitxml=report.xml"],
        cwd=root,
        env=env,
        capture_output=True,
        text=True,
        timeout=80,
    )
    print(result.stdout)
    print(result.stderr, file=sys.stderr)
    if expected in {"recorded", "popup", "spa", "discovery", "passing", "live-pages"}:
        expected_count = {"discovery": 3, "passing": 4, "live-pages": 2}.get(
            expected, 1
        )
        cases = parse(root / "report.xml").findall(".//testcase")
        assert len(cases) == expected_count
        assert all(len(case) == 0 for case in cases)
    if expected in {"recorded", "popup", "spa"}:
        assert result.returncode == 0 and "1 passed" in result.stdout
    elif expected == "discovery":
        assert result.returncode == 0 and "3 passed" in result.stdout
    elif expected == "passing":
        assert result.returncode == 0 and "4 passed" in result.stdout
    elif expected == "live-pages":
        assert result.returncode == 0 and "2 passed" in result.stdout
    elif expected == "wrong":
        assert result.returncode == 1 and "3 failed, 1 passed" in result.stdout
        assert "to_have_text" in result.stdout
    else:
        assert result.returncode == 1 and "4 failed" in result.stdout
        assert "Workflow execution failed" in result.stdout
