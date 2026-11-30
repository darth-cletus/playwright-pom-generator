import http.server
import json
import os
import subprocess
import sys
import tempfile
import threading
from pathlib import Path

from fixture_pdf import PLAN_PAGE, fixture_pdf

PDF = fixture_pdf(PLAN_PAGE)


class Fixture(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        if self.path == "/statement":
            self.send_header("Content-Type", "application/pdf")
            self.send_header("Content-Disposition", "attachment; filename=fixture.pdf")
            payload = PDF
        else:
            self.send_header("Content-Type", "text/html")
            payload = b"<title>Plans</title><button>Generate</button><a href=/statement download>Download</a>"
        self.end_headers()
        self.wfile.write(payload)

    def log_message(self, *_args):
        pass


def exercise(files, base_url):
    with tempfile.TemporaryDirectory() as directory:
        root = Path(directory)
        for name, contents in files.items():
            target = root / name
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(contents.encode("utf-8"))
        env = dict(
            os.environ,
            PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
            PYTEST_ADDOPTS="",
            POM_BASE_URL=base_url,
            POM_PLAN="PLAN-001",
            POM_ALT_PLAN="PLAN-001",
            POM_PREMIUM="1234.50",
        )
        command = [
            sys.executable,
            "-m",
            "pytest",
            "-q",
            "--basetemp",
            str(root / "pytest-temp"),
        ]
        subprocess.run(command, cwd=root, env=env, check=True, timeout=25)
        assert not list(root.rglob("workflow-download.pdf"))
        failure = subprocess.run(
            command,
            cwd=root,
            env=dict(env, POM_PREMIUM="999.12"),
            capture_output=True,
            text=True,
            timeout=25,
        )
        assert failure.returncode == 1, failure.stdout + failure.stderr
        assert "PDF validation expectation failed (plans) on page 1" in failure.stdout
        assert "999.12" not in failure.stdout + failure.stderr
        assert "1,234.50" not in failure.stdout + failure.stderr
        assert not list(root.rglob("workflow-download.pdf"))


def main():
    with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        worker = threading.Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            for files in json.load(sys.stdin):
                exercise(files, f"http://127.0.0.1:{server.server_port}")
        finally:
            server.shutdown()
            worker.join()


if __name__ == "__main__":
    main()
