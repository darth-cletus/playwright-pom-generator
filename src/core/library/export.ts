// The one exporter: project in, pytest + Playwright project out. Ported from export() in
// docs/redesign/contract/reference_exporter.py. Its output for example-project.json must equal
// docs/redesign/contract/expected-export byte for byte (SPEC X1, X2).
import type {DataTable, Flow, Project, Selector, Step, Test, Value} from './types';
import {byCodePoint, envVar, exportVersion, hasGap, validate, variablesUsed} from './validate';

export const note = 'Generated from the test library. Do not edit: the next export replaces this file.';
const header = `# ${note}\n`;

export interface LeftOut {
  test: string;
  reason: string;
}

export interface ExportReport {
  included: string[];
  leftOut: LeftOut[];
  warnings: string[];
}

export type ExportResult =
  | {ok: true; files: Record<string, string>; report: ExportReport}
  | {ok: false; errors: string[]};

/** Python's json.dumps(value, ensure_ascii=False) for strings. */
function text(value: string): string {
  return JSON.stringify(value);
}

function sorted(values: Iterable<string>): string[] {
  return [...new Set(values)].sort(byCodePoint);
}

export function className(pageId: string): string {
  return pageId.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
}

// Python's str.split() with no argument: these are the characters str.isspace() accepts.
const pythonSpace = /[\t\n\v\f\r\x1c-\x20\x85\xa0\u1680\u2000-\u200a\u2028\u2029\u202f\u205f\u3000]+/u;

function oneLine(value: string): string {
  return value.split(pythonSpace).filter(Boolean).join(' ');
}

function locator(selectors: readonly Selector[]): string {
  const one = (selector: Selector): string => {
    if (selector.by === 'role') return `page.get_by_role(${text(selector.role)}, name=${text(selector.value)})`;
    if (selector.by === 'label' || selector.by === 'text' || selector.by === 'placeholder') {
      return `page.get_by_${selector.by}(${text(selector.value)})`;
    }
    if (selector.by === 'test_id') return `page.get_by_test_id(${text(selector.value)})`;
    const cssOrXpath = selector.by === 'css' ? selector.value : `xpath=${selector.value}`;
    return `page.locator(${text(cssOrXpath)})`;
  };
  const [first, ...backups] = selectors;
  if (!first) throw new Error('An element needs a selector.');
  let code = one(first);
  for (const backup of backups) code += `.or_(\n            ${one(backup)}\n        )`;
  return code + (backups.length ? '.first' : '');
}

function pageFile(page: Project['pages'][number]): string {
  const lines = [header, 'from playwright.sync_api import Page\n\n\n', `class ${className(page.id)}:\n`];
  if (page.path !== null) lines.push(`    path = ${text(page.path)}\n\n`);
  lines.push('    def __init__(self, page: Page) -> None:\n        self.page = page\n');
  for (const element of page.elements) lines.push(`        self.${element.id} = ${locator(element.selectors)}\n`);
  lines.push(page.path !== null
    ? '\n    def open(self) -> None:\n        self.page.goto(self.path)\n'
    : '\n    def open(self, path: str) -> None:\n        self.page.goto(path)\n');
  return lines.join('');
}

/** Turns steps into lines, and remembers which imports they need. */
class Body {
  readonly lines: string[] = [];
  readonly pages = new Set<string>();
  readonly usedFlows = new Set<string>();
  readonly fixtures = new Set<string>();
  expect = false;
  re = false;
  pytest = false;

  constructor(private readonly flows: ReadonlyMap<string, Flow>) {}

  value(value: Value): string {
    if ('literal' in value) return text(value.literal);
    if ('var' in value) {
      this.fixtures.add('env');
      return `env[${text(value.var)}]`;
    }
    if ('generated' in value) {
      const [name = '', field = ''] = value.generated.split('.');
      this.fixtures.add(name);
      return `${name}[${text(field)}]`;
    }
    if ('input' in value) return value.input;
    if ('column' in value) {
      this.fixtures.add('row');
      return `row[${text(value.column)}]`;
    }
    return `f${text(value.template)}`;
  }

  private page(pageId: string, pad: string, scope: Set<string>): string {
    this.pages.add(pageId);
    if (!scope.has(pageId)) {
      this.lines.push(`${pad}${pageId} = ${className(pageId)}(page)`);
      scope.add(pageId);
    }
    return pageId;
  }

  private element(ref: string, pad: string, scope: Set<string>): string {
    const [pageId = '', element = ''] = ref.split('.');
    return `${this.page(pageId, pad, scope)}.${element}`;
  }

  add(steps: readonly Step[], pad = '    ', scope = new Set<string>()): this {
    for (const step of steps) {
      if (step.note) this.lines.push(`${pad}# ${oneLine(step.note)}`);
      switch (step.action) {
        case 'open': {
          const page = this.page(step.page, pad, scope);
          const path = step.path ? this.value(step.path) : '';
          this.lines.push(`${pad}${page}.open(${path})`);
          break;
        }
        case 'click':
          this.lines.push(`${pad}${this.element(step.element, pad, scope)}.click()`);
          break;
        case 'fill': {
          const target = this.element(step.element, pad, scope);
          this.lines.push(`${pad}${target}.fill(${this.value(step.value)})`);
          break;
        }
        case 'flow': {
          this.usedFlows.add(step.flow);
          const order = (this.flows.get(step.flow)?.inputs ?? []).map((input) => input.id);
          const args = order.filter((name) => Object.hasOwn(step.args, name))
            .map((name) => `${name}=${this.value(step.args[name] as Value)}`);
          this.lines.push(`${pad}${step.flow}(${['page', ...args].join(', ')})`);
          break;
        }
        case 'check':
          this.expect = true;
          if (step.check === 'element_visible') {
            this.lines.push(`${pad}expect(${this.element(step.element, pad, scope)}).to_be_visible()`);
          } else if (step.check === 'text_visible') {
            this.lines.push(`${pad}expect(page.get_by_text(${this.value(step.value)})).to_be_visible()`);
          } else {
            this.re = true;
            this.lines.push(`${pad}expect(page).to_have_url(re.compile(re.escape(${this.value(step.value)})))`);
          }
          break;
        case 'rule': {
          this.fixtures.add('env_name');
          const sign = step.when.is === 'equal' ? '==' : '!=';
          this.lines.push(`${pad}if env_name ${sign} ${text(step.when.value)}:`);
          this.add(step.steps, `${pad}    `, new Set(scope));
          break;
        }
        case 'gap':
          // Only drafts and previews reach here: a test with a gap is left out of a ready-only export.
          this.pytest = true;
          this.lines.push(`${pad}# Not converted: ${oneLine(step.source)}`);
          this.lines.push(`${pad}pytest.fail(${text(`Step not converted: ${oneLine(step.source)}`)})`);
          break;
      }
    }
    return this;
  }
}

function imports(bodies: readonly Body[], flows: ReadonlyMap<string, Flow>, localModule?: string): string[] {
  const pages = sorted(bodies.flatMap((body) => [...body.pages]));
  const modules = new Map<string, string[]>();
  for (const flow of sorted(bodies.flatMap((body) => [...body.usedFlows]))) {
    const module = flows.get(flow)?.module ?? '';
    if (module !== localModule) modules.set(module, [...(modules.get(module) ?? []), flow]);
  }
  return [
    ...sorted(modules.keys()).map((module) => `from flows.${module} import ${(modules.get(module) ?? []).join(', ')}\n`),
    ...pages.map((page) => `from pages.${page} import ${className(page)}\n`),
  ];
}

function flowFile(project: Project, flows: ReadonlyMap<string, Flow>, module: string): string {
  const mine = project.flows.filter((flow) => flow.module === module);
  const bodies = mine.map((flow) => new Body(flows).add(flow.steps));
  const out = [header];
  if (bodies.some((body) => body.re)) out.push('import re\n\n');
  out.push(`from playwright.sync_api import ${bodies.some((body) => body.expect) ? 'Page, expect' : 'Page'}\n`);
  const local = imports(bodies, flows, module);
  if (local.length) out.push('\n', ...local);
  mine.forEach((flow, index) => {
    const params = ['page: Page', ...flow.inputs.map((input) =>
      `${input.id}: str${input.default === undefined ? '' : ` = ${text(input.default)}`}`)];
    out.push(`\n\ndef ${flow.id}(${params.join(', ')}) -> None:\n${(bodies[index]?.lines ?? []).join('\n')}\n`);
  });
  return out.join('');
}

function testFile(project: Project, flows: ReadonlyMap<string, Flow>, test: Test): string {
  const body = new Body(flows).add(test.steps);
  const table = test.dataTable;
  const generated = project.variables.filter((variable) => variable.kind === 'generated').map((variable) => variable.id);
  const params = ['page: Page', ...['env', ...generated].filter((name) => body.fixtures.has(name)).map((name) => `${name}: dict`)];
  if (body.fixtures.has('env_name')) params.push('env_name: str');
  if (table) params.push('row: dict');

  const out = [header];
  const std = [...(table ? ['import csv\n'] : []), ...(body.re ? ['import re\n'] : []), ...(table ? ['from pathlib import Path\n'] : [])];
  if (std.length) out.push(...std, '\n');
  if (test.tags.length || table || body.pytest) out.push('import pytest\n');
  out.push(`from playwright.sync_api import ${body.expect ? 'Page, expect' : 'Page'}\n`);
  const local = imports([body], flows);
  if (local.length) out.push('\n', ...local);
  if (table) {
    out.push(`\nDATA = Path(__file__).parents[2] / "data" / "${table}.csv"\n`
      + 'with DATA.open(newline="", encoding="utf-8") as file:\n    ROWS = list(csv.DictReader(file))\n');
  }
  out.push('\n\n');
  out.push(...test.tags.map((tag) => `@pytest.mark.${tag}\n`));
  if (table) out.push('@pytest.mark.parametrize("row", ROWS)\n');
  out.push(`def test_${test.id}(${params.join(', ')}) -> None:\n${body.lines.join('\n')}\n`);
  return out.join('');
}

function conftest(project: Project): string {
  const generated = project.variables.filter((variable) => variable.kind === 'generated');
  let out = `${header}import json
import os
${generated.length ? 'import secrets\n' : ''}from pathlib import Path

import pytest

ENVIRONMENTS = json.loads((Path(__file__).parent / "environments.json").read_text(encoding="utf-8"))


class Values(dict):
    """Values read once from environment variables. A missing one fails only the tests that use it."""

    def __init__(self, env_name, names):
        super().__init__({key: os.environ[name] for key, name in names.items() if os.environ.get(name)})
        self.env_name = env_name
        self.names = names

    def __missing__(self, key):
        name = self.names.get(key)
        problem = f"set the environment variable {name}" if name else "no environment variable is named"
        pytest.fail(f"{key} on {self.env_name}: {problem}", pytrace=False)


def pytest_addoption(parser):
    parser.addoption("--env", choices=ENVIRONMENTS, default=${text(project.project.defaultEnvironment)})


@pytest.fixture(scope="session")
def env_name(pytestconfig):
    return pytestconfig.getoption("--env")


@pytest.fixture(scope="session")
def env(env_name):
    return Values(env_name, ENVIRONMENTS[env_name])


@pytest.fixture(scope="session")
def base_url(pytestconfig, env):
    return pytestconfig.getoption("base_url") or env["base_url"]
`;
  for (const variable of generated) {
    out += `

@pytest.fixture
def ${variable.id}():
    """New values for each test, so repeated runs never clash."""
    return {
        "email": f"${variable.emailPrefix}{secrets.token_hex(4)}@${variable.emailDomain}",
        "password": f"${variable.passwordPrefix}{secrets.token_urlsafe(12)}",
    }
`;
  }
  return out;
}

/** Python's csv.writer with lineterminator="\n" and the default excel dialect. */
function csvText(table: DataTable): string {
  const field = (value: string): string => (/[,"\r\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
  return [table.columns, ...table.rows]
    .map((row) => (row.length === 1 && row[0] === '' ? '""' : row.map(field).join(',')))
    .map((line) => `${line}\n`).join('');
}

/**
 * Export a project. Errors from validate() stop the export (X4). By default only tests whose export
 * version is ready are included, and each test left out is listed with its reason (X3).
 */
export function exportProject(project: Project, options: {readyOnly?: boolean} = {}): ExportResult {
  const readyOnly = options.readyOnly ?? true;
  const {errors, warnings} = validate(project);
  if (errors.length) return {ok: false, errors};
  const flows = new Map(project.flows.map((flow) => [flow.id, flow]));
  const variables = new Map(project.variables.map((variable) => [variable.id, variable]));
  const defaultEnv = project.project.defaultEnvironment;
  const nameFor = (id: string, env: string): string | null => {
    const variable = variables.get(id);
    return variable?.kind === 'env' ? envVar(variable, env, defaultEnv) : null;
  };

  const included: Test[] = [];
  const leftOut: LeftOut[] = [];
  for (const test of project.tests) {
    const exported = !readyOnly && !test.archived ? test : exportVersion(test);
    if (!exported) {
      leftOut.push({test: test.id, reason: test.archived ? 'archived' : `status is ${test.status}`});
      continue;
    }
    if (readyOnly && hasGap(exported.steps)) {
      leftOut.push({test: test.id, reason: 'has steps that were not converted'});
      continue;
    }
    const used = sorted([...variablesUsed(exported.steps, flows), 'base_url']);
    const missing = used.filter((id) => nameFor(id, defaultEnv) === null);
    if (missing.length) {
      leftOut.push({test: test.id, reason: `no environment variable for ${missing.join(', ')}`});
      continue;
    }
    if (exported !== test) warnings.push(`test ${test.id}: exports ready version ${exported.version}, not draft version ${test.version}`);
    included.push(exported);
    for (const env of project.environments) {
      const gaps = used.filter((id) => nameFor(id, env.id) === null);
      if (gaps.length) warnings.push(`test ${test.id}: no environment variable for ${gaps.join(', ')} on ${env.id}`);
    }
  }

  const settings: Record<string, Record<string, string>> = {};
  for (const env of project.environments) {
    const found: Record<string, string> = {};
    for (const variable of project.variables) {
      if (variable.kind !== 'env') continue;
      const name = envVar(variable, env.id, defaultEnv);
      if (name !== null) found[variable.id] = name;
    }
    settings[env.id] = found;
  }
  const markers = sorted(included.flatMap((test) => test.tags)).map((tag) => `    "${tag}: tag from the test library",\n`).join('');
  const files: Record<string, string> = {
    'pyproject.toml': `${header}[tool.pytest.ini_options]\ntestpaths = ["tests"]\npythonpath = ["."]\n`
      + `addopts = "--strict-markers --import-mode=importlib"\nmarkers = [\n${markers}]\n`,
    'requirements.txt': 'pytest\npytest-playwright\n',
    'environments.json': `${JSON.stringify(settings, null, 2)}\n`,
    'conftest.py': conftest(project),
    'pages/__init__.py': '',
    'flows/__init__.py': '',
  };
  for (const page of project.pages) files[`pages/${page.id}.py`] = pageFile(page);
  for (const module of sorted(project.flows.map((flow) => flow.module))) files[`flows/${module}.py`] = flowFile(project, flows, module);
  for (const test of included) files[`tests/${test.suite}/test_${test.id}.py`] = testFile(project, flows, test);
  for (const table of project.dataTables) {
    if (included.some((test) => test.dataTable === table.id)) files[`data/${table.id}.csv`] = csvText(table);
  }
  const ordered = Object.fromEntries(Object.keys(files).sort(byCodePoint).map((path) => [path, files[path] ?? '']));
  return {ok: true, files: ordered, report: {included: included.map((test) => test.id), leftOut, warnings}};
}
