import re
from io import BytesIO
from pathlib import Path
from runpy import run_path
from zipfile import ZIP_DEFLATED, ZipFile

import pytest

from fixture_xlsx import replace_part, workbook

runtime = run_path(
    str(Path(__file__).resolve().parents[2] / "src/core/xlsx_validation.py")
)
validate_xlsx = runtime["validate_xlsx"]
XlsxValidationError = runtime["XlsxValidationError"]


def profile(**kwargs):
    return {
        "schemaVersion": 1,
        "worksheets": ["Plans"],
        "formulas": "reject",
        "fields": [],
        "tables": [],
        "checks": [],
        **kwargs,
    }


def column(id_, header, kind="string"):
    return {"id": id_, "header": header, "type": kind}


TABLE = {
    "id": "plans",
    "sheet": "Plans",
    "range": "A1:D3",
    "key": ["plan", "region"],
    "rowCount": 2,
    "columns": [
        column("plan", "Plan"),
        column("region", "Region"),
        column("premium", "Premium", "currency"),
        column("rate", "Rate", "percentage"),
    ],
}


def field(id_, sheet, cell, kind):
    return {"id": id_, "sheet": sheet, "cell": cell, "type": kind, "required": True}


def test_extracts_composite_record_and_typed_native_cells(tmp_path):
    path = tmp_path / "plans.xlsx"
    data = workbook()
    path.write_bytes(data)
    result = validate_xlsx(
        path,
        profile(
            tables=[TABLE],
            fields=[
                field("effective", "Metadata", "A1", "date"),
                field("time_value", "Metadata", "B1", "time"),
                field("active", "Metadata", "C1", "boolean"),
            ],
            checks=[
                {
                    "target": {
                        "table": "plans",
                        "column": "premium",
                        "keyVariables": ["PLAN", "REGION"],
                    },
                    "operator": "equals",
                    "variable": "PREMIUM",
                    "tolerance": "0.01",
                },
                {
                    "target": {
                        "table": "plans",
                        "column": "rate",
                        "keyVariables": ["PLAN", "REGION"],
                    },
                    "operator": "equals",
                    "variable": "RATE",
                },
                {
                    "target": {"field": "effective"},
                    "operator": "atLeast",
                    "variable": "DATE",
                },
                {
                    "target": {"field": "time_value"},
                    "operator": "equals",
                    "variable": "TIME",
                },
                {
                    "target": {"field": "active"},
                    "operator": "equals",
                    "variable": "ACTIVE",
                },
            ],
        ),
        {
            "PLAN": "001",
            "REGION": "WA",
            "PREMIUM": "$1,234.51",
            "RATE": "12.5%",
            "DATE": "2026-01-01",
            "TIME": "12:30",
            "ACTIVE": "yes",
        },
    )
    assert result == {
        "schemaVersion": 1,
        "status": "passed",
        "worksheetCount": 2,
        "fieldCount": 3,
        "recordCount": 2,
    }
    assert path.read_bytes() == data


@pytest.mark.parametrize(
    ("policy", "code"), [("reject", "formula"), ("cached", "cache"), ("text", None)]
)
def test_never_evaluates_formula_and_classifies_missing_cache(tmp_path, policy, code):
    path = tmp_path / "plans.xlsx"
    path.write_bytes(workbook())
    config = profile(
        formulas=policy,
        fields=[field("formula", "Metadata", "D1", "string")],
        checks=[
            {
                "target": {"field": "formula"},
                "operator": "equals",
                "variable": "FORMULA",
            }
        ],
    )
    if code:
        with pytest.raises(XlsxValidationError) as failed:
            validate_xlsx(path, config, {"FORMULA": "=Plans!C2"})
        assert failed.value.code == code
    else:
        assert validate_xlsx(path, config, {"FORMULA": "=Plans!C2"})["fieldCount"] == 1


def test_reads_cached_value_without_recalculating(tmp_path):
    path = tmp_path / "plans.xlsx"
    path.write_bytes(
        replace_part(
            workbook(),
            "xl/worksheets/sheet2.xml",
            lambda xml: re.sub(
                rb"(<f>Plans!C2</f>)<v(?:\s*/>|></v>)", rb"\1<v>50.5</v>", xml
            ),
        )
    )
    result = validate_xlsx(
        path,
        profile(
            formulas="cached",
            fields=[field("formula", "Metadata", "D1", "decimal")],
            checks=[
                {
                    "target": {"field": "formula"},
                    "operator": "equals",
                    "variable": "PRESENT",
                }
            ],
        ),
        {"PRESENT": "50.5"},
    )
    assert result["fieldCount"] == 1


@pytest.mark.parametrize(
    ("body", "configuration", "code"),
    [
        (lambda: workbook(duplicate=True), profile(tables=[TABLE]), "duplicate"),
        (lambda: workbook(sparse=True), profile(), "bounds"),
        (
            lambda: workbook(),
            profile(fields=[field("invalid", "Metadata", "E1", "string")]),
            "cell_error",
        ),
        (lambda: workbook(), profile(worksheets=["Missing"]), "sheet"),
        (lambda: b"\xd0\xcf\x11\xe0legacy-or-encrypted", profile(), "encrypted"),
        (
            lambda: replace_part(
                workbook(),
                "xl/worksheets/sheet1.xml",
                lambda xml: b'<!DOCTYPE worksheet SYSTEM "https://invalid.example/"><worksheet/>'
                + xml,
            ),
            profile(),
            "xml",
        ),
        (
            lambda: replace_part(
                workbook(),
                "_rels/.rels",
                lambda xml: xml.replace(
                    b"<Relationship ", b'<Relationship TargetMode="External" ', 1
                ),
            ),
            profile(),
            "external",
        ),
    ],
)
def test_rejects_unsafe_or_invalid_workbook_inputs(tmp_path, body, configuration, code):
    path = tmp_path / "plans.xlsx"
    path.write_bytes(body())
    with pytest.raises(XlsxValidationError) as failed:
        validate_xlsx(path, configuration, {})
    assert failed.value.code == code


@pytest.mark.parametrize(
    "name,value",
    [("../unwanted.xml", b"x"), ("xl/big.xml", b"x" * 1_000_000)],
    ids=["traversal", "compression-ratio"],
)
def test_rejects_archive_traversal_and_high_compression(tmp_path, name, value):
    target = BytesIO(workbook())
    with ZipFile(target, "a", ZIP_DEFLATED) as archive:
        archive.writestr(name, value)
    path = tmp_path / "invalid.xlsx"
    path.write_bytes(target.getvalue())
    with pytest.raises(XlsxValidationError) as failure:
        validate_xlsx(path, profile(), {})
    assert failure.value.code == "container"


def test_pdf_text_and_xlsx_native_values_compare_consistently():
    engine = runtime["shared"]
    xlsx = runtime["typed"]
    for pdf, cell, kind in [
        ("$1,234.50", 1234.5, "currency"),
        ("12.5%", 0.125, "percentage"),
        ("2026-12-01", "2026-12-01", "date"),
    ]:
        assert engine.matches(
            engine.normalize(pdf, kind),
            xlsx(cell, kind, "normalize", "shared", native=True),
            "equals",
        )
