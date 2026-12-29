"""Typed values for an invocation and its reviewed ordered plan."""

import os
import re
from decimal import Decimal, InvalidOperation


class ValueResolutionError(RuntimeError):
    def __init__(
        self,
        code,
        *,
        source=None,
        invocation=None,
        path=None,
        occurrence=None,
        expected=None,
        actual=None,
        phase="resolution",
    ):
        self.path = path
        self.occurrence = occurrence
        self.expected = expected
        self.actual = actual
        self.phase = phase
        self.code = code
        self.source = source
        self.invocation = invocation.id if invocation else None
        self.test = invocation.test if invocation else None
        self.variant = invocation.variant if invocation else None
        label = (
            source
            if isinstance(source, str)
            and re.fullmatch(
                r"[A-Za-z0-9_-]{1,80}|(?:action|assertion|check|consumer):[a-f0-9-]{36}(?:/(?:0|[a-f0-9-]{36}))?",
                source,
            )
            else None
        )
        super().__init__(
            f"Value resolution failed ({code})"
            + (f" at {label}" if label else "")
            + (f" in {path}" if path else "")
            + "."
        )


_TYPES = {"string", "integer", "decimal", "boolean"}
_PATTERNS = {
    "integer": r"[+-]?[0-9]+",
    "decimal": r"[+-]?(?:[0-9]+(?:[.][0-9]+)?|[.][0-9]+)",
    "boolean": r"true|false",
}


def environment_value(name, environment=None):
    if not isinstance(name, str) or not re.fullmatch(r"[A-Z][A-Z0-9_]{0,63}", name):
        raise ValueResolutionError("invalid-environment-reference")
    if environment is None:
        environment = os.environ.__getitem__
    try:
        value = environment(name)
    except KeyError:
        raise ValueResolutionError("missing-environment", source=name) from None
    if not isinstance(value, str):
        raise ValueResolutionError("invalid-environment-value", source=name)
    return value


def typed_value(value, kind, *, from_environment=False):
    if kind not in _TYPES:
        raise ValueResolutionError("unsupported-type")
    if kind == "string" and type(value) is str:
        return value
    if (
        from_environment
        and type(value) is str
        and re.fullmatch(_PATTERNS.get(kind, r"(?!)"), value)
    ):
        try:
            if kind == "boolean":
                return value == "true"
            if kind == "integer":
                return int(value)
            return Decimal(value)
        except (ValueError, InvalidOperation):
            raise ValueResolutionError(
                "invalid-type", expected=kind, actual=type(value).__name__
            ) from None
    if kind == "integer" and type(value) is int:
        return value
    if kind == "decimal" and type(value) in {int, float, Decimal}:
        value = Decimal(str(value))
        if value.is_finite():
            return value
    if kind == "boolean" and type(value) is bool:
        return value
    raise ValueResolutionError(
        "invalid-type", expected=kind, actual=type(value).__name__
    )


def legacy_inputs(variables, types, environment=None):
    """Validate typed inputs while preserving their spelling for legacy Playwright."""
    result = {}
    for slot, name in variables.items():
        value = environment_value(name, environment)
        try:
            typed_value(value, types.get(slot, "string"), from_environment=True)
        except ValueResolutionError as error:
            raise ValueResolutionError(error.code, source=slot) from None
        result[slot] = value
    return result


def _document_paths(format, profile):
    """Only worker-defined expectation and table-key positions are bindable."""
    paths = {}
    path = "checks"
    try:
        if format not in ("pdf", "xlsx") or not isinstance(profile["checks"], list):
            raise TypeError
        for index, check in enumerate(profile["checks"]):
            base = f"checks[{index}]"
            path = base + ".target"
            target = check["target"]
            if not isinstance(target, dict):
                raise TypeError
            if format == "pdf" and "keyVariable" in target:
                path = base + ".target.keyVariable"
                paths.setdefault(target["keyVariable"], path)
            if format == "xlsx" and "keyVariables" in target:
                path = base + ".target.keyVariables"
                if not isinstance(target["keyVariables"], list):
                    raise TypeError
                for position, name in enumerate(target["keyVariables"]):
                    path = f"{base}.target.keyVariables[{position}]"
                    paths.setdefault(name, path)
            if "variable" in check:
                path = base + ".variable"
                paths.setdefault(check["variable"], path)
    except (KeyError, TypeError):
        raise ValueResolutionError("invalid-configuration", path=path) from None
    for name, path in paths.items():
        if not isinstance(name, str) or not re.fullmatch(r"[A-Z][A-Z0-9_]{0,63}", name):
            raise ValueResolutionError("invalid-environment-reference", path=path)
    return paths


def document_slots(format, profile):
    return tuple(_document_paths(format, profile))


def document_values(format, profile, slots, overrides, environment=None):
    paths = _document_paths(format, profile)
    if (
        not isinstance(overrides, dict)
        or not isinstance(slots, (tuple, list))
        or not all(isinstance(slot, str) for slot in slots)
    ):
        raise ValueResolutionError("invalid-configuration", path="bindings")
    if set(slots) != paths.keys() or len(slots) != len(paths):
        path = next(
            (path for name, path in paths.items() if name not in slots), "bindings"
        )
        raise ValueResolutionError("incomplete-document-bindings", path=path)
    result = {}
    for name, path in paths.items():
        try:
            result[name] = environment_value(overrides.get(name, name), environment)
        except ValueResolutionError as error:
            raise ValueResolutionError(
                error.code, source=name, path=path, expected="string"
            ) from None
    return result


def browser_operand(value, *, count=False):
    """Adapt an ordered operand without replacing Playwright's assertion waiting."""
    if count:
        if type(value) is not int or value < 0:
            raise ValueResolutionError("invalid-operand")
        return value
    if type(value) is str:
        return value
    if type(value) is bool:
        return "true" if value else "false"
    if type(value) is int or (type(value) is Decimal and value.is_finite()):
        return str(value)
    raise ValueResolutionError("invalid-operand")


def operation_operand(invocation, operation, *, environment=None):
    """Resolve a value-bearing action or assertion at its Playwright boundary."""
    identity = operation["id"]
    if "value" not in operation:
        raise ValueResolutionError(
            "missing-binding", source=identity, invocation=invocation
        )
    if operation["kind"] == "action":
        count = False
        compatible = operation["action"]["action"] in {"fill", "select", "upload"}
    elif operation["kind"] in {"assertion", "check"}:
        count = operation["check"]["kind"] == "count"
        compatible = operation["check"]["kind"] in {
            "title",
            "url",
            "text",
            "containsText",
            "value",
            "attribute",
            "count",
        }
    else:
        compatible = count = False
    if not compatible:
        raise ValueResolutionError(
            "unsupported-operand", source=identity, invocation=invocation
        )
    try:
        value = invocation.values.resolve(
            operation["value"], environment=environment, source=identity
        )
        return browser_operand(value, count=count)
    except ValueResolutionError as error:
        raise ValueResolutionError(
            error.code,
            source=identity,
            invocation=invocation,
            path="value",
            occurrence=operation.get("occurrence", operation.get("after")),
            expected="nonnegative integer" if count else "scalar",
            actual=error.actual,
            phase="browser",
        ) from None


class RuntimeValues:
    def __init__(self, invocation):
        self._invocation = invocation
        self._slots = {}
        self._parameters = {}
        self._columns = {}
        self._overrides = {}
        self._outputs = {}
        self._available = {}
        self._failed = set()
        self._configured = False

    def _error(self, code, source=None):
        return ValueResolutionError(code, source=source, invocation=self._invocation)

    def _active(self):
        if self._invocation.state != "active":
            raise self._error("inactive-context")

    def configure(self, case, variant):
        if self._configured:
            raise self._error("duplicate-binding")
        if (
            case["id"] != self._invocation.test
            or (variant or {}).get("id") != self._invocation.variant
        ):
            raise self._error("wrong-owner")
        self._slots = {row["slot"]: dict(row) for row in case.get("slots", ())}
        self._parameters = {
            row["parameter"]: row["slot"]
            for row in self._slots.values()
            if "parameter" in row
        }
        self._columns = {
            row["column"]: dict(row["reference"])
            for row in (variant or {}).get("values", ())
        }
        self._outputs = {
            (operation["id"], output["name"]): (operation["occurrence"], output["type"])
            for operation in case["operations"]
            for output in operation.get("outputs", ())
        }
        if (
            len(self._slots) != len(case.get("slots", ()))
            or len(self._parameters)
            != sum("parameter" in row for row in self._slots.values())
            or len(self._columns) != len((variant or {}).get("values", ()))
            or len(self._outputs)
            != sum(len(op.get("outputs", ())) for op in case["operations"])
        ):
            raise self._error("duplicate-binding")
        if any(ref.get("kind") != "environment" for ref in self._columns.values()):
            raise self._error("invalid-reference")
        self._overrides = {
            fmt: dict((variant or {}).get(fmt + "Variables", {}))
            for fmt in ("pdf", "xlsx")
        }
        self._configured = True

    def document_overrides(self, format, variant):
        self._active()
        if variant.get("id") != self._invocation.variant or variant.get(
            format + "Variables", {}
        ) != self._overrides.get(format, {}):
            raise self._error("wrong-owner")
        return dict(self._overrides.get(format, {}))

    def publish(self, operation, occurrence, output, value):
        self._active()
        key = (operation, output)
        declaration = self._outputs.get(key)
        if declaration is None:
            raise self._error("unknown-output", operation)
        if declaration[0] != occurrence:
            raise self._error("wrong-producer", operation)
        if key in self._available or key in self._failed:
            raise self._error("duplicate-output", operation)
        try:
            self._available[key] = typed_value(value, declaration[1])
        except ValueResolutionError:
            self._failed.add(key)
            raise self._error("invalid-type", operation) from None

    def fail(self, operation, occurrence, output):
        self._active()
        key = (operation, output)
        declaration = self._outputs.get(key)
        if declaration is None or declaration[0] != occurrence:
            raise self._error("wrong-producer", operation)
        if key in self._available or key in self._failed:
            raise self._error("duplicate-output", operation)
        self._failed.add(key)

    def resolve(self, reference, *, environment=None, kind=None, source=None):
        self._active()
        try:
            origin = reference["kind"]
            if origin == "literal":
                value = reference["value"]
                if kind is not None:
                    return typed_value(value, kind)
                if value is None or type(value) in {str, bool, int}:
                    return value
                return typed_value(value, "decimal")
            if origin == "environment":
                value = environment_value(reference["name"], environment)
                return (
                    typed_value(value, kind, from_environment=True) if kind else value
                )
            if origin in {"parameter", "workflow-input"}:
                slot = (
                    self._parameters.get(reference["id"])
                    if origin == "parameter"
                    else reference["slot"]
                )
                binding = self._slots.get(slot)
                if binding is None or (
                    origin == "workflow-input" and "parameter" in binding
                ):
                    raise self._error("missing-binding", source)
                if reference["type"] != binding["type"] or kind not in {
                    None,
                    binding["type"],
                }:
                    raise self._error("invalid-type", source)
                column = self._columns.get(binding["column"])
                if column is None:
                    raise self._error("missing-dataset-value", source)
                return self.resolve(
                    column, environment=environment, kind=binding["type"], source=source
                )
            if origin == "runtime-value":
                key = (reference["operation"], reference["output"])
                declaration = self._outputs.get(key)
                if not declaration:
                    raise self._error("unknown-output", source)
                if reference["type"] != declaration[1] or kind not in {
                    None,
                    declaration[1],
                }:
                    raise self._error("invalid-type", source)
                if key in self._failed:
                    raise self._error("failed-output", source)
                if key not in self._available:
                    raise self._error("unavailable-output", source)
                return self._available[key]
            raise self._error("unsupported-value-source", source)
        except ValueResolutionError as error:
            if error.invocation is not None:
                raise
            raise ValueResolutionError(
                error.code,
                invocation=self._invocation,
                source=source or error.source,
                expected=error.expected,
                actual=error.actual,
            ) from None
        except (KeyError, TypeError):
            raise self._error("invalid-reference", source) from None

    def clear(self):
        self._available.clear()
        self._failed.clear()
        self._columns.clear()
        self._overrides.clear()
