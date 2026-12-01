"""Shared typed values and bounded document parser transport."""

import json
import logging
import os
import re
import subprocess
import sys
import unicodedata
from datetime import date
from decimal import Decimal, localcontext

MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_PLAN_BYTES = 64 * 1024
TIMEOUT = 8
IDENTIFIER = re.compile(r"[a-z][a-z0-9_]{0,47}")


class DocumentValidationError(Exception):
    max_reference_index = 50

    def __init__(self, code: str, subject: str | None = None, page: int | None = None):
        super().__init__(code)
        self.code = code
        self.subject = (
            subject
            if isinstance(subject, str) and IDENTIFIER.fullmatch(subject)
            else None
        )
        self.page = (
            page
            if type(page) is int and 1 <= page <= self.max_reference_index
            else None
        )


NUMBER = re.compile(
    r"[+-]?(?:\d{1,18}|\d{1,3}(?:,\d{3}){1,5})(?:\.\d{1,12})?", re.ASCII
)


def text_value(raw: str) -> str:
    return " ".join(unicodedata.normalize("NFKC", raw).split())


def normalize(raw: str, kind: str):
    value = text_value(raw)
    if not value or len(value) > 512:
        raise ValueError()
    if kind == "string":
        return value
    if kind == "date":
        if re.fullmatch(r"[0-9]{4}-[0-9]{2}-[0-9]{2}", value):
            return date.fromisoformat(value)
        raise ValueError()
    if kind == "boolean":
        return {"true": True, "false": False, "yes": True, "no": False}[
            value.casefold()
        ]
    if kind == "currency":
        # USD only. A bare number can be supplied as the expected value.
        value = re.sub(r"^([+-]?)\$", r"\1", value)
    if kind == "percentage":
        value = value.removesuffix("%").rstrip()
    if not NUMBER.fullmatch(value):
        raise ValueError()
    number = Decimal(value.replace(",", ""))
    if kind == "integer" and number == number.to_integral_value():
        return int(number)
    if kind in {"decimal", "currency", "percentage"}:
        return number
    raise ValueError()


def matches(actual, expected, operator, tolerance=None):
    if operator == "equals":
        if tolerance is None:
            return actual == expected
        with localcontext() as context:
            context.prec = 64
            return abs(actual - expected) <= Decimal(tolerance)
    if operator == "notEquals":
        return actual != expected
    if operator == "contains":
        return expected in actual
    if operator == "atLeast":
        return actual >= expected
    if operator == "atMost":
        return actual <= expected
    raise ValueError("Unsupported assertion operator")


def exchange(fields, tables):
    def record(values):
        return {
            name: [
                str(value).lower() if isinstance(value, bool) else str(value),
                kind,
                location,
            ]
            for name, (value, kind, *location) in values.items()
        }

    return {
        "schemaVersion": 1,
        "status": "passed",
        "fields": record(fields),
        "tables": {
            name: [record(row) for row in rows] for name, rows in tables.items()
        },
    }


def worker(parser, error_type):
    if sys.platform.startswith("linux"):
        import resource

        resource.setrlimit(resource.RLIMIT_AS, (512 * 1024 * 1024,) * 2)
    logging.disable(logging.CRITICAL)
    try:
        plan_size = int.from_bytes(sys.stdin.buffer.read(4), "big")
        if not 0 < plan_size <= MAX_PLAN_BYTES:
            raise error_type("profile")
        plan = json.loads(sys.stdin.buffer.read(plan_size))
        body = sys.stdin.buffer.read(MAX_FILE_BYTES + 1)
        if not 0 < len(body) <= MAX_FILE_BYTES:
            raise error_type("file")
        if plan["profile"].get("schemaVersion") != 1:
            raise error_type("profile")
        result = parser(
            body, plan["profile"], plan["values"], plan.get("extract", False)
        )
    except error_type as exc:
        result = {
            "status": "failed",
            "code": exc.code,
            "subject": exc.subject,
            "page": exc.page,
        }
    except Exception:
        result = {"status": "failed", "code": "parse"}
    print(json.dumps(result))


def validate_document(
    path, profile, values, worker_path, error_type, timeout=TIMEOUT, *, extract=False
):
    try:
        if (
            (extract and path.resolve(strict=True) != path.absolute())
            or path.is_symlink()
            or not path.is_file()
            or not 0 < path.stat().st_size <= MAX_FILE_BYTES
        ):
            raise error_type("file")
        with path.open("rb") as source:
            body = source.read(MAX_FILE_BYTES + 1)
    except OSError:
        raise error_type("file") from None
    if not 0 < len(body) <= MAX_FILE_BYTES:
        raise error_type("file")
    plan = json.dumps(
        {"profile": profile, "values": values, "extract": extract}
    ).encode("utf-8")
    if len(plan) > MAX_PLAN_BYTES:
        raise error_type("profile")
    safe_env = {
        name: os.environ[name]
        for name in ("SystemRoot", "WINDIR")
        if name in os.environ
    }
    try:
        result = subprocess.run(
            [sys.executable, "-I", "-B", str(worker_path.resolve()), "--worker"],
            input=len(plan).to_bytes(4, "big") + plan + body,
            stdout=subprocess.PIPE,
            stderr=subprocess.DEVNULL,
            env=safe_env,
            cwd=worker_path.resolve().parent,
            timeout=timeout,
            check=True,
        )
        response = json.loads(result.stdout)
    except subprocess.TimeoutExpired:
        raise error_type("timeout") from None
    except (OSError, subprocess.SubprocessError, ValueError):
        raise error_type("parse") from None
    if response["status"] == "failed":
        raise error_type(
            response["code"], response.get("subject"), response.get("page")
        )
    return response
