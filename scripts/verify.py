"""Run existing verification commands with local evidence and bounded output."""

import argparse
import json
import os
import re
import signal
import subprocess
import sys
import time
import uuid
import xml.etree.ElementTree as ET
from collections import Counter
from pathlib import Path
from zipfile import BadZipFile, ZipFile

ROOT = Path(__file__).resolve().parents[1]
EVIDENCE = ROOT / "release" / "verification"
NPM = "npm.cmd" if os.name == "nt" else "npm"
PYTHON = [sys.executable, "-m"]
RUFF_PATHS = [
    "companion",
    "scripts",
    "tests/pdf",
    "tests/xlsx",
    "tests/cross-document",
    "tests/invocation",
    "src/core/invocation_runtime.py",
    "src/core/runtime_values.py",
    "src/core/artifact_consumers.py",
    "src/core/document_validation.py",
    "src/core/pdf_validation.py",
    "src/core/xlsx_validation.py",
    "src/core/cross_document.py",
    "tests/browser/check_shared_pages.py",
    "tests/browser/check_ordered.py",
    "tests/browser/run_component_package.py",
    "tests/browser/run_project_automation.py",
]
SUITES = {
    "unit": ["node", "node_modules/vitest/vitest.mjs", "run"],
    "browser": [
        "node",
        "node_modules/vitest/vitest.mjs",
        "run",
        "--config",
        "vitest.browser.config.ts",
    ],
    "python": [
        *PYTHON,
        "pytest",
        "companion",
        "tests/pdf",
        "tests/xlsx",
        "tests/cross-document",
        "tests/invocation",
        "-q",
        "-s",
        "-rX",
    ],
    "types": [NPM, "exec", "--", "tsc", "--noEmit"],
    "build": [NPM, "run", "build"],
    "lint": [*PYTHON, "ruff", "check", *RUFF_PATHS],
    "format": [*PYTHON, "ruff", "format", "--check", *RUFF_PATHS],
    "package": [sys.executable, "scripts/release.py", "verify"],
}
TEST_SUITES = {"unit", "browser", "python"}
ANSI = re.compile(r"\x1b\[[0-?]*[ -/]*[@-~]")
SENSITIVE = re.compile(
    r"(?im)\b(?:authorization|set-cookie|cookie)\s*[:=][^\r\n]*"
    r"|\b(?:password|passwd|secret|token|api[_-]?key|session(?:[_-]?id)?)"
    r"[\w-]*[\x22\x27]?\s*[:=]\s*(?:\x22[^\x22\r\n]*\x22|\x27[^\x27\r\n]*\x27|[^\s,;]+)"
    r"|\bBearer\s+[^\s,;]+"
)
SECRET_NAME = re.compile(
    r"PASSWORD|PASSWD|TOKEN|SECRET|COOKIE|API_?KEY|CREDENTIAL", re.I
)
TEMP = re.compile(
    r"(?:[A-Za-z]:)?[/\\][^\s\x22\x27]*(?:pytest-of-|pytest-\d+|[/\\]Temp[/\\])[^\s\x22\x27]*",
    re.I,
)
COUNTS = (
    "collected",
    "executed",
    "passed",
    "failed",
    "skipped",
    "filtered_out",
    "xfail",
    "xpass",
    "skipped_or_filtered",
)


def clean(value, secrets=()):
    value = ANSI.sub("", value)
    for secret in secrets:
        value = value.replace(secret, "[redacted]")
    return SENSITIVE.sub("[redacted]", value)


def secret_values(environment, explicit):
    return sorted(
        {
            value
            for key, value in environment.items()
            if value
            and (key in explicit or SECRET_NAME.search(key) and len(value) >= 3)
        },
        key=lambda value: (-len(value), value),
    )


def failure(identity, message, detail="", location="", kind="failure"):
    return dict(
        test=identity, message=message, detail=detail, location=location, kind=kind
    )


def number(report, key):
    value = report[key]
    if type(value) is not int or value < 0:
        raise ValueError(key)
    return value


def read_vitest(path, targeted, suite):
    report = json.loads(path.read_bytes())
    counts = {
        key: number(report, key)
        for key in (
            "numTotalTests",
            "numPassedTests",
            "numFailedTests",
            "numPendingTests",
            "numTodoTests",
            "numTotalTestSuites",
            "numFailedTestSuites",
        )
    }
    if type(report["success"]) is not bool:
        raise ValueError("success")
    files = report["testResults"]
    # Vitest's suite counters include nested describe blocks.
    if not isinstance(files, list) or any(not isinstance(file, dict) for file in files):
        raise ValueError("testResults")
    seen = Counter()
    failures = []
    anomalies = []
    seen_paths = set()
    directory = ROOT / ("tests/browser" if suite == "browser" else "tests")
    pattern = (
        r".+\.browser\.ts" if suite == "browser" else r".+\.(test|spec)\.[cm]?[jt]sx?"
    )
    for file in files:
        source = (ROOT / file["name"]).resolve()
        if source.parent != directory or not re.fullmatch(pattern, source.name):
            anomalies.append("unexpected_test_path")
        if source in seen_paths:
            anomalies.append("duplicate_test_path")
        seen_paths.add(source)
        assertions = file["assertionResults"]
        if not isinstance(assertions, list):
            raise ValueError("assertionResults")
        if file["status"] == "failed" and not any(
            case["status"] == "failed" for case in assertions
        ):
            message = file.get("message") or "Suite failed outside a test assertion."
            failures.append(
                failure(file["name"], message.splitlines()[0], message, kind="suite")
            )
            anomalies.append("suite_failure")
        for case in assertions:
            status = case["status"]
            if status not in {"passed", "failed", "pending", "skipped", "todo"}:
                raise ValueError("assertion status")
            seen[status] += 1
            if status == "failed":
                detail = "\n".join(case["failureMessages"])
                headline = next(
                    (line.strip() for line in detail.splitlines() if line.strip()),
                    "Test failed.",
                )
                loc = case.get("location")
                location = file["name"] + (f":{loc['line']}" if loc else "")
                failures.append(failure(case["fullName"], headline, detail, location))
    skipped = seen["pending"] + seen["skipped"]
    if (
        sum(seen.values()) != counts["numTotalTests"]
        or seen["passed"] != counts["numPassedTests"]
        or seen["failed"] != counts["numFailedTests"]
        or skipped != counts["numPendingTests"]
        or seen["todo"] != counts["numTodoTests"]
    ):
        anomalies.append("report_count_mismatch")
    if counts["numFailedTestSuites"] and not failures:
        anomalies.append("suite_failure")
    if report["success"] == bool(failures or counts["numFailedTestSuites"]):
        anomalies.append("report_status_mismatch")
    return (
        dict(
            collected=counts["numTotalTests"],
            executed=seen["passed"] + seen["failed"],
            passed=seen["passed"],
            failed=seen["failed"],
            skipped=None if targeted else skipped,
            skipped_or_filtered=skipped if targeted else None,
            todo=seen["todo"],
        ),
        failures,
        anomalies,
    )


def read_pytest(path, stdout):
    root = ET.parse(path).getroot()
    suites = [root] if root.tag == "testsuite" else root.findall("testsuite")
    if not suites or root.tag not in {"testsuite", "testsuites"}:
        raise ValueError("testsuite")
    failures, skips, anomalies = [], [], []
    seen = Counter()
    for suite in suites:
        cases = suite.findall("testcase")
        declared = {
            key: int(suite.attrib[key])
            for key in ("tests", "failures", "errors", "skipped")
        }
        if any(value < 0 for value in declared.values()):
            raise ValueError("negative JUnit count")
        entries = Counter()
        for case in cases:
            identity = f"{case.attrib.get('classname', '')}::{case.attrib['name']}"
            outcomes = [
                child for child in case if child.tag in {"failure", "error", "skipped"}
            ]
            if len(outcomes) > 1:
                raise ValueError("duplicate outcome")
            if not outcomes:
                seen["passed"] += 1
                continue
            item = outcomes[0]
            entries[item.tag] += 1
            message = item.get("message", "")
            if item.tag == "skipped":
                if item.get("type") == "pytest.xfail":
                    seen["xfail"] += 1
                else:
                    seen["skipped"] += 1
                    skips.append(
                        failure(identity, message, item.text or "", kind="skip")
                    )
                continue
            kind = item.tag
            if message.startswith("[XPASS(strict)]"):
                seen["strict_xpass"] += 1
            if kind == "error" and "collection" in message.lower():
                anomalies.append("collection_failure")
            location = case.get("file") or ""
            if case.get("line"):
                location += ":" + case.attrib["line"]
            failures.append(failure(identity, message, item.text or "", location, kind))
            seen[kind] += 1
        if (
            declared["tests"] != len(cases)
            or declared["failures"] != entries["failure"]
            or declared["errors"] != entries["error"]
            or declared["skipped"] != entries["skipped"]
        ):
            anomalies.append("report_count_mismatch")
    summary = next(
        (
            line
            for line in reversed(stdout.splitlines())
            if re.search(r"\bin \d+(?:\.\d+)?s\s*=*\s*$", line)
        ),
        "",
    )
    nonstrict = re.search(r"\b(\d+) xpassed\b", summary)
    deselected = re.search(r"\b(\d+) deselected\b", summary)
    xpass = int(nonstrict[1]) if nonstrict else 0
    if xpass > seen["passed"]:
        anomalies.append("report_count_mismatch")
    if xpass:
        failures.extend(
            failure(line.split(maxsplit=1)[1], "Unexpected pass", kind="xpass")
            for line in stdout.splitlines()
            if line.startswith("XPASS ")
        )
    return (
        dict(
            executed=seen["passed"] + seen["failure"],
            passed=max(0, seen["passed"] - xpass),
            failed=seen["failure"] - seen["strict_xpass"],
            skipped=seen["skipped"],
            xfail=seen["xfail"],
            xpass=xpass + seen["strict_xpass"],
            filtered_out=int(deselected[1]) if deselected else None,
            errors=seen["error"],
        ),
        failures + skips,
        anomalies,
    )


def group_failures(records, secrets):
    groups = {}
    for record in records:
        normalized = TEMP.sub("<temporary path>", record["message"]).strip()
        # Keep the original normalized key in memory so redaction cannot merge distinct failures.
        key = (record["kind"], normalized, record["location"])
        if key not in groups:
            groups[key] = dict(
                kind=record["kind"],
                message=clean(normalized, secrets)[:1800],
                location=clean(record["location"], secrets)[:400],
                tests=[],
            )
        groups[key]["tests"].append(clean(record["test"], secrets))
    return list(groups.values())


def read_log(path):
    return ANSI.sub("", path.read_text(encoding="utf-8", errors="replace"))


def process(command, directory, timeout, environment):
    with (
        (directory / "stdout.log").open("wb") as out,
        (directory / "stderr.log").open("wb") as err,
    ):
        try:
            with subprocess.Popen(
                command,
                cwd=ROOT,
                stdout=out,
                stderr=err,
                env=environment,
                start_new_session=os.name != "nt",
            ) as child:
                try:
                    return child.wait(timeout=timeout), None
                except (subprocess.TimeoutExpired, KeyboardInterrupt) as exc:
                    if os.name == "nt":
                        subprocess.run(
                            ["taskkill", "/pid", str(child.pid), "/t", "/f"],
                            stdout=subprocess.DEVNULL,
                            stderr=subprocess.DEVNULL,
                            check=False,
                        )
                    else:
                        try:
                            os.killpg(child.pid, signal.SIGKILL)
                        except ProcessLookupError:
                            pass
                    child.kill()
                    return child.wait(), "timeout" if isinstance(
                        exc, subprocess.TimeoutExpired
                    ) else "terminated"
        except OSError:
            return None, "launch_failure"


def qualify(
    suite, run_id, directory, exit_code, elapsed, report, args, process_issue, secrets
):
    started = time.perf_counter()
    stdout = read_log(directory / "stdout.log")
    stderr = read_log(directory / "stderr.log")
    anomalies = [process_issue] if process_issue else []
    if exit_code is not None and (exit_code < 0 or exit_code in {130, 143, 3221225786}):
        anomalies.append("terminated")
    counts = dict.fromkeys(COUNTS)
    failures = []
    if report:
        if not report.is_file():
            anomalies.append("missing_report")
        elif report.stat().st_mtime_ns < args.started_ns:
            anomalies.append("stale_report")
        else:
            try:
                result, failures, issues = (
                    read_pytest(report, stdout)
                    if suite == "python"
                    else read_vitest(report, bool(args.match), suite)
                )
                counts.update(result)
                anomalies.extend(issues)
            except (
                ValueError,
                TypeError,
                KeyError,
                AttributeError,
                OSError,
                ET.ParseError,
            ):
                anomalies.append("malformed_report")
    if suite == "python" and exit_code == 2 and "collection" in stdout.lower():
        anomalies.append("collection_failure")
    if report and counts["executed"] is not None:
        if counts["executed"] == 0:
            anomalies.append("zero_execution")
        if counts["executed"] < args.min_executed:
            anomalies.append("below_expected_execution")
        skipped = sum(
            counts.get(key) or 0 for key in ("skipped", "skipped_or_filtered", "todo")
        )
        if skipped > args.max_skipped:
            anomalies.append("unexpected_skip_or_filter")
        if counts["filtered_out"] and not args.match:
            anomalies.append("unexpected_filter")
        if counts["xpass"]:
            anomalies.append("unexpected_pass")
        if exit_code == 0 and (
            counts["failed"] or counts.get("errors") or "suite_failure" in anomalies
        ):
            anomalies.append("exit_report_mismatch")
        if exit_code == 1 and not (
            counts["failed"]
            or counts.get("errors")
            or counts["xpass"]
            or "suite_failure" in anomalies
        ):
            anomalies.append("exit_report_mismatch")
    if exit_code == 0 and "suite_failure" in anomalies:
        anomalies.append("exit_report_mismatch")
    if exit_code != 0 and not any(item["kind"] != "skip" for item in failures):
        candidates = [
            line.strip()
            for line in (stderr + "\n" + stdout).splitlines()
            if line.strip()
        ]
        actionable = [
            line
            for line in candidates
            if re.search(r"error|failed|exception|fatal|would reformat", line, re.I)
        ]
        diagnostic = (
            actionable or candidates or ["Command did not complete successfully."]
        )[0]
        failures.append(failure(suite, diagnostic, kind="process"))
    status = "passed" if exit_code == 0 and not anomalies else "failed"
    result = dict(
        suite=suite,
        run=run_id,
        status=status,
        exit_code=exit_code,
        duration_seconds=round(elapsed, 3),
        counts=counts,
        anomalies=list(dict.fromkeys(anomalies)),
        groups=group_failures(failures, secrets),
        evidence=str(directory.relative_to(ROOT)).replace(os.sep, "/"),
    )
    result["processing_seconds"] = round(time.perf_counter() - started, 4)
    return result, failures


def bounded(value, limit):
    value = str(value)
    return value if len(value) <= limit else value[: limit - 16] + " ... [truncated]"


def summary(result):
    fields = (
        "executed",
        "passed",
        "failed",
        "skipped",
        "filtered_out",
        "skipped_or_filtered",
        "xfail",
    )
    counts = " ".join(
        f"{key}={value}"
        for key, value in result["counts"].items()
        if value is not None and (result["status"] != "passed" or key in fields)
    )
    exit_status = f" exit={result['exit_code']}" if result["status"] != "passed" else ""
    print(
        f"{result['suite']} {result['run']} {result['status']}{exit_status} "
        f"duration={result['duration_seconds']}s" + (f" {counts}" if counts else "")
    )
    if result["anomalies"]:
        print("Anomalies: " + ", ".join(result["anomalies"]))
    print("Evidence: " + result["evidence"])


def display_groups(result, offset=0):
    groups = result["groups"]
    for index, group in enumerate(groups[offset : offset + 5], offset + 1):
        representative = bounded(group["tests"][0], 140)
        location = bounded(group["location"], 100)
        print(
            bounded(
                f"{index}. {group['kind']} ({len(group['tests'])}) [{representative}] {location}: {group['message']}",
                420,
            )
        )
    omitted = max(0, len(groups) - offset - 5)
    if omitted:
        print(
            f"[truncated] {omitted} additional groups. Use groups {result['run']} --offset {offset + 5}."
        )
    if any(len(group["tests"]) > 1 for group in groups[offset : offset + 5]):
        print("Use group with this run ID and a group number to list affected tests.")


def execute(suite, args):
    run_id = uuid.uuid4().hex
    directory = EVIDENCE / run_id
    directory.mkdir(parents=True)
    command = SUITES[suite].copy()
    env = dict(os.environ)
    secrets = secret_values(env, args.redact_env)
    report = None
    if suite in {"unit", "browser"}:
        report = directory / "vitest.json"
        command.extend(
            ["--reporter=default", "--reporter=json", f"--outputFile.json={report}"]
        )
        if args.match:
            command.extend(["-t", args.match])
    elif suite == "python":
        report = directory / "pytest.xml"
        command.extend(
            [f"--junitxml={report}", f"--basetemp={directory / 'pytest-temp'}"]
        )
        if args.match:
            command.extend(["-k", args.match])
    elif suite == "package":
        command.append(str(args.candidate))
        if args.commit:
            command.extend(["--commit", args.commit])
    if suite == "browser":
        env.setdefault("POM_PYTHON", sys.executable)
        if args.extracted:
            env["POM_EXTENSION_DIR"] = str(args.extracted)
        if args.screenshots:
            env["POM_INSPECTOR_SCREENSHOTS"] = str(directory / "screenshots")
    audit = dict(
        suite=suite,
        command=[clean(str(item), secrets) for item in command],
        package=clean(env.get("POM_EXTENSION_DIR", ""), secrets)
        if suite == "browser"
        else None,
    )
    (directory / "command.json").write_text(
        json.dumps(audit, indent=2), encoding="utf-8"
    )
    args.started_ns = (directory / "command.json").stat().st_mtime_ns
    started = time.monotonic()
    code, issue = process(command, directory, args.timeout, env)
    result, _ = qualify(
        suite,
        run_id,
        directory,
        code,
        time.monotonic() - started,
        report,
        args,
        issue,
        secrets,
    )
    if suite == "package" and args.suite == "full" and result["status"] == "passed":
        try:
            archive = Path(read_log(directory / "stdout.log").strip()).resolve()
            extracted = directory / "extension"
            with ZipFile(archive) as package:
                package.extractall(extracted)
            args.extracted = extracted
        except (OSError, ValueError, BadZipFile):
            result["status"] = "failed"
            result["anomalies"].append("candidate_extraction_failed")
    (directory / "result.json").write_text(
        json.dumps(result, indent=2), encoding="utf-8"
    )
    summary(result)
    if result["status"] != "passed":
        display_groups(result)
    return result["status"] == "passed"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    commands = parser.add_subparsers(dest="command", required=True)
    run = commands.add_parser("run")
    run.add_argument("suite", choices=[*SUITES, "full"])
    run.add_argument("--match")
    run.add_argument("--min-executed", type=int, default=1)
    run.add_argument("--max-skipped", type=int, default=0)
    run.add_argument("--timeout", type=float, default=900)
    run.add_argument("--redact-env", action="append", default=[])
    run.add_argument("--screenshots", action="store_true")
    run.add_argument("--candidate", type=Path)
    run.add_argument("--commit")
    for name in ("summary", "groups", "group", "test", "evidence"):
        view = commands.add_parser(name)
        view.add_argument("run")
        if name == "group":
            view.add_argument("number", type=int)
        if name in {"group", "groups"}:
            view.add_argument("--offset", type=int, default=0)
        if name == "test":
            view.add_argument("identity")
            view.add_argument("--redact-env", action="append", default=[])
            view.add_argument("--start", type=int, default=1)
        if name == "evidence":
            view.add_argument("stream", choices=["stdout", "stderr"])
            view.add_argument("--start", type=int, required=True)
            view.add_argument("--lines", type=int, default=10)
            view.add_argument("--redact-env", action="append", default=[])
    args = parser.parse_args()
    if args.command == "run":
        args.extracted = None
        if (
            args.min_executed < 1
            or args.max_skipped < 0
            or not 0 < args.timeout <= 86400
        ):
            parser.error(
                "Require a positive execution minimum and timeout and a nonnegative skip limit."
            )
        if args.match is not None and (
            not args.match.strip() or args.suite not in TEST_SUITES
        ):
            parser.error("--match requires a single test suite.")
        if args.suite == "package" and not args.candidate:
            parser.error("package requires --candidate.")
        if args.candidate and args.suite not in {"package", "full"}:
            parser.error("--candidate requires package or full.")
        if args.commit and not args.candidate:
            parser.error("--commit requires --candidate.")
        suites = (
            [args.suite]
            if args.suite != "full"
            else ["unit", "build", "lint", "format", "python", "browser"]
        )
        if args.suite in {"full", "browser"} and os.environ.get("POM_EXTENSION_DIR"):
            if not (Path(os.environ["POM_EXTENSION_DIR"]) / "manifest.json").is_file():
                parser.error("POM_EXTENSION_DIR must point to an extracted extension.")
        if args.suite == "full" and args.candidate:
            suites.insert(-1, "package")
        outcomes = {}
        for suite in suites:
            browser_dependency_failed = (
                outcomes.get("package") is False
                or outcomes.get("build") is False
                and not (args.extracted or os.environ.get("POM_EXTENSION_DIR"))
            )
            if suite == "browser" and browser_dependency_failed:
                print("browser blocked: extension build or package verification failed")
                outcomes[suite] = False
                continue
            outcomes[suite] = execute(suite, args)
        return int(not all(outcomes.values()))
    if not re.fullmatch(r"[a-f0-9]{32}", args.run):
        parser.error("Invalid run ID.")
    directory = EVIDENCE / args.run
    try:
        result = json.loads((directory / "result.json").read_bytes())
    except (ValueError, OSError):
        parser.error("Run result is missing or invalid.")
    if args.command == "summary":
        summary(result)
    elif args.command == "groups":
        if args.offset < 0:
            parser.error("Offset must be nonnegative.")
        display_groups(result, args.offset)
    elif args.command == "group":
        groups = result["groups"]
        if not 1 <= args.number <= len(groups) or args.offset < 0:
            parser.error("Invalid group or offset.")
        group = groups[args.number - 1]
        print(bounded(group["message"], 1800))
        page = group["tests"][args.offset : args.offset + 10]
        for test in page:
            print(bounded(test, 200))
        remaining = len(group["tests"]) - args.offset - len(page)
        if remaining > 0:
            print(
                f"[truncated] {remaining} tests. Use --offset {args.offset + len(page)}."
            )
    elif args.command == "test":
        if args.start < 1:
            parser.error("Choose a positive start line.")
        matches = [
            group for group in result["groups"] if args.identity in group["tests"]
        ]
        if not matches:
            parser.error("Test identity not found in failures or skips.")
        group = matches[0]
        print(bounded(f"{group['kind']}: {group['message']} {group['location']}", 420))
        if len(matches) > 1:
            print(
                f"[truncated] {len(matches) - 1} additional matches. Inspect groups or retained evidence."
            )
        if result["suite"] in TEST_SUITES:
            secrets = secret_values(os.environ, args.redact_env)
            try:
                _, records, _ = (
                    read_pytest(
                        directory / "pytest.xml", read_log(directory / "stdout.log")
                    )
                    if result["suite"] == "python"
                    else read_vitest(directory / "vitest.json", True, result["suite"])
                )
            except (
                ValueError,
                TypeError,
                KeyError,
                AttributeError,
                OSError,
                ET.ParseError,
            ):
                records = []
            record = next(
                (
                    item
                    for item in records
                    if clean(item["test"], secrets) == args.identity
                ),
                None,
            )
            if record and record["detail"]:
                lines = clean(record["detail"], secrets).splitlines()
                selected = lines[args.start - 1 : args.start + 9]
                print(bounded("\n".join(selected), 2000))
                if len(lines) >= args.start + len(selected):
                    print(
                        f"[truncated] Use --start {args.start + len(selected)} for later lines."
                    )
            else:
                print("Detailed report record unavailable. Inspect retained evidence.")
    elif args.command == "evidence":
        if args.start < 1 or not 1 <= args.lines <= 30:
            parser.error("Choose a positive start and 1–30 lines.")
        secrets = secret_values(os.environ, args.redact_env)
        lines = clean(read_log(directory / f"{args.stream}.log"), secrets).splitlines()
        print(
            bounded(
                "\n".join(lines[args.start - 1 : args.start - 1 + args.lines]), 2400
            )
        )
        beyond = max(0, len(lines) - args.start + 1 - args.lines)
        if beyond:
            print(f"[truncated] {beyond} later lines. Adjust --start.")
    if args.command != "summary":
        print("Evidence: " + result["evidence"])
    return 0


if __name__ == "__main__":
    sys.exit(main())
