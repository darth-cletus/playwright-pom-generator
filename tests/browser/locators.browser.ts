import {required} from '../../src/core/required';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {build} from 'esbuild';
import {chromium, selectors, type Browser, type Page, type Locator as PlaywrightLocator} from 'playwright';
import {afterAll, beforeAll, beforeEach, expect, it} from 'vitest';
import {defaultSettings, type Locator, type LocatorSettings} from '../../src/core/locator';
import {generate, generateIntegrationSnippet, generatePackage} from '../../src/core/python';
import type {PageModel} from '../../src/core/model';
import type * as helpers from './helpers';
import {generationProfiles} from '../../src/core/generation-profile';
import {defaultTestCase, generatePytest, type TestSuite} from '../../src/core/pytest';
import {readCrossDocumentPlan} from '../../src/core/cross-document';
import {emptyLibrary, generateProject, newArtifactId, newProject} from '../../src/core/project';
import {createTestDraft, editTestDraft, prepareTestCommit, reviewTestDraft, transitionTestDraft, type DraftResult} from '../../src/core/test-draft';
import type {Workflow} from '../../src/core/workflow';
import crossDocumentFixture from '../cross-document/plan.json';

declare global {
  interface Window {
    engine: typeof helpers;
    scanFixture: (settings: LocatorSettings) => PageModel;
    highlightFixture: (id: string) => {ok: boolean};
  }
}

let browser: Browser;

it('executes ordered sync and async assertions from a workflow-free draft and fails on a wrong intermediate state', () => {
  function value<T>(result: DraftResult<T>): T {
    if (!result.ok) throw Error(JSON.stringify(result.diagnostics));
    return result.value;
  }
  const project = newProject('Direct recording');
  const library = {...emptyLibrary, projects: [project]};
  const test = newArtifactId(), page = newArtifactId(), element = newArtifactId();
  const input = newArtifactId(), parameter = newArtifactId(), column = newArtifactId();
  const created = value(createTestDraft(library, project.id, {
    kind: 'new', test, name: 'direct_recording', dataset: newArtifactId(), datasetMode: 'new',
  }));
  const editing = value(transitionTestDraft(created, 'editing'));
  const edited = value(editTestDraft(editing, {
    discoveries: [{kind: 'page', page, route: 'http://localhost/'}, {
      kind: 'element', page, element, observation: {
        action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'},
      },
    }, {kind: 'element', page, element: input, observation: {
      action: 'fill', tag: 'input', locator: {strategy: 'css', selector: 'input:nth-child(2)'},
    }}],
    parameters: [{id: parameter, name: 'Account', type: 'integer', column}],
    columns: [{id: column, name: 'Account number'}], inputColumns: {},
    variants: [{id: newArtifactId(), name: 'first', variables: {[column]: 'POM_FIRST_ACCOUNT'}},
      {id: newArtifactId(), name: 'second', variables: {[column]: 'POM_SECOND_ACCOUNT'}}],
    steps: [
      {id: newArtifactId(), kind: 'action', action: {action: 'fill', page, element: input, parameter}},
      {id: newArtifactId(), kind: 'assertion', assertion: {kind: 'value', page, element: input, parameter}},
      {id: newArtifactId(), kind: 'action', action: {action: 'click', page, element}},
      {id: newArtifactId(), kind: 'assertion', assertion: {kind: 'title', variable: 'POM_TITLE'}},
      {id: newArtifactId(), kind: 'action', action: {action: 'navigation', navigation: 'goto', path: '/second'}},
      {id: newArtifactId(), kind: 'assertion', assertion: {kind: 'title', variable: 'POM_SECOND_TITLE'}},
      {id: newArtifactId(), kind: 'action', action: {action: 'navigation', navigation: 'goto', path: '/'}},
      {id: newArtifactId(), kind: 'assertion', assertion: {kind: 'title', variable: 'POM_FINAL_TITLE'}},
    ],
  }));
  const ready = value(reviewTestDraft(library, value(transitionTestDraft(edited, 'review'))));
  const prepared = value(prepareTestCommit(library, ready)).project;
  const files = [generationProfiles[0], generationProfiles[2]].map(profile =>
    generateProject({...prepared, profile}, {name: 'direct_recording', tests: [test]}));
  expect(prepared.workflows).toEqual([]);
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, ['-c', [
    'import http.server, json, os, pathlib, subprocess, sys, tempfile, threading',
    'class Fixture(http.server.BaseHTTPRequestHandler):',
    '    def do_GET(self):',
    '        self.send_response(200)',
    '        self.send_header("Content-Type", "text/html")',
    '        self.end_headers()',
    '        if self.path == "/second":',
    '            self.wfile.write(b"<title>Second</title>")',
    '        else:',
    '            self.wfile.write(b"""<title>Home</title><main><button onclick="document.title=this.textContent">Recorded</button><input></main>""")',
    'with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:',
    '    worker = threading.Thread(target=server.serve_forever, daemon=True)',
    '    worker.start()',
    '    try:',
    '        for files in json.load(sys.stdin):',
    '            with tempfile.TemporaryDirectory() as directory:',
    '                for name, body in files.items():',
    '                    path = pathlib.Path(directory) / name',
    '                    path.parent.mkdir(parents=True, exist_ok=True)',
    '                    path.write_text(body, encoding="utf-8")',
    '                env = dict(os.environ, PYTEST_DISABLE_PLUGIN_AUTOLOAD="1", PYTEST_ADDOPTS="",',
    '                           POM_BASE_URL=f"http://127.0.0.1:{server.server_port}", POM_TITLE="Recorded",',
    '                           POM_SECOND_TITLE="Second", POM_FINAL_TITLE="Home",',
    '                           POM_FIRST_ACCOUNT="101", POM_SECOND_ACCOUNT="202")',
    '                subprocess.run([sys.executable, "-m", "pytest", "-q"], cwd=directory, env=env, check=True, timeout=15)',
    '                env["POM_TITLE"] = "Wrong intermediate title"',
    '                failure = subprocess.run([sys.executable, "-m", "pytest", "-q"], cwd=directory, env=env, timeout=15)',
    '                assert failure.returncode == 1',
    '    finally:',
    '        server.shutdown()',
    '        worker.join()',
  ].join('\n')], {input: JSON.stringify(files), encoding: 'utf8', timeout: 40_000});
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
  expect(result.stdout.match(/2 passed/g)).toHaveLength(2);
  expect(result.stdout.match(/2 failed/g)).toHaveLength(2);
}, 45_000);

it('compares real PDF and XLSX downloads in all generated pytest modes', () => {
  const workflow: Workflow = {schemaVersion: 1, name: 'compare_plans', steps: [
    {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}, approved: true},
    {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(2)'}, approved: true},
    {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(3)'}, approved: true},
  ]};
  const plan = readCrossDocumentPlan(crossDocumentFixture, workflow);
  const suite: TestSuite = {schemaVersion: 1, name: 'cross_document_suite', baseUrlVariable: 'POM_BASE_URL',
    mode: 'standalone', fixture: 'paths', cases: [defaultTestCase(workflow, false, plan)]};
  const sync = generatePytest(suite, generationProfiles[0]);
  const async = generatePytest(suite, generationProfiles[2]);
  const existing = generatePytest({...suite, mode: 'existing'}, generationProfiles[0]);
  existing['pom_pages/__init__.py'] = required(sync['pom_pages/__init__.py']);
  existing['pom_pages/compare_plans.py'] = required(sync['pom_pages/compare_plans.py']);
  existing['tests/conftest.py'] = sync['tests/conftest.py'] +
    '\nfrom pom_pages.compare_plans import RecordedWorkflow\n\n@pytest.fixture\ndef paths(pom_workflow_page):\n    return RecordedWorkflow(pom_workflow_page)\n';
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, [fileURLToPath(new URL('../cross-document/run_generated_cross_document.py', import.meta.url))], {
    input: JSON.stringify([sync, async, existing]), encoding: 'utf8', timeout: 100_000,
  });
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
  expect(result.stdout.match(/Generated run verified:/g)).toHaveLength(6);
}, 105_000);

it('checks real XLSX downloads in generated sync, async and existing-fixture tests', () => {
  const workflow = {schemaVersion: 1 as const, name: 'review_workbook', steps: [
    {action: 'click' as const, tag: 'button', locator: {strategy: 'css' as const, selector: 'button:nth-child(1)'}, approved: true},
    {action: 'download' as const, tag: 'a', locator: {strategy: 'css' as const, selector: 'a:nth-child(2)'}},
  ]};
  const suite: TestSuite = {schemaVersion: 1, name: 'xlsx_suite', baseUrlVariable: 'POM_BASE_URL', mode: 'standalone',
    fixture: 'workflow_page', cases: [{...defaultTestCase(workflow, true), variants: [
      {id: 'standard', variables: {}}, {id: 'alternate', variables: {},
        xlsxVariables: {POM_REGION: 'POM_ALT_REGION', POM_PREMIUM: 'POM_ALT_PREMIUM'}},
    ], download: {maxBytes: 100_000, xlsx: {schemaVersion: 1, formulas: 'reject', worksheets: ['Plans'], fields: [],
      tables: [{id: 'plans', sheet: 'Plans', range: 'A1:C3', key: ['plan', 'region'], columns: [
        {id: 'plan', header: 'Plan', type: 'string'}, {id: 'region', header: 'Region', type: 'string'},
        {id: 'premium', header: 'Premium', type: 'currency'},
      ]}], checks: [{target: {table: 'plans', column: 'premium', keyVariables: ['POM_PLAN', 'POM_REGION']},
        operator: 'equals', variable: 'POM_PREMIUM'}]}}}]};
  const sync = generatePytest(suite, generationProfiles[0]);
  const async = generatePytest(suite, generationProfiles[2]);
  const existing = generatePytest({...suite, mode: 'existing'}, generationProfiles[0]);
  existing['pom_pages/__init__.py'] = required(sync['pom_pages/__init__.py']);
  existing['pom_pages/review_workbook.py'] = required(sync['pom_pages/review_workbook.py']);
  existing['tests/conftest.py'] = sync['tests/conftest.py'] +
    '\nfrom pom_pages.review_workbook import RecordedWorkflow\n\n@pytest.fixture\ndef workflow_page(pom_workflow_page):\n    return RecordedWorkflow(pom_workflow_page)\n';
  expect(sync['requirements.txt']).toContain('openpyxl==3.1.5');
  expect(sync['requirements.txt']).not.toContain('pypdf');
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, [fileURLToPath(new URL('../xlsx/run_generated_xlsx.py', import.meta.url))], {
    input: JSON.stringify([sync, async, existing]), encoding: 'utf8', timeout: 65_000,
  });
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
  expect(result.stdout.match(/2 passed/g)).toHaveLength(3);
}, 70_000);

it('validates real downloaded PDF records in generated sync, async and existing-fixture projects', () => {
  const workflow = {schemaVersion: 1 as const, name: 'review_plans', steps: [
    {action: 'click' as const, tag: 'button', locator: {strategy: 'css' as const, selector: 'button:nth-child(1)'}, approved: true},
    {action: 'download' as const, tag: 'a', locator: {strategy: 'css' as const, selector: 'a:nth-child(2)'}},
  ]};
  const suite: TestSuite = {schemaVersion: 1, name: 'pdf_suite', baseUrlVariable: 'POM_BASE_URL',
    mode: 'standalone', fixture: 'workflow_page', cases: [{...defaultTestCase(workflow, true), variants: [
      {id: 'standard', variables: {}}, {id: 'alternate', variables: {}, pdfVariables: {POM_PLAN: 'POM_ALT_PLAN'}},
    ], download: {
      maxBytes: 100_000, pdf: {schemaVersion: 1, pageCount: 1, requiredText: ['Recommended Plans'], fields: [
        {id: 'plan_id', strategy: 'label', match: 'Plan ID', type: 'string', required: true},
      ], tables: [{id: 'plans', key: 'plan_id', columns: [
        {id: 'plan_id', header: 'Plan', type: 'string'},
        {id: 'premium', header: 'Premium', type: 'currency'},
      ]}], checks: [
        {target: {field: 'plan_id'}, operator: 'equals', variable: 'POM_PLAN'},
        {target: {table: 'plans', keyVariable: 'POM_PLAN', column: 'premium'}, operator: 'equals', variable: 'POM_PREMIUM'},
      ]},
    }}]};
  const sync = generatePytest(suite, generationProfiles[0]);
  const async = generatePytest(suite, generationProfiles[2]);
  const existing = generatePytest({...suite, mode: 'existing', fixture: 'json'}, generationProfiles[0]);
  existing['pom_pages/__init__.py'] = required(sync['pom_pages/__init__.py']);
  existing['pom_pages/review_plans.py'] = required(sync['pom_pages/review_plans.py']);
  existing['tests/conftest.py'] = sync['tests/conftest.py'] +
    '\nfrom pom_pages.review_plans import RecordedWorkflow\n\n@pytest.fixture\ndef json(pom_workflow_page):\n    return RecordedWorkflow(pom_workflow_page)\n';
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, [fileURLToPath(new URL('../pdf/run_generated_pdf.py', import.meta.url))], {
    input: JSON.stringify([sync, async, existing]), encoding: 'utf8', timeout: 65_000,
  });
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
  expect(result.stdout.match(/2 passed/g)).toHaveLength(3);
}, 70_000);

it('collects and executes trusted generated sync and async pytest projects', () => {
  const workflow = {schemaVersion: 1 as const, name: 'enter_email', steps: [
    {action: 'fill' as const, tag: 'input', locator: {strategy: 'css' as const, selector: 'input:nth-child(1)'},
      parameter: 'email', approved: true},
    {action: 'assert' as const, tag: 'button', locator: {strategy: 'css' as const, selector: 'button:nth-child(2)'}, approved: true},
    {action: 'download' as const, tag: 'a', locator: {strategy: 'css' as const, selector: 'a:nth-child(3)'}},
  ]};
  const suite: TestSuite = {schemaVersion: 1, name: 'workflow_suite', baseUrlVariable: 'POM_BASE_URL',
    mode: 'standalone', fixture: 'workflow_page', cases: [{...defaultTestCase(workflow, true), markers: ['smoke'],
      variants: [{id: 'primary', variables: {email: 'POM_EMAIL'}}, {id: 'alternate', variables: {email: 'POM_ALT_EMAIL'}}],
      download: {maxBytes: 100, sha256Variable: 'POM_FILE_SHA'},
      checks: [{kind: 'title', variable: 'POM_TITLE'}, {kind: 'count', step: 1, count: 1}]}]};
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, ['-c', [
    'import hashlib, http.server, json, os, pathlib, subprocess, sys, tempfile, threading',
    'class Fixture(http.server.BaseHTTPRequestHandler):',
    '    def do_GET(self):',
    '        self.send_response(200)',
    '        if self.path == "/file":',
    '            self.send_header("Content-Type", "application/octet-stream")',
    '            self.send_header("Content-Disposition", "attachment; filename=fixture.bin")',
    '            self.end_headers()',
    '            self.wfile.write(b"fixture-download")',
    '            return',
    '        self.send_header("Content-Type", "text/html")',
    '        self.end_headers()',
    '        self.wfile.write(b"<title>Workflow</title><input><button>Submit</button><a href=/file download>Download</a>")',
    '    def log_message(self, *args):',
    '        pass',
    'with http.server.ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:',
    '    worker = threading.Thread(target=server.serve_forever, daemon=True)',
    '    worker.start()',
    '    try:',
    '        for files in json.load(sys.stdin):',
    '            with tempfile.TemporaryDirectory() as directory:',
    '                for name, body in files.items():',
    '                    path = pathlib.Path(directory) / name',
    '                    path.parent.mkdir(parents=True, exist_ok=True)',
    '                    path.write_bytes(body.encode("utf-8"))',
    '                env = dict(os.environ, PYTEST_DISABLE_PLUGIN_AUTOLOAD="1", PYTEST_ADDOPTS="",',
    '                           POM_BASE_URL=f"http://127.0.0.1:{server.server_port}",',
    '                           POM_TITLE="Workflow", POM_EMAIL="fixture-only@example.test",',
    '                           POM_ALT_EMAIL="alternate-fixture@example.test",',
    '                           POM_FILE_SHA=hashlib.sha256(b"fixture-download").hexdigest())',
    '                command = [sys.executable, "-m", "pytest", "-q"]',
    '                subprocess.run([*command, "--collect-only"], cwd=directory, env=env, check=True, timeout=15)',
    '                artifacts = pathlib.Path(directory) / "artifacts"',
    '                subprocess.run([*command, "--basetemp", str(artifacts)], cwd=directory, env=env, check=True, timeout=15)',
    '                assert not list(artifacts.rglob("pom-invocation-*"))',
    '                invalid = dict(env, POM_FILE_SHA="private-digest-sentinel")',
    '                failure = subprocess.run(command, cwd=directory, env=invalid, capture_output=True, text=True, timeout=15)',
    '                assert failure.returncode == 1 and "expected digest" in failure.stdout',
    '                assert "private-digest-sentinel" not in failure.stdout + failure.stderr',
    '    finally:',
    '        server.shutdown()',
    '        worker.join()',
  ].join('\n')], {input: JSON.stringify([generatePytest(suite, generationProfiles[0]), generatePytest(suite, generationProfiles[2])]),
    encoding: 'utf8', timeout: 45_000});
  expect(result.status, result.error?.message ?? result.stdout + result.stderr).toBe(0);
  expect(result.stdout.match(/2 passed/g)).toHaveLength(2);
  expect(result.stdout.match(/test_enter_email\[alternate\]/g)).toHaveLength(2);
}, 50_000);
let page: Page;
let content: string;
let engine: string;
let panel: string;
const fixture = await readFile(new URL('../../fixtures/locators.html', import.meta.url), 'utf8');

beforeAll(async () => {
  async function bundle(path: string, globalName?: string) {
    const file = fileURLToPath(new URL(path, import.meta.url));
    const result = await build({entryPoints: [file], bundle: true, format: 'iife', write: false, globalName, loader: {'.py': 'text'}});
    return required(result.outputFiles[0]).text;
  }
  [engine, content, panel] = await Promise.all([
    bundle('./helpers.ts', 'engine'), bundle('../../src/content/index.ts'), bundle('../../src/sidepanel/index.tsx'),
  ]);
  browser = await chromium.launch();
  page = await browser.newPage();
  page.setDefaultTimeout(2_000);
});

beforeEach(async () => {
  await page.goto('about:blank');
  await page.setContent(fixture);
  await page.addScriptTag({content: engine});
});

afterAll(async () => {
  await browser?.close();
});

async function candidates(id: string, settings = defaultSettings) {
  return page.evaluate(({id, settings}) => {
    const {createDomValidator, extractMetadata, generateCandidates} = window.engine;
    const target = document.getElementById(id)!;
    const text = new WeakMap<Element, string>();
    return generateCandidates(target, extractMetadata(target, text), settings, createDomValidator(document, text));
  }, {id, settings});
}

async function scan() {
  await page.evaluate(() => {
    Object.defineProperty(window, 'chrome', {value: {runtime: {onMessage: {
      addListener(listener: (message: object, sender: object, reply: (result: never) => void) => void) {
        window.scanFixture = settings => {
          let model!: PageModel;
          listener({type: 'POM_SCAN', settings}, {}, result => { model = result; });
          return model;
        };
        window.highlightFixture = id => {
          let highlight!: {ok: boolean};
          listener({type: 'POM_HIGHLIGHT', id}, {}, result => { highlight = result; });
          return highlight;
        };
      },
      removeListener() {},
    }, onConnect: {addListener() {}}}}});
  });
  await page.addScriptTag({content});
  return page.evaluate(settings => window.scanFixture(settings), defaultSettings);
}

it('executes generated sync framework and async property profiles with Python Playwright', async () => {
  const html = '<section id="fields"><input data-testid="email"><button data-testid="save">Save</button></section>';
  await page.setContent(html);
  const model = await scan();
  const email = model.elements.find(row => row.tag === 'input')!;
  email.name = 'email';
  const save = model.elements.find(row => row.tag === 'button')!;
  save.name = 'save';
  model.elements.push({...save, id: 'visible', name: 'ready', action: 'assert'});
  const widget = await page.evaluate(settings => {
    const {ElementCollection, describeComponent} = window.engine;
    const component = describeComponent([document.querySelector('#fields')!], new ElementCollection(), settings, 1);
    component.className = 'FieldsWidget';
    const [instance] = component.instances;
    if (!instance) throw Error('Expected a component instance.');
    instance.name = 'form';
    component.collection = {locator: {strategy: 'css', selector: '#fields'}, count: 1};
    return component;
  }, defaultSettings);
  model.components = [widget];
  const framework = generationProfiles[5];
  const frameworkOptions = {...framework, options: {...framework.options, assertions: true, forwardBaseDependencies: true,
    packageImports: 'absolute' as const}};
  const asyncProfile = generationProfiles[3];
  const data = {html, sync: generate(model, 'browser', frameworkOptions),
    async: generate(model, 'browser', {...asyncProfile, options: {...asyncProfile.options, methods: [
      {name: 'expect_loaded', steps: [{elementId: 'visible', action: 'assert', expectedText: 'Save'}]},
    ]}}), files: generatePackage(model, 'browser', frameworkOptions),
    snippet: generateIntegrationSnippet(model, 'browser', frameworkOptions)};
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, ['-c', [
    'import asyncio, importlib, json, logging, sys, tempfile, types',
    'from pathlib import Path',
    'from playwright.sync_api import sync_playwright',
    'from playwright.async_api import async_playwright',
    'data = json.load(sys.stdin)',
    'class BasePage:',
    '    def __init__(self, page, *, logger):',
    '        self.framework_page = page',
    '        self.framework_logger = logger',
    'class BaseComponent:',
    '    def __init__(self, root, *, logger):',
    '        self.framework_root = root',
    '        self.framework_logger = logger',
    'base = types.ModuleType("framework.base")',
    'base.BasePage = BasePage',
    'base.BaseComponent = BaseComponent',
    'sys.modules["framework"] = types.ModuleType("framework")',
    'sys.modules["framework.base"] = base',
    'namespace = {}',
    'exec(compile(data["sync"], "<sync>", "exec"), namespace)',
    'with sync_playwright() as p:',
    '    browser = p.chromium.launch()',
    '    page = browser.new_page()',
    '    page.set_content(data["html"])',
    '    checkout = namespace["GeneratedPage"](page, logging.getLogger("fixture"))',
    '    checkout.fill__email("sync")',
    '    checkout.assert_visible__ready()',
    '    assert checkout.framework_page is page and page.get_by_test_id("email").input_value() == "sync"',
    '    assert checkout.form.logger is checkout.logger and checkout.form.framework_root is checkout.form.root',
    '    assert checkout.form.framework_logger is checkout.framework_logger',
    '    with tempfile.TemporaryDirectory() as temporary:',
    '        for name, text in data["files"].items():',
    '            path = Path(temporary) / name',
    '            path.parent.mkdir(parents=True, exist_ok=True)',
    '            path.write_text(text, encoding="utf-8")',
    '        sys.path.insert(0, temporary)',
    '        packaged = importlib.import_module("automation.pages.generated_page").GeneratedPage(page, checkout.logger)',
    '        assert packaged.get_fields_widget_at(0).logger is checkout.logger',
    '        glue = {}',
    '        exec(compile(data["snippet"], "<snippet>", "exec"), glue)',
    '        assert glue["create_page_object"](page, checkout.logger).framework_logger is checkout.logger',
    '        sys.path.pop(0)',
    '    browser.close()',
    'namespace = {}',
    'exec(compile(data["async"], "<async>", "exec"), namespace)',
    'async def exercise():',
    '    async with async_playwright() as p:',
    '        browser = await p.chromium.launch()',
    '        page = await browser.new_page()',
    '        await page.set_content(data["html"])',
    '        checkout = namespace["GeneratedPage"](page)',
    '        await checkout.fill_email("async")',
    '        await checkout.assert_visible_ready()',
    '        await checkout.expect_loaded()',
    '        assert await checkout.email.input_value() == "async"',
    '        assert await checkout.get_fields_widget_count() == 1',
    '        assert checkout.get_fields_widget_at(0).root is not None',
    '        await browser.close()',
    'asyncio.run(exercise())',
  ].join('\n')], {input: JSON.stringify(data), encoding: 'utf8', timeout: 15_000});
  expect(result.status, result.error?.message ?? result.stderr).toBe(0);
}, 20_000);

function runtimeLocator(locator: Locator, scope: Page | PlaywrightLocator | ReturnType<PlaywrightLocator['contentFrame']> = page): PlaywrightLocator {
  const exact = {exact: true};
  switch (locator.strategy) {
    case 'css': return scope.locator(locator.selector);
    case 'test-id': return scope.getByTestId(locator.value);
    case 'role': return scope.getByRole(locator.role as Parameters<Page['getByRole']>[0], {...exact, name: locator.name});
    case 'label': return scope.getByLabel(locator.value, exact);
    case 'placeholder': return scope.getByPlaceholder(locator.value, exact);
    case 'text': return scope.getByText(locator.value, exact);
    case 'alt': return scope.getByAltText(locator.value, exact);
    case 'title': return scope.getByTitle(locator.value, exact);
    case 'chain': return runtimeLocator(locator.child, runtimeLocator(locator.root, scope));
    case 'frame': return runtimeLocator(locator.child, runtimeLocator(locator.root, scope).contentFrame());
    case 'filter': return runtimeLocator(locator.base, scope).filter(locator.has
      ? {has: runtimeLocator(locator.has)} : {hasText: locator.text});
    case 'index': return runtimeLocator(locator.base, scope).nth(locator.index);
  }
}

it('generates and executes a reusable component with a relative iframe member', async () => {
  const html = `<section id="checkout" aria-label="Checkout"><iframe id="payment" srcdoc="<button data-testid='confirm'>Confirm</button>"></iframe></section>`;
  await page.setContent(html);
  await page.frameLocator('#payment').getByTestId('confirm').waitFor();
  const model = await page.evaluate(settings => {
    const {ElementCollection, describeComponent} = window.engine;
    const collection = new ElementCollection();
    const component = describeComponent([document.querySelector('#checkout')!], collection, settings, 1);
    component.className = 'CheckoutWidget';
    const [instance] = component.instances;
    if (!instance) throw Error('Expected a component instance.');
    instance.name = 'checkout';
    return {...collection.page([]), components: [component]};
  }, defaultSettings);
  const code = generate(model);
  expect(code).toContain('.content_frame.');
  const python = process.env.POM_PYTHON || (process.platform === 'win32' ? 'py' : 'python3');
  const result = spawnSync(python, ['-c', [
    'import json, sys',
    'from playwright.sync_api import sync_playwright',
    'data = json.load(sys.stdin)',
    'namespace = {}',
    'exec(data["code"], namespace)',
    'with sync_playwright() as playwright:',
    '    browser = playwright.chromium.launch()',
    '    page = browser.new_page()',
    '    page.set_content(data["html"])',
    '    checkout = namespace["GeneratedPage"](page).checkout',
    '    assert checkout.confirm_button.text_content() == "Confirm"',
    '    browser.close()',
  ].join('\n')], {input: JSON.stringify({code, html}), encoding: 'utf8', timeout: 10000});
  expect(result.status, result.error?.message ?? result.stderr).toBe(0);
}, 15000);

it('measures bounded discovery across frames and open shadow roots', async () => {
  const records: object[] = [];
  for (const [frames, hosts] of [[0, 0], [10, 0], [50, 0], [0, 100], [10, 25]] as const) {
    await page.evaluate(async ({frames, hosts}) => {
      document.body.innerHTML = '<button>Top action</button>';
      const ready = [];
      for (let index = 0; index < frames; index++) {
        const frame = document.createElement('iframe');
        frame.id = 'checkout-' + index;
        frame.srcdoc = '<button data-testid="continue">Continue</button>';
        ready.push(new Promise<void>(resolve => frame.addEventListener('load', () => resolve(), {once: true})));
        document.body.append(frame);
      }
      for (let index = 0; index < hosts; index++) {
        const host = document.createElement('div');
        host.id = 'widget-' + index;
        host.attachShadow({mode: 'open'}).innerHTML = '<button data-testid="continue">Continue</button>';
        document.body.append(host);
      }
      await Promise.all(ready);
    }, {frames, hosts});
    const result = await page.evaluate(settings => {
      const collection = new window.engine.ElementCollection();
      const start = performance.now();
      const model = collection.scan(settings);
      return {contexts: model.contexts?.length ?? 0, rows: model.elements.length, milliseconds: Math.round(performance.now() - start)};
    }, defaultSettings);
    expect(result.contexts).toBe(Math.min(frames + hosts, 64));
    expect(result.rows).toBe(1 + Math.min(frames + hosts, 64));
    records.push({frames, hosts, ...result});
  }
  console.info('Context discovery workload', JSON.stringify(records));
}, 20000);

it('detects native, contextual and explicit roles', async () => {
  const expected = {
    aria: 'button', link: 'link', 'email-2': 'textbox', search: 'searchbox', check: 'checkbox',
    radio: 'radio', combo: 'combobox', region: 'combobox', regions: 'listbox', range: 'slider',
    quantity: 'spinbutton', switch: 'switch', tab: 'tab', menuitem: 'menuitem', logo: 'img',
    dialog: 'dialog', table: 'table', row: 'row', cell: 'cell', password: null, linkless: null,
    'datalist-input': 'combobox', 'missing-list': 'textbox',
  };
  const actual = await page.evaluate(ids => Object.fromEntries(ids.map(id => {
    return [id, window.engine.accessibleRole(document.getElementById(id)!)];
  })), Object.keys(expected));
  expect(actual).toEqual(expected);
  expect(await page.evaluate(() => ['h1', 'option'].map(selector =>
    window.engine.accessibleRole(document.querySelector(selector)!)))).toEqual(['heading', 'option']);
});

it('computes accessible names from references, labels, alternate text and public button values', async () => {
  const expected = {
    refs: 'Delete project', aria: 'Save settings', phone: 'Telephone Work', logo: 'Company logo',
    submit: 'Apply changes', password: 'Passphrase', broken: 'Fallback name', 'label-value': '',
  };
  const actual = await page.evaluate(ids => Object.fromEntries(ids.map(id => [
    id, window.engine.accessibleName(document.getElementById(id)!),
  ])), Object.keys(expected));
  expect(actual).toEqual(expected);
});

it('finds explicit, wrapped, modified and ARIA-associated labels', async () => {
  const actual = await page.evaluate(() => {
    const cache = new WeakMap<Element, string>();
    const labels = (id: string) => window.engine.associatedLabels(document.getElementById(id)!, cache);
    document.querySelector('label[for="email-2"]')!.textContent = 'Changed email';
    return ['email-2', 'password', 'phone', 'aria', 'refs', 'broken', 'check'].map(labels);
  });
  expect(actual).toEqual([['Changed email'], ['Passphrase'], ['Telephone', 'Work'], ['Save settings'],
    ['Delete', 'project'], ['Fallback name'], ['Remember']]);
});

it('separates ambiguous, wrong-target, missing and invalid locators', async () => {
  const results = await page.evaluate(() => {
    const target = document.querySelector('[data-testid=repeat]')!;
    const validate = window.engine.createDomValidator(document);
    const css = (selector: string) => validate({strategy: 'css', selector}, target);
    return [css('[data-testid=repeat]'), css('#aria'), css('#missing'), css('['),
      validate({strategy: 'text', value: 'Edit'}, target)];
  });
  expect(results.map(result => result.status)).toEqual(['ambiguous', 'wrong-target', 'no-match', 'error', 'ambiguous']);
  expect(results.map(result => result.count)).toEqual([2, 1, 0, undefined, 2]);
  expect(required(results[0]).matchesTarget).toBe(true);
  expect(required(results[1]).matchesTarget).toBe(false);
  expect(required(results[4]).method).toBe('semantic-approximation');
  expect(await page.getByText('Edit', {exact: true}).count()).toBe(2);
});

it('ranks custom test attributes and only emits native test ID for the configured attribute', async () => {
  const custom = await candidates('email-2', {testAttributes: ['data-cy', 'data-testid', 'data-testid'], playwrightTestAttribute: 'data-qa'});
  expect(required(custom[0]).locator).toEqual({strategy: 'test-id', attribute: 'data-qa', value: 'email'});
  expect(custom.filter(candidate => candidate.locator.strategy === 'test-id')).toHaveLength(1);
  const alternative = custom.filter(candidate => candidate.basis === 'data-cy' || candidate.basis === 'data-testid');
  expect(alternative.map(candidate => candidate.basis)).toEqual(['data-cy', 'data-testid']);
  expect(alternative.every(candidate => candidate.locator.strategy === 'css')).toBe(true);
  expect(new Set(custom.map(candidate => candidate.id)).size).toBe(custom.length);
  selectors.setTestIdAttribute('data-qa');
  try {
    expect(await runtimeLocator(required(custom[0]).locator).getAttribute('id')).toBe('email-2');
  } finally {
    selectors.setTestIdAttribute('data-testid');
  }
});

it('compares all native locator strategies and CSS with real Playwright', async () => {
  const examples = {
    'email-2': ['test-id', 'role', 'label', 'placeholder', 'css'],
    password: ['label', 'css'],
    refs: ['role', 'label', 'text'],
    unicode: ['test-id', 'title', 'text'],
    'image-button': ['alt'],
    logo: ['alt'],
  };
  for (const [id, strategies] of Object.entries(examples)) {
    const available = await candidates(id);
    for (const strategy of strategies) {
      const candidate = available.find(option => option.locator.strategy === strategy && option.validation.status === 'unique-target');
      expect(candidate, `${id}: ${strategy}`).toBeDefined();
      const locator = runtimeLocator(candidate!.locator);
      expect(await locator.count(), `${id}: ${strategy}`).toBe(1);
      expect(await locator.getAttribute('id'), `${id}: ${strategy}`).toBe(id);
    }
  }
});

it('scans and highlights controls without exporting live form values', async () => {
  await page.locator('#password').fill('private-password');
  const model = await scan();
  expect(model.elements.map(element => element.label)).not.toContain('Hidden button');
  expect(model.elements.map(element => element.label)).not.toContain('Welcome');
  const disabled = model.elements.find(element => element.label === 'Draft');
  expect(disabled?.candidates.some(candidate =>
    candidate.locator.strategy === 'title' && candidate.locator.value === 'Save draft')).toBe(true);
  expect(model.elements.map(element => element.label)).toContain('Choose a plan');
  expect(JSON.stringify(model)).not.toMatch(/private-password|sentinel-private/);
  const repeated = model.elements.filter(element => element.label === 'Edit');
  expect(repeated).toHaveLength(2);
  for (const [index, element] of repeated.entries()) {
    expect(required(element.candidates[0]).basis).toBe('Structural fallback');
    expect(await runtimeLocator(required(element.candidates[0]).locator).evaluate(node =>
      [...document.querySelectorAll('[data-testid=repeat]')].indexOf(node))).toBe(index);
  }
  expect(await page.evaluate(id => window.highlightFixture(id), required(repeated[0]).referenceId!)).toEqual({ok: true});
});

it('scans the original login fixture and keeps its native interaction types', async () => {
  await page.setContent(await readFile(new URL('../../fixtures/login.html', import.meta.url), 'utf8'));
  const model = await scan();
  expect(model.elements.map(element => [element.label, element.action])).toEqual([
    ['Email', 'fill'], ['Password', 'fill'], ['Sign in', 'click'], ['Remember me', 'check'], ['region', 'select'],
  ]);
  expect(generate(model)).toContain('page.get_by_test_id("sign-in")');
});

const python = process.env.POM_PYTHON ?? (process.platform === 'win32' ? 'py' : 'python3');

it('parses generated Python with the Python AST', async () => {
  const model = await scan();
  const code = generate(model);
  const result = spawnSync(python, ['-c', 'import ast, sys; ast.parse(sys.stdin.buffer.read().decode("utf-8"))'],
    {input: code, encoding: 'utf8'});
  expect(result.error, result.error?.message).toBeUndefined();
  expect(result.status, result.stderr).toBe(0);
});

it('executes generated test ID, label and structural locators in Python Playwright', async () => {
  const model = await scan();
  const wanted = ['Email address', 'Passphrase', 'Edit', 'Save settings'];
  model.elements = wanted.map(label => model.elements.find(element => element.label === label)!);
  const save = required(model.elements[3]);
  save.choice = save.candidates.find(candidate => candidate.locator.strategy === 'role')!.id;
  const result = spawnSync(python, [
    fileURLToPath(new URL('./run_page_object.py', import.meta.url)),
    fileURLToPath(new URL('../../fixtures/locators.html', import.meta.url)),
  ], {input: generate(model), encoding: 'utf8'});
  expect(result.error, result.error?.message).toBeUndefined();
  expect(result.status, result.stderr).toBe(0);
}, 20_000);

it('keeps a panel override after renaming or toggling selection and restores automatic', async () => {
  const model = await scan();
  const email = model.elements.find(element => element.label === 'Email address')!;
  const label = email.candidates.find(candidate => candidate.locator.strategy === 'label')!;
  await page.evaluate(model => {
    Object.assign(chrome, {
      storage: {local: {get: () => Promise.resolve({}), set: () => Promise.resolve()},
        onChanged: {addListener: () => {}, removeListener: () => {}}},
      tabs: {
        query: () => Promise.resolve([{id: 1, url: 'https://example.test/fixture'}]),
        sendMessage: () => Promise.resolve(model),
      },
      scripting: {executeScript: () => Promise.resolve([])},
    });
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
  }, {...model, elements: [email]});
  await page.addScriptTag({content: panel});
  const root = page.locator('#root');
  expect(await page.pageErrors()).toEqual([]);
  await root.getByRole('navigation', {name: 'Workspaces'}).getByRole('button', {name: 'Pages', exact: true}).click();
  await root.getByRole('button', {name: 'Scan active page'}).click();
  await root.getByLabel('Locator', {exact: true}).selectOption(label.id);
  await root.getByLabel('Python element name').fill('Contact email');
  await root.getByRole('checkbox').uncheck();
  await root.getByRole('checkbox').check();
  expect(await root.getByRole('textbox', {name: 'Python source preview', exact: true}).inputValue()).toContain('self.contact_email = page.get_by_label');
  await root.getByLabel('Locator', {exact: true}).selectOption('');
  expect(await root.getByRole('textbox', {name: 'Python source preview', exact: true}).inputValue()).toContain('self.contact_email = page.get_by_test_id');
});

it('requests site access directly on click, handles decline and retries the same scan', async () => {
  const model = await scan();
  await page.evaluate(model => {
    let granted = false;
    let inClick = false;
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
    document.addEventListener('click', () => {inClick = true;}, true);
    document.addEventListener('click', () => {inClick = false;});
    Object.assign(chrome, {
      storage: {local: {get: () => Promise.resolve({})},
        onChanged: {addListener: () => {}, removeListener: () => {}}},
      tabs: {
        query: () => Promise.resolve([{id: 4, url: 'http://localhost:8000/fixtures/login.html'}]),
        sendMessage: () => Promise.resolve(model),
      },
      scripting: {executeScript: () => granted ? Promise.resolve([{documentId: 'login'}])
        : Promise.reject(Error('Cannot access this page'))},
      permissions: {
        contains: () => Promise.resolve(false),
        request: ({origins}: {origins: string[]}) => {
          if (!inClick || origins.join() !== 'http://localhost/*') throw Error('Wrong gesture or site');
          granted = root.dataset.requested === 'true';
          root.dataset.requested = 'true';
          return Promise.resolve(granted);
        },
      },
    });
  }, model);
  await page.addScriptTag({content: panel});
  const root = page.locator('#root');
  await root.getByRole('navigation', {name: 'Workspaces'}).getByRole('button', {name: 'Pages', exact: true}).click();
  await root.getByRole('button', {name: 'Scan active page'}).click();
  const allow = root.getByRole('button', {name: 'Allow access to this site'});
  await allow.click();
  await root.getByText('Site access was declined. Allow access to scan this page.').waitFor();
  expect(await root.getByLabel('Python source preview', {exact: true}).count()).toBe(0);
  await allow.click();
  await root.getByLabel('Python source preview', {exact: true}).waitFor();
  expect(await allow.count()).toBe(0);
  expect(await page.pageErrors()).toEqual([]);
});

it('shows installation guidance if the side panel opens without extension storage', async () => {
  await page.evaluate(() => {
    const root = document.createElement('div');
    root.id = 'root';
    document.body.append(root);
  });
  await page.addScriptTag({content: panel});
  const alert = page.getByRole('alert', {name: ''}).filter({hasText: 'The browser extension APIs are unavailable.'});
  await alert.waitFor();
  expect(await page.locator('#root').innerText()).toContain('chrome://extensions');
  expect(await page.pageErrors()).toEqual([]);
});

it('measures repeated cards and table rows while retaining the representative root limit', async () => {
  const samples = await page.evaluate(settings => {
    const {discoverComponents, ElementCollection} = window.engine;
    const measurements = [];
    for (const [kind, size] of [['cards', 3], ['cards', 20], ['cards', 100], ['table', 120]] as const) {
      if (kind === 'cards') {
        document.body.innerHTML = '<section>' + Array.from({length: size}, (_, index) =>
          `<article data-slot="plan" data-testid="plan-${index}"><h2>Plan ${index}</h2><p>Coverage</p><button>See plans</button></article>`
        ).join('') + '</section>';
      } else {
        document.body.innerHTML = '<table><tbody>' + Array.from({length: size}, (_, index) =>
          `<tr data-testid="row-${index}"><td>Plan ${index}</td><td><button>Details</button></td></tr>`
        ).join('') + '</tbody></table>';
      }
      let counts = {boundaries: 0, candidateRoots: 0, comparisons: 0, groups: 0};
      const started = performance.now();
      const actual = discoverComponents(new ElementCollection(), settings, value => {counts = value;});
      measurements.push({kind, size, ...counts, samples: actual[0]?.instances.length ?? 0,
        collectionCount: actual[0]?.collection?.count,
        milliseconds: Number((performance.now() - started).toFixed(1))});
    }
    return measurements;
  }, defaultSettings);
  console.info('Component structure benchmark', JSON.stringify(samples));
  expect(samples.map(sample => sample.samples)).toEqual([3, 20, 30, 30]);
  expect(samples.map(sample => sample.groups)).toEqual([1, 1, 1, 1]);
  expect(samples.map(sample => sample.collectionCount)).toEqual([3, 20, 100, 120]);
  expect(samples.map(sample => sample.comparisons)).toEqual([2, 19, 99, 119]);
}, 15_000);
