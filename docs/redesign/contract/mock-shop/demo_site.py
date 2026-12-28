"""Serve the mock shop at http://127.0.0.1:8123."""

import http.server
import os
from pathlib import Path


class Handler(http.server.SimpleHTTPRequestHandler):
    def translate_path(self, path):
        target = super().translate_path(path)
        return target + ".html" if not os.path.exists(target) and os.path.exists(target + ".html") else target


os.chdir(Path(__file__).parent / "demo_site")
http.server.ThreadingHTTPServer(("127.0.0.1", 8123), Handler).serve_forever()
