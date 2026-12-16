"""Typed sources, declared outputs and bounded worker bindings."""

import json
import sys
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from core.invocation_runtime import Invocation  # noqa: E402
from core.runtime_values import (  # noqa: E402
    ValueResolutionError,
    browser_operand,
    document_values,
    environment_value,
    legacy_inputs,
    operation_operand,
    typed_value,
)


def code(expected, callback, *args, **kwargs):
    with pytest.raises(ValueResolutionError) as error:
        callback(*args, **kwargs)
    assert error.value.code == expected
    return error.value


@pytest.mark.parametrize(
    ("value", "kind", "expected"),
    [
        (False, "boolean", False),
        (0, "integer", 0),
        ("", "string", ""),
        (" 0 ", "string", " 0 "),
        (0.125, "decimal", Decimal("0.125")),
        (1, "decimal", Decimal(1)),
    ],
)
def test_exact_literal_types(value, kind, expected):
    result = typed_value(value, kind)
    assert result == expected and type(result) is type(expected)


@pytest.mark.parametrize(
    ("value", "kind"),
    [
        (False, "integer"),
        (False, "decimal"),
        ("0", "integer"),
        ("false", "boolean"),
        (None, "string"),
        (float("nan"), "decimal"),
        (float("inf"), "decimal"),
        ([], "string"),
    ],
)
def test_no_silent_literal_coercion(value, kind):
    code("invalid-type", typed_value, value, kind)


def test_environment_coercion_preserves_legacy_spelling_and_checks_absence():
    environment = {
        "POM_FLAG": "false",
        "POM_COUNT": "+00",
        "POM_EMPTY": "",
        "POM_SECRET": "my-private-input",
    }
    lookup = environment.__getitem__
    assert legacy_inputs(
        {"flag": "POM_FLAG", "count": "POM_COUNT", "empty": "POM_EMPTY"},
        {"flag": "boolean", "count": "integer"},
        lookup,
    ) == {"flag": "false", "count": "+00", "empty": ""}
    assert typed_value("false", "boolean", from_environment=True) is False
    assert typed_value("-.50", "decimal", from_environment=True) == Decimal("-0.50")
    assert environment_value("POM_EMPTY", lookup) == ""
    code("missing-environment", environment_value, "POM_ABSENT", lookup)
    assert "my-private-input" not in str(
        code(
            "invalid-type",
            legacy_inputs,
            {"count": "POM_SECRET"},
            {"count": "integer"},
            lookup,
        )
    )
    assert browser_operand(False) == "false"
    assert browser_operand(0, count=True) == 0
    code("invalid-operand", browser_operand, False, count=True)
    code("invalid-operand", browser_operand, None)


@pytest.mark.parametrize(
    ("format", "key_target"),
    [
        ("pdf", {"keyVariable": "POM_KEY"}),
        ("xlsx", {"keyVariables": ["POM_KEY", "POM_SECOND"]}),
    ],
)
def test_nested_worker_slots_cannot_be_omitted(format, key_target):
    profile = {
        "checks": [
            {"target": {"field": "total"}, "variable": "POM_VALUE"},
            {
                "target": {"table": "records", "column": "amount", **key_target},
                "variable": "POM_VALUE",
            },
            {
                "target": {"table": "records", "column": "amount", **key_target},
                "operator": "present",
            },
        ],
        "worksheets": ["POM_METADATA"],
    }
    keys = ("POM_KEY",) if format == "pdf" else ("POM_KEY", "POM_SECOND")
    slots = ("POM_VALUE", *keys)
    env = {
        "POM_VALUE": "",
        "POM_KEY": "ordinary",
        "POM_SECOND": "0",
        "POM_OVERRIDE": "alternate",
    }
    assert document_values(
        format, profile, slots, {"POM_KEY": "POM_OVERRIDE"}, env.__getitem__
    ) == {
        "POM_VALUE": "",
        **{name: "alternate" if name == "POM_KEY" else env[name] for name in keys},
    }
    code(
        "incomplete-document-bindings",
        document_values,
        format,
        profile,
        ["POM_VALUE"],
        {},
        env.__getitem__,
    )
    code(
        "incomplete-document-bindings",
        document_values,
        format,
        profile,
        (*slots, "POM_METADATA"),
        {},
        env.__getitem__,
    )
    code(
        "missing-environment",
        document_values,
        format,
        profile,
        slots,
        {"POM_KEY": "POM_MISSING"},
        env.__getitem__,
    )


def test_ordered_invocation_lifetimes_and_declared_output_types(tmp_path):
    suite = json.loads(
        (ROOT / "tests/cross-document/ordered-runtime-plan.json").read_text()
    )
    [case] = suite["cases"]
    producer = case["operations"][0]
    producer["outputs"] = [
        {"name": "flag", "type": "boolean"},
        {"name": "other", "type": "boolean"},
    ]
    ref = {
        "kind": "runtime-value",
        "operation": producer["id"],
        "output": "flag",
        "type": "boolean",
    }
    [primary, alternate] = case["variants"]
    references = [
        item["value"]
        for item in case["operations"]
        if item.get("value", {}).get("kind") == "parameter"
    ]
    param = references[0]
    first = Invocation.from_plan(suite, case, variant=primary["id"], parent=tmp_path)
    second = Invocation.from_plan(suite, case, variant=alternate["id"], parent=tmp_path)
    env = {"POM_PROGRESS": "0", "POM_ALT_PROGRESS": "9"}
    with first, second:
        assert first.values.resolve({"kind": "literal", "value": None}) is None
        code("unavailable-output", first.values.resolve, ref)
        code(
            "wrong-producer",
            first.values.publish,
            producer["id"],
            "foreign",
            "flag",
            False,
        )
        first.values.publish(producer["id"], producer["occurrence"], "flag", False)
        assert first.values.resolve(ref) is False
        assert first.values.resolve(ref) is False
        code(
            "duplicate-output",
            first.values.publish,
            producer["id"],
            producer["occurrence"],
            "flag",
            True,
        )
        code("unavailable-output", second.values.resolve, ref)
        code(
            "invalid-type",
            second.values.publish,
            producer["id"],
            producer["occurrence"],
            "flag",
            0,
        )
        code("failed-output", second.values.resolve, ref)
        second.values.fail(producer["id"], producer["occurrence"], "other")
        code("failed-output", second.values.resolve, {**ref, "output": "other"})
        code("unknown-output", second.values.resolve, {**ref, "output": "unknown"})
        with ThreadPoolExecutor() as pool:
            resolved = list(
                pool.map(
                    lambda context: context.values.resolve(
                        param, environment=env.__getitem__
                    ),
                    (first, second),
                )
            )
        assert resolved == [0, 9]
    code("inactive-context", first.values.resolve, ref)
    assert not list(tmp_path.iterdir())


def test_missing_column_and_workflow_slot_are_distinct(tmp_path):
    invocation = Invocation("test", parent=tmp_path)
    invocation.values.configure(
        {
            "id": "test",
            "operations": [],
            "slots": [{"slot": "first", "column": "a", "type": "string"}],
        },
        None,
    )
    with invocation:
        ref = {"kind": "workflow-input", "slot": "first", "type": "string"}
        code("missing-dataset-value", invocation.values.resolve, ref)
        code("missing-binding", invocation.values.resolve, {**ref, "slot": "unknown"})


def test_nested_diagnostics_and_variant_snapshot(tmp_path):
    profile = {"checks": [{"target": {"keyVariables": ["POM_KEY", "POM_OTHER"]}}]}
    error = code(
        "missing-environment",
        document_values,
        "xlsx",
        profile,
        ["POM_KEY", "POM_OTHER"],
        {},
        {"POM_KEY": "private"}.__getitem__,
    )
    assert error.path == "checks[0].target.keyVariables[1]"
    assert "private" not in str(error)
    profile["checks"][0]["target"]["keyVariables"] = "private"
    error = code("invalid-configuration", document_values, "xlsx", profile, [], {})
    assert error.path == "checks[0].target.keyVariables"
    assert "private" not in str(error)
    suite = json.loads(
        (ROOT / "tests/cross-document/ordered-runtime-plan.json").read_text()
    )
    [case] = suite["cases"]
    variant = case["variants"][1]
    with Invocation.from_plan(
        suite, case, variant=variant["id"], parent=tmp_path
    ) as invocation:
        variant["pdfVariables"].clear()
        code("wrong-owner", invocation.values.document_overrides, "pdf", variant)
        action = case["operations"][-3]
        error = code(
            "invalid-type",
            operation_operand,
            invocation,
            action,
            environment=lambda _: "private",
        )
        assert (error.invocation, error.test, error.variant) == (
            invocation.id,
            case["id"],
            variant["id"],
        )
        assert (
            error.occurrence,
            error.source,
            error.phase,
            error.path,
            error.actual,
        ) == (action["occurrence"], action["id"], "browser", "value", "str")
        assert "private" not in str(error)


def test_failed_output_does_not_poison_next_ordered_invocation(tmp_path):
    suite = json.loads(
        (ROOT / "tests/cross-document/ordered-runtime-plan.json").read_text()
    )
    [case] = suite["cases"]
    producer, _, assertion = case["operations"][-3:]
    owner = producer["id"], producer["occurrence"], "observed"
    for index, variant in enumerate(case["variants"]):
        with Invocation.from_plan(
            suite, case, variant=variant["id"], parent=tmp_path
        ) as invocation:
            code("unavailable-output", operation_operand, invocation, assertion)
            if index == 0:
                invocation.values.fail(*owner)
                code("failed-output", operation_operand, invocation, assertion)
            else:
                invocation.values.publish(*owner, 0)
                assert operation_operand(invocation, assertion) == "0"
        assert not list(tmp_path.iterdir())
