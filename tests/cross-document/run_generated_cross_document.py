"""Execute generated projects against a loopback server with real downloads."""

import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
import xml.etree.ElementTree as ET
from pathlib import Path

from fixture_cross_document import ROWS, pdf, xlsx

SUMMARY = pdf()
WORKBOOK = xlsx()
WRONG_WORKBOOK = xlsx([ROWS[0], ("plan-001", 778.22, 1500), ROWS[2]])


class Fixture(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        if self.path.endswith("/summary"):
            payload = SUMMARY
            self.send_header("Content-Disposition", "attachment; filename=download")
        elif self.path.endswith("/workbook"):
            payload = WRONG_WORKBOOK if self.path.startswith("/wrong/") else WORKBOOK
            self.send_header("Content-Disposition", "attachment; filename=download")
        else:
            prefix = "/wrong" if self.path.startswith("/wrong") else "/right"
            payload = (
                f"<button>Generate</button><a href={prefix}/summary>PDF</a>"
                f"<a href={prefix}/workbook>XLSX</a>"
            ).encode()
            self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *_args):
        pass


def exercise(files, base_url):
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        for name, source in files.items():
            path = root / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(source.encode("utf-8"))
        for outcome, code in (("right", 0), ("wrong", 1)):
            env = dict(
                os.environ,
                PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
                PYTEST_ADDOPTS="",
                POM_BASE_URL=f"{base_url}/{outcome}",
            )
            xml = root / "results.xml"
            result = subprocess.run(
                [
                    sys.executable,
                    "-m",
                    "pytest",
                    "-q",
                    "--basetemp",
                    "pytest-temp",
                    "--junitxml",
                    str(xml),
                ],
                cwd=root,
                env=env,
                capture_output=True,
                text=True,
                timeout=30,
            )
            assert result.returncode == code, result.stdout + result.stderr
            failures = ET.parse(xml).findall(".//failure")
            assert len(failures) == code
            if code:
                assert "plan_rates (summary / workbook): field_mismatch" in failures[
                    0
                ].get("message", "")
                assert "778.22" not in result.stdout + result.stderr + xml.read_text(
                    encoding="utf-8"
                )
            assert not list((root / "pytest-temp").rglob("summary.pdf"))
            assert not list((root / "pytest-temp").rglob("workbook.xlsx"))
            print("Generated run verified:", outcome)


if __name__ == "__main__":
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            for project in json.load(sys.stdin):
                exercise(project, f"http://127.0.0.1:{server.server_port}")
        finally:
            server.shutdown()
            thread.join()
