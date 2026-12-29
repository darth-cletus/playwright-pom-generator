import json
import subprocess
import sys
from io import BytesIO
from pathlib import Path
from runpy import run_path

import pytest
from pypdf import PdfWriter
from pypdf.generic import ArrayObject, DictionaryObject, NameObject, TextStringObject

from fixture_pdf import PLAN_PAGE, fixture_pdf

runtime = run_path(
    str(Path(__file__).resolve().parents[2] / "src/core/pdf_validation.py")
)
validate_pdf = runtime["validate_pdf"]
PdfValidationError = runtime["PdfValidationError"]


def rule(kind="label", match="Plan ID", value_type="string"):
    return {
        "id": "plan_id",
        "strategy": kind,
        "match": match,
        "type": value_type,
        "required": True,
    }


def profile(**options):
    return {
        "schemaVersion": 1,
        "requiredText": [],
        "fields": [],
        "tables": [],
        "checks": [],
        **options,
    }


def test_extracts_typed_fields_and_repeated_page_table(tmp_path):
    file = tmp_path / "statement.pdf"
    file.write_bytes(fixture_pdf(PLAN_PAGE, ("Plan | Premium", "PLAN-002 | $99.00")))
    result = validate_pdf(
        file,
        profile(
            pageCount=2,
            pages=[1, 2],
            requiredText=["Recommended Plans"],
            fields=[
                rule(),
                {
                    "id": "tier",
                    "strategy": "regex",
                    "match": "^Tier: (.+)$",
                    "type": "string",
                    "required": True,
                },
                {
                    "id": "effective",
                    "strategy": "label",
                    "match": "Effective Date",
                    "type": "date",
                    "required": True,
                },
            ],
            tables=[
                {
                    "id": "plans",
                    "key": "plan",
                    "columns": [
                        {"id": "plan", "header": "Plan", "type": "string"},
                        {"id": "premium", "header": "Premium", "type": "currency"},
                    ],
                }
            ],
            checks=[
                {
                    "target": {"field": "plan_id"},
                    "operator": "equals",
                    "variable": "PLAN",
                },
                {
                    "target": {"field": "tier"},
                    "operator": "contains",
                    "variable": "TIER",
                },
                {
                    "target": {"field": "effective"},
                    "operator": "atLeast",
                    "variable": "DATE",
                },
                {
                    "target": {
                        "table": "plans",
                        "column": "premium",
                        "keyVariable": "TABLE_KEY",
                    },
                    "operator": "equals",
                    "variable": "PREMIUM",
                    "tolerance": "0.02",
                },
            ],
        ),
        {
            "PLAN": "PLAN-001",
            "TIER": "bronze",
            "DATE": "2026-11-30",
            "TABLE_KEY": "PLAN-002",
            "PREMIUM": "99.01",
        },
    )
    assert result == {
        "schemaVersion": 1,
        "status": "passed",
        "pageCount": 2,
        "fieldCount": 3,
        "recordCount": 2,
    }
    assert "PLAN-001" not in str(result)


@pytest.mark.parametrize(
    ("fixture", "code"),
    [
        (lambda: b"not a PDF", "format"),
        (lambda: b"%PDF-1.7\nmalformed", "parse"),
        (lambda: fixture_pdf(PLAN_PAGE, password="private-password"), "encrypted"),
        (lambda: fixture_pdf(()), "no_text"),
        (lambda: fixture_pdf(("Title",)), "missing"),
        (lambda: fixture_pdf(("Plan ID: A", "Plan ID: B")), "ambiguous"),
        (lambda: fixture_pdf(*[PLAN_PAGE] * 51), "pages"),
    ],
)
def test_distinguishes_validation_failures(tmp_path, fixture, code):
    file = tmp_path / "statement.pdf"
    file.write_bytes(fixture())
    with pytest.raises(PdfValidationError) as failure:
        validate_pdf(file, profile(fields=[rule()]), {})
    assert failure.value.code == code
    assert "private-password" not in str(failure.value)


def test_suppresses_document_and_expected_values(tmp_path):
    file = tmp_path / "statement.pdf"
    file.write_bytes(fixture_pdf(PLAN_PAGE))
    with pytest.raises(PdfValidationError) as failure:
        validate_pdf(
            file,
            profile(
                fields=[rule()],
                checks=[
                    {
                        "target": {"field": "plan_id"},
                        "operator": "equals",
                        "variable": "PLAN",
                    }
                ],
            ),
            {"PLAN": "private-sentinel"},
        )
    assert failure.value.code == "assertion" and failure.value.page == 1
    assert "private-sentinel" not in str(failure.value)
    assert "PLAN-001" not in str(failure.value)


def test_worker_timeout_and_file_size_limits(tmp_path, monkeypatch):
    file = tmp_path / "statement.pdf"
    file.write_bytes(fixture_pdf(PLAN_PAGE))
    with file.open("ab") as stream:
        stream.truncate(runtime["MAX_FILE_BYTES"] + 1)
    with pytest.raises(PdfValidationError) as rejected:
        validate_pdf(file, profile(pageCount=1), {})
    assert rejected.value.code == "file"
    file.write_bytes(fixture_pdf(PLAN_PAGE))
    monkeypatch.setitem(validate_pdf.__globals__, "TIMEOUT", 0.001)
    with pytest.raises(PdfValidationError) as timeout:
        validate_pdf(file, profile(pageCount=1), {})
    assert timeout.value.code == "timeout"


def test_reads_anchored_and_region_values_from_selected_page(tmp_path):
    file = tmp_path / "layout.pdf"
    file.write_bytes(
        fixture_pdf(PLAN_PAGE + ("Reference:", "REFERENCE-9"), ("Plan ID: other",))
    )
    result = validate_pdf(
        file,
        profile(
            pages=[1],
            fields=[
                {**rule(match="Reference"), "nextLine": True},
                {
                    "id": "region",
                    "strategy": "region",
                    "box": [50, 630, 300, 645],
                    "page": 1,
                    "type": "string",
                    "required": True,
                },
            ],
            checks=[
                {
                    "target": {"field": "plan_id"},
                    "operator": "equals",
                    "variable": "REFERENCE",
                },
                {
                    "target": {"field": "region"},
                    "operator": "equals",
                    "variable": "REGION",
                },
            ],
        ),
        {"REFERENCE": "REFERENCE-9", "REGION": "Tier: bronze"},
    )
    assert result["fieldCount"] == 2


def test_extracts_explicit_acroform_value_without_page_text(tmp_path):
    writer = PdfWriter()
    writer.add_blank_page(width=200, height=200)
    field = DictionaryObject(
        {
            NameObject("/FT"): NameObject("/Tx"),
            NameObject("/T"): TextStringObject("plan-input"),
            NameObject("/V"): TextStringObject("FORM-100"),
        }
    )
    writer.root_object[NameObject("/AcroForm")] = DictionaryObject(
        {NameObject("/Fields"): ArrayObject([writer._add_object(field)])}
    )
    data = BytesIO()
    writer.write(data)
    file = tmp_path / "form.pdf"
    file.write_bytes(data.getvalue())
    result = validate_pdf(
        file,
        profile(
            fields=[rule("form", "plan-input")],
            checks=[
                {
                    "target": {"field": "plan_id"},
                    "operator": "equals",
                    "variable": "PLAN",
                }
            ],
        ),
        {"PLAN": "FORM-100"},
    )
    assert result["fieldCount"] == 1


def test_explicit_file_command_preserves_the_source(tmp_path):
    source = tmp_path / "statement.pdf"
    data = fixture_pdf(PLAN_PAGE)
    source.write_bytes(data)
    configuration = tmp_path / "profile.json"
    configuration.write_text(
        json.dumps(profile(pageCount=1, prohibitedText=["Draft"])), encoding="utf-8"
    )
    completed = subprocess.run(
        [sys.executable, runtime["__file__"], str(source), str(configuration)],
        capture_output=True,
        text=True,
        check=True,
        timeout=15,
    )
    assert json.loads(completed.stdout)["pageCount"] == 1
    assert "PLAN-001" not in completed.stdout
    assert source.read_bytes() == data


def test_reports_prohibited_text_and_rotated_regions(tmp_path):
    source = tmp_path / "statement.pdf"
    data = fixture_pdf(PLAN_PAGE)
    source.write_bytes(data)
    with pytest.raises(PdfValidationError) as failed:
        validate_pdf(source, profile(prohibitedText=["Recommended Plans"]), {})
    assert failed.value.code == "assertion"
    writer = PdfWriter(clone_from=BytesIO(data))
    writer.pages[0].rotate(90)
    writer.write(source)
    with pytest.raises(PdfValidationError) as rotated:
        validate_pdf(
            source,
            profile(
                fields=[
                    {
                        "id": "region",
                        "strategy": "region",
                        "page": 1,
                        "box": [50, 630, 300, 645],
                        "type": "string",
                        "required": True,
                    },
                ]
            ),
            {},
        )
    assert rotated.value.code == "rotation"
