"""Synthetic selectable-text PDFs for validation tests."""

from io import BytesIO

from pypdf import PdfWriter
from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

PLAN_PAGE = (
    "Recommended Plans",
    "Plan ID: PLAN-001",
    "Monthly Premium: $1,234.50",
    "Effective Date: 2026-12-01",
    "Tier: bronze",
    "Plan | Premium",
    "PLAN-001 | $1,234.50",
)


def fixture_pdf(*pages: tuple[str, ...], password: str | None = None) -> bytes:
    writer = PdfWriter()
    for rows in pages:
        page = writer.add_blank_page(width=600, height=750)
        font = DictionaryObject(
            {
                NameObject("/Type"): NameObject("/Font"),
                NameObject("/Subtype"): NameObject("/Type1"),
                NameObject("/BaseFont"): NameObject("/Helvetica"),
            }
        )
        page[NameObject("/Resources")] = DictionaryObject(
            {NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})}
        )
        stream = DecodedStreamObject()
        lines = ["BT /F1 12 Tf 15 TL 60 700 Td"]
        for row in rows:
            escaped = row.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            lines.append(f"({escaped}) Tj T*")
        stream.set_data((" ".join(lines) + " ET").encode("ascii"))
        page[NameObject("/Contents")] = stream
    if password:
        writer.encrypt(password)
    target = BytesIO()
    writer.write(target)
    return target.getvalue()
