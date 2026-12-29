"""Execute document consumers while their invocation retains the artifact files."""

import hashlib
import re

from .invocation_runtime import InvocationError
from .runtime_values import ValueResolutionError, document_values, environment_value


class ConsumerError(RuntimeError):
    def __init__(self, invocation, consumer, artifacts, code, message):
        self.consumer = consumer
        self.artifacts = tuple(artifacts)
        self.code = code
        self.invocation = invocation.id
        self.test = invocation.test
        self.variant = invocation.variant
        safe = [
            key
            for key in (consumer, *artifacts)
            if isinstance(key, str) and re.fullmatch(r"[A-Za-z0-9_:-]{1,80}", key)
        ]
        super().__init__(
            f"{message} [{code}; invocation {invocation.id}; {' / '.join(safe)}]"
        )


def _lookup(invocation, consumer, artifact):
    try:
        return invocation.lookup(artifact)
    except InvocationError as error:
        raise ConsumerError(
            invocation,
            consumer,
            [artifact],
            error.code,
            "Required artifact is unavailable.",
        ) from None


def validate(
    invocation,
    consumer,
    artifact,
    format,
    profile,
    overrides,
    environment,
    checksum=None,
    variables=(),
):
    """Apply one validation operation to an already available logical artifact."""
    path = _lookup(invocation, consumer, artifact)

    def fail(code, message):
        return ConsumerError(invocation, consumer, [artifact], code, message)

    try:
        if checksum is not None:
            expected = environment_value(checksum, environment).lower()
            if not re.fullmatch(r"[0-9a-f]{64}", expected):
                raise fail(
                    "checksum-configuration",
                    "The expected digest must be a SHA-256 hexadecimal value.",
                )
            if hashlib.sha256(path.read_bytes()).hexdigest() != expected:
                raise fail(
                    "checksum-mismatch",
                    "Downloaded file does not match the expected digest.",
                )
        if format == "bin":
            return
        if format == "pdf":
            from .pdf_validation import PdfValidationError as ValidationError
            from .pdf_validation import validate_pdf as worker
        elif format == "xlsx":
            from .xlsx_validation import XlsxValidationError as ValidationError
            from .xlsx_validation import validate_xlsx as worker
        else:
            raise fail("configuration", "Unsupported document format.")
        expected = document_values(format, profile, variables, overrides, environment)
        try:
            response = worker(path, profile, expected)
        except ValidationError as error:
            raise fail(error.code, str(error)) from None
        if not isinstance(response, dict) or response.get("status") != "passed":
            raise fail("worker-result", "Document worker returned an invalid result.")
    except ConsumerError:
        raise
    except ValueResolutionError as error:
        path = error.path or "sha256Variable"
        failure = fail(error.code, f"Check the document binding at {path}.")
        failure.path = path
        failure.phase = "document"
        failure.expected = "string"
        failure.source = error.source
        raise failure from None
    except KeyError:
        raise fail(
            "configuration", "A document expectation or checksum reference is missing."
        ) from None
    except Exception:
        raise fail(
            "worker-failure", "Could not complete document validation."
        ) from None


def compare_plan(invocation, consumer, plan, bindings):
    """Hand a worker plan and authorized paths to the existing comparison worker."""
    from .cross_document import failure_summary, validate_cross_documents

    paths = {
        alias: _lookup(invocation, consumer, logical)
        for alias, logical in bindings.items()
    }
    try:
        result = validate_cross_documents(plan, paths)
        if result.get("schemaVersion") != 1:
            raise ValueError
        status = result["status"]
        if status not in {
            "passed",
            "failed",
            "extraction_error",
            "configuration_error",
        }:
            raise ValueError
        if status == "passed":
            if len(result["assertions"]) != len(plan["assertions"]) or any(
                row.get("status") != "passed" for row in result["assertions"]
            ):
                raise ValueError
            return
        description = failure_summary(result)
    except Exception:
        raise ConsumerError(
            invocation,
            consumer,
            bindings.values(),
            "worker-failure",
            "Could not complete document comparison.",
        ) from None
    raise ConsumerError(invocation, consumer, bindings.values(), status, description)


def execute(invocation, operation, definitions, variant, environment):
    """Consume an authored ordered validate or compare operation without reordering."""
    consumer = operation["consumer"]
    kind = operation["kind"]
    if variant.get("id") != invocation.variant:
        raise ConsumerError(
            invocation,
            consumer["id"],
            operation["requires"],
            "wrong-owner",
            "Use the selected invocation variant.",
        )
    required = operation["requires"]
    if any(value["kind"] != "environment" for value in operation.get("values", ())):
        raise ConsumerError(
            invocation,
            consumer["id"],
            required,
            "unsupported-execution",
            "This consumer requires typed runtime values.",
        )
    if (
        kind == "validate"
        and consumer["kind"] == kind
        and required == [consumer["artifact"]]
    ):
        artifact = definitions[required[0]]
        format = "pdf" if "pdf" in artifact else "xlsx" if "xlsx" in artifact else "bin"
        return validate(
            invocation,
            consumer["id"],
            required[0],
            format,
            artifact.get(format),
            invocation.values.document_overrides(format, variant),
            environment,
            consumer.get("sha256Variable"),
            [
                value["name"]
                for value in operation.get("values", ())
                if value.get("override") == format
            ],
        )
    if kind != "compare" or consumer["kind"] != kind:
        raise ConsumerError(
            invocation,
            consumer["id"],
            required,
            "configuration",
            "Unsupported artifact consumer.",
        )
    comparison = consumer["comparison"]
    if (
        required != [comparison["left"]["artifact"], comparison["right"]["artifact"]]
        or len(set(required)) != 2
    ):
        raise ConsumerError(
            invocation,
            consumer["id"],
            required,
            "configuration",
            "Invalid comparison dependencies.",
        )
    aliases = dict(zip(required, ("left_doc", "right_doc")))
    artifacts = []
    for logical in required:
        artifact = definitions[logical]
        format = "pdf" if "pdf" in artifact else "xlsx"
        profile = artifact[format]
        # The comparison worker's extraction contract admits field presence checks.
        checks = [
            check
            for check in profile["checks"]
            if "variable" not in check and "field" in check["target"]
        ]
        artifacts.append(
            {
                "id": aliases[logical],
                "name": aliases[logical],
                "maxBytes": artifact["maxBytes"],
                "format": format,
                "profile": {**profile, "checks": checks},
            }
        )
    assertion = {**comparison, "id": "ordered_comparison"}
    for side in ("left", "right"):
        assertion[side] = {
            **comparison[side],
            "artifact": aliases[comparison[side]["artifact"]],
        }
    return compare_plan(
        invocation,
        consumer["id"],
        {"schemaVersion": 1, "artifacts": artifacts, "assertions": [assertion]},
        {alias: logical for logical, alias in aliases.items()},
    )
