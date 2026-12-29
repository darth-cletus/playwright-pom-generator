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
        (lambda p: p["project"].update(defaultEnvironment="qa"), "default environment 'qa' does not exist"),
        (lambda p: p["tests"][0].update(suite="payments"), "suite 'payments' does not exist"),
        (lambda p: p["tests"][3]["steps"][3]["when"].update(value="qa"), "environment 'qa' does not exist"),
        (lambda p: p["dataTables"][0]["rows"][1].pop(), "row 2 has 2 cells, not 3"),
        (lambda p: p["dataTables"][0]["columns"].append("country"), "column 'country' is used twice"),
    ],
)
def test_broken_projects_do_not_export(project, change, message):
    change(project)
    with pytest.raises(ValueError, match=message):
        export(project)


SAVED = "2026-12-28T10:15:00Z"


def start_draft(test, steps):
    """Edit a ready test the way the product does (SPEC E3): the ready state moves into history."""
    kept = {k: test[k] for k in ("name", "status", "version", "steps")}
    test["history"] = [*test.get("history", []), {**kept, "savedAt": SAVED}]
    test.update(status="draft", version=test["version"] + 1, steps=steps)


def test_history_and_archive_match_schema(project):
    page = find(project["pages"], "home_page")
    page["history"] = [{k: page[k] for k in ("name", "path", "elements")} | {"version": 1, "savedAt": SAVED}]
    page["version"] = 2
    flow = find(project["flows"], "add_item_to_cart")
    flow["history"] = [{k: flow[k] for k in ("name", "module", "inputs", "steps")} | {"version": 1, "savedAt": SAVED}]
    flow["version"] = 2
    start_draft(find(project["tests"], "sign_in"), [])
    find(project["tests"], "order_history")["archived"] = True
    jsonschema.Draft202012Validator(SCHEMA).validate(project)
    assert validate(project)[0] == []


def test_schema_rejects_suite_in_a_test_version(project):
    test = find(project["tests"], "sign_in")
    start_draft(test, [])
    test["history"][0]["suite"] = "accounts"
    assert list(jsonschema.Draft202012Validator(SCHEMA).iter_errors(project))


def test_draft_exports_its_last_ready_version(project):
    before, _ = export(project)
    start_draft(find(project["tests"], "sign_in"), [{"action": "open", "page": "home_page"}])
    after, report = export(project)
    assert after == before
    assert "test sign_in: exports ready version 1, not draft version 2" in report["warnings"]
    assert "sign_in" in report["included"]


def test_draft_without_a_ready_version_is_left_out(project):
    _, report = export(project)
    assert {"test": "gift_card_payment", "reason": "status is draft"} in report["leftOut"]


def test_needs_update_is_left_out_even_with_a_ready_version(project):
    test = find(project["tests"], "sign_in")
    start_draft(test, test["steps"])
    test["status"] = "needs_update"
    files, report = export(project)
    assert {"test": "sign_in", "reason": "status is needs_update"} in report["leftOut"]
    assert "tests/accounts/test_sign_in.py" not in files


def test_archived_tests_are_left_out(project):
    find(project["tests"], "delivery_address_rules")["archived"] = True
    files, report = export(project)
    assert {"test": "delivery_address_rules", "reason": "archived"} in report["leftOut"]
    assert "data/delivery_addresses.csv" not in files


def test_exported_history_version_is_checked(project):
    test = find(project["tests"], "order_history")
    start_draft(test, [{"action": "open", "page": "home_page"}])
    test["history"][0]["steps"].append({"action": "click", "element": "home_page.wish_list_link"})
    errors, _ = validate(project)
    assert "test order_history version 1: element 'home_page.wish_list_link' does not exist" in errors


def test_usage_includes_exported_history_versions(project):
    start_draft(find(project["tests"], "sign_in"), [{"action": "open", "page": "home_page"}])
    assert "sign_in" in usage(project, "sign_in_page.email")["tests"]


@pytest.mark.parametrize("versions", [[1, 1], [2, 1], [3]])
def test_history_versions_must_increase(project, versions):
    flow = find(project["flows"], "sign_in")
    kept = {k: flow[k] for k in ("name", "module", "inputs", "steps")}
    flow["history"] = [{**kept, "version": v, "savedAt": SAVED} for v in versions]
    flow["version"] = 2
    errors, _ = validate(project)
    assert "flow sign_in: history versions must increase and stay below 2" in errors



GAP = {"action": "gap", "source": "assertTitle | Example Shop"}


def test_schema_accepts_an_imported_gap_with_its_original_text(project):
    find(project["tests"], "gift_card_payment")["steps"].append(dict(GAP))
    jsonschema.Draft202012Validator(SCHEMA).validate(project)
    find(project["tests"], "gift_card_payment")["steps"][-1]["source"] = " "
    assert list(jsonschema.Draft202012Validator(SCHEMA).iter_errors(project))


def test_test_with_a_gap_is_left_out_until_the_gap_is_replaced(project):
    find(project["tests"], "sign_in")["steps"].append(dict(GAP))
    files, report = export(project)
    assert {"test": "sign_in", "reason": "has steps that were not converted"} in report["leftOut"]
    assert "tests/accounts/test_sign_in.py" not in files
    preview, _ = export(project, ready_only=False)
    code = preview["tests/accounts/test_sign_in.py"]
    assert "import pytest\n" in code
    assert '    # Not converted: assertTitle | Example Shop\n    pytest.fail("Step not converted: assertTitle | Example Shop")\n' in code


def test_gap_in_a_flow_stops_the_export(project):
    find(project["flows"], "sign_in")["steps"].append(dict(GAP))
    errors, _ = validate(project)
    assert "flow sign_in: has a step that was not converted" in errors
