"""Inspect and execute independent project ZIPs without patching generated files."""

import ast
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from xml.etree import ElementTree
from zipfile import ZipFile

root = Path(sys.argv[1]).resolve()
fixture = json.loads((root / "expected.json").read_text())
canonical = {}
results = {}


def inspect_archive(path):
    scope = path.stem.split("-", 1)[1]
    tests = fixture["scopes"][scope]
    expected = {key: fixture["expected"][key] for key in tests}
    dependencies = {page for pages in expected.values() for page in pages}
    out = path.with_suffix("")
    with ZipFile(path) as archive:
        assert len(set(archive.namelist())) == len(archive.namelist())
        archive.extractall(out)
    project = json.loads((out / "test-manifest.json").read_text())["project"]
    assert {test["id"]: test["pages"] for test in project["tests"]} == expected
    pages = project["pages"]
    assert len(pages) == len(dependencies) == len({p["module"].lower() for p in pages})
    assert len({p["className"] for p in pages}) == len(pages)
    assert {p["id"] for p in pages} == dependencies
    modules = {}
    for page in pages:
        assert canonical.setdefault(page["id"], page) == page
        modules[page["id"]] = page["module"]
    trees = {
        p.relative_to(out).as_posix(): ast.parse(p.read_bytes())
        for p in out.rglob("*.py")
    }
    for package in ("pom_pages", "pom_workflows", "tests"):
        init = trees.get(package + "/__init__.py")
        assert init is None or not any(
            isinstance(n, ast.ClassDef) for n in ast.walk(init)
        )
    assert {
        name
        for name in trees
        if name.startswith(("tests/test_", "pom_workflows/"))
        and not name.endswith("/__init__.py")
    } == {
        path
        for test in project["tests"]
        for path in (
            "tests/test_" + test["name"] + ".py",
            "pom_workflows/" + test["name"] + ".py",
        )
    }
    definitions = {
        name: [node.name for node in ast.walk(tree) if isinstance(node, ast.ClassDef)]
        for name, tree in trees.items()
        if name.startswith("pom_pages/") and not name.endswith("/__init__.py")
    }
    assert definitions == {
        "pom_pages/" + p["module"] + ".py": [p["className"]] for p in pages
    }
    for test in project["tests"]:
        for name in [
            "tests/test_" + test["name"] + ".py",
            "pom_workflows/" + test["name"] + ".py",
        ]:
            tree = trees[name]
            classes = [
                node.name for node in ast.walk(tree) if isinstance(node, ast.ClassDef)
            ]
            assert classes == (
                [] if name.startswith("tests/") else ["RecordedWorkflow"]
            )
            if name.startswith("tests/"):
                assert any(
                    isinstance(node, ast.For)
                    and ast.unparse(node.iter) == "_case['operations']"
                    for node in ast.walk(tree)
                )
                assert any(
                    isinstance(node, ast.Call)
                    and ast.unparse(node.func) == "Invocation.from_plan"
                    for node in ast.walk(tree)
                )
            imports = {
                alias.asname or alias.name: alias.name
                for node in ast.walk(tree)
                if isinstance(node, ast.ImportFrom) and node.module == "pom_pages"
                for alias in node.names
            }
            required = {modules[key] for key in expected[test["id"]]}
            assert set(imports.values()) == required, (name, imports, required)
            calls = {
                (imports[node.func.value.id], node.func.attr)
                for node in ast.walk(tree)
                if isinstance(node, ast.Call)
                and isinstance(node.func, ast.Attribute)
                and isinstance(node.func.value, ast.Name)
                and node.func.value.id in imports
            }
            assert calls == {
                (module, definitions[f"pom_pages/{module}.py"][0])
                for module in required
            }
            assert not any(
                isinstance(node, ast.Attribute) and node.attr == "locator"
                for node in ast.walk(tree)
            )
    results[path.stem] = dict(
        tests=len(tests),
        references=sum(map(len, expected.values())),
        identities=len(dependencies),
        classes=sum(map(len, definitions.values())),
    )
    return out


class Fixture(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        if self.path == "/popup":
            self.wfile.write(b'<input id="first"><button id="close">Close</button>')
        else:
            self.wfile.write(b"""<input id="first" value="original"><input id="second"><input id="third">
            <button id="open" onclick="window.open('/popup')">Open</button><button id="finish">Finish</button>""")

    def log_message(self, *_args):
        pass


def execute(out):
    report = root / (out.name + ".xml")
    env = dict(
        os.environ,
        POM_BASE_URL=f"http://127.0.0.1:{server.server_port}/",
        POM_FIRST="first",
        POM_SECOND="second",
        POM_ORIGINAL="original",
        PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
        PYTEST_ADDOPTS="",
    )
    with report.with_suffix(".log").open("wb") as log:
        run = subprocess.run(
            [sys.executable, "-m", "pytest", "-q", "--junitxml=" + str(report)],
            cwd=out,
            env=env,
            stdout=log,
            stderr=subprocess.STDOUT,
            timeout=100,
        )
    assert run.returncode == 0, out.name
    cases = ElementTree.parse(report).findall(".//testcase")
    assert len(cases) == results[out.name]["tests"] * 2 and all(
        len(case) == 0 for case in cases
    )
    results[out.name]["passed"] = len(cases)


archives = [inspect_archive(path) for path in sorted(root.glob("*.zip"))]
assert len(archives) == 2 * len(fixture["scopes"])
with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with ThreadPoolExecutor(max_workers=2) as pool:
            list(pool.map(execute, archives))
    finally:
        server.shutdown()
        (root / "results.json").write_text(json.dumps(results, indent=2))
