import {readCrossDocumentPlan, type CrossDocumentPlan} from './cross-document';
import crossDocumentRuntime from './cross_document.py?raw';
import {resolveGeneration, type GenerationProfile} from './generation-profile';
import {pdfDependency, pdfVariables, readPdfProfile, type PdfProfile} from './pdf-profile';
import pdfRuntime from './pdf_validation.py?raw';
import documentRuntime from './document_validation.py?raw';
import {readXlsxProfile, xlsxDependencies, xlsxVariables, type XlsxProfile} from './xlsx-profile';
import xlsxRuntime from './xlsx_validation.py?raw';
import {generate, pythonLocator, quote} from './python';
import {identifier} from './python-names';
import {locatorIsValid, type Locator} from './locator';
import {readWorkflow, workflowModel, type Workflow} from './workflow';

export interface TestVariant {id: string; variables: Record<string, string>; pdfVariables?: Record<string, string>; xlsxVariables?: Record<string, string>}
type CheckTarget = {step: number} | {locator: Locator};
export type TestCheck =
  | ({kind: 'visible' | 'hidden'} & CheckTarget)
  | {kind: 'title'; variable: string}
  | {kind: 'url'; variable: string}
  | ({kind: 'text'} & ({variable: string} | {parameter: string}) & CheckTarget)
  | ({kind: 'count'; count: number} & CheckTarget);
export interface TestDownload {maxBytes: number; sha256Variable?: string; pdf?: PdfProfile; xlsx?: XlsxProfile}
export interface TestCase {name: string; workflow: Workflow; markers: string[]; variants: TestVariant[]; checks?: TestCheck[];
  download?: TestDownload; crossDocument?: CrossDocumentPlan}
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

function readChecks(value: unknown, workflow: Workflow, parameters: string[]): TestCheck[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > 20) throw Error('Use at most 20 test checks per case.');
  return value.map(check => {
    if (!object(check)) throw Error('Invalid test check.');
    if ((check.kind === 'title' || check.kind === 'url') && environment(check.variable)) return {kind: check.kind, variable: check.variable};
    const {step, locator} = check;
    const target: CheckTarget = workflow.schemaVersion === 2 && step === undefined && locatorIsValid(locator as Locator)
      ? {locator: locator as Locator}
      : typeof step === 'number' && Number.isSafeInteger(step) && step >= 1 && workflow.steps[step - 1]?.locator
        ? {step} : (() => {throw Error('Choose a recorded target step or a valid saved locator for the test check.');})();

    if (check.kind === 'text' && environment(check.variable)) return {kind: check.kind, ...target, variable: check.variable};
    if (check.kind === 'text' && workflow.schemaVersion === 2 && typeof check.parameter === 'string' &&
      parameters.includes(check.parameter)) return {kind: check.kind, ...target, parameter: check.parameter};
    if (check.kind === 'count' && typeof check.count === 'number' && Number.isSafeInteger(check.count) &&
      check.count >= 0 && check.count <= 10000) return {kind: check.kind, ...target, count: check.count};
    if (check.kind === 'visible' || check.kind === 'hidden') return {kind: check.kind, ...target};
    throw Error('Unsupported test check or expected value.');
  });
}

export function workflowParameters(workflow: Workflow): string[] {
  const method = workflowModel(workflow).generation!.methods![0];
  return [...new Set(method.steps.flatMap(step => step.argument ? [step.argument] : []))];
}

function executableWorkflow(workflow: Workflow, download?: TestDownload, crossDocument?: CrossDocumentPlan): Workflow {
  if (crossDocument) return {...workflow, steps: workflow.steps.slice(0, -crossDocument.artifacts.length)};
  if (!download) return workflow;
  if (workflow.steps.at(-1)?.action !== 'download') throw Error('Download checks require a terminal recorded download link.');
  return {...workflow, steps: workflow.steps.slice(0, -1)};
}

function readDownload(value: unknown): TestDownload | undefined {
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

export function defaultTestCase(workflow: Workflow, terminalDownload = false, crossDocument?: CrossDocumentPlan): TestCase {
  const reviewed = readWorkflow(workflow);
  const download = terminalDownload ? {maxBytes: 1_048_576} : undefined;
  return {name: reviewed.name, workflow: reviewed, markers: [], variants: [{id: 'default', variables:
    Object.fromEntries(workflowParameters(executableWorkflow(reviewed, download, crossDocument)).map(parameter =>
      [parameter, 'POM_' + parameter.toUpperCase()]))}], ...(download ? {download} : {}), ...(crossDocument ? {crossDocument} : {})};
}

export function readTestSuite(value: unknown): TestSuite {
  if (!object(value) || value.schemaVersion !== 1 || !symbol(value.name) || !environment(value.baseUrlVariable) ||
    (value.mode !== 'standalone' && value.mode !== 'existing') || !symbol(value.fixture) ||
    prohibitedFixtures.has(value.fixture) || !Array.isArray(value.cases) || value.cases.length > 30) {
    throw Error('Invalid test suite configuration.');
  }
  const cases = value.cases.map(item => {
    if (!object(item) || !symbol(item.name) || !Array.isArray(item.markers) || item.markers.length > 8 ||
      !item.markers.every(marker => symbol(marker) && !prohibitedMarkers.has(marker)) ||
      !Array.isArray(item.variants) || !item.variants.length || item.variants.length > 20) {
      throw Error('Invalid test case, marker, or variant list.');
    }
    const workflow = readWorkflow(item.workflow);
    const download = readDownload(item.download);
    const crossDocument = item.crossDocument === undefined ? undefined : readCrossDocumentPlan(item.crossDocument, workflow);
    if (download && crossDocument) throw Error('Choose terminal download checks or a cross-document plan for this case.');
    const parameters = workflowParameters(executableWorkflow(workflow, download, crossDocument));
    const expected = new Set(documentVariables(download));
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
      checks: readChecks(item.checks, workflow, parameters), ...(download ? {download} : {}), ...(crossDocument ? {crossDocument} : {})};
  });
  if (new Set(cases.map(item => item.name)).size !== cases.length) throw Error('Use distinct test case names.');
  if (cases.reduce((sum, item) => sum + item.workflow.steps.length * item.variants.length, 0) > 6000) {
    throw Error('The expanded suite exceeds 6,000 workflow steps.');
  }
  return {schemaVersion: 1, name: value.name, baseUrlVariable: value.baseUrlVariable, mode: value.mode, fixture: value.fixture, cases};
}

const valuesHelper = `def _workflow_env(variable):
    if variable not in os.environ:
        pytest.fail("Missing workflow environment variable: " + variable, pytrace=False)
    return os.environ[variable]
`;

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

function testModule(test: TestCase, suite: TestSuite, async: boolean, navigation: boolean, fixturePage: boolean) {
  const existing = suite.mode === 'existing';
  const imports = ['import os', ...(async ? ['import asyncio'] : []), '', 'import pytest'];
  if (test.download?.sha256Variable) imports.unshift('import hashlib');
  const format = test.download?.pdf ? 'pdf' : test.download?.xlsx ? 'xlsx' : undefined;
  const errorClass = format === 'pdf' ? 'PdfValidationError' : 'XlsxValidationError';
  if (format) imports.push('import json as _document_json',
    `from pom_support.${format}_validation import ${errorClass}, validate_${format} as _validate_${format}`);
  if (test.crossDocument) imports.push('import json as _document_json',
    'from pom_support.cross_document import validate_cross_documents as _compare_documents, failure_summary as _comparison_failure');
  if (test.checks?.length) imports.push(`from playwright.${async ? 'async' : 'sync'}_api import expect`);
  if (!existing || fixturePage) {
    imports.push(`from pom_pages.${test.name} import RecordedWorkflow`);
    if (async) imports.push('from playwright.async_api import async_playwright');
  }
  const fixture = existing ? suite.fixture : async ? 'pom_base_url' : 'pom_workflow_page';
  const cases = test.variants.map(variant =>
    `    pytest.param(${JSON.stringify(variant.variables)}${format ? ', ' + JSON.stringify(variant[`${format}Variables`] ?? {}) : ''}, id=${quote(variant.id)}),`);
  const lines = [...imports, '', '', valuesHelper, '', ...test.markers.map(marker => '@pytest.mark.' + marker),
    `@pytest.mark.parametrize("${format ? 'case_vars,_document_vars' : 'case_vars'}", [`, ...cases, '])',
    `def test_${test.name}(${fixture}, case_vars${format ? ', _document_vars' : ''}${test.download || test.crossDocument ? ', tmp_path' : ''}):`,
    ...(fixturePage ? [`    _fixture_page = ${fixture}`] : []),
    '    values = {parameter: _workflow_env(variable) for parameter, variable in case_vars.items()}'];
  const method = test.workflow.name;
  const safe = (indent: string, body: string[]) => [
    indent + 'try:', ...body.map(line => indent + '    ' + line),
    indent + 'except Exception:', indent + '    pytest.fail("Workflow execution failed. Check the reviewed actions and target.", pytrace=False)',
  ];
  const checks = (page: string) => (test.checks ?? []).map(check => {
    const prefix = async ? 'await ' : '';
    if (check.kind === 'title' || check.kind === 'url') return `${prefix}expect(${page}).to_have_${check.kind}(_workflow_env(${quote(check.variable)}))`;
    const locator = pythonLocator('locator' in check ? check.locator : test.workflow.steps[check.step - 1].locator!, page);
    const assertion = check.kind === 'text' ? `to_have_text(${'parameter' in check
      ? 'values[' + quote(check.parameter) + ']' : '_workflow_env(' + quote(check.variable) + ')'})` :
      check.kind === 'count' ? `to_have_count(${check.count})` : `to_be_${check.kind}()`;
    return `${prefix}expect(${page}.${locator}).${assertion}`;
  });
  const artifact = (page: string) => {
    const crossDocument = test.crossDocument;
    if (crossDocument) {
      const awaited = async ? 'await ' : '';
      const body = crossDocument.artifacts.flatMap(artifact => {
        const locator = pythonLocator(test.workflow.steps[artifact.step - 1].locator!, page);
        return [`${async ? 'async ' : ''}with ${page}.expect_download() as _pending:`,
          `    ${awaited}${page}.${locator}.click()`,
          `_download = ${awaited}_pending.value`, `${awaited}_download.save_as(_paths[${quote(artifact.id)}])`];
      });
      const compare = '_compare_documents(_plan, _paths)';
      return [`_plan = _document_json.loads(${quote(JSON.stringify(crossDocument))})`,
        '_paths = {artifact["id"]: tmp_path / (artifact["id"] + "." + artifact["format"]) for artifact in _plan["artifacts"]}',
        'try:', ...body.map(line => '    ' + line),
        `    _result = ${async ? 'await asyncio.to_thread(_compare_documents, _plan, _paths)' : compare}`,
        '    if _result["status"] != "passed":', '        pytest.fail(_comparison_failure(_result), pytrace=False)',
        'finally:', '    for _path in _paths.values():', '        _path.unlink(missing_ok=True)'];
    }
    if (!test.download) return [];
    const locator = pythonLocator(test.workflow.steps.at(-1)!.locator!, page);
    const awaited = async ? 'await ' : '';
    const documentCheck = format ? [
      `    profile = _document_json.loads(${quote(JSON.stringify(test.download[format]))})`,
      `    expected_values = {name: _workflow_env(_document_vars.get(name, name)) for name in ${JSON.stringify(documentVariables(test.download))}}`,
      '    try:',
      `        ${async ? `await asyncio.to_thread(_validate_${format}, path, profile, expected_values)` : `_validate_${format}(path, profile, expected_values)`}`,
      `    except ${errorClass} as error:`,
      '        pytest.fail(str(error), pytrace=False)',
    ] : [];
    return [`${async ? 'async ' : ''}with ${page}.expect_download() as pending:`,
      `    ${awaited}${page}.${locator}.click()`,
      `download = ${awaited}pending.value`,
      `path = tmp_path / ${quote(`workflow-download.${format ?? 'bin'}`)}`,
      'try:', `    ${awaited}download.save_as(path)`,
      `    if not 0 < path.stat().st_size <= ${test.download.maxBytes}:`,
      '        pytest.fail("Downloaded file is empty or exceeds the configured bound.", pytrace=False)',
      ...(test.download.sha256Variable ? [
        `    expected = _workflow_env(${quote(test.download.sha256Variable)}).lower()`,
        '    digest = hashlib.sha256(path.read_bytes()).hexdigest()',
        '    if digest != expected:',
        '        pytest.fail("Downloaded file does not match the expected digest.", pytrace=False)',
      ] : []),
      ...documentCheck, 'finally:', '    path.unlink(missing_ok=True)'];
  };
  if (existing && fixturePage) {
    lines.push(...safe('    ', ['_workflow = RecordedWorkflow(_fixture_page)',
      ...(navigation ? ['_workflow.navigate()'] : []), `_workflow.${method}(**values)`,
      ...checks('_fixture_page'), ...artifact('_fixture_page')]));
  } else if (existing) lines.push(...safe('    ', [`${fixture}.${method}(**values)`, ...checks(fixture + '.page'), ...artifact(fixture + '.page')]));
  else if (!async) {
    lines.push(...safe('    ', ['workflow = RecordedWorkflow(pom_workflow_page)',
      ...(navigation ? ['workflow.navigate()'] : []), `workflow.${method}(**values)`,
      ...checks('pom_workflow_page'), ...artifact('pom_workflow_page')]));
  } else {
    lines.push('', '    async def exercise():', '        async with async_playwright() as playwright:',
      '            browser = await playwright.chromium.launch()', '            try:',
      '                context = await browser.new_context(base_url=pom_base_url)', '                try:',
      '                    page = await context.new_page()', ...(!navigation ? ['                    await page.goto(pom_base_url)'] : []),
      '                    workflow = RecordedWorkflow(page)');
    if (navigation) lines.push('                    await workflow.navigate()');
    lines.push(`                    await workflow.${method}(**values)`, ...[...checks('page'), ...artifact('page')].map(line => '                    ' + line), '                finally:',
      '                    await context.close()', '            finally:', '                await browser.close()', '',
      ...safe('    ', ['asyncio.run(exercise())']));
  }
  return lines.join('\n') + '\n';
}

export function generatePytest(suite: TestSuite, profile: GenerationProfile, standaloneCi = false, fixturePage = false) {
  const resolved = readTestSuite(suite);
  if (!resolved.cases.length) throw Error('Add at least one reviewed workflow.');
  const options = resolveGeneration(profile.options);
  const async = options.execution === 'async';
  if (resolved.mode === 'existing' && async) throw Error('Existing fixture mode currently requires a synchronous profile.');
  if (resolved.mode === 'standalone' && (options.dependencies.length || options.baseClass)) {
    throw Error('Standalone pytest needs a self-contained profile. Use an existing framework fixture for base classes or dependencies.');
  }
  const files: Record<string, string> = {};
  const usesCrossDocument = resolved.cases.some(test => !!test.crossDocument);
  const usesPdf = usesCrossDocument || resolved.cases.some(test => !!test.download?.pdf);
  const usesXlsx = usesCrossDocument || resolved.cases.some(test => !!test.download?.xlsx);
  if (usesPdf || usesXlsx) {
    files['pom_support/__init__.py'] = '';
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
  for (const test of resolved.cases) {
    if (test.crossDocument) files[`document-plans/${test.name}.json`] = JSON.stringify(test.crossDocument, null, 2) + '\n';
    if (resolved.mode === 'standalone' || fixturePage) {
      files[`pom_pages/${test.name}.py`] = generate(workflowModel(executableWorkflow(test.workflow, test.download, test.crossDocument)), 'browser', profile);
    }
    files[`tests/test_${test.name}.py`] = testModule(test, resolved, async, !!options.navigationPath, fixturePage);
  }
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
  const variables = [...new Set([...resolved.cases.flatMap(test =>
    [...test.variants.flatMap(variant => [...Object.values(variant.variables), ...Object.values(variant.pdfVariables ?? {}),
      ...Object.values(variant.xlsxVariables ?? {})]), ...(test.checks ?? []).flatMap(check =>
      'variable' in check ? [check.variable] : []),
    ...(test.download?.sha256Variable ? [test.download.sha256Variable] : []),
    ...documentVariables(test.download)]),
  ...(resolved.mode === 'standalone' ? [resolved.baseUrlVariable] : [])])].sort();
  files['README.md'] = [`# ${resolved.name}`, '', ...(resolved.mode === 'standalone' ? [
    'Install the generated requirements and run `python -m playwright install chromium`.',
    'Set environment variables before running `python -m pytest` against an authorized application.',
  ] : [fixturePage ? 'Copy the test modules and pom_pages package into your project. The configured fixture supplies a synchronous Playwright Page.' :
      'Copy the test modules into your project and supply the configured pytest fixture.',
    `Register the generated markers in your existing pytest configuration: ${markers.join(', ') || 'none'}.`]),
  '', 'Use `python -m pytest --collect-only` to check discovery and `python -m pytest --junitxml=results.xml` for a local JUnit report.',
  'Treat reports and browser artifacts as sensitive. Use trusted dependencies and fixtures.',
  ...(usesCrossDocument ? ['Compare local documents with python -m pom_support.cross_document document-plans/CASE.json PDF_ID=path.pdf XLSX_ID=path.xlsx.'] : []),
  ...(usesPdf ? ['PDF checks apply to the terminal Playwright download. Install the pinned parser dependency.',
    'In existing-framework mode, copy the pom_support package and install requirements-pdf.txt.'] : []),
  ...(usesXlsx ? ['XLSX checks apply to the terminal Playwright download. Install the pinned workbook parser dependencies.',
    'In existing-framework mode, copy the pom_support package and install requirements-xlsx.txt.'] : []),
  '', 'Environment variable names', '', ...variables.map(variable => '- ' + variable), ''].join('\n');
  files['test-manifest.json'] = JSON.stringify({schemaVersion: 1, suite: resolved.name, profile: {
    id: profile.id, revision: profile.revision, execution: options.execution}, mode: resolved.mode,
  cases: resolved.cases.map(test => ({name: test.name, workflow: test.workflow.name, variants: test.variants.map(item => item.id)})),
  environmentVariables: variables, ...((usesPdf || usesXlsx) ? {documentValidation: {
    ...(usesPdf ? {pdfProfile: 1, dependency: pdfDependency} : {}),
    ...(usesXlsx ? {xlsxProfile: 1, xlsxDependencies} : {}),
  }} : {}),
  files: [...Object.keys(files), 'test-manifest.json'].sort()}, null, 2) + '\n';
  return files;
}
