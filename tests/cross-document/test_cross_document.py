import copy
import json
import subprocess
import sys
from pathlib import Path

import pytest

from fixture_cross_document import ROWS, pdf, xlsx

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from core.cross_document import reconcile, validate_cross_documents  # noqa: E402


@pytest.fixture
def plan():
    return json.loads(Path(__file__).with_name("plan.json").read_text(encoding="utf-8"))


@pytest.fixture
def paths(tmp_path):
    result = {
        "summary": tmp_path / "selected.pdf",
        "workbook": tmp_path / "selected.xlsx",
    }
    result["summary"].write_bytes(pdf())
    result["workbook"].write_bytes(xlsx())
    return result


def test_real_documents_match_despite_reordering_and_tolerance_boundary(plan, paths):
    result = validate_cross_documents(plan, paths)
    assert result["status"] == "passed", result
    assert result["assertions"][0]["counts"] == dict(
        left=3, right=3, matched=3, missing=0, additional=0, duplicates=0, mismatched=0
    )


@pytest.mark.parametrize(
    ("rows", "status", "code"),
    [
        ([ROWS[0], ("plan-001", 425.02, 1500), ROWS[2]], "failed", "field_mismatch"),
        ([ROWS[0], ("plan-001", 425, 1501), ROWS[2]], "failed", "field_mismatch"),
        (ROWS[:-1], "failed", "missing_record"),
        ([*ROWS, ("plan-004", 200, 2000)], "failed", "additional_record"),
        ([*ROWS, ("PLAN-001", 425, 1500)], "failed", "duplicate_key"),
        ([*ROWS, ("plan-001", 425, 1500)], "failed", "duplicate_key"),
        ([*ROWS, (None, 425, 1500)], "failed", "invalid_key"),
        (
            [ROWS[0], ("plan-001", "EUR 425", 1500), ROWS[2]],
            "extraction_error",
            "normalize",
        ),
        ([], "failed", "empty_collection"),
    ],
)
def test_workbook_differences_are_redacted(plan, paths, rows, status, code):
    paths["workbook"].write_bytes(xlsx(rows))
    result = validate_cross_documents(plan, paths)
    assert result["status"] == status, result
    if status == "failed":
        assert code in result["assertions"][0]["failureCodes"]
        if code == "field_mismatch":
            assert result["assertions"][0]["differences"][0]["left"]["location"] == [
                1,
                3,
            ]
            assert result["assertions"][0]["differences"][0]["right"]["location"] == [
                "Plans",
                [3, 2 if rows[1][1] == 425.02 else 3],
            ]
    else:
        assert result["errors"][0]["code"] == code
    assert "plan-001" not in json.dumps(result)
    assert "425.02" not in json.dumps(result)


@pytest.mark.parametrize("content", [b"invalid file", None, pdf("12/01/2026")])
def test_invalid_or_missing_artifacts_fail(plan, paths, content):
    if content is None:
        paths["summary"].unlink()
    else:
        paths["summary"].write_bytes(content)
    assert validate_cross_documents(plan, paths)["status"] == "extraction_error"


def test_local_cli_uses_same_results_and_explicit_path_bindings(plan, paths):
    command = [
        sys.executable,
        "-m",
        "core.cross_document",
        str(Path(__file__).with_name("plan.json")),
    ]
    result = subprocess.run(
        [*command, *(f"{key}={path}" for key, path in paths.items())],
        capture_output=True,
        cwd=ROOT / "src",
        check=True,
        timeout=20,
    )
    assert json.loads(result.stdout) == validate_cross_documents(plan, paths)
    assert (
        validate_cross_documents(plan, {"summary": paths["summary"]})["status"]
        == "configuration_error"
    )
    plan["artifacts"][0]["maxBytes"] = 1
    assert validate_cross_documents(plan, paths)["errors"] == [
        {"artifact": "summary", "code": "file"}
    ]


def test_rejects_symlink_bindings(plan, paths, tmp_path):
    link = tmp_path / "symlink.pdf"
    try:
        link.symlink_to(paths["summary"])
    except OSError:
        pytest.skip("Symlink creation is unavailable.")
    assert validate_cross_documents(plan, {**paths, "summary": link})["errors"] == [
        {"artifact": "summary", "code": "file"}
    ]


def test_composite_keys_do_not_join_components_and_containment_is_directional(plan):
    assertion = copy.deepcopy(plan["assertions"][0])
    assertion.pop("expectedCount")
    assertion["keys"].append({"left": "tier", "right": "type"})
    assertion["fields"] = assertion["fields"][:1]

    def row(key, tier, field, amount, key_name, tier_name):
        return {
            key_name: [key, "string", [1]],
            tier_name: [tier, "string", [1]],
            field: [amount, "decimal", [1]],
        }

    left = [
        row("ab", "c", "premium", "100", "plan", "tier"),
        row("a", "bc", "premium", "200", "plan", "tier"),
    ]
    right = [
        row("A", "bc", "cost", "200", "identifier", "type"),
        row("AB", "c", "cost", "100", "identifier", "type"),
        row("add", "x", "cost", "100", "identifier", "type"),
    ]
    documents = {
        "summary": {"tables": {"plans": left}},
        "workbook": {"tables": {"rates": right}},
    }
    assert (
        reconcile({**assertion, "mode": "leftContained"}, documents)["status"]
        == "passed"
    )
    result = reconcile({**assertion, "mode": "rightContained"}, documents)
    assert result["status"] == "failed" and result["counts"]["matched"] == 2
    assert result["counts"]["additional"] == 1


def test_diagnostics_are_bounded_and_deterministic(plan):
    assertion = {**plan["assertions"][0], "mode": "leftContained", "expectedCount": 1}
    cell = ["9", "currency", [1]]
    left = [{"plan": ["a", "string", [1]], "premium": cell, "deductible": cell}]
    right = [
        {"identifier": [str(i), "string", ["Plans", [i + 2, 1]]]} for i in range(60)
    ]
    documents = {
        "summary": {"tables": {"plans": left}},
        "workbook": {"tables": {"rates": right}},
    }
    result = reconcile(assertion, documents)
    right.reverse()
    assert result == reconcile(assertion, documents)
    assert len(result["differences"]) == 40 and result["omittedDifferences"] == 22
    assert result["failureCodes"] == {"missing_record": 1, "record_count": 1}


@pytest.mark.parametrize(
    ("operator", "status"),
    [
        ("equals", "failed"),
        ("notEquals", "passed"),
        ("greaterThan", "failed"),
        ("atLeast", "failed"),
        ("lessThan", "passed"),
        ("atMost", "passed"),
    ],
)
def test_ordered_decimal_operators(operator, status, plan):
    assertion = {
        **plan["assertions"][1],
        "fields": [{"left": "premium", "right": "cost", "operator": operator}],
    }
    data = {
        "summary": {"fields": {"premium": ["0", "currency", [1]]}},
        "workbook": {
            "fields": {"cost": ["0.000000000001", "decimal", ["Plans", [2, 1]]]}
        },
    }
    assert reconcile(assertion, data)["status"] == status


def test_configuration_cannot_bind_a_path_or_supply_an_executable_operator(plan, paths):
    plan["artifacts"][0]["path"] = str(paths["summary"])
    assert validate_cross_documents(plan, paths)["status"] == "configuration_error"
    del plan["artifacts"][0]["path"]
    plan["assertions"][0]["fields"][0]["operator"] = "__import__('os')"
    assert validate_cross_documents(plan, paths)["status"] == "configuration_error"


def test_real_composite_keys_allow_repeated_plan_ids_in_both_formats(plan, paths):
    from fixture_cross_document import fixture_pdf

    paths["summary"].write_bytes(
        fixture_pdf(
            (
                "Effective Date: 2026-12-01",
                "Plan ID | Monthly Premium | Individual Deductible",
                "PLAN-001 | $425 | $1,500",
                "PLAN-001 | $510.25 | $2,000",
                "PLAN-003 | $600 | $2,500",
            )
        )
    )
    paths["workbook"].write_bytes(xlsx([ROWS[0], ROWS[1], ("plan-001", 510.25, 2000)]))
    plan["assertions"][0]["keys"].append({"left": "deductible", "right": "deductible"})
    result = validate_cross_documents(plan, paths)
    assert result["status"] == "passed"
    assert result["assertions"][0]["counts"]["matched"] == 3
