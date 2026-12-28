"""Checks the contract itself. Run: pip install pytest jsonschema && pytest test_contract.py"""

import copy
import json
from pathlib import Path

import jsonschema
import pytest

from reference_exporter import export, usage, validate

HERE = Path(__file__).parent
EXAMPLE = json.loads((HERE / "example-project.json").read_text(encoding="utf-8"))
SCHEMA = json.loads((HERE / "project.schema.json").read_text(encoding="utf-8"))


@pytest.fixture
def project():
    return copy.deepcopy(EXAMPLE)


def find(items, name):
    return next(item for item in items if item["id"] == name)


def test_example_matches_schema(project):
    jsonschema.Draft202012Validator(SCHEMA).validate(project)


def test_schema_rejects_unknown_status(project):
    project["tests"][0]["status"] = "approved"
    assert list(jsonschema.Draft202012Validator(SCHEMA).iter_errors(project))


def test_export_matches_expected_files(project):
    files, _ = export(project)
    root = HERE / "expected-export"
    expected = {
        p.relative_to(root).as_posix(): p.read_text(encoding="utf-8")
        for p in root.rglob("*")
        if p.is_file() and "__pycache__" not in p.parts and ".pytest_cache" not in p.parts
    }
    assert files == expected


def test_export_is_repeatable(project):
    assert export(project) == export(copy.deepcopy(project))


def test_drafts_are_left_out_with_a_reason(project):
    _, report = export(project)
    assert report["leftOut"] == [{"test": "gift_card_payment", "reason": "status is draft"}]


def test_changing_a_shared_element_changes_only_its_page_file(project):
    before, _ = export(project)
    find(find(project["pages"], "home_page")["elements"], "sign_in_link")["selectors"][0]["value"] = "Log in"
    after, _ = export(project)
    assert [name for name in after if after[name] != before[name]] == ["pages/home_page.py"]


def test_usage_follows_flows(project):
    assert usage(project, "home_page.sign_in_link") == {
        "flows": ["sign_in"],
        "tests": ["sign_in", "order_history", "create_account"],
    }


def test_missing_default_value_leaves_tests_out(project):
    find(project["variables"], "guest_email")["values"]["staging"] = None
    _, report = export(project)
    assert {"test": "guest_checkout", "reason": "no value for guest_email"} in report["leftOut"]


def test_missing_value_elsewhere_is_a_warning(project):
    _, report = export(project)
    assert "test sign_in: no value for customer_password on production" in report["warnings"]


def test_rule_that_hides_the_only_check_is_a_warning(project):
    find(project["tests"], "guest_checkout")["steps"].pop(0)
    _, warnings = validate(project)
    assert "test guest_checkout: checks nothing on production" in warnings


@pytest.mark.parametrize(
    ("change", "message"),
    [
        (lambda p: p["flows"][0]["steps"].append({"action": "flow", "flow": "sign_in", "args": {}}), "loop"),
        (lambda p: p["pages"][0]["elements"].pop(0), "does not exist"),
        (lambda p: p["pages"][0].update(id="class"), "not a valid Python name"),
        (lambda p: p["tests"].append(copy.deepcopy(p["tests"][0])), "used twice"),
        (lambda p: p["tests"][0]["steps"][0]["args"].pop("password"), "needs input 'password'"),
    ],
)
def test_broken_projects_do_not_export(project, change, message):
    change(project)
    with pytest.raises(ValueError, match=message):
        export(project)
