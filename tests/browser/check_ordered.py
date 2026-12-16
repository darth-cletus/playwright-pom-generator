"""Exercise intact project archives against an observable loopback application."""

import ast
import hashlib
import json
import os
import subprocess
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from xml.etree import ElementTree
from zipfile import ZipFile

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "cross-document"))
from fixture_cross_document import pdf, xlsx  # noqa: E402

root = Path(sys.argv[1]).resolve()
events = []
results = {}
secret = "synthetic-private-operand"
summary, workbook = pdf(), xlsx()
html = b"""<title>before</title><button id=opener onclick="window.open('/popup')">Open</button>
<button id=step onclick="shared.href=shared.href.endsWith('/pdf')?'/xlsx':'/pdf'">Next</button>
<a id=shared href=/initial download>Download</a>
<a id=pdf href=/pdf download>PDF</a><a id=xlsx href=/xlsx download>Workbook</a>
<input id=progress><button id=finish onclick="fetch('/finish').then(()=>document.title=progress.value)">Done</button>"""


class Handler(BaseHTTPRequestHandler):
    def do_GET(self):
        body = html
        if self.path == "/popup":
            events.append("/popup")
            body = html.split(b"<input")[0] + b"<button id=closer>Close</button>"
        elif fault == "assertion":
            body = html.replace(b"progress.value", b"'synthetic-private-operand'")
        if self.path in ("/pdf", "/xlsx", "/finish"):
            events.append(self.path)
            body = {"/pdf": summary, "/xlsx": workbook, "/finish": b"ok"}[self.path]
            if fault == "producer" and self.path == "/xlsx":
                body = b"x" * 100001
        self.send_response(200)
        self.send_header(
            "Content-Type",
            "text/html"
            if self.path not in ("/pdf", "/xlsx")
            else "application/octet-stream",
        )
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, *_args):
        pass


def inspect_export(archive, out):
    with ZipFile(archive) as bundle:
        assert bundle.testzip() is None
        bundle.extractall(out)
    manifest = json.loads((out / "test-manifest.json").read_bytes())
    assert len(manifest["project"]["pages"]) == 1
    page = manifest["project"]["pages"][0]
    assert manifest["project"]["tests"][0]["pages"] == [page["id"]]
    assert {"POM_DATE"} <= set(manifest["environmentVariables"]) or out.name.endswith(
        "-comparison"
    )
    assert all(
        (out / "pom_support" / (name + ".py")).is_file()
        for name in ("invocation_runtime", "runtime_values", "artifact_consumers")
    )
    assert [
        p.stem for p in (out / "pom_pages").glob("*.py") if p.stem != "__init__"
    ] == [page["module"]]
    model = ast.parse((out / "pom_pages" / (page["module"] + ".py")).read_bytes())
    assert [n.name for n in ast.walk(model) if isinstance(n, ast.ClassDef)] == [
        page["className"]
    ]
    members = {n.attr for n in ast.walk(model) if isinstance(n, ast.Attribute)}
    members.update(
        n.name
        for n in ast.walk(model)
        if isinstance(n, (ast.FunctionDef, ast.AsyncFunctionDef))
    )
    names = []
    for test in manifest["project"]["tests"]:
        assert test["pages"] == [page["id"]]
        names.extend(
            [
                "tests/test_" + test["name"] + ".py",
                "pom_workflows/" + test["name"] + ".py",
            ]
        )
    for name in names:
        tree = ast.parse((out / name).read_bytes())
        attrs = [n for n in ast.walk(tree) if isinstance(n, ast.Attribute)]
        assert not any(n.attr == "locator" for n in attrs)
        targets = [
            n
            for n in attrs
            if isinstance(n.value, ast.Call)
            and isinstance(n.value.func, ast.Attribute)
            and n.value.func.attr == page["className"]
        ]
        assert targets or name == "tests/test_smoke.py"
        assert all(n.attr in members for n in targets)
        if name.startswith("tests"):
            calls = [node for node in ast.walk(tree) if isinstance(node, ast.Call)]
            assert (
                sum(ast.unparse(call.func) == "Invocation.from_plan" for call in calls)
                == 1
            )
            assert not any(
                ast.unparse(call.func)
                in {
                    "Invocation",
                    "ArtifactDefinition",
                    "legacy_inputs",
                    "compare_plan",
                    "validate",
                    "os.getenv",
                    "RecordedWorkflow.run",
                }
                for call in calls
            )
            loops = [
                n for n in ast.walk(tree) if isinstance(n, (ast.For, ast.AsyncFor))
            ]
            assert (
                len(loops) == 1 and ast.unparse(loops[0].iter) == "_case['operations']"
            )
            async_mode = out.name.startswith("async-")
            acquisition = (
                "invocation.acquire_async" if async_mode else "invocation.acquire"
            )
            consumer = "invocation.worker" if async_mode else "execute"
            loop_calls = [n for n in ast.walk(loops[0]) if isinstance(n, ast.Call)]
            if name != "tests/test_smoke.py":
                [dispatch] = [n for n in loop_calls if ast.unparse(n.func) == consumer]
                args = [ast.unparse(arg) for arg in dispatch.args]
                assert args == (["execute"] if async_mode else []) + [
                    "invocation",
                    "op",
                    "definitions",
                    "_variant",
                    "None",
                ]
            producers = [n for n in loop_calls if ast.unparse(n.func) == acquisition]
            assert producers or name == "tests/test_smoke.py"
            assert all(
                [ast.unparse(arg) for arg in call.args[:3]]
                == ["op['artifact']['id']", "op['occurrence']", "workflow.page"]
                for call in producers
            )
            assert any(ast.unparse(n.func) == "workflow.dispatch" for n in loop_calls)
            [suite] = [
                json.loads(n.value.args[0].value)
                for n in tree.body
                if isinstance(n, ast.Assign) and ast.unparse(n.targets[0]) == "_suite"
            ]
            expected = json.loads(
                (root / (out.name.split("-", 1)[1] + "-plan.json")).read_bytes()
            )
            assert suite["cases"] == [
                case
                for case in expected["cases"]
                if case["id"] == suite["cases"][0]["id"]
            ]
            assert len(producers) == sum(
                op["kind"] == "download" for op in suite["cases"][0]["operations"]
            )
            assert all(
                "download" not in case and "crossDocument" not in case
                for case in suite["cases"]
            )


def run(out, fault, code, expected, count):
    events.clear()
    label = out.name + "-" + fault
    report = root / (label + ".xml")
    temp = root / (label + "-temp")
    env = dict(
        os.environ,
        POM_BASE_URL=f"http://127.0.0.1:{server.server_port}/",
        POM_DATE="2026-12-01",
        POM_PROGRESS="0",
        POM_ALT_PROGRESS="9",
        POM_PDF_KEY="PLAN-001",
        POM_ALT_PDF_KEY="PLAN-002",
        POM_XLSX_KEY="plan-001",
        POM_ALT_XLSX_KEY="plan-002",
        POM_DIGEST=hashlib.sha256(summary).hexdigest(),
        PYTEST_DISABLE_PLUGIN_AUTOLOAD="1",
        PYTEST_ADDOPTS="",
        PYTHONDONTWRITEBYTECODE="1",
    )
    if fault == "binding":
        env.pop("POM_XLSX_KEY")
    elif fault == "checksum":
        env["POM_DIGEST"] = "0" * 64
    elif fault == "typed":
        env["POM_PROGRESS"] = secret
    elif fault == "xlsx":
        env["POM_XLSX_KEY"] = secret
    command = [
        sys.executable,
        "-m",
        "pytest",
        "-q",
        "-p",
        "no:cacheprovider",
        "--basetemp=" + str(temp),
        "--junitxml=" + str(report),
    ]
    if code:
        command.extend(["-k", "primary"])
    result = subprocess.run(command, cwd=out, env=env, capture_output=True, timeout=60)
    log = result.stdout + result.stderr
    report.with_suffix(".log").write_bytes(log)
    data = report.read_bytes()
    assert all(
        value.encode() not in data + log
        for value in (secret, env["POM_DIGEST"], "PLAN-001", "plan-001", str(temp))
    )
    cases = ElementTree.fromstring(data).findall(".//testcase")
    assert result.returncode == int(bool(code)) and len(cases) == count, label
    for case in cases:
        if code:
            message = case.find("failure").get("message")
            assert code in message, label
            if fault == "binding":
                assert "target.keyVariables[0]" in message
            if fault == "typed":
                plan = json.loads((root / "ordered-plan.json").read_bytes())
                assert plan["cases"][0]["operations"][-3]["occurrence"] in message
        else:
            assert len(case) == 0
    assert events == expected * (count - int(out.name.endswith("-full"))), (
        label,
        events,
    )
    assert temp.exists() and not list(temp.rglob("pom-invocation-*"))
    results[label] = dict(
        events=events.copy(),
        cases=count,
        expected_failure=code,
        cleanup=True,
        private=True,
    )
    (root / "results.json").write_text(json.dumps(results, indent=2))


with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
    Thread(target=server.serve_forever, daemon=True).start()
    both = ["/pdf", "/xlsx"]
    recovery = sys.argv[2:] == ["recovery"]
    for mode in ("sync", "async"):
        if recovery:
            for scope, count in (("selected", 2), ("affected", 4), ("full", 5)):
                out = root / (mode + "-" + scope)
                archive = out.with_suffix(".zip")
                inspect_export(archive, out)
                fault = "success"
                run(out, fault, "", [*both, "/finish"], count)
                if scope == "selected":
                    fault = "checksum"
                    run(out, fault, "checksum-mismatch", ["/pdf"], 1)
                with ZipFile(archive) as bundle:
                    assert all(
                        bundle.read(n) == (out / n).read_bytes()
                        for n in bundle.namelist()
                    )
            continue
        for scope in ("ordered", "popup", "mismatch", "pdf", "xlsx", "comparison"):
            out = root / (mode + "-" + scope)
            archive = out.with_suffix(".zip")
            inspect_export(archive, out)
            scenarios = {
                "ordered": [
                    ("success", "", [*both, "/finish"], 2),
                    (
                        "assertion",
                        "Waiting assertion to_have_title",
                        [*both, "/finish"],
                        1,
                    ),
                    ("checksum", "checksum-mismatch", ["/pdf"], 1),
                    ("binding", "missing-environment", both, 1),
                    ("typed", "invalid-type", both, 1),
                    ("producer", "size-limit", both, 1),
                    ("xlsx", "[missing;", both, 1),
                ],
                "popup": [("success", "", ["/popup", *both, "/finish"], 2)],
                "mismatch": [("comparison", "[failed;", both, 1)],
                "pdf": [("terminal", "", ["/pdf"], 1)],
                "xlsx": [("terminal", "", ["/xlsx"], 1)],
                "comparison": [("terminal", "", both, 1)],
            }
            for fault, code, expected, count in scenarios[scope]:
                run(out, fault, code, expected, count)
            with ZipFile(archive) as bundle:
                assert all(
                    bundle.read(name) == (out / name).read_bytes()
                    for name in bundle.namelist()
                )
    server.shutdown()
