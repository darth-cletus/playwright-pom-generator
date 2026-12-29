"""Synthetic insurance plan data shared by local and generated pytest tests."""

import sys
from datetime import date
from io import BytesIO
from pathlib import Path

from openpyxl import Workbook

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "pdf"))
from fixture_pdf import fixture_pdf  # noqa: E402

ROWS = [
    ("plan-003", 600, 2500),
    ("plan-001", 425.01, 1500),
    ("plan-002", 510.25, 2000),
]


def pdf(effective="2026-12-01"):
    return fixture_pdf(
        (
            f"Effective Date: {effective}",
            "Plan ID | Monthly Premium | Individual Deductible",
            "PLAN-001 | $425.00 | $1,500",
            "PLAN-002 | $510.25 | $2,000",
            "PLAN-003 | $600.00 | $2,500",
        )
    )


def xlsx(rows=ROWS):
    book = Workbook()
    sheet = book.active
    sheet.title = "Plans"
    sheet.append(("Plan Identifier", "Monthly Cost", "Deductible"))
    sheet["E1"] = date(2026, 12, 1)
    for row in rows:
        sheet.append(row)
    target = BytesIO()
    book.save(target)
    book.close()
    return target.getvalue()
