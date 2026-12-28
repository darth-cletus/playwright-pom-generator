import {required} from './required';
import valuesRuntime from './runtime_values.py?raw';
import consumerRuntime from './artifact_consumers.py?raw';
import invocationRuntime from './invocation_runtime.py?raw';
import {readCrossDocumentPlan, type CrossDocumentPlan} from './cross-document';
import crossDocumentRuntime from './cross_document.py?raw';
import {resolveGeneration, type GenerationProfile} from './generation-profile';
import {pdfDependency, pdfVariables, readPdfProfile, type PdfProfile} from './pdf-profile';
import pdfRuntime from './pdf_validation.py?raw';
import documentRuntime from './document_validation.py?raw';
import {readXlsxProfile, xlsxDependencies, xlsxVariables, type XlsxProfile} from './xlsx-profile';
import xlsxRuntime from './xlsx_validation.py?raw';
import type {OrderedCase, OrderedSuite} from './ordered-execution';
import {generate, operation, pythonLocator, quote} from './python';
import {identifier} from './python-names';
import {locatorIsValid, type Locator} from './locator';
import {readWorkflow, reviewedInputs, workflowModel, type Workflow} from './workflow';

export interface TestVariant {id: string; variables: Record<string, string>; pdfVariables?: Record<string, string>; xlsxVariables?: Record<string, string>}
type CheckTarget = {step: number} | {locator: Locator};
type ExpectedValue = {variable: string} | {parameter: string};
export const elementStates = ['visible', 'hidden', 'present', 'absent', 'checked', 'enabled', 'disabled'] as const;
export const elementValues = ['text', 'containsText', 'value', 'attribute'] as const;
export type ElementCheck =
  | {kind: typeof elementStates[number]}
  | ({kind: Exclude<typeof elementValues[number], 'attribute'>} & ExpectedValue)
  | ({kind: 'attribute'; attribute: string} & ExpectedValue)
  | {kind: 'count'; count: number};
export type PageCheck = ({kind: 'title'} | {kind: 'url'}) & ExpectedValue;
export type TestCheck = {after?: number} & (
  | (ElementCheck & CheckTarget)
  | PageCheck);
export interface TestDownload {maxBytes: number; sha256Variable?: string; pdf?: PdfProfile; xlsx?: XlsxProfile}
export const parameterTypes = ['string', 'integer', 'decimal', 'boolean'] as const;
export type ParameterType = typeof parameterTypes[number];
export interface TestCase {name: string; workflow: Workflow; markers: string[]; variants: TestVariant[]; checks?: TestCheck[];
  download?: TestDownload; crossDocument?: CrossDocumentPlan; parameterTypes?: Record<string, ParameterType>}
export interface TestSuite {
  schemaVersion: 1;
  name: string;
  baseUrlVariable: string;
  mode: 'standalone' | 'existing';
  fixture: string;
  cases: TestCase[];
}

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const symbol = (value: unknown): value is string => typeof value === 'string' &&
  /^[a-z][a-z0-9_]{0,47}$/.test(value) && identifier(value) === value;
const environment = (value: unknown): value is string => typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(value);
const prohibitedFixtures = new Set(['case_id', 'case_vars', 'request', 'pytestconfig', 'tmp_path', 'monkeypatch', 'caplog',
  'capsys', 'capfd', 'record_property', 'pom_workflow_page']);
const prohibitedMarkers = new Set(['parametrize', 'usefixtures', 'filterwarnings', 'skip', 'skipif', 'xfail', 'asyncio']);

export function readCheckExpectation(value: Record<string, unknown>, stableReference = false): PageCheck | ElementCheck {
  const {kind, variable, parameter} = value;
  if (elementStates.some(state => state === kind)) return {kind: kind as typeof elementStates[number]};
  if (kind === 'count' && typeof value.count === 'number' && Number.isSafeInteger(value.count) &&
    value.count >= 0 && value.count <= 10000) return {kind, count: value.count};
  const expected = parameter === undefined && environment(variable) ? {variable}
    : variable === undefined && typeof parameter === 'string' &&
      (symbol(parameter) || stableReference && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(parameter)) ? {parameter} : undefined;
  if (expected) {
    if (kind === 'text' || kind === 'containsText' || kind === 'value') {
      return {kind, ...expected};
    }
    if (kind === 'title') return {kind, ...expected};
    if (kind === 'url') return {kind, ...expected};
    if (kind === 'attribute' && typeof value.attribute === 'string' && /^[a-zA-Z_:][a-zA-Z0-9_.:-]{0,63}$/.test(value.attribute)) {
      return {kind, attribute: value.attribute, ...expected};
    }
  }
  throw Error('Unsupported test check or expected value.');
}

function readChecks(value: unknown, workflow: Workflow, parameters: string[], executable: Workflow): TestCheck[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20) throw Error('Use at most 20 test checks per case.');
  return value.map(check => {
    if (!object(check)) throw Error('Invalid test check.');
    const {after} = check;
    if (after !== undefined && (typeof after !== 'number' || !Number.isSafeInteger(after) || after < 0 ||
      after > executable.steps.length)) throw Error('Place ordered assertions before the terminal download phase.');
    const placement = typeof after === 'number' ? {after} : {};
    const spec = readCheckExpectation(check);
    if ('parameter' in spec && (workflow.schemaVersion !== 2 || !parameters.includes(spec.parameter))) {
      throw Error('Choose an available test parameter for the assertion.');
    }
    if (spec.kind === 'title' || spec.kind === 'url') return {...spec, ...placement};
    const {step, locator} = check;
    const target: CheckTarget = workflow.schemaVersion === 2 && step === undefined && locatorIsValid(locator as Locator)
      ? {locator: locator as Locator}
      : typeof step === 'number' && Number.isSafeInteger(step) && step >= 1 && workflow.steps[step - 1]?.locator
        ? {step} : (() => {throw Error('Choose a recorded target step or a valid saved locator for the test check.');})();

    return {...spec, ...target, ...placement};
  });
}

export function workflowParameters(workflow: Workflow, ordered = false): string[] {
  return reviewedInputs(workflow, ordered);
}

function executableWorkflow(workflow: Workflow, download?: TestDownload, crossDocument?: CrossDocumentPlan): Workflow {
  if (crossDocument) return {...workflow, steps: workflow.steps.slice(0, -crossDocument.artifacts.length)};
  if (!download) return workflow;
  if (workflow.steps.at(-1)?.action !== 'download') throw Error('Download checks require a terminal recorded download link.');
  return {...workflow, steps: workflow.steps.slice(0, -1)};
}

export function readDownload(value: unknown): TestDownload | undefined {
  if (value === undefined) return;
  if (!object(value) || typeof value.maxBytes !== 'number' || !Number.isSafeInteger(value.maxBytes) ||
    value.maxBytes < 1 || value.maxBytes > 10_485_760 ||
    (value.sha256Variable !== undefined && !environment(value.sha256Variable))) {
    throw Error('Use a download byte limit from 1 to 10 MiB and an optional SHA-256 environment variable.');
  }
  if (value.pdf !== undefined && value.xlsx !== undefined) throw Error('Choose one document format for each terminal download.');
  return {maxBytes: value.maxBytes, ...(typeof value.sha256Variable === 'string' ? {sha256Variable: value.sha256Variable} : {}),
    ...(value.pdf === undefined ? {} : {pdf: readPdfProfile(value.pdf)}),
    ...(value.xlsx === undefined ? {} : {xlsx: readXlsxProfile(value.xlsx)})};
}

function documentVariables(download?: TestDownload) {
  return download?.pdf ? pdfVariables(download.pdf) : download?.xlsx ? xlsxVariables(download.xlsx) : [];
}

export function defaultTestCase(workflow: Workflow, terminalDownload = false, crossDocument?: CrossDocumentPlan, ordered = false): TestCase {
  const reviewed = readWorkflow(workflow);
  const download = terminalDownload ? {maxBytes: 1_048_576} : undefined;
  return {name: reviewed.name, workflow: reviewed, markers: [], variants: [{id: 'default', variables:
    Object.fromEntries(workflowParameters(executableWorkflow(reviewed, download, crossDocument), ordered).map(parameter =>
      [parameter, 'POM_' + parameter.toUpperCase()]))}], ...(download ? {download} : {}), ...(crossDocument ? {crossDocument} : {})};
}

export function readExecutionSettings(value: Record<string, unknown>) {
  const {mode, baseUrlVariable, fixture} = value;
  if (!environment(baseUrlVariable) || (mode !== 'standalone' && mode !== 'existing') ||
    !symbol(fixture) || prohibitedFixtures.has(fixture)) throw Error('Invalid test suite configuration.');
  return {mode, baseUrlVariable, fixture} as const;
}

function validateHeader(value: unknown): asserts value is Omit<TestSuite, 'cases'> & {cases: unknown[]} {
  if (!object(value) || value.schemaVersion !== 1 || !symbol(value.name) ||
    !Array.isArray(value.cases) || value.cases.length > 30) throw Error('Invalid test suite configuration.');
  readExecutionSettings(value);
}

function validateCaseHeader(item: unknown): asserts item is Pick<TestCase, 'name' | 'markers'> & Record<string, unknown> & {variants: unknown[]} {
  if (!object(item) || !symbol(item.name) || !Array.isArray(item.markers) || item.markers.length > 8 ||
    !item.markers.every(marker => symbol(marker) && !prohibitedMarkers.has(marker)) ||
    !Array.isArray(item.variants) || !item.variants.length || item.variants.length > 20) {
    throw Error('Invalid test case, marker, or variant list.');
  }
}

export function validateOrderedSuite(suite: OrderedSuite) {
  validateHeader(suite);
  let size = 0;
  for (const plan of suite.cases) {
    validateCaseHeader(plan);
    plan.markers = [...new Set(plan.markers)].sort();
    const actions = plan.operations.flatMap(op => 'action' in op ? [op.action] : []);
    size += actions.length * plan.variants.length;
    if (plan.operations.some(op => op.kind === 'action' && op.action.action === 'download')) {
      throw Error('A download needs a reviewed artifact producer.');
    }
    const parameters = workflowParameters({...plan.workflow, steps: actions}, true);
    if (parameters.length !== plan.slots.length || plan.slots.some(slot => !parameters.includes(slot.slot))) {
      throw Error('Use supported types for declared test parameters.');
    }
    const checks = plan.operations.filter(op => 'check' in op);
    if (checks.length > 20) throw Error('Use at most 20 test checks per case.');
    for (const op of checks) {
      const check = op.check;
      readCheckExpectation(check);
      if ('parameter' in check && (plan.workflow.schemaVersion !== 2 || !parameters.includes(check.parameter))) {
        throw Error('Choose an available test parameter for the assertion.');
      }
      if (check.kind !== 'title' && check.kind !== 'url' && !(op.target
        ? plan.operations.some(item => 'action' in item && item.occurrence === op.target && item.action.locator)
        : plan.workflow.schemaVersion === 2 && 'locator' in check && check.locator && locatorIsValid(check.locator))) {
        throw Error('Choose a recorded target step or a valid saved locator for the test check.');
      }
    }
    if (new Set(plan.variants.map(row => row.name)).size !== plan.variants.length) throw Error('Use distinct variant identifiers.');
    for (const row of plan.variants) {
      if (!symbol(row.name)) throw Error('Invalid variant identifier.');
      for (const format of ['pdf', 'xlsx'] as const) {
        const overrides = row[`${format}Variables`];
        if (overrides === undefined) continue;
        const expected = new Set(plan.operations.flatMap(op => op.kind === 'validate'
          ? (op.values ?? []).flatMap(ref => ref.kind === 'environment' && ref.override === format ? [ref.name] : []) : []));
        if (!object(overrides) || !expected.size || Object.entries(overrides).some(([key, name]) => !expected.has(key) || !environment(name))) {
          throw Error('Document variant overrides must map declared expectations to environment variable names.');
        }
      }
    }
  }
  if (new Set(suite.cases.map(plan => plan.name)).size !== suite.cases.length) throw Error('Use distinct test case names.');
  if (size > 6000) throw Error('The expanded suite exceeds 6,000 workflow steps.');
}

export function readTestSuite(value: unknown): TestSuite {
  validateHeader(value);
  const cases = value.cases.map(item => {
    validateCaseHeader(item);
    const workflow = readWorkflow(item.workflow);
    const download = readDownload(item.download);
    const crossDocument = item.crossDocument === undefined ? undefined : readCrossDocumentPlan(item.crossDocument, workflow);
    if (download && crossDocument) throw Error('Choose terminal download checks or a cross-document plan for this case.');
    const executable = executableWorkflow(workflow, download, crossDocument);
    const parameters = workflowParameters(executable);
    const typed = item.parameterTypes;
    if (typed !== undefined && (!object(typed) || Object.entries(typed).some(([name, type]) =>
      !parameters.includes(name) || !parameterTypes.includes(type as ParameterType)))) {
      throw Error('Use supported types for declared test parameters.');
    }

    const variants = item.variants.map(variant => {
      const variables = object(variant) ? variant.variables : undefined;
      if (!object(variant) || !symbol(variant.id) || !object(variables) ||
        Object.keys(variables).length !== parameters.length ||
        !parameters.every(parameter => environment(variables[parameter]))) {
        throw Error(`Variant in ${item.name} must map each workflow parameter to an environment variable.`);
      }
      const overrides: Pick<TestVariant, 'pdfVariables' | 'xlsxVariables'> = {};
      for (const format of ['pdf', 'xlsx'] as const) {
        const key = `${format}Variables` as const;
        if (variant[key] === undefined) continue;
        const entries = object(variant[key]) ? Object.entries(variant[key]) : undefined;
        const expected = new Set(documentVariables(download));
        if (!download?.[format] || !entries || !expected.size || entries.some(([name, value]) => !expected.has(name) || !environment(value))) {
          throw Error('Document variant overrides must map declared expectations to environment variable names.');
        }
        overrides[key] = Object.fromEntries(entries.sort(([left], [right]) => left.localeCompare(right))) as Record<string, string>;
      }
      return {id: variant.id, variables: Object.fromEntries(parameters.map(parameter =>
        [parameter, variables[parameter] as string])), ...overrides};
    });
    if (new Set(variants.map(variant => variant.id)).size !== variants.length) throw Error('Use distinct variant identifiers.');
    return {name: item.name, workflow, markers: [...new Set<string>(item.markers)].sort(), variants,
      checks: readChecks(item.checks, workflow, parameters, executable),
      ...(typed && Object.keys(typed).length ? {parameterTypes: typed as Record<string, ParameterType>} : {}),
      ...(download ? {download} : {}), ...(crossDocument ? {crossDocument} : {})};
  });
  if (new Set(cases.map(item => item.name)).size !== cases.length) throw Error('Use distinct test case names.');
  if (cases.reduce((sum, item) => sum + item.workflow.steps.length * item.variants.length, 0) > 6000) {
    throw Error('The expanded suite exceeds 6,000 workflow steps.');
  }
  return {schemaVersion: 1, name: value.name, baseUrlVariable: value.baseUrlVariable, mode: value.mode, fixture: value.fixture, cases};
}

export type SharedLocator = {module: string; className: string; member: string};
export interface ProjectPageExports {
  files: Record<string, string>;
  cases: ReadonlyMap<string, {actions: readonly (SharedLocator | undefined)[]; checks: readonly (SharedLocator | undefined)[]}>;
}
type CasePages = NonNullable<ReturnType<ProjectPageExports['cases']['get']>>;
const pageAlias = (target: SharedLocator) => `_pom_page_${target.module}`;
const sharedExpression = (target: SharedLocator, page: string) => `${pageAlias(target)}.${target.className}(${page}).${target.member}`;
const sharedImports = (targets: readonly (SharedLocator | undefined)[]) =>
  [...new Set(targets.flatMap(target => target ? [`from pom_pages import ${target.module} as ${pageAlias(target)}`] : []))];

const urlHelper = `@pytest.fixture
def pom_base_url():
    value = os.environ.get(BASE_URL_VARIABLE, "")
    if not value:
        pytest.fail("Missing workflow environment variable: " + BASE_URL_VARIABLE, pytrace=False)
    try:
        parsed = urlsplit(value)
        valid = parsed.scheme in ("http", "https") and parsed.hostname and parsed.username is None and parsed.password is None
    except ValueError:
        valid = False
    if not valid or parsed.query or parsed.fragment:
        pytest.fail("Use an HTTP(S) base URL without credentials, a query, or a fragment.", pytrace=False)
    return value
`;

function orderedChecks(test: TestCase) {
  const boundaries = [0];
  for (const step of executableWorkflow(test.workflow, test.download, test.crossDocument).steps) {
    boundaries.push(boundaries.at(-1)! + Number(step.action !== 'navigation' || !!step.navigation));
  }
  const checks = new Map<number, TestCheck[]>();
  for (const check of test.checks ?? []) {
    if (check.after === undefined) continue;
    const boundary = required(boundaries[check.after]);
    const group = checks.get(boundary) ?? [];
    group.push(check);
    checks.set(boundary, group);
  }
  return checks;
}

function expectation(kind: TestCheck['kind']) {
  const methods = {text: 'to_have_text', containsText: 'to_contain_text', value: 'to_have_value', attribute: 'to_have_attribute',
    present: 'to_be_attached', absent: 'to_have_count', count: 'to_have_count', title: 'to_have_title', url: 'to_have_url'};
  return methods[kind as keyof typeof methods] ?? 'to_be_' + kind;
}

function orderedModules(suite: OrderedSuite, plan: OrderedCase, pages: CasePages, options: ReturnType<typeof resolveGeneration>) {
  const async = options.execution === 'async';
  const prefix = async ? 'async ' : '', wait = async ? 'await ' : '';
  const api = `playwright.${async ? 'async' : 'sync'}_api`;
  const indent = (lines: string[], depth = 1) => lines.map(line => '    '.repeat(depth) + line);
  const actions = plan.operations.filter(op => op.kind === 'action' || op.kind === 'download');
  const checks = [...plan.operations.filter(op => op.kind === 'check'), ...plan.operations.filter(op => op.kind === 'assertion')];
  const downloads = actions.filter(op => op.kind === 'download');
  const workflow = ['from urllib.parse import urljoin, urlsplit', `from ${api} import expect`,
    'from pom_support.runtime_values import operation_operand',
    ...sharedImports(actions.map((op, i) => op.kind === 'action' ? pages.actions[i] : undefined)),
    '', '', 'class RecordedWorkflow:', '    def __init__(self, page):', '        self.page = page', '        self.opener = page',
    '', `    ${prefix}def dispatch(self, invocation, op):`];
  const branches: string[] = [];
  const branch = (id: string, lines: string[]) => branches.push(`if op["id"] == ${quote(id)}:`, ...indent(lines), '    continue');
  const member = (target: SharedLocator | undefined, receiver: string) => {
    if (!target) throw Error('Missing canonical page member.');
    return sharedExpression(target, receiver);
  };
  actions.forEach((op, index) => {
    const step = op.action;
    if (op.kind === 'download') {
      const click = member(pages.actions[index], 'workflow.page') + '.click';
      branch(op.id, [`${wait}invocation.acquire${async ? '_async' : ''}(op["artifact"]["id"], op["occurrence"], workflow.page, ${click})`]);
      return;
    }
    workflow.push(`        if op["id"] == ${quote(op.id)}:`);
    if (step.action === 'navigation') {
      if (step.navigation === 'goto') workflow.push(`            ${wait}self.page.goto(urljoin(self.page.url, ${quote(step.path!)}))`);
      if (step.navigation === 'wait') workflow.push(`            ${wait}self.page.wait_for_url(lambda url: urlsplit(url).path == ${quote(step.path!)})`);
    } else {
      if (step.action === 'download') throw Error('Missing artifact.');
      const argument = step.key ? quote(step.key) : op.value ? 'operation_operand(invocation, op)' : undefined;
      const call = operation(options, '', step.action === 'key' ? 'press' : step.action, argument, undefined,
        member(pages.actions[index], 'self.page'));
      if (step.popup === 'open') workflow.push(`            ${prefix}with self.page.expect_popup() as event:`,
        '                ' + call, `            self.page = ${wait}event.value`);
      else workflow.push('            ' + call);
      if (step.popup === 'close') workflow.push('            if not self.page.is_closed():',
        `                ${wait}self.page.close()`, '            self.page = self.opener');
    }
    workflow.push('            return');
  });
  workflow.push('        raise ValueError("Unknown browser operation.")', '');
  checks.forEach((op, i) => {
    if (op.kind !== 'assertion' && op.kind !== 'check') throw Error('Invalid assertion.');
    const check = op.check;
    const target = check.kind === 'title' || check.kind === 'url' ? 'workflow.page'
      : op.kind === 'check' && !op.target && 'locator' in check && check.locator
        ? 'workflow.page.' + pythonLocator(check.locator, 'workflow.page')
        : member(pages.checks[i], 'workflow.page');
    const name = expectation(check.kind);
    const args = check.kind === 'absent' ? '0' : (check.kind === 'attribute' ? quote(check.attribute) + ', ' : '') +
      (op.value ? 'operation_operand(invocation, op)' : '');
    branches.push(`if op["id"] == ${quote(op.id)}:`, '    try:', `        ${wait}expect(${target}).${name}(${args})`,
      '    except AssertionError:', '        pass', '    else:', '        continue',
      `    pytest.fail("Waiting assertion ${name} failed at ${op.id}", pytrace=False)`);
  });
  const fixture = suite.mode === 'existing' ? suite.fixture : async ? 'pom_base_url' : 'pom_workflow_page';
  const source = ['import json', 'import pytest', ...(async ? ['import asyncio'] : []),
    `from ${api} import expect${async ? ', async_playwright' : ''}`,
    'from pom_support.invocation_runtime import Invocation, InvocationError',
    'from pom_support.runtime_values import operation_operand, ValueResolutionError',
    ...(downloads.length ? ['from pom_support.artifact_consumers import ConsumerError, execute'] : []),
    `from pom_workflows.${plan.name} import RecordedWorkflow`,
    ...sharedImports([...pages.checks, ...actions.map((op, i) => op.kind === 'download' ? pages.actions[i] : undefined)]),
    '', `_suite = json.loads(${quote(JSON.stringify({...suite, cases: [plan]}))})`, '_case = _suite["cases"][0]', '',
    ...plan.markers.map(marker => '@pytest.mark.' + marker),
    '@pytest.mark.parametrize("_variant", _case["variants"], ids=lambda row: row["name"])',
    `def test_${plan.name}(${fixture}, _variant${downloads.length ? ', tmp_path' : ''}):`];
  const loop = ['if op["kind"] == "action":', `    ${wait}workflow.dispatch(invocation, op)`, '    continue', ...branches];
  if (downloads.length) loop.push('if op["kind"] in ("validate", "compare"):',
    `    ${async ? 'await invocation.worker(execute, ' : 'execute('}invocation, op, definitions, _variant, None)`, '    continue');
  loop.push('raise ValueError("Unknown ordered operation.")');
  const body = [`${prefix}with Invocation.from_plan(_suite, _case, variant=_variant["id"]${downloads.length ? ', parent=tmp_path' : ''}) as invocation:`,
    `    workflow = RecordedWorkflow(${async ? 'page' : '_page'})`,
    ...(options.navigationPath ? [`    ${wait}workflow.page.goto(${quote(options.navigationPath)}${options.timeoutMs ? ', timeout=' + options.timeoutMs : ''})`] : []),
    ...(downloads.length ? ['    definitions = {item["artifact"]["id"]: item["artifact"] for item in _case["operations"] if item["kind"] == "download"}'] : []),
    '    for op in _case["operations"]:', ...indent(loop, 2)];
  if (async) source.push('    async def exercise():', '        async with async_playwright() as playwright:',
    '            browser = await playwright.chromium.launch()', '            try:',
    '                context = await browser.new_context(base_url=pom_base_url)', '                try:',
    '                    page = await context.new_page()', ...(!options.navigationPath ? ['                    await page.goto(pom_base_url)'] : []),
    ...indent(body, 5), '                finally:', '                    await context.close()', '            finally:', '                await browser.close()');
  source.push('    try:', ...(async ? ['        asyncio.run(exercise())'] : [`        _page = ${fixture}`, ...indent(body, 2)]),
    `    except (InvocationError, ValueResolutionError${downloads.length ? ', ConsumerError' : ''}) as error:`,
    '        message = str(error)',
    '    except Exception:', '        message = "Workflow execution failed. Check the reviewed actions and target."',
    '    else:', '        return', '    pytest.fail(message, pytrace=False)', '');
  return {workflow: workflow.join('\n'), test: source.join('\n')};
}

function testModule(test: TestCase, suite: TestSuite, async: boolean, navigation: boolean, fixturePage: boolean,
  ordered: ReadonlyMap<number, TestCheck[]>) {
  const existing = suite.mode === 'existing';
  const imports = [...(async ? ['import asyncio'] : []), 'import pytest',
    'from pom_support.invocation_runtime import ArtifactDefinition, Invocation, InvocationError',
    'from pom_support.runtime_values import ValueResolutionError, environment_value as _workflow_env, legacy_inputs'];
  const format = test.download?.pdf ? 'pdf' : test.download?.xlsx ? 'xlsx' : undefined;
  if (test.download || test.crossDocument) imports.push('import json as _document_json',
    'from pom_support.artifact_consumers import ConsumerError, compare_plan, validate');
  if (test.checks?.length) imports.push(`from playwright.${async ? 'async' : 'sync'}_api import expect`);
  if (!existing || fixturePage) {
    imports.push(`from pom_pages.${test.name} import RecordedWorkflow`);
    if (async) imports.push('from playwright.async_api import async_playwright');
  }
  const fixture = existing ? suite.fixture : async ? 'pom_base_url' : 'pom_workflow_page';
  const cases = test.variants.map(variant =>
    `    pytest.param(${JSON.stringify(variant.variables)}${format ? ', ' + JSON.stringify(variant[`${format}Variables`] ?? {}) : ''}, ${quote(variant.id)}, id=${quote(variant.id)}),`);
  const method = test.workflow.name;
  const downloads = (test.crossDocument?.artifacts ?? (test.download ? [{
    id: 'terminal', step: test.workflow.steps.length, maxBytes: test.download.maxBytes, format: format ?? 'bin',
  }] : [])).map(item => {
    return {...item, logical: item.id, occurrence: item.id};
  });
  const lines = [...imports, '', '', ...test.markers.map(marker => '@pytest.mark.' + marker),
    `@pytest.mark.parametrize("${format ? 'case_vars,_document_vars,_variant' : 'case_vars,_variant'}", [`, ...cases, '])',
    `def test_${test.name}(${fixture}, case_vars${format ? ', _document_vars' : ''}, _variant${test.download || test.crossDocument ? ', tmp_path' : ''}):`,
    ...(fixturePage ? [`    _fixture_page = ${fixture}`] : [])];
  const declarations = downloads.map(item => `ArtifactDefinition(${quote(item.logical)}, ${quote(item.occurrence)}, ${item.maxBytes}, ${quote(item.format)})`);
  const invocation = `Invocation(${quote(test.name)}, [${declarations.join(', ')}], variant=_variant${downloads.length ? ', parent=tmp_path' : ''})`;
  const within = (body: string[]) => [`${async ? 'async ' : ''}with ${invocation} as _invocation:`,
    `    values = legacy_inputs(case_vars, ${JSON.stringify(test.parameterTypes ?? {})})`, ...body.map(line => '    ' + line)];
  const safe = (indent: string, body: string[]) => [
    indent + 'try:', ...body.map(line => indent + '    ' + line),
    indent + (downloads.length ? 'except (InvocationError, ConsumerError, ValueResolutionError) as error:' : 'except (InvocationError, ValueResolutionError) as error:'), indent + '    pytest.fail(str(error), pytrace=False)',
    indent + 'except Exception:', indent + '    pytest.fail("Workflow execution failed. Check the reviewed actions and target.", pytrace=False)',
  ];
  const checks = (page: string, selected: TestCheck[]) => selected.map(check => {
    const prefix = async ? 'await ' : '';
    const expected = 'parameter' in check ? 'values[' + quote(check.parameter) + ']'
      : 'variable' in check ? '_workflow_env(' + quote(check.variable) + ')' : '';
    if (!('locator' in check) && !('step' in check)) return `${prefix}expect(${page}).to_have_${check.kind}(${expected})`;
    const locator = `${page}.${pythonLocator('locator' in check ? check.locator : required(test.workflow.steps[check.step - 1]).locator!, page)}`;
    const args = check.kind === 'count' ? String(check.count) : check.kind === 'absent' ? '0'
      : check.kind === 'attribute' ? quote(check.attribute) + ', ' + expected : expected;
    const assertion = `${expectation(check.kind)}(${args})`;
    return `${prefix}expect(${locator}).${assertion}`;
  });
  const execute = (receiver: string, page: string) => {
    const callback = ordered.size ? [
      `${async ? 'async ' : ''}def _pom_check(index, active_page):`,
      ...[...ordered].flatMap(([index, group]) => [
        `    if index == ${index}:`, ...checks('active_page', group).map(line => '        ' + line),
      ]),
    ] : [];
    return [...callback, `${async ? 'await ' : ''}${receiver}.${method}(${ordered.size ? '_pom_check=_pom_check, ' : ''}**values)`,
      ...checks(page, (test.checks ?? []).filter(check => check.after === undefined))];
  };
  const artifact = (page: string) => {
    const acquire = (item: typeof downloads[number]) => {
      const locator = `${page}.${pythonLocator(required(test.workflow.steps[item.step - 1]).locator!, page)}`;
      return `${async ? 'await ' : ''}_invocation.acquire${async ? '_async' : ''}(${quote(item.logical)}, ${quote(item.occurrence)}, ${page}, ${locator}.click)`;
    };
    const call = (worker: string, args: string) => async
      ? `await _invocation.worker(${worker}, ${args})`
      : `${worker}(${args})`;
    if (test.crossDocument) {
      const bindings = Object.fromEntries(downloads.map(item => [item.id, item.logical]));
      return [`_plan = _document_json.loads(${quote(JSON.stringify(test.crossDocument))})`,
        ...downloads.map(acquire),
        call('compare_plan', `_invocation, "terminal_comparison", _plan, ${JSON.stringify(bindings)}`)];
    }
    if (!test.download) return [];
    const [item] = downloads;
    if (item === undefined) throw Error('Missing download for terminal validation.');
    const profile = format ? `_document_json.loads(${quote(JSON.stringify(test.download[format]))})` : 'None';
    const checksum = test.download.sha256Variable ? quote(test.download.sha256Variable) : 'None';
    return [acquire(item), call('validate',
      `_invocation, "terminal_validation", ${quote(item.logical)}, ${quote(format ?? 'bin')}, ${profile}, ${format ? '_document_vars' : '{}'}, _workflow_env, ${checksum}, ${JSON.stringify(documentVariables(test.download))}`)];

  };
  if (existing && fixturePage) {
    lines.push(...safe('    ', within(['_workflow = RecordedWorkflow(_fixture_page)',
      ...(navigation ? ['_workflow.navigate()'] : []), ...execute('_workflow', '_fixture_page'), ...artifact('_fixture_page')])));
  } else if (existing) lines.push(...safe('    ', within([...execute(fixture, fixture + '.page'), ...artifact(fixture + '.page')])));
  else if (!async) {
    lines.push(...safe('    ', within(['workflow = RecordedWorkflow(pom_workflow_page)',
      ...(navigation ? ['workflow.navigate()'] : []), ...execute('workflow', 'pom_workflow_page'), ...artifact('pom_workflow_page')])));
  } else {
    lines.push('', '    async def exercise():', '        async with async_playwright() as playwright:',
      '            browser = await playwright.chromium.launch()', '            try:',
      '                context = await browser.new_context(base_url=pom_base_url)', '                try:',
      '                    page = await context.new_page()', ...(!navigation ? ['                    await page.goto(pom_base_url)'] : []),
      '                    workflow = RecordedWorkflow(page)');
    if (navigation) lines.push('                    await workflow.navigate()');
    lines.push(...within([...execute('workflow', 'page'), ...artifact('page')]).map(line => '                    ' + line), '                finally:',
      '                    await context.close()', '            finally:', '                await browser.close()', '',
      ...safe('    ', ['asyncio.run(exercise())']));
  }
  return lines.join('\n') + '\n';
}

function pytestOptions(resolved: TestSuite | OrderedSuite, profile: GenerationProfile) {
  if (!resolved.cases.length) throw Error('Add at least one reviewed workflow.');
  const options = resolveGeneration(profile.options);
  const async = options.execution === 'async';
  if (resolved.mode === 'existing' && async) throw Error('Existing fixture mode currently requires a synchronous profile.');
  if (resolved.mode === 'standalone' && (options.dependencies.length || options.baseClass)) {
    throw Error('Standalone pytest needs a self-contained profile. Use an existing framework fixture for base classes or dependencies.');
  }
  return options;
}

export function generateOrderedPytest(suite: OrderedSuite, pages: ProjectPageExports) {
  const options = pytestOptions(suite, suite.profile);
  const files: Record<string, string> = {'pom_workflows/__init__.py': '', ...pages.files};
  const names = new Set<string>();
  for (const plan of suite.cases) {
    const shared = pages.cases.get(plan.name);
    if (!shared) throw Error(`Missing project page bindings for ${plan.name}.`);
    const output = orderedModules(suite, plan, shared, options);
    files[`pom_workflows/${plan.name}.py`] = output.workflow;
    files[`tests/test_${plan.name}.py`] = output.test;
    for (const variant of plan.variants) {
      for (const value of variant.values) names.add(value.reference.name);
      for (const name of [...Object.values(variant.pdfVariables ?? {}), ...Object.values(variant.xlsxVariables ?? {})]) names.add(name);
    }
    for (const op of plan.operations) {
      if ('value' in op && op.value?.kind === 'environment') names.add(op.value.name);
      if (op.kind === 'validate') for (const ref of op.values ?? []) if (ref.kind === 'environment') names.add(ref.name);
    }
  }
  const operations = suite.cases.flatMap(plan => plan.operations);
  return finishPackage(suite, suite.profile, files, names,
    operations.flatMap(op => op.kind === 'download' ? [op.artifact] : []),
    operations.some(op => op.kind === 'compare'), false, suite.mode === 'existing');
}

export function generatePytest(suite: TestSuite, profile: GenerationProfile, standaloneCi = false, fixturePage = false) {
  const resolved = readTestSuite(suite);
  const options = pytestOptions(resolved, profile);
  const async = options.execution === 'async';
  const files: Record<string, string> = {};
  for (const test of resolved.cases) {
    if (test.crossDocument) files[`document-plans/${test.name}.json`] = JSON.stringify(test.crossDocument, null, 2) + '\n';
    const ordered = orderedChecks(test);
    if (ordered.size && resolved.mode === 'existing' && !fixturePage) {
      throw Error('Ordered assertions require a generated page object and a Playwright Page fixture.');
    }
    if (resolved.mode === 'standalone' || fixturePage) {
      const model = workflowModel(executableWorkflow(test.workflow, test.download, test.crossDocument));
      files[`pom_pages/${test.name}.py`] = generate(model, 'browser', profile,
        ordered.size ? {method: test.workflow.name, boundaries: new Set(ordered.keys())} : undefined);
    }
    files[`tests/test_${test.name}.py`] = testModule(test, resolved, async, !!options.navigationPath, fixturePage, ordered);
  }
  const names = new Set(resolved.cases.flatMap(test =>
    [...test.variants.flatMap(variant => [...Object.values(variant.variables), ...Object.values(variant.pdfVariables ?? {}),
      ...Object.values(variant.xlsxVariables ?? {})]), ...(test.checks ?? []).flatMap(check =>
      'variable' in check ? [check.variable] : []),
    ...(test.download?.sha256Variable ? [test.download.sha256Variable] : []),
    ...documentVariables(test.download)]));
  return finishPackage(resolved, profile, files, names, resolved.cases.flatMap(test => test.download ? [test.download] : []),
    resolved.cases.some(test => !!test.crossDocument), standaloneCi, fixturePage);
}

function finishPackage(resolved: TestSuite | OrderedSuite, profile: GenerationProfile, files: Record<string, string>,
  names: Set<string>, artifacts: TestDownload[], usesCrossDocument: boolean, standaloneCi: boolean, fixturePage: boolean) {
  const options = resolveGeneration(profile.options);
  const async = options.execution === 'async';
  Object.assign(files, {'pom_support/__init__.py': '',
    'pom_support/invocation_runtime.py': invocationRuntime.replace(/\r\n/g, '\n'),
    'pom_support/runtime_values.py': valuesRuntime.replace(/\r\n/g, '\n')});
  if (artifacts.length || usesCrossDocument) files['pom_support/artifact_consumers.py'] = consumerRuntime.replace(/\r\n/g, '\n');
  const usesPdf = usesCrossDocument || artifacts.some(item => item.pdf);
  const usesXlsx = usesCrossDocument || artifacts.some(item => item.xlsx);
  if (usesPdf || usesXlsx) {
    files['pom_support/document_validation.py'] = documentRuntime.replace(/\r\n/g, '\n');
    if (usesPdf) {
      files['pom_support/pdf_validation.py'] = pdfRuntime.replace(/\r\n/g, '\n');
      if (resolved.mode === 'existing') files['requirements-pdf.txt'] = pdfDependency + '\n';
    }
    if (usesXlsx) {
      files['pom_support/xlsx_validation.py'] = xlsxRuntime.replace(/\r\n/g, '\n');
      if (resolved.mode === 'existing') files['requirements-xlsx.txt'] = xlsxDependencies.join('\n') + '\n';
    }
  }
  if (usesCrossDocument) files['pom_support/cross_document.py'] = crossDocumentRuntime.replace(/\r\n/g, '\n');
  if (fixturePage && resolved.mode === 'existing') files['pom_pages/__init__.py'] = '';
  const markers = [...new Set(resolved.cases.flatMap(test => test.markers))].sort();
  if (resolved.mode === 'standalone') {
    const lines = ['import os', 'from urllib.parse import urlsplit', '', 'import pytest'];
    if (!async) lines.push('from playwright.sync_api import sync_playwright');
    lines.push('', 'BASE_URL_VARIABLE = ' + quote(resolved.baseUrlVariable), '', urlHelper);
    if (!async) lines.push(`@pytest.fixture
def pom_workflow_page(pom_base_url):
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        try:
            context = browser.new_context(base_url=pom_base_url)
            try:
                page = context.new_page()
                ${options.navigationPath ? '' : `try:
                    page.goto(pom_base_url)
                except Exception:
                    pytest.fail("Could not open the configured workflow page.", pytrace=False)`}
                yield page
            finally:
                context.close()
        finally:
            browser.close()
`);
    files['pom_pages/__init__.py'] = '';
    files['tests/conftest.py'] = lines.join('\n') + '\n';
    files['pytest.ini'] = ['[pytest]', 'testpaths = tests', 'addopts = --strict-markers', ...(markers.length ?
      ['markers:', ...markers.map(marker => '    ' + marker + ': workflow category')] : []), ''].join('\n');
    files['requirements.txt'] = ['pytest>=9.0.3,<10', 'playwright>=1.45,<2',
      ...(usesPdf ? [pdfDependency] : []), ...(usesXlsx ? xlsxDependencies : []), ''].join('\n');
    if (standaloneCi) files['.github/workflows/pytest-collection.yml'] = [
      'name: Generated pytest collection', 'on: [workflow_dispatch]', 'permissions:', '  contents: read', 'jobs:',
      '  collect:', '    runs-on: ubuntu-latest', '    steps:', '      - uses: actions/checkout@v7',
      '        with:', '          persist-credentials: false', '      - uses: actions/setup-python@v6',
      "        with:", "          python-version: '3.13'", '      - run: python -m pip install -r requirements.txt',
      '      - run: python -m pytest --collect-only -q', '',
    ].join('\n');
  }
  if (resolved.mode === 'standalone') names.add(resolved.baseUrlVariable);
  const variables = [...names].sort();
  files['README.md'] = [`# ${resolved.name}`, '', ...(resolved.mode === 'standalone' ? [
    'Install the generated requirements and run `python -m playwright install chromium`.',
    'Set environment variables before running `python -m pytest` against an authorized application.',
  ] : [fixturePage ? `Copy the test modules and pom_pages${'kind' in resolved ? ' and pom_workflows packages' : ' package'} into your project. The configured fixture supplies a synchronous Playwright Page.` :
      'Copy the test modules into your project and supply the configured pytest fixture.',
    `Register the generated markers in your existing pytest configuration: ${markers.join(', ') || 'none'}.`]),
  '', 'Use `python -m pytest --collect-only` to check discovery and `python -m pytest --junitxml=results.xml` for a local JUnit report.',
  'Treat reports and browser artifacts as sensitive. Use trusted dependencies and fixtures.',
  ...(Object.keys(files).some(name => name.startsWith('document-plans/')) ? ['Compare local documents with python -m pom_support.cross_document document-plans/CASE.json PDF_ID=path.pdf XLSX_ID=path.xlsx.'] : []),
  ...(usesPdf ? ['PDF checks apply to the configured Playwright download. Install the pinned parser dependency.',
    'In existing-framework mode, copy the pom_support package and install requirements-pdf.txt.'] : []),
  ...(usesXlsx ? ['XLSX checks apply to the configured Playwright download. Install the pinned workbook parser dependencies.',
    'In existing-framework mode, copy the pom_support package and install requirements-xlsx.txt.'] : []),
  '', 'Environment variable names', '', ...variables.map(variable => '- ' + variable), ''].join('\n');
  files['test-manifest.json'] = JSON.stringify({schemaVersion: 1, suite: resolved.name, profile: {
    id: profile.id, revision: profile.revision, execution: options.execution}, mode: resolved.mode,
  cases: resolved.cases.map(test => ({name: test.name, workflow: test.workflow.name, variants: test.variants.map(item => 'name' in item ? item.name : item.id)})),
  environmentVariables: variables, ...((usesPdf || usesXlsx) ? {documentValidation: {
    ...(usesPdf ? {pdfProfile: 1, dependency: pdfDependency} : {}),
    ...(usesXlsx ? {xlsxProfile: 1, xlsxDependencies} : {}),
  }} : {}),
  files: [...Object.keys(files), 'test-manifest.json'].sort()}, null, 2) + '\n';
  return files;
}
