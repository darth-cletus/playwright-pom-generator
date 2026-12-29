"""Bounded spreadsheet validation for generated pytest projects."""

import argparse
import io
import json
import os
import re
import sys
from datetime import date, datetime, time
from decimal import Decimal
from pathlib import Path, PurePosixPath
from zipfile import ZipFile

if __package__:
    from . import document_validation as shared
else:
    # The isolated interpreter excludes the script directory from its import path.
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import document_validation as shared


class XlsxValidationError(shared.DocumentValidationError):
    max_reference_index = 1000

    def __str__(self):
        descriptions = {
            "file": "XLSX file is missing, invalid or exceeds the byte limit",
            "container": "XLSX archive is unsafe or unsupported",
            "encrypted": "Encrypted or legacy workbook is unsupported",
            "xml": "XLSX XML is invalid or contains prohibited declarations",
            "external": "XLSX contains an external relationship",
            "dependency": "Install the generated XLSX parser requirements",
            "parse": "Workbook could not be parsed",
            "profile": "XLSX extraction profile is invalid",
            "bounds": "XLSX worksheet, coordinate or table exceeds limits",
            "sheet": "Required worksheet is missing",
            "table": "Workbook table has missing or duplicate headers",
            "duplicate": "Workbook table has duplicate record keys",
            "missing": "Required workbook cell or record is blank or missing",
            "formula": "Formula is disallowed by the selected policy",
            "cache": "Formula has no usable cached value",
            "cell_error": "Workbook contains an Excel error cell",
            "normalize": "Workbook value could not be converted to its declared type",
            "expected": "Expected workbook value is missing or invalid",
            "assertion": "XLSX validation expectation failed",
            "timeout": "XLSX validation exceeded its processing timeout",
        }
        return (
            descriptions.get(self.code, descriptions["parse"])
            + (f" ({self.subject})" if self.subject else "")
            + (f" at row {self.page}" if self.page else "")
            + "."
        )


MAX_ROWS = 1000
MAX_COLUMNS = 64
MAX_CELLS = 80_000
MAX_SHEETS = 16


def inspect_container(body):
    from defusedxml.ElementTree import iterparse
    from defusedxml.common import DefusedXmlException
    from xml.etree.ElementTree import ParseError
    from openpyxl.utils.cell import range_boundaries

    if body.startswith(b"\xd0\xcf\x11\xe0"):
        raise XlsxValidationError("encrypted")
    if not body.startswith(b"PK\x03\x04"):
        raise XlsxValidationError("container")
    count = 0
    total = 0
    seen = set()
    with ZipFile(io.BytesIO(body)) as archive:
        members = archive.infolist()
        if len(members) > 200:
            raise XlsxValidationError("container")
        for item in members:
            name = item.filename
            path = PurePosixPath(name)
            folded = name.casefold()
            total += item.file_size
            if (
                path.is_absolute()
                or path.as_posix() != name
                or ".." in path.parts
                or "\\" in name
                or ":" in name
                or folded in seen
                or item.flag_bits & 1
                or (item.external_attr >> 16) & 0o170000 not in (0, 0o100000)
                or item.file_size > 12 * 1024 * 1024
                or total > 40 * 1024 * 1024
                or item.file_size > 150 * max(item.compress_size, 1)
                or any(
                    part in folded
                    for part in (
                        "vbaproject",
                        "externallinks/",
                        "connections.xml",
                        "embeddings/",
                        "activex/",
                    )
                )
            ):
                raise XlsxValidationError("container")
            seen.add(folded)
            if not folded.endswith((".xml", ".rels")):
                continue
            worksheet = (
                name.startswith("xl/worksheets/")
                and "/" not in name[len("xl/worksheets/") :]
            )
            try:
                with archive.open(item) as source:
                    depth = 0
                    for event, node in iterparse(
                        source, events=("start", "end"), forbid_dtd=True
                    ):
                        if event == "end":
                            depth -= 1
                            node.clear()
                            continue
                        depth += 1
                        if depth > 64:
                            raise XlsxValidationError("xml")
                        if node.get("TargetMode", "").casefold() == "external":
                            raise XlsxValidationError("external")
                        tag = node.tag.rsplit("}", 1)[-1]
                        if tag == "Override" and any(
                            token in node.get("ContentType", "").casefold()
                            for token in ("macroenabled", "binary.macro", "vba")
                        ):
                            raise XlsxValidationError("container")
                        if (
                            worksheet
                            and tag == "row"
                            and int(node.get("r", "1")) > MAX_ROWS
                        ):
                            raise XlsxValidationError("bounds")
                        if worksheet and tag in ("dimension", "c"):
                            reference = (
                                node.get("ref") if tag == "dimension" else node.get("r")
                            )
                            if reference:
                                bounds = range_boundaries(reference)
                                if (
                                    any(value is None for value in bounds)
                                    or bounds[2] > MAX_COLUMNS
                                    or bounds[3] > MAX_ROWS
                                ):
                                    raise XlsxValidationError("bounds")
                            if tag == "c":
                                count += 1
                                if count > MAX_CELLS:
                                    raise XlsxValidationError("bounds")
            except (DefusedXmlException, ParseError):
                raise XlsxValidationError("xml") from None
        if not {"[content_types].xml", "xl/workbook.xml"} <= seen:
            raise XlsxValidationError("container")


def typed(raw, kind, code, subject, native=False):
    try:
        if raw is None:
            raise ValueError()
        if isinstance(raw, bool):
            if kind == "boolean":
                return raw
            raise ValueError()
        if kind in ("datetime", "time"):
            value = (
                raw
                if isinstance(raw, (datetime, time))
                else (
                    datetime.fromisoformat(raw)
                    if kind == "datetime"
                    else time.fromisoformat(raw)
                )
            )
            if value.tzinfo is not None or (kind == "datetime") != isinstance(
                value, datetime
            ):
                raise ValueError()
            return value
        if isinstance(raw, date):
            if kind != "date":
                raise ValueError()
            return raw.date() if isinstance(raw, datetime) else raw
        if (
            native
            and isinstance(raw, (int, float))
            and kind in {"integer", "decimal", "currency", "percentage"}
        ):
            number = Decimal(str(raw))
            if not number.is_finite() or abs(number) >= Decimal("1e18"):
                raise ValueError()
            if kind == "integer":
                if number != number.to_integral_value():
                    raise ValueError()
                return int(number)
            return number * 100 if kind == "percentage" else number
        return shared.normalize(str(raw), kind)
    except (TypeError, ValueError, KeyError, ArithmeticError):
        raise XlsxValidationError(code, subject) from None


def check_document(body, profile, values, extract=False):
    os.environ["OPENPYXL_LXML"] = "False"
    os.environ["OPENPYXL_DEFUSEDXML"] = "True"
    try:
        import defusedxml  # noqa: F401
        from openpyxl import load_workbook
        from openpyxl.utils.cell import range_boundaries
    except ImportError:
        raise XlsxValidationError("dependency") from None
    inspect_container(body)
    workbook = load_workbook(
        io.BytesIO(body), read_only=True, data_only=False, keep_links=False
    )
    cached = None
    try:
        needed = set(profile["worksheets"]) | {
            item["sheet"] for item in [*profile["fields"], *profile["tables"]]
        }
        if len(workbook.sheetnames) > MAX_SHEETS:
            raise XlsxValidationError("bounds")
        if not needed <= set(workbook.sheetnames):
            raise XlsxValidationError("sheet")
        if profile["formulas"] == "cached":
            cached = load_workbook(
                io.BytesIO(body), read_only=True, data_only=True, keep_links=False
            )

        def bounds(reference):
            result = range_boundaries(reference)
            if any(value is None for value in result) or not (
                1 <= result[0] <= result[2] <= MAX_COLUMNS
                and 1 <= result[1] <= result[3] <= MAX_ROWS
            ):
                raise XlsxValidationError("bounds")
            return result

        limits = {}
        for rule in [*profile["fields"], *profile["tables"]]:
            _, _, col, row = bounds(rule["cell"] if "cell" in rule else rule["range"])
            previous = limits.get(rule["sheet"], (0, 0))
            limits[rule["sheet"]] = (max(previous[0], col), max(previous[1], row))

        def read_cells(source):
            return {
                name: {
                    (r, c): cell
                    for r, cells in enumerate(
                        source[name].iter_rows(
                            min_row=1, min_col=1, max_row=row, max_col=col
                        ),
                        1,
                    )
                    for c, cell in enumerate(cells, 1)
                    if cell.value is not None
                }
                for name, (col, row) in limits.items()
            }

        sheets = read_cells(workbook)
        caches = read_cells(cached) if cached else {}

        def cell_value(name, row, col, subject):
            cell = sheets[name].get((row, col))
            if not cell:
                return None
            if cell.data_type == "e":
                raise XlsxValidationError("cell_error", subject)
            if cell.data_type != "f":
                return cell.value
            if profile["formulas"] == "text":
                return cell.value
            if profile["formulas"] != "cached":
                raise XlsxValidationError("formula", subject)
            cached_cell = caches[name].get((row, col))
            if cached_cell is None:
                raise XlsxValidationError("cache", subject)
            if cached_cell.data_type == "e":
                raise XlsxValidationError("cell_error", subject)
            return cached_cell.value

        fields = {}
        for rule in profile["fields"]:
            subject = rule["id"]
            col, row, _, _ = bounds(rule["cell"])
            raw = cell_value(rule["sheet"], row, col, subject)
            if raw is None or raw == "":
                if rule["required"]:
                    raise XlsxValidationError("missing", subject)
                continue
            fields[subject] = (
                typed(raw, rule["type"], "normalize", subject, native=True),
                rule["type"],
                rule["sheet"],
                (row, col),
            )
        tables = {}
        for rule in profile["tables"]:
            subject, name = rule["id"], rule["sheet"]
            left, top, right, bottom = bounds(rule["range"])
            if bottom - top > 500:
                raise XlsxValidationError("bounds", subject)
            headers = {}
            for col in range(left, right + 1):
                raw = cell_value(name, top, col, subject)
                if isinstance(raw, str) and raw.strip():
                    key = shared.text_value(raw)
                    if key in headers:
                        raise XlsxValidationError("table", subject)
                    headers[key] = col
            if any(
                shared.text_value(column["header"]) not in headers
                for column in rule["columns"]
            ):
                raise XlsxValidationError("table", subject)
            mapped = [
                (column, headers[shared.text_value(column["header"])])
                for column in rule["columns"]
            ]
            records = {}
            for row in range(top + 1, bottom + 1):
                cells = [
                    (column, col, cell_value(name, row, col, subject))
                    for column, col in mapped
                ]
                if all(value is None or value == "" for _, _, value in cells):
                    continue
                record = {
                    column["id"]: (
                        typed(value, column["type"], "normalize", subject, native=True),
                        column["type"],
                        name,
                        (row, col),
                    )
                    for column, col, value in cells
                    if value is not None and value != ""
                }
                if extract:
                    records[row] = record
                    continue
                if any(key not in record for key in rule["key"]):
                    raise XlsxValidationError("missing", subject)
                identity = tuple(record[key][0] for key in rule["key"])
                if identity in records:
                    raise XlsxValidationError("duplicate", subject)
                records[identity] = record
            if "rowCount" in rule and len(records) != rule["rowCount"]:
                raise XlsxValidationError("assertion", subject)
            tables[subject] = (rule, records)
        evaluate_checks(profile["checks"], values, fields, tables)
        if extract:
            return shared.exchange(
                fields, {name: rows.values() for name, (_, rows) in tables.items()}
            )
        return {
            "schemaVersion": 1,
            "status": "passed",
            "worksheetCount": len(workbook.sheetnames),
            "fieldCount": len(fields),
            "recordCount": sum(len(records) for _, records in tables.values()),
        }
    finally:
        workbook.close()
        if cached:
            cached.close()


def evaluate_checks(checks, values, fields, tables):
    for check in checks:
        target, operator = check["target"], check["operator"]
        if "field" in target:
            subject = target["field"]
            cell = fields.get(subject)
        else:
            subject = target["table"]
            definition, records = tables[subject]
            types = {column["id"]: column["type"] for column in definition["columns"]}
            key = tuple(
                typed(values.get(variable), types[column], "expected", subject)
                for column, variable in zip(definition["key"], target["keyVariables"])
            )
            cell = records.get(key, {}).get(target["column"])
        if cell is None:
            raise XlsxValidationError("missing", subject)
        if operator == "present":
            continue
        actual, kind, _, (row, _) = cell
        expected = typed(values.get(check["variable"]), kind, "expected", subject)
        try:
            matched = shared.matches(actual, expected, operator, check.get("tolerance"))
        except ValueError:
            raise XlsxValidationError("profile", subject) from None
        if not matched:
            raise XlsxValidationError("assertion", subject, row)


def validate_xlsx(path, profile, values, *, extract=False):
    return shared.validate_document(
        path, profile, values, Path(__file__), XlsxValidationError, extract=extract
    )


def main():
    if sys.argv[1:] == ["--worker"]:
        shared.worker(check_document, XlsxValidationError)
        return
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("xlsx", type=Path)
    parser.add_argument("profile", type=Path)
    args = parser.parse_args()
    try:
        with args.profile.open("rb") as source:
            body = source.read(shared.MAX_PLAN_BYTES + 1)
        if len(body) > shared.MAX_PLAN_BYTES:
            raise ValueError()
        profile = json.loads(body)
        names = {
            name
            for check in profile["checks"]
            for name in [
                check.get("variable"),
                *check["target"].get("keyVariables", []),
            ]
            if name
        }
        if any(not re.fullmatch(r"[A-Z][A-Z0-9_]{0,63}", name) for name in names):
            raise ValueError()
        values = {name: os.environ[name] for name in names if name in os.environ}
    except (OSError, TypeError, KeyError, ValueError, AttributeError, RecursionError):
        parser.exit(
            2,
            "XLSX extraction profile is invalid. Export a schema 1 profile from the extension.\n",
        )
    try:
        print(json.dumps(validate_xlsx(args.xlsx, profile, values)))
    except XlsxValidationError as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
