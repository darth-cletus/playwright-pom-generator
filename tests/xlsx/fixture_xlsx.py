from datetime import date, time
from io import BytesIO
from zipfile import ZIP_DEFLATED, ZipFile

from openpyxl import Workbook


def workbook(*, duplicate=False, sparse=False):
    book = Workbook()
    plans = book.active
    plans.title = "Plans"
    plans.append(["Plan", "Region", "Premium", "Rate"])
    plans.append(["001", "WA", 1234.5, 0.125])
    plans.append(["001", "CA" if not duplicate else "WA", 99.25, 0.1])
    plans["D2"].number_format = "0.0%"
    if sparse:
        plans["A1001"] = "out of bounds"
    metadata = book.create_sheet("Metadata")
    metadata.append([date(2026, 12, 1), time(12, 30), True, "=Plans!C2", "#DIV/0!"])
    output = BytesIO()
    book.save(output)
    return output.getvalue()


def replace_part(body, name, transform):
    output = BytesIO()
    with ZipFile(BytesIO(body)) as old, ZipFile(output, "w", ZIP_DEFLATED) as new:
        for item in old.namelist():
            value = old.read(item)
            new.writestr(item, transform(value) if item == name else value)
    return output.getvalue()
