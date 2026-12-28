import importlib.util
import json
import os
from pathlib import Path
import sys
from types import SimpleNamespace

import pytest

SPEC = importlib.util.spec_from_file_location(
    "verify", Path(__file__).resolve().parents[2] / "scripts" / "verify.py"
)
verify = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(verify)


def vitest(*statuses):
    return {
        "numTotalTests": len(statuses),
        "numPassedTests": statuses.count("passed"),
        "numFailedTests": statuses.count("failed"),
        "numPendingTests": statuses.count("skipped"),
        "numTodoTests": 0,
        # Reporter suite totals include describe blocks.
        "numTotalTestSuites": 2,
        "numFailedTestSuites": int("failed" in statuses),
        "success": "failed" not in statuses,
        "testResults": [
            {
                "name": "tests/example.test.ts",
                "status": "failed" if "failed" in statuses else "passed",
                "assertionResults": [
                    {
                        "status": status,
                        "fullName": f"case {number}",
                        "failureMessages": ["AssertionError: expected 1 to be 2"]
                        if status == "failed"
                        else [],
                    }
                    for number, status in enumerate(statuses)
                ],
            }
        ],
    }


def record(
    tmp_path,
    monkeypatch,
    payload,
    code=0,
    *,
    suite="unit",
    match=None,
    max_skipped=0,
    stale=False,
    issue=None,
    stdout="",
    minimum=1,
):
    monkeypatch.setattr(verify, "ROOT", tmp_path)
    directory = tmp_path / "run"
    directory.mkdir()
    (directory / "stdout.log").write_text(stdout, encoding="utf-8")
    (directory / "stderr.log").write_text("", encoding="utf-8")
    started = (directory / "stdout.log").stat().st_mtime_ns
    report = directory / ("pytest.xml" if suite == "python" else "vitest.json")
    if payload is not None:
        report.write_text(
            json.dumps(payload) if isinstance(payload, dict) else payload,
            encoding="utf-8",
        )
        if stale:
            os.utime(report, (1, 1))
    options = SimpleNamespace(
        started_ns=started, match=match, max_skipped=max_skipped, min_executed=minimum
    )
    result, _ = verify.qualify(
        suite, "example", directory, code, 0.25, report, options, issue, ()
    )
    return result


def test_success_and_skips(tmp_path, monkeypatch):
    result = record(
        tmp_path,
        monkeypatch,
        vitest("passed", "skipped"),
        match="picked",
        max_skipped=1,
    )
    assert result["status"] == "passed"
    assert result["counts"]["executed"] == 1
    assert result["counts"]["skipped"] is None
    assert result["counts"]["filtered_out"] is None
    assert result["counts"]["skipped_or_filtered"] == 1


@pytest.mark.parametrize(
    ("payload", "code", "stale", "minimum", "anomaly"),
    [
        (None, 0, False, 1, "missing_report"),
        ("{bad", 0, False, 1, "malformed_report"),
        (vitest("passed"), 0, True, 1, "stale_report"),
        (vitest("skipped"), 0, False, 1, "zero_execution"),
        (vitest("passed", "skipped"), 0, False, 1, "unexpected_skip_or_filter"),
        (vitest("passed"), 0, False, 2, "below_expected_execution"),
        (vitest("failed"), 0, False, 1, "exit_report_mismatch"),
        (vitest("passed"), 1, False, 1, "exit_report_mismatch"),
    ],
)
def test_report_qualification(
    tmp_path, monkeypatch, payload, code, stale, minimum, anomaly
):
    result = record(tmp_path, monkeypatch, payload, code, stale=stale, minimum=minimum)
    assert result["status"] == "failed"
    assert result["exit_code"] == code
    assert anomaly in result["anomalies"]


def test_vitest_collection_failure(tmp_path, monkeypatch):
    report = vitest()
    report.update(success=False, numFailedTestSuites=1)
    report["testResults"][0].update(
        status="failed", message="Fixture module could not be collected"
    )
    result = record(tmp_path, monkeypatch, report, 1)
    assert "suite_failure" in result["anomalies"]
    assert result["groups"][0]["kind"] == "suite"


def test_pytest_counts_and_filtered_cases(tmp_path, monkeypatch):
    report = """<testsuites><testsuite tests="4" failures="0" errors="0" skipped="2">
      <testcase classname="cases" name="normal"/>
      <testcase classname="cases" name="xpass"/>
      <testcase classname="cases" name="xfail"><skipped type="pytest.xfail" message="reason"/></testcase>
      <testcase classname="cases" name="skip"><skipped message="fixture unavailable"/></testcase>
    </testsuite></testsuites>"""
    result = record(
        tmp_path,
        monkeypatch,
        report,
        suite="python",
        match="cases",
        max_skipped=1,
        stdout="XPASS cases::xpass\n1 passed, 1 skipped, 1 deselected, 1 xfailed, 1 xpassed in 0.10s",
    )
    assert result["counts"] | {} == {
        "collected": None,
        "executed": 2,
        "passed": 1,
        "failed": 0,
        "skipped": 1,
        "filtered_out": 1,
        "xfail": 1,
        "xpass": 1,
        "skipped_or_filtered": None,
        "errors": 0,
    }
    assert result["anomalies"] == ["unexpected_pass"]
    assert any(group["message"] == "fixture unavailable" for group in result["groups"])


def test_pytest_groups_fixture_errors(tmp_path, monkeypatch):
    report = """<testsuite tests="3" failures="1" errors="2" skipped="0">
      <testcase classname="cases" name="one"><error message="failed on setup with FixtureError"/></testcase>
      <testcase classname="cases" name="two"><error message="failed on setup with FixtureError"/></testcase>
      <testcase classname="cases" name="three"><failure message="assert 1 == 2"/></testcase>
    </testsuite>"""
    result = record(tmp_path, monkeypatch, report, 1, suite="python")
    assert result["status"] == "failed"
    assert [group["tests"] for group in result["groups"]] == [
        ["cases::one", "cases::two"],
        ["cases::three"],
    ]


def test_pytest_success(tmp_path, monkeypatch):
    result = record(
        tmp_path,
        monkeypatch,
        '<testsuite tests="1" failures="0" errors="0" skipped="0"><testcase name="one"/></testsuite>',
        suite="python",
    )
    assert result["status"] == "passed"
    assert result["counts"]["passed"] == 1


def test_grouping_preserves_meaningful_whitespace_and_redacts():
    reports = [
        verify.failure("one", "expected 'a b' token=example-sensitive"),
        verify.failure("two", "expected 'a b' token=example-sensitive"),
        verify.failure("three", "expected 'a  b' token=example-sensitive"),
    ]
    groups = verify.group_failures(reports, ())
    assert [group["tests"] for group in groups] == [["one", "two"], ["three"]]
    assert "example-sensitive" not in json.dumps(groups)
    for example in [
        "Authorization: Bearer credential-data",
        "Cookie: sid=credential-data",
        'password="credential-data"',
        "recorded credential-data",
    ]:
        assert "credential-data" not in verify.clean(example, ("credential-data",))


def test_timeout_preserves_process_status(tmp_path):
    code, issue = verify.process(
        [sys.executable, "-c", "import time; time.sleep(5)"],
        tmp_path,
        0.1,
        dict(os.environ),
    )
    assert code not in (None, 0)
    assert issue == "timeout"


def test_full_preserves_required_suites_and_blocks_browser_on_failed_package(
    monkeypatch, capsys
):
    called = []

    def execute(suite, args):
        called.append(suite)
        return suite != "package"

    monkeypatch.delenv("POM_EXTENSION_DIR", raising=False)
    monkeypatch.setattr(verify, "execute", execute)
    monkeypatch.setattr(
        sys, "argv", ["verify.py", "run", "full", "--candidate", "candidate"]
    )
    assert verify.main() == 1
    assert called == ["unit", "build", "lint", "format", "python", "package"]
    assert "browser blocked" in capsys.readouterr().out
    called.clear()
    monkeypatch.setattr(sys, "argv", ["verify.py", "run", "full"])
    assert verify.main() == 0
    assert called == ["unit", "build", "lint", "format", "python", "browser"]


def test_group_output_is_bounded_and_specific_test_is_retrievable(
    tmp_path, monkeypatch, capsys
):
    result = record(tmp_path, monkeypatch, vitest("failed"), 1)
    result["groups"] += [
        {
            "kind": "failure",
            "tests": [f"long case {i}"],
            "message": "x" * 3000,
            "location": "",
        }
        for i in range(12)
    ]
    capsys.readouterr()
    verify.display_groups(result)
    output = capsys.readouterr().out
    assert "[truncated] 8 additional groups" in output and len(output) < 2400
    run_id = "a" * 32
    (tmp_path / "run").rename(tmp_path / run_id)
    (tmp_path / run_id / "result.json").write_text(json.dumps(result), encoding="utf-8")
    monkeypatch.setattr(verify, "EVIDENCE", tmp_path)
    monkeypatch.setattr(sys, "argv", ["verify.py", "test", run_id, "case 0"])
    assert verify.main() == 0
    assert "AssertionError: expected 1 to be 2" in capsys.readouterr().out


@pytest.mark.parametrize("match", [None, "case"])
def test_contaminated_unit_report_fails_qualification(tmp_path, monkeypatch, match):
    payload = vitest("passed")
    payload["testResults"][0]["name"] = ".venv/history/tests/example.test.ts"
    result = record(tmp_path, monkeypatch, payload, match=match)
    assert "unexpected_test_path" in result["anomalies"]
    assert result["status"] != "passed"


def test_duplicate_unit_report_cannot_inflate_pass_count(tmp_path, monkeypatch):
    payload = vitest("passed", "passed")
    file = payload["testResults"][0]
    case = file["assertionResults"].pop()
    payload["testResults"].append({**file, "assertionResults": [case]})
    result = record(tmp_path, monkeypatch, payload)
    assert "duplicate_test_path" in result["anomalies"]
    assert result["status"] != "passed"


@pytest.mark.parametrize("workflow", ["tests.yml", "release-candidate.yml"])
def test_ci_uses_shared_python_suites(workflow):
    path = verify.ROOT / ".github" / "workflows" / workflow
    commands = [line.strip() for line in path.read_text(encoding="utf-8").splitlines()]
    for suite in ("lint", "format", "python"):
        assert any(
            line.split()[:6]
            == ["-", "run:", "python", "scripts/verify.py", "run", suite]
            for line in commands
        )
    assert "tests/invocation" in verify.SUITES["python"]
    for suite in ("lint", "format"):
        assert verify.SUITES[suite][-len(verify.RUFF_PATHS) :] == verify.RUFF_PATHS
