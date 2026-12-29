"""Reference exporter: project JSON in, pytest + Playwright project out.

This is an executable specification. Port its behavior to the product's own
language, or call it, but keep the output identical for example-project.json.

    python reference_exporter.py example-project.json OUTPUT_DIR
"""

import csv
import io
import json
import keyword
import re
import sys
from pathlib import Path

NOTE = "Generated from the test library. Do not edit: the next export replaces this file."
HEADER = f"# {NOTE}\n"


def text(value):
    return json.dumps(value, ensure_ascii=False)


def class_name(page_id):
    return "".join(part.capitalize() for part in page_id.split("_"))


def export_version(test):
    """The version of a test that the export uses, or None.

    A ready test exports itself. A draft exports its latest ready version from history, under its
    current ID, suite and tags. Archived tests, and tests with no ready version, export nothing.
    """
    if test.get("archived"):
        return None
    if test["status"] == "ready":
        return test
    ready = [v for v in test.get("history", []) if v["status"] == "ready"]
    if test["status"] != "draft" or not ready:
        return None
    merged = {k: v for k, v in test.items() if k not in ("dataTable", "history")}
    merged.update({k: v for k, v in ready[-1].items() if k != "savedAt"})
    return merged


# --- validation -----------------------------------------------------------


def walk(steps):
    for step in steps:
        yield step
        yield from walk(step.get("steps", []))


def has_gap(steps):
    """True when a sequence holds a step that was not converted on import (SPEC X7)."""
    return any(step["action"] == "gap" for step in walk(steps))


def values_in(step):
    for key in ("value", "path"):
        if isinstance(step.get(key), dict):
            yield step[key]
    yield from step.get("args", {}).values()


def validate(project):
    """Return (errors, warnings). Errors stop the export."""
    errors, warnings = [], []
    pages = {p["id"]: {e["id"] for e in p["elements"]} for p in project["pages"]}
    paths = {p["id"]: p["path"] for p in project["pages"]}
    flows = {f["id"]: f for f in project["flows"]}
    variables = {v["id"]: v for v in project["variables"]}
    tables = {t["id"]: t["columns"] for t in project["dataTables"]}

    groups = {key: project[key] for key in ("pages", "flows", "variables", "dataTables", "suites")}
    for suite in project["suites"]:
        groups[f"tests in {suite['id']}"] = [t for t in project["tests"] if t["suite"] == suite["id"]]
    for page in project["pages"]:
        groups[f"elements in {page['id']}"] = page["elements"]
    for kind, items in groups.items():
        seen = set()
        for item in items:
            name = item["id"]
            if not re.fullmatch(r"[a-z][a-z0-9_]*", name) or keyword.iskeyword(name):
                errors.append(f"{kind}: '{name}' is not a valid Python name")
            if name in seen:
                errors.append(f"{kind}: '{name}' is used twice")
            seen.add(name)

    environments = {e["id"] for e in project["environments"]}
    suites = {s["id"] for s in project["suites"]}
    if project["project"]["defaultEnvironment"] not in environments:
        errors.append(f"project: default environment '{project['project']['defaultEnvironment']}' does not exist")
    for table in project["dataTables"]:
        seen = set()
        for column in table["columns"]:
            if column in seen:
                errors.append(f"data table {table['id']}: column '{column}' is used twice")
            seen.add(column)
        for number, row in enumerate(table["rows"], 1):
            if len(row) != len(table["columns"]):
                errors.append(
                    f"data table {table['id']}: row {number} has {len(row)} cells, not {len(table['columns'])}"
                )
    for kind, items in (("page", project["pages"]), ("flow", project["flows"]), ("test", project["tests"])):
        for item in items:
            numbers = [v["version"] for v in item.get("history", [])] + [item["version"]]
            if any(a >= b for a, b in zip(numbers, numbers[1:])):
                errors.append(f"{kind} {item['id']}: history versions must increase and stay below {item['version']}")
    if variables.get("base_url", {}).get("kind") != "env":
        errors.append("variables: 'base_url' must be an environment variable reference")
    for variable in project["variables"]:
        for env, name in variable.get("names", {}).items():
            if env not in environments:
                errors.append(f"variable {variable['id']}: environment '{env}' does not exist")
            if name is not None and not re.fullmatch(r"[A-Z_][A-Z0-9_]*", name):
                errors.append(f"variable {variable['id']}: '{name}' is not a valid environment variable name")

    def check(owner, steps, inputs, columns):
        for step in walk(steps):
            if "element" in step:
                page, _, element = step["element"].partition(".")
                if element not in pages.get(page, set()):
                    errors.append(f"{owner}: element '{step['element']}' does not exist")
            if step["action"] == "open":
                if step["page"] not in pages:
                    errors.append(f"{owner}: page '{step['page']}' does not exist")
                elif paths[step["page"]] is None and "path" not in step:
                    errors.append(f"{owner}: page '{step['page']}' needs a path to open")
            if step["action"] == "rule" and step["when"]["value"] not in environments:
                errors.append(f"{owner}: environment '{step['when']['value']}' does not exist")
            if step["action"] == "flow":
                flow = flows.get(step["flow"])
                if flow is None:
                    errors.append(f"{owner}: flow '{step['flow']}' does not exist")
                else:
                    known = {i["id"] for i in flow["inputs"]}
                    needed = {i["id"] for i in flow["inputs"] if "default" not in i}
                    for missing in sorted(needed - set(step["args"])):
                        errors.append(f"{owner}: flow '{step['flow']}' needs input '{missing}'")
                    for extra in sorted(set(step["args"]) - known):
                        errors.append(f"{owner}: flow '{step['flow']}' has no input '{extra}'")
            for value in values_in(step):
                if "var" in value and variables.get(value["var"], {}).get("kind") != "env":
                    errors.append(f"{owner}: variable '{value['var']}' does not exist")
                if "generated" in value:
                    name, _, field = value["generated"].partition(".")
                    kind = variables.get(name, {}).get("kind")
                    if kind != "generated" or field not in ("email", "password"):
                        errors.append(f"{owner}: generated value '{value['generated']}' does not exist")
                if "input" in value and value["input"] not in inputs:
                    errors.append(f"{owner}: input '{value['input']}' does not exist")
                if "column" in value and value["column"] not in columns:
                    errors.append(f"{owner}: column '{value['column']}' does not exist")
                for name in re.findall(r"{(\w+)}", value.get("template", "")):
                    if name not in inputs:
                        errors.append(f"{owner}: template uses unknown input '{name}'")

    for flow in project["flows"]:
        check(f"flow {flow['id']}", flow["steps"], {i["id"] for i in flow["inputs"]}, set())
        if has_gap(flow["steps"]):
            errors.append(f"flow {flow['id']}: has a step that was not converted")

        def reaches(name, trail):
            for step in walk(flows[name]["steps"]):
                if step["action"] == "flow" and step["flow"] in flows:
                    if step["flow"] in trail:
                        return [*trail, step["flow"]]
                    if found := reaches(step["flow"], [*trail, step["flow"]]):
                        return found
            return None

        if loop := reaches(flow["id"], [flow["id"]]):
            errors.append(f"flow {flow['id']}: loop {' > '.join(loop)}")

    def has_check(steps, env):
        for step in steps:
            if step["action"] == "check":
                return True
            if step["action"] == "flow" and step["flow"] in flows:
                if has_check(flows[step["flow"]]["steps"], env):
                    return True
            if step["action"] == "rule" and rule_applies(step["when"], env):
                if has_check(step["steps"], env):
                    return True
        return False

    for test in project["tests"]:
        check(f"test {test['id']}", test["steps"], set(), set(tables.get(test.get("dataTable"), [])))
        if test["suite"] not in suites:
            errors.append(f"test {test['id']}: suite '{test['suite']}' does not exist")
        if test.get("dataTable") and test["dataTable"] not in tables:
            errors.append(f"test {test['id']}: data table '{test['dataTable']}' does not exist")
        exported = export_version(test)
        if exported is not None and exported is not test:
            owner = f"test {test['id']} version {exported['version']}"
            check(owner, exported["steps"], set(), set(tables.get(exported.get("dataTable"), [])))
            if exported.get("dataTable") and exported["dataTable"] not in tables:
                errors.append(f"{owner}: data table '{exported['dataTable']}' does not exist")
        for env in project["environments"] if not errors else []:
            if test["status"] == "ready" and not has_check(test["steps"], env["id"]):
                warnings.append(f"test {test['id']}: checks nothing on {env['id']}")
    return errors, warnings


def rule_applies(when, env):
    return (env == when["value"]) == (when["is"] == "equal")


def env_var(variable, env, default_env):
    """The environment variable that holds the value on env.

    No entry means "same as the default environment". null means "missing".
    """
    return variable["names"].get(env, variable["names"].get(default_env))


def variables_used(steps, flows):
    for step in walk(steps):
        for value in values_in(step):
            if "var" in value:
                yield value["var"]
        if step["action"] == "flow":
            yield from variables_used(flows[step["flow"]]["steps"], flows)


# --- code -----------------------------------------------------------------


def locator(selectors):
    def one(s):
        if s["by"] == "role":
            return f"page.get_by_role({text(s['role'])}, name={text(s['value'])})"
        if s["by"] in ("label", "text", "placeholder"):
            return f"page.get_by_{s['by']}({text(s['value'])})"
        if s["by"] == "test_id":
            return f"page.get_by_test_id({text(s['value'])})"
        css_or_xpath = s["value"] if s["by"] == "css" else "xpath=" + s["value"]
        return f"page.locator({text(css_or_xpath)})"

    code = one(selectors[0])
    for backup in selectors[1:]:
        code += f".or_(\n            {one(backup)}\n        )"
    return code + (".first" if len(selectors) > 1 else "")


def page_file(page):
    lines = [HEADER, "from playwright.sync_api import Page\n\n\n", f"class {class_name(page['id'])}:\n"]
    if page["path"] is not None:
        lines.append(f"    path = {text(page['path'])}\n\n")
    lines.append("    def __init__(self, page: Page) -> None:\n        self.page = page\n")
    lines += [f"        self.{e['id']} = {locator(e['selectors'])}\n" for e in page["elements"]]
    if page["path"] is not None:
        lines.append("\n    def open(self) -> None:\n        self.page.goto(self.path)\n")
    else:
        lines.append("\n    def open(self, path: str) -> None:\n        self.page.goto(path)\n")
    return "".join(lines)


class Body:
    """Turns steps into lines, and remembers which imports they need."""

    def __init__(self, project):
        self.flows = {f["id"]: f for f in project["flows"]}
        self.lines, self.created = [], set()
        self.pages, self.used_flows, self.fixtures = set(), set(), set()
        self.expect = self.re = self.pytest = False

    def value(self, value):
        if "literal" in value:
            return text(value["literal"])
        if "var" in value:
            self.fixtures.add("env")
            return f"env[{text(value['var'])}]"
        if "generated" in value:
            name, field = value["generated"].split(".")
            self.fixtures.add(name)
            return f"{name}[{text(field)}]"
        if "input" in value:
            return value["input"]
        if "column" in value:
            self.fixtures.add("row")
            return f"row[{text(value['column'])}]"
        return "f" + text(value["template"])

    def page(self, page_id, pad, scope):
        self.pages.add(page_id)
        if page_id not in scope:
            self.lines.append(f"{pad}{page_id} = {class_name(page_id)}(page)")
            scope.add(page_id)
        return page_id

    def element(self, ref, pad, scope):
        page_id, element = ref.split(".")
        return f"{self.page(page_id, pad, scope)}.{element}"

    def add(self, steps, pad="    ", scope=None):
        scope = set() if scope is None else scope
        for step in steps:
            action = step["action"]
            if step.get("note"):
                self.lines.append(f"{pad}# {' '.join(step['note'].split())}")
            if action == "open":
                page = self.page(step["page"], pad, scope)
                path = self.value(step["path"]) if "path" in step else ""
                self.lines.append(f"{pad}{page}.open({path})")
            elif action == "click":
                self.lines.append(f"{pad}{self.element(step['element'], pad, scope)}.click()")
            elif action == "fill":
                target = self.element(step["element"], pad, scope)
                self.lines.append(f"{pad}{target}.fill({self.value(step['value'])})")
            elif action == "flow":
                self.used_flows.add(step["flow"])
                order = [i["id"] for i in self.flows[step["flow"]]["inputs"]]
                args = [f"{k}={self.value(step['args'][k])}" for k in order if k in step["args"]]
                self.lines.append(f"{pad}{step['flow']}({', '.join(['page', *args])})")
            elif action == "check":
                self.expect = True
                if step["check"] == "element_visible":
                    target = self.element(step["element"], pad, scope)
                    self.lines.append(f"{pad}expect({target}).to_be_visible()")
                elif step["check"] == "text_visible":
                    code = self.value(step["value"])
                    self.lines.append(f"{pad}expect(page.get_by_text({code})).to_be_visible()")
                elif step["check"] == "url_contains":
                    self.re = True
                    code = self.value(step["value"])
                    self.lines.append(f"{pad}expect(page).to_have_url(re.compile(re.escape({code})))")
                else:
                    raise ValueError(f"Unknown check: {step['check']}")
            elif action == "rule":
                self.fixtures.add("env_name")
                sign = "==" if step["when"]["is"] == "equal" else "!="
                self.lines.append(f"{pad}if env_name {sign} {text(step['when']['value'])}:")
                self.add(step["steps"], pad + "    ", set(scope))
            elif action == "gap":
                # Only drafts and previews reach here: a test with a gap is left out of a ready-only export.
                self.pytest = True
                source = " ".join(step["source"].split())
                self.lines.append(f"{pad}# Not converted: {source}")
                self.lines.append(f"{pad}pytest.fail({text('Step not converted: ' + source)})")
            else:
                raise ValueError(f"Unknown action: {action}")
        return self


def imports(bodies, flows, local_module=None):
    pages = sorted({p for b in bodies for p in b.pages})
    used = {f for b in bodies for f in b.used_flows}
    modules = {}
    for flow in sorted(used):
        if flows[flow]["module"] != local_module:
            modules.setdefault(flows[flow]["module"], []).append(flow)
    out = [f"from flows.{m} import {', '.join(names)}\n" for m, names in sorted(modules.items())]
    out += [f"from pages.{p} import {class_name(p)}\n" for p in pages]
    return out


def flow_file(project, module):
    flows = {f["id"]: f for f in project["flows"]}
    mine = [f for f in project["flows"] if f["module"] == module]
    bodies = [Body(project).add(f["steps"]) for f in mine]
    out = [HEADER]
    if any(b.re for b in bodies):
        out.append("import re\n\n")
    names = "Page, expect" if any(b.expect for b in bodies) else "Page"
    out.append(f"from playwright.sync_api import {names}\n")
    local = imports(bodies, flows, module)
    out += ["\n", *local] if local else []
    for flow, body in zip(mine, bodies):
        params = ["page: Page"]
        for item in flow["inputs"]:
            default = f" = {text(item['default'])}" if "default" in item else ""
            params.append(f"{item['id']}: str{default}")
        out.append(f"\n\ndef {flow['id']}({', '.join(params)}) -> None:\n" + "\n".join(body.lines) + "\n")
    return "".join(out)


def test_file(project, test):
    flows = {f["id"]: f for f in project["flows"]}
    body = Body(project).add(test["steps"])
    table = test.get("dataTable")
    generated = [v["id"] for v in project["variables"] if v["kind"] == "generated"]
    params = ["page: Page"]
    params += [f"{n}: dict" for n in ["env", *generated] if n in body.fixtures]
    params += ["env_name: str"] if "env_name" in body.fixtures else []
    params += ["row: dict"] if table else []

    out = [HEADER]
    std = (["import csv\n"] if table else []) + (["import re\n"] if body.re else [])
    std += ["from pathlib import Path\n"] if table else []
    out += [*std, "\n"] if std else []
    out += ["import pytest\n"] if test["tags"] or table or body.pytest else []
    out.append(f"from playwright.sync_api import {'Page, expect' if body.expect else 'Page'}\n")
    local = imports([body], flows)
    out += ["\n", *local] if local else []
    if table:
        out.append(
            f'\nDATA = Path(__file__).parents[2] / "data" / "{table}.csv"\n'
            'with DATA.open(newline="", encoding="utf-8") as file:\n    ROWS = list(csv.DictReader(file))\n'
        )
    out.append("\n\n")
    out += [f"@pytest.mark.{tag}\n" for tag in test["tags"]]
    out += ['@pytest.mark.parametrize("row", ROWS)\n'] if table else []
    out.append(f"def test_{test['id']}({', '.join(params)}) -> None:\n" + "\n".join(body.lines) + "\n")
    return "".join(out)


def conftest(project):
    generated = [v for v in project["variables"] if v["kind"] == "generated"]
    secrets = "import secrets\n" if generated else ""
    out = f"""{HEADER}import json
import os
{secrets}from pathlib import Path

import pytest

ENVIRONMENTS = json.loads((Path(__file__).parent / "environments.json").read_text(encoding="utf-8"))


class Values(dict):
    \"\"\"Values read once from environment variables. A missing one fails only the tests that use it.\"\"\"

    def __init__(self, env_name, names):
        super().__init__({{key: os.environ[name] for key, name in names.items() if os.environ.get(name)}})
        self.env_name = env_name
        self.names = names

    def __missing__(self, key):
        name = self.names.get(key)
        problem = f"set the environment variable {{name}}" if name else "no environment variable is named"
        pytest.fail(f"{{key}} on {{self.env_name}}: {{problem}}", pytrace=False)


def pytest_addoption(parser):
    parser.addoption("--env", choices=ENVIRONMENTS, default={text(project["project"]["defaultEnvironment"])})


@pytest.fixture(scope="session")
def env_name(pytestconfig):
    return pytestconfig.getoption("--env")


@pytest.fixture(scope="session")
def env(env_name):
    return Values(env_name, ENVIRONMENTS[env_name])


@pytest.fixture(scope="session")
def base_url(pytestconfig, env):
    return pytestconfig.getoption("base_url") or env["base_url"]
"""
    for v in generated:
        out += f'''

@pytest.fixture
def {v["id"]}():
    """New values for each test, so repeated runs never clash."""
    return {{
        "email": f"{v["emailPrefix"]}{{secrets.token_hex(4)}}@{v["emailDomain"]}",
        "password": f"{v["passwordPrefix"]}{{secrets.token_urlsafe(12)}}",
    }}
'''
    return out


def export(project, ready_only=True):
    """Return ({path: contents}, report)."""
    errors, warnings = validate(project)
    if errors:
        raise ValueError("Cannot export:\n- " + "\n- ".join(errors))
    flows = {f["id"]: f for f in project["flows"]}
    variables = {v["id"]: v for v in project["variables"]}
    default_env = project["project"]["defaultEnvironment"]
    included, left_out = [], []
    for test in project["tests"]:
        exported = test if not ready_only and not test.get("archived") else export_version(test)
        if exported is None:
            reason = "archived" if test.get("archived") else f"status is {test['status']}"
            left_out.append({"test": test["id"], "reason": reason})
            continue
        if ready_only and has_gap(exported["steps"]):
            left_out.append({"test": test["id"], "reason": "has steps that were not converted"})
            continue
        used = sorted({v for v in variables_used(exported["steps"], flows)} | {"base_url"})
        missing = [v for v in used if env_var(variables[v], default_env, default_env) is None]
        if missing:
            left_out.append({"test": test["id"], "reason": f"no environment variable for {', '.join(missing)}"})
        else:
            if exported is not test:
                warnings.append(
                    f"test {test['id']}: exports ready version {exported['version']}, not draft version {test['version']}"
                )
            included.append(exported)
            for env in project["environments"]:
                gaps = [v for v in used if env_var(variables[v], env["id"], default_env) is None]
                if gaps:
                    names = ", ".join(gaps)
                    warnings.append(f"test {test['id']}: no environment variable for {names} on {env['id']}")

    settings = {}
    for env in project["environments"]:
        found = {v["id"]: env_var(v, env["id"], default_env) for v in project["variables"] if v["kind"] == "env"}
        settings[env["id"]] = {k: v for k, v in found.items() if v is not None}
    tags = sorted({tag for t in included for tag in t["tags"]})
    markers = "".join(f'    "{tag}: tag from the test library",\n' for tag in tags)
    files = {
        "pyproject.toml": HEADER + '[tool.pytest.ini_options]\ntestpaths = ["tests"]\npythonpath = ["."]\n'
        'addopts = "--strict-markers --import-mode=importlib"\n' + f"markers = [\n{markers}]\n",
        "requirements.txt": "pytest\npytest-playwright\n",
        "environments.json": json.dumps(settings, indent=2, ensure_ascii=False) + "\n",
        "conftest.py": conftest(project),
        "pages/__init__.py": "",
        "flows/__init__.py": "",
    }
    for page in project["pages"]:
        files[f"pages/{page['id']}.py"] = page_file(page)
    for module in sorted({f["module"] for f in project["flows"]}):
        files[f"flows/{module}.py"] = flow_file(project, module)
    for test in included:
        files[f"tests/{test['suite']}/test_{test['id']}.py"] = test_file(project, test)
    for table in project["dataTables"]:
        if any(t.get("dataTable") == table["id"] for t in included):
            buffer = io.StringIO()
            csv.writer(buffer, lineterminator="\n").writerows([table["columns"], *table["rows"]])
            files[f"data/{table['id']}.csv"] = buffer.getvalue()
    report = {"included": [t["id"] for t in included], "leftOut": left_out, "warnings": warnings}
    return dict(sorted(files.items())), report


def usage(project, element):
    """Flows and tests that a change to one element reaches, directly or through flows."""
    flows = {f["id"]: f for f in project["flows"]}

    def uses(steps):
        return any(
            s.get("element") == element or (s["action"] == "flow" and uses(flows[s["flow"]]["steps"]))
            for s in walk(steps)
        )

    def test_uses(test):
        exported = export_version(test)
        return uses(test["steps"]) or (exported is not None and exported is not test and uses(exported["steps"]))

    return {
        "flows": [f["id"] for f in project["flows"] if uses(f["steps"])],
        "tests": [t["id"] for t in project["tests"] if test_uses(t)],
    }


if __name__ == "__main__":
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    files, report = export(json.loads(source.read_text(encoding="utf-8")))
    for name, contents in files.items():
        path = target / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(contents, encoding="utf-8")
    print(json.dumps(report, indent=2))
