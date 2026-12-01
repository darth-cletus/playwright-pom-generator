"""Compare typed records from explicitly selected PDF and XLSX downloads."""

import argparse
import json
import os
import re
from decimal import Decimal
from pathlib import Path

from . import document_validation as shared
from .pdf_validation import validate_pdf
from .xlsx_validation import validate_xlsx

PARSERS = {"pdf": validate_pdf, "xlsx": validate_xlsx}
NUMERIC = {"integer", "decimal", "currency", "percentage"}
MAX_DIFFERENCES = 40
OPERATORS = {"equals", "notEquals", "greaterThan", "atLeast", "lessThan", "atMost"}
MODES = {"scalar", "exact", "leftContained", "rightContained"}


def require(condition):
    if not condition:
        raise ValueError("Invalid cross-document configuration.")


def identifier(value):
    require(isinstance(value, str) and shared.IDENTIFIER.fullmatch(value))
    return value


def entries(value, low, high):
    require(isinstance(value, list) and low <= len(value) <= high)
    return value


def properties(value, allowed):
    require(isinstance(value, dict) and value.keys() <= set(allowed.split()))


def validate_plan(plan):
    properties(plan, "schemaVersion artifacts assertions")
    require(type(plan["schemaVersion"]) is int and plan["schemaVersion"] == 1)
    artifacts = {}
    for artifact in entries(plan["artifacts"], 2, 8):
        properties(artifact, "id name step maxBytes format profile")
        key = identifier(artifact["id"])
        require(key not in artifacts and artifact["format"] in PARSERS)
        require(
            type(artifact["maxBytes"]) is int
            and 1 <= artifact["maxBytes"] <= shared.MAX_FILE_BYTES
        )
        require(
            not any(
                "variable" in check or "field" not in check["target"]
                for check in artifact["profile"]["checks"]
            )
        )
        artifacts[key] = artifact
    seen = set()
    for assertion in entries(plan["assertions"], 1, 20):
        properties(assertion, "id mode left right keys fields expectedCount")
        key = identifier(assertion["id"])
        mode = assertion["mode"]
        require(key not in seen and mode in MODES)
        seen.add(key)
        columns = []
        for side in ("left", "right"):
            reference = assertion[side]
            properties(reference, "artifact extraction")
            profile = artifacts[identifier(reference["artifact"])]["profile"]
            if mode == "scalar":
                require("extraction" not in reference)
                definitions = profile["fields"]
            else:
                tables = [
                    table
                    for table in profile["tables"]
                    if table["id"] == reference["extraction"]
                ]
                require(len(tables) == 1)
                definitions = tables[0]["columns"]
            columns.append({item["id"]: item["type"] for item in definitions})
            require(len(columns[-1]) == len(definitions))
        require(assertion["left"]["artifact"] != assertion["right"]["artifact"])
        count = assertion.get("expectedCount")
        require(
            "expectedCount" not in assertion
            or (mode != "scalar" and type(count) is int and 1 <= count <= 500)
        )
        keys = (
            entries(assertion["keys"], 0, 0)
            if mode == "scalar"
            else entries(assertion["keys"], 1, 8)
        )
        fields = entries(assertion["fields"], 1, 1 if mode == "scalar" else 20)
        for side in ("left", "right"):
            require(len({mapping[side] for mapping in keys}) == len(keys))
        for mappings, is_key in ((keys, True), (fields, False)):
            for mapping in mappings:
                properties(mapping, "left right operator tolerance caseInsensitive")
                left, right = (
                    types[identifier(mapping[side])]
                    for side, types in zip(("left", "right"), columns)
                )
                require(
                    left == right
                    or ({left, right} <= NUMERIC and "percentage" not in {left, right})
                )
                require(
                    "caseInsensitive" not in mapping
                    or (type(mapping["caseInsensitive"]) is bool and left == "string")
                )
                if is_key:
                    require("operator" not in mapping and "tolerance" not in mapping)
                    continue
                operator = mapping["operator"]
                require(
                    operator in OPERATORS
                    and (
                        operator in {"equals", "notEquals"}
                        or left in NUMERIC | {"date", "datetime", "time"}
                    )
                )
                if "tolerance" in mapping:
                    tolerance = mapping["tolerance"]
                    require(
                        operator == "equals"
                        and left in NUMERIC
                        and isinstance(tolerance, str)
                        and re.fullmatch(r"[0-9]{1,18}(?:\.[0-9]{1,12})?", tolerance)
                    )


def typed_value(cell, mapping):
    value, kind, _ = cell
    if kind in NUMERIC:
        return Decimal(value)
    # ISO date/time encodings compare in chronological order within each declared type.
    return value.casefold() if mapping.get("caseInsensitive") else value


def compare_fields(left, right, mapping):
    operator = mapping["operator"]
    if operator == "greaterThan":
        return left > right
    if operator == "lessThan":
        return left < right
    return shared.matches(left, right, operator, mapping.get("tolerance"))


def location(item):
    if item is None:
        return None
    name, cell = item
    return {"field": name, "location": cell[2] if cell is not None else None}


def reconcile(assertion, documents):
    left_ref, right_ref = assertion["left"], assertion["right"]
    counts = dict(
        left=0, right=0, matched=0, missing=0, additional=0, duplicates=0, mismatched=0
    )
    differences = []
    difference_count = 0
    failures = {}

    def difference(code, left=None, right=None, *, violates=True):
        nonlocal difference_count
        if violates:
            failures[code] = failures.get(code, 0) + 1
        difference_count += 1
        if len(differences) < MAX_DIFFERENCES:
            differences.append(
                {"code": code, "left": location(left), "right": location(right)}
            )

    def fields(left, right):
        for mapping in assertion["fields"]:
            a, b = left.get(mapping["left"]), right.get(mapping["right"])
            if (
                a is None
                or b is None
                or not compare_fields(
                    typed_value(a, mapping), typed_value(b, mapping), mapping
                )
            ):
                counts["mismatched"] += 1
                difference(
                    "missing_field" if a is None or b is None else "field_mismatch",
                    (mapping["left"], a),
                    (mapping["right"], b),
                )

    def index(rows, side):
        result = {}
        duplicates = set()
        for row in rows:
            names = [mapping[side] for mapping in assertion["keys"]]
            anchor = next(
                ((name, row[name]) for name in names if name in row),
                next(iter(row.items()), None),
            )
            item = {side: anchor}
            if any(name not in row or row[name][0] in (None, "") for name in names):
                difference("invalid_key", **item)
                continue
            key = tuple(
                typed_value(row[name], mapping)
                for name, mapping in zip(names, assertion["keys"])
            )
            if key in result or key in duplicates:
                counts["duplicates"] += 1
                difference("duplicate_key", **item)
                result.pop(key, None)
                duplicates.add(key)
            else:
                result[key] = (row, anchor)
        return result, duplicates

    mode = assertion["mode"]
    a, b = documents[left_ref["artifact"]], documents[right_ref["artifact"]]
    if mode == "scalar":
        fields(a["fields"], b["fields"])
    else:
        left_rows, right_rows = (
            a["tables"][left_ref["extraction"]],
            b["tables"][right_ref["extraction"]],
        )
        counts["left"], counts["right"] = len(left_rows), len(right_rows)
        if not left_rows or not right_rows:
            difference("empty_collection")
        left, left_duplicates = index(left_rows, "left")
        right, right_duplicates = index(right_rows, "right")
        for key in sorted(
            (left.keys() | right.keys()) - left_duplicates - right_duplicates
        ):
            if key not in right:
                counts["missing"] += 1
                difference(
                    "missing_record",
                    left=left[key][1],
                    violates=mode != "rightContained",
                )
            elif key not in left:
                counts["additional"] += 1
                difference(
                    "additional_record",
                    right=right[key][1],
                    violates=mode != "leftContained",
                )
            else:
                counts["matched"] += 1
                fields(left[key][0], right[key][0])
        if (
            "expectedCount" in assertion
            and counts["matched"] != assertion["expectedCount"]
        ):
            difference("record_count")
    return {
        "id": assertion["id"],
        "mode": mode,
        "left": left_ref,
        "right": right_ref,
        "keys": assertion["keys"],
        "fields": assertion["fields"],
        "status": "failed" if failures else "passed",
        "counts": counts,
        "failureCodes": failures,
        "differences": differences,
        "omittedDifferences": difference_count - len(differences),
    }


def validate_cross_documents(plan, paths):
    """Bind artifact IDs to caller-selected paths. Profile data cannot select files."""
    result = {"schemaVersion": 1, "status": "passed", "assertions": []}
    try:
        validate_plan(plan)
        require(set(paths) == {artifact["id"] for artifact in plan["artifacts"]})
        documents = {}
        errors = []
        for artifact in plan["artifacts"]:
            key = artifact["id"]
            path = Path(os.path.abspath(paths[key]))
            try:
                if (
                    path.resolve(strict=True) != path
                    or not path.is_file()
                    or not 0 < path.stat().st_size <= artifact["maxBytes"]
                ):
                    raise OSError()
                documents[key] = PARSERS[artifact["format"]](
                    path, artifact["profile"], {}, extract=True
                )
            except OSError:
                errors.append({"artifact": key, "code": "file"})
            except shared.DocumentValidationError as error:
                errors.append(
                    {
                        "artifact": key,
                        "code": error.code,
                        "field": error.subject,
                        "index": error.page,
                    }
                )
        if errors:
            return {**result, "status": "extraction_error", "errors": errors}
        result["assertions"] = [
            reconcile(item, documents) for item in plan["assertions"]
        ]
        if any(item["status"] == "failed" for item in result["assertions"]):
            result["status"] = "failed"
        return result
    except (
        KeyError,
        TypeError,
        ValueError,
        ArithmeticError,
        AttributeError,
        RuntimeError,
    ):
        return {**result, "status": "configuration_error"}


def failure_summary(result):
    if result["status"] == "failed":
        failed = [item for item in result["assertions"] if item["status"] == "failed"]
        return "Cross-document comparison failed. " + "; ".join(
            item["id"]
            + " ("
            + item["left"]["artifact"]
            + " / "
            + item["right"]["artifact"]
            + "): "
            + ", ".join(item["failureCodes"])
            for item in failed
        )
    if result["status"] == "extraction_error":
        return "Cross-document extraction failed. " + ", ".join(
            item["artifact"] + " (" + item["code"] + ")" for item in result["errors"]
        )
    return "Invalid cross-document configuration."


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("plan", type=Path)
    parser.add_argument("artifact", nargs="+", help="ARTIFACT_ID=PATH")
    args = parser.parse_args()
    try:
        bindings = [arg.split("=", 1) for arg in args.artifact]
        paths = dict(bindings)
        require(len(paths) == len(bindings))
        with args.plan.open("rb") as source:
            data = source.read(750001)
        require(len(data) <= 750000)
        result = validate_cross_documents(json.loads(data), paths)
    except (OSError, ValueError):
        result = {"schemaVersion": 1, "status": "configuration_error", "assertions": []}
    print(json.dumps(result))
    return 0 if result["status"] == "passed" else 1


if __name__ == "__main__":
    raise SystemExit(main())
