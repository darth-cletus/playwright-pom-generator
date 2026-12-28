"""Checks the contract itself. Run: pip install pytest jsonschema && pytest test_contract.py"""

import copy
import importlib.util
import json
import re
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
    find(project["variables"], "guest_email")["names"]["staging"] = None
    _, report = export(project)
    assert {"test": "guest_checkout", "reason": "no environment variable for guest_email"} in report["leftOut"]


def test_missing_value_elsewhere_is_a_warning(project):
    _, report = export(project)
    assert "test sign_in: no environment variable for customer_password on production" in report["warnings"]


def test_no_entry_means_same_as_default(project):
    files, _ = export(project)
    environments = json.loads(files["environments.json"])
    assert environments["production"]["guest_email"] == "SHOP_GUEST_EMAIL"
    assert "customer_password" not in environments["production"]


def test_export_holds_environment_variable_names_only(project):
    files, _ = export(project)
    for names in json.loads(files["environments.json"]).values():
        assert all(re.fullmatch(r"[A-Z_][A-Z0-9_]*", name) for name in names.values())


@pytest.mark.parametrize(
    "variable",
    [
        {"id": "base_url", "kind": "set", "values": {"staging": "https://staging.shop.example.com"}},
        {"id": "base_url", "kind": "env", "names": {"staging": "https://staging.shop.example.com"}},
    ],
)
def test_schema_rejects_stored_values(project, variable):
    project["variables"][0] = variable
    assert list(jsonschema.Draft202012Validator(SCHEMA).iter_errors(project))


def load_conftest(tmp_path, project):
    files, _ = export(project)
    for name in ("conftest.py", "environments.json"):
        (tmp_path / name).write_text(files[name], encoding="utf-8")
    spec = importlib.util.spec_from_file_location("exported_conftest", tmp_path / "conftest.py")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_exported_values_come_from_the_environment(tmp_path, project, monkeypatch):
    monkeypatch.setenv("SHOP_CUSTOMER_EMAIL", "customer@example.com")
    monkeypatch.delenv("SHOP_STAGING_PASSWORD", raising=False)
    conftest = load_conftest(tmp_path, project)
    staging = conftest.Values("staging", conftest.ENVIRONMENTS["staging"])
    assert staging["customer_email"] == "customer@example.com"
    with pytest.raises(pytest.fail.Exception, match="customer_password on staging: set the environment variable SHOP_STAGING_PASSWORD"):
        staging["customer_password"]
    production = conftest.Values("production", conftest.ENVIRONMENTS["production"])
    with pytest.raises(pytest.fail.Exception, match="customer_password on production: no environment variable is named"):
        production["customer_password"]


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
        (lambda p: p["variables"][1]["names"].update(qa="SHOP_QA_EMAIL"), "environment 'qa' does not exist"),
        (lambda p: p["variables"][1]["names"].update(staging="shop email"), "not a valid environment variable name"),
        (lambda p: p["variables"].pop(0), "'base_url' must be an environment variable reference"),
    ],
)
def test_broken_projects_do_not_export(project, change, message):
    change(project)
    with pytest.raises(ValueError, match=message):
        export(project)
