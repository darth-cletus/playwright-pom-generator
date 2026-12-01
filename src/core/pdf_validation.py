"""Bounded PDF validation for generated pytest projects."""

import argparse
import io
import json
import os
import re
import sys
from pathlib import Path

if __package__:
    from . import document_validation as shared
else:
    sys.path.insert(0, str(Path(__file__).resolve().parent))
    import document_validation as shared

MAX_FILE_BYTES = shared.MAX_FILE_BYTES
MAX_PLAN_BYTES = shared.MAX_PLAN_BYTES
TIMEOUT = shared.TIMEOUT
MAX_PAGES = 50
MAX_TEXT = 450_000
MAX_PAGE_TEXT = 40_000
MAX_ROWS = 250


class PdfValidationError(shared.DocumentValidationError):
    """A diagnostic that is safe to display without document data."""

    def __str__(self) -> str:
        descriptions = {
            "file": "PDF file is missing, invalid or exceeds the byte limit",
            "format": "File is not a supported PDF",
            "encrypted": "Encrypted PDFs are unsupported",
            "parse": "PDF could not be parsed",
            "pages": "PDF exceeds the page limit or the selected page does not exist",
            "text_limit": "PDF exceeds the text extraction limit",
            "no_text": "Selected PDF pages have no extractable text (image-only or empty)",
            "rotation": "PDF regions require an unrotated page",
            "profile": "PDF extraction profile is invalid",
            "missing": "Required PDF field or record was not found",
            "ambiguous": "PDF field or record matched more than once",
            "table": "PDF table header or row is missing or incomplete",
            "normalize": "PDF value could not be converted to its declared type",
            "expected": "Expected PDF value is missing or invalid",
            "assertion": "PDF validation expectation failed",
            "timeout": "PDF validation exceeded its processing timeout",
            "dependency": "Install the generated PDF parser requirement",
        }
        return (
            descriptions.get(self.code, descriptions["parse"])
            + (f" ({self.subject})" if self.subject else "")
            + (f" on page {self.page}" if self.page else "")
            + "."
        )


def typed(raw: str, kind: str, code: str, subject: str, page: int | None = None):
    try:
        return shared.normalize(raw, kind)
    except (ValueError, KeyError):
        raise PdfValidationError(code, subject, page) from None


def label_values(text, match, next_line):
    lines = text.splitlines()
    for index, line in enumerate(lines):
        label, marker, value = line.partition(":")
        if shared.text_value(label) != shared.text_value(match.rstrip(":")):
            continue
        if next_line and not value.strip() and index + 1 < len(lines):
            yield lines[index + 1]
        elif not next_line and marker:
            yield value


def pdf_fields(extracted, document, rules, regions):
    fields = {}
    form = (
        document.get_fields() or {}
        if any(rule["strategy"] == "form" for rule in rules)
        else {}
    )
    for rule in rules:
        key = rule["id"]
        match = rule.get("match")
        hits = []
        if rule["strategy"] == "form":
            raw = form.get(match, {}).get("/V")
            if isinstance(raw, str) and raw.strip():
                hits.append((raw, None))
        elif rule["strategy"] == "region":
            raw = " ".join(regions[key]).strip()
            if raw:
                hits.append((raw, rule["page"]))
        else:
            regex = None
            if rule["strategy"] == "regex":
                try:
                    regex = re.compile(match, re.MULTILINE)
                except re.error:
                    raise PdfValidationError("profile", key) from None
                if regex.groups != 1:
                    raise PdfValidationError("profile", key)
            for page, text in extracted:
                if rule.get("page") not in (None, page):
                    continue
                values = (
                    (item.group(1) for item in regex.finditer(text))
                    if regex
                    else label_values(text, match, rule.get("nextLine", False))
                )
                for value in values:
                    if value and value.strip():
                        if hits:
                            raise PdfValidationError("ambiguous", key, page)
                        hits.append((value, page))
        if not hits:
            if rule["required"]:
                raise PdfValidationError("missing", key, rule.get("page"))
            continue
        raw, page = hits[0]
        fields[key] = (
            typed(raw, rule["type"], "normalize", key, page),
            rule["type"],
            page,
        )
    return fields


def extract_page(page, number, rules, regions):
    if not rules:
        return page.extract_text()
    if page.rotation:
        raise PdfValidationError("rotation", page=number)

    def visit(text, current, matrix, _font, _size):
        if not text.strip():
            return
        x = matrix[4] * current[0] + matrix[5] * current[2] + current[4]
        y = matrix[4] * current[1] + matrix[5] * current[3] + current[5]
        for rule in rules:
            left, bottom, right, top = rule["box"]
            if left <= x <= right and bottom <= y <= top:
                regions[rule["id"]].append(text)

    return page.extract_text(visitor_text=visit)


def pdf_tables(extracted, rules, *, extract=False):
    tables = {}
    for table in rules:
        key = table["id"]
        columns = table["columns"]
        expected = [shared.text_value(column["header"]) for column in columns]
        records = {}
        found_header = False
        for page, text in extracted:
            in_table = False
            for line_number, line in enumerate(text.splitlines(), 1):
                if "|" not in line:
                    in_table = False
                    continue
                cells = [shared.text_value(cell) for cell in line.split("|")]
                if cells == expected:
                    found_header = True
                    in_table = True
                    continue
                if not in_table:
                    continue
                if len(cells) != len(columns) or len(records) >= MAX_ROWS:
                    raise PdfValidationError("table", key, page)
                record = {
                    column["id"]: (
                        typed(cell, column["type"], "normalize", key, page),
                        column["type"],
                        page,
                        *((line_number,) if extract else ()),
                    )
                    for column, cell in zip(columns, cells)
                    if not extract or cell
                }
                identity = len(records) if extract else record[table["key"]][0]
                if identity in records:
                    raise PdfValidationError("ambiguous", key, page)
                records[identity] = record
        if not records and not (extract and found_header):
            raise PdfValidationError("table", key)
        if "rowCount" in table and table["rowCount"] != len(records):
            raise PdfValidationError("assertion", key)
        tables[key] = records
    return tables


def check_results(profile, values, fields, tables):
    for check in profile["checks"]:
        target, operator = check["target"], check["operator"]
        if "field" in target:
            subject = target["field"]
            record = fields.get(subject)
        else:
            subject = target["table"]
            records = tables[subject]
            definition = next(
                item for item in profile["tables"] if item["id"] == subject
            )
            key = next(
                column
                for column in definition["columns"]
                if column["id"] == definition["key"]
            )
            identity = typed(
                values.get(target["keyVariable"], ""), key["type"], "expected", subject
            )
            record = records.get(identity, {}).get(target["column"])
        if record is None:
            raise PdfValidationError("missing", subject)
        if operator == "present":
            continue
        actual, kind, page = record
        expected = typed(
            values.get(check["variable"], ""), kind, "expected", subject, page
        )
        if operator == "matches":
            try:
                matched = re.search(values[check["variable"]], actual) is not None
            except re.error:
                raise PdfValidationError("expected", subject, page) from None
        else:
            try:
                matched = shared.matches(
                    actual, expected, operator, check.get("tolerance")
                )
            except ValueError:
                raise PdfValidationError("profile", subject) from None
        if not matched:
            raise PdfValidationError("assertion", subject, page)


def check_document(doc_bytes: bytes, profile, values, extract=False):
    try:
        from pypdf import PdfReader
    except ImportError:
        raise PdfValidationError("dependency") from None
    if not re.match(rb"%PDF-[12]\.[0-9](?:\r|\n)", doc_bytes[:16]):
        raise PdfValidationError("format")
    document = PdfReader(
        io.BytesIO(doc_bytes), strict=True, root_object_recovery_limit=100
    )
    if document.is_encrypted:
        raise PdfValidationError("encrypted")
    count = len(document.pages)
    pages = profile.get("pages", list(range(1, count + 1)))
    if (
        not 0 < count <= MAX_PAGES
        or not pages
        or any(type(page) is not int or not 1 <= page <= count for page in pages)
    ):
        raise PdfValidationError("pages")
    if "pageCount" in profile and profile["pageCount"] != count:
        raise PdfValidationError("assertion")
    needs_text = (
        profile["requiredText"]
        or profile.get("prohibitedText")
        or profile["tables"]
        or any(rule["strategy"] != "form" for rule in profile["fields"])
    )
    extracted = []
    region_rules = [rule for rule in profile["fields"] if rule["strategy"] == "region"]
    regions = {rule["id"]: [] for rule in region_rules}
    length = 0
    if needs_text:
        for page in pages:
            content = extract_page(
                document.pages[page - 1],
                page,
                [rule for rule in region_rules if rule["page"] == page],
                regions,
            )
            length += len(content)
            if len(content) > MAX_PAGE_TEXT or length > MAX_TEXT:
                raise PdfValidationError("text_limit", page=page)
            extracted.append((page, content))
        if not any(content.strip() for _, content in extracted):
            raise PdfValidationError("no_text")
        normalized = [shared.text_value(content) for _, content in extracted]
        for required in profile["requiredText"]:
            if not any(
                shared.text_value(required) in content for content in normalized
            ):
                raise PdfValidationError("assertion")
        for prohibited in profile.get("prohibitedText", []):
            if any(shared.text_value(prohibited) in content for content in normalized):
                raise PdfValidationError("assertion")
    fields = pdf_fields(extracted, document, profile["fields"], regions)
    tables = pdf_tables(extracted, profile["tables"], extract=extract)
    check_results(profile, values, fields, tables)
    if extract:
        return shared.exchange(
            fields, {name: rows.values() for name, rows in tables.items()}
        )
    return {
        "schemaVersion": 1,
        "status": "passed",
        "pageCount": count,
        "fieldCount": len(fields),
        "recordCount": sum(map(len, tables.values())),
    }


def validate_pdf(path: Path, profile: dict, values: dict, *, extract=False):
    """Validate a selected local PDF and return a redacted, versioned summary."""
    return shared.validate_document(
        path,
        profile,
        values,
        Path(__file__),
        PdfValidationError,
        TIMEOUT,
        extract=extract,
    )


def main():
    if sys.argv[1:] == ["--worker"]:
        shared.worker(check_document, PdfValidationError)
        return
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument(
        "profile", type=Path, help="Exported PDF extraction profile JSON"
    )
    args = parser.parse_args()
    try:
        with args.profile.open("rb") as source:
            body = source.read(MAX_PLAN_BYTES + 1)
        if len(body) > MAX_PLAN_BYTES:
            raise ValueError()
        profile = json.loads(body)
        if profile["schemaVersion"] != 1 or not any(
            profile.get(key)
            for key in (
                "pageCount",
                "requiredText",
                "prohibitedText",
                "fields",
                "tables",
            )
        ):
            raise ValueError()
        references = set()
        for check in profile["checks"]:
            references.update(
                name
                for name in (check.get("variable"), check["target"].get("keyVariable"))
                if name
            )
        if any(not re.fullmatch(r"[A-Z][A-Z0-9_]{0,63}", name) for name in references):
            raise ValueError()
        values = {name: os.environ[name] for name in references if name in os.environ}
    except (OSError, TypeError, KeyError, ValueError, AttributeError, RecursionError):
        parser.exit(
            2,
            "PDF extraction profile is invalid. Export a schema 1 profile from the extension.\n",
        )
    try:
        print(json.dumps(validate_pdf(args.pdf, profile, values)))
    except PdfValidationError as error:
        parser.exit(1, f"{error}\n")


if __name__ == "__main__":
    main()
