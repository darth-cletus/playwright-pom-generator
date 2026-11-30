import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from fixture_xlsx import workbook

DATA = workbook()


class Fixture(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        if self.path == "/workbook":
            self.send_header(
                "Content-Type",
                "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
            )
            self.send_header("Content-Disposition", "attachment; filename=fixture.xlsx")
            payload = DATA
        else:
            self.send_header("Content-Type", "text/html")
            payload = (
                b"<button>Generate</button><a href=/workbook download>Download</a>"
            )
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
        env = dict(
            os.environ,
            PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
            PYTEST_ADDOPTS="",
            POM_BASE_URL=base_url,
            POM_PLAN="001",
            POM_REGION="WA",
            POM_ALT_REGION="CA",
            POM_PREMIUM="1234.50",
            POM_ALT_PREMIUM="99.25",
        )
        args = [
            sys.executable,
            "-m",
            "pytest",
            "-q",
            "--basetemp",
            str(root / "pytest-temp"),
        ]
        subprocess.run(args, cwd=root, env=env, check=True, timeout=25)
        failed = subprocess.run(
            args,
            cwd=root,
            env=dict(env, POM_ALT_PREMIUM="999.99"),
            capture_output=True,
            text=True,
            timeout=25,
        )
        assert failed.returncode == 1 and "1 failed, 1 passed" in failed.stdout, (
            failed.stdout + failed.stderr
        )
        assert "XLSX validation expectation failed (plans)" in failed.stdout
        assert (
            "999.99" not in failed.stdout + failed.stderr
            and "99.25" not in failed.stdout + failed.stderr
        )
        assert not list(root.rglob("workflow-download.xlsx"))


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
