import type {StoredCatalog} from '../fixtures-types';
import type {TestAuthoringDraft} from '../../src/core/test-draft';
import {required} from '../../src/core/required';
import {downloadArtifacts, expandTestSequence, newArtifactId, projectSchemaVersion, readProject, resolveSuite, type Project, type SavedAssertion} from '../../src/core/project';
import crossDocumentFixture from '../cross-document/plan.json';
import editorFixture from '../test-drafts/project-library.json';
import {spawn, spawnSync} from 'node:child_process';
import {randomBytes} from 'node:crypto';
import {cp, mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer, type Server} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium, type BrowserContext, type Locator, type Page} from 'playwright';
import {afterAll, beforeAll, beforeEach, expect, it} from 'vitest';
import type {PageModel} from '../../src/core/model';
import {defaultSettings} from '../../src/core/locator';
import {build} from 'esbuild';
import type {ProjectApplication} from '../../src/application/projects';

declare global {
  interface Window {
    dynamicFixture: Record<'replace' | 'delayed' | 'navigate' | 'replaceRoute' | 'rename' | 'recycle' | 'showDialog' | 'hideDialog' | 'duplicate', () => void>;
    authoringFixture: {projectsApplication: ProjectApplication};
    releaseShellRead?: () => void;
  }
}

let context: BrowserContext;
let server: Server;
let temp: string;
let app: Page;
let panel: Page;
let extensionUrl: string;
let fixtureUrl: string;
let debugPort: number;
const panelButton = (name: string) => panel.getByRole('button', {name, exact: true});
async function goWorkspace(name: string) {
  const tab = panel.getByRole('navigation', {name: 'Workspaces'}).getByRole('button', {name, exact: true});
  if (await tab.getAttribute('aria-current') !== 'page') await tab.evaluate((element: HTMLButtonElement) => element.click());
}
async function showControl(locator: Locator) {
  const workspace = await locator.evaluate(element => element.closest<HTMLElement>('[data-workspace]')?.dataset.workspace);
  if (workspace) await goWorkspace(workspace);
}
async function clickPanel(name: string) {
  await showControl(panel.getByRole('button', {name, exact: true, includeHidden: true}));
  await panelButton(name).evaluate((element: HTMLButtonElement) => element.click());
}
async function nameAndStartRecording(name: string) {
  await panel.getByLabel('Test name', {exact: true}).fill(name);
  await clickPanel('Start test recording');
}
async function openTool(name: string) {
  const title = panel.getByText(name, {exact: true});
  await showControl(title);
  await title.click();
}
const section = () => panel.getByRole('region', {name: 'Element inspector'});
const target = () => section().locator('article strong');
const field = () => panel.getByRole('textbox', {name: 'Python element name'});
const python = process.env.POM_PYTHON ?? (process.platform === 'win32' ? 'py' : 'python3');

async function executeProjectArchive(path: string, expected: string) {
  await new Promise<void>((resolve, reject) => {
    const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)),
      path, fixtureUrl, '1', expected], {windowsHide: true});
    let output = '';
    const timeout = setTimeout(() => child.kill(), 30_000);
    child.stdout.on('data', (chunk: Buffer) => output += chunk.toString());
    child.stderr.on('data', (chunk: Buffer) => output += chunk.toString());
    child.once('error', error => {clearTimeout(timeout); reject(error);});
    child.once('close', code => {
      clearTimeout(timeout);
      if (code === 0) resolve();
      else reject(Error(output || 'Generated pytest did not complete.'));
    });
  });
}

async function freePort() {
  const listener = createServer();
  await new Promise<void>(done => listener.listen(0, '127.0.0.1', done));
  const address = listener.address();
  await new Promise<void>((done, reject) => listener.close(error => error ? reject(error) : done()));
  if (!address || typeof address === 'string') throw Error('No loopback port');
  return address.port;
}

beforeAll(async () => {
  const fixture = await readFile(new URL('../../fixtures/inspector.html', import.meta.url));
  const login = await readFile(new URL('../../fixtures/login.html', import.meta.url));
  const components = await readFile(new URL('../../fixtures/components.html', import.meta.url));
  const dynamic = await readFile(new URL('../../fixtures/dynamic.html', import.meta.url));
  const scoped = await readFile(new URL('../../fixtures/contexts.html', import.meta.url));
  const nested = await readFile(new URL('../../fixtures/context-frame.html', import.meta.url));
  const workflow = await readFile(new URL('../../fixtures/workflow.html', import.meta.url));
  const productSearch = await readFile(new URL('../../fixtures/product-search.html', import.meta.url));
  const productResults = await readFile(new URL('../../fixtures/product-results.html', import.meta.url));
  server = createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (request.url?.startsWith('/record-spa')) {
      response.end(`<button id="open">Open record</button><button id="details" hidden>Review record</button>
        <script>
          document.querySelector('#open').onclick = () => {
            history.pushState(null, '', '/record-spa/details?private=fixture');
            document.querySelector('#details').hidden = false;
          };
        </script>`);
      return;
    }
    if (request.url === '/record-opener') {
      response.end(`<button onclick="window.open('/record-popup')">Open details</button><button>Back in opener</button>`);
      return;
    }
    if (request.url === '/record-popup') {
      response.end('<button>Review details</button>');
      return;
    }
    response.end(request.url?.startsWith('/product-search') ? productSearch : request.url?.startsWith('/product-results') ? productResults :
      request.url === '/workflow' ? workflow : request.url === '/login' ? login : request.url?.startsWith('/components') ? components :
      request.url?.startsWith('/dynamic') ? dynamic :
      request.url?.startsWith('/contexts') ? scoped :
      request.url?.startsWith('/context-') ? nested : fixture);
  });
  await new Promise<void>(resolveListening => server.listen(0, '127.0.0.1', resolveListening));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Fixture did not bind to a TCP port');
  fixtureUrl = `http://127.0.0.1:${address.port}`;
  temp = await mkdtemp(join(tmpdir(), 'pom-inspector-'));
  const extension = join(temp, 'extension');
  await cp(resolve(process.env.POM_EXTENSION_DIR ?? 'dist'), extension, {recursive: true});
  const manifestPath = join(extension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {host_permissions: string[]; permissions: string[]; optional_permissions: string[]};
  // The extension is loaded normally. Pregrant only the loopback fixture host
  // because browser permission prompts are outside Playwright's page APIs.
  manifest.host_permissions = ['http://127.0.0.1/*', 'http://localhost/*'];
  manifest.permissions.push('webNavigation');
  manifest.optional_permissions = manifest.optional_permissions.filter((permission: string) => permission !== 'webNavigation');
  await writeFile(manifestPath, JSON.stringify(manifest));
  await launchExtension();
});

async function launchExtension(profile = 'profile') {
  const extension = join(temp, 'extension');
  debugPort = await freePort();
  context = await chromium.launchPersistentContext(join(temp, profile), {
    channel: 'chromium', headless: true, viewport: {width: 1050, height: 760},
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
      `--remote-debugging-port=${debugPort}`],
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  extensionUrl = worker.url().replace(/\/background\.js$/, '/sidepanel.html');
}

const captureLimitCase = 'checkpoints the complete test capture when it reaches the recorder limit';

beforeEach(async ({task, onTestFinished}) => {
  // This fixture needs a new project regardless of the preceding catalog and draft workload.
  if (task.name === captureLimitCase) {
    await context.close();
    await launchExtension('capture-limit-profile');
    onTestFinished(async () => {
      await context.close();
      await launchExtension();
    });
  }
  const old = context.pages();
  app = await context.newPage();
  app.setDefaultTimeout(4000);
  panel = await context.newPage();
  for (const page of old) await page.close();
  panel.setDefaultTimeout(4000);
  await app.goto(fixtureUrl);
  await panel.goto(extensionUrl);
  await app.bringToFront();
  await goWorkspace('Pages');
  await panelButton('Start inspection').waitFor();
  await expect.poll(() => panelButton('Start inspection').isEnabled()).toBe(true);
});

afterAll(async () => {
  await context?.close();
  server?.close();
  if (temp && dirname(resolve(temp)) === resolve(tmpdir())) await rm(temp, {recursive: true, force: true});
});

async function start() {
  await clickPanel('Start inspection');
  await expect.poll(() => section().getByRole('status').textContent()).toContain('Inspector active');
}

it('opens the project shell on Tests and keeps narrow navigation and external updates usable', async () => {
  await panel.reload();
  const nav = panel.getByRole('navigation', {name: 'Workspaces'});
  const tab = (name: string) => nav.getByRole('button', {name, exact: true});
  expect(await tab('Tests').getAttribute('aria-current')).toBe('page');
  await panel.getByRole('heading', {name: 'Start with a project'}).waitFor();
  await panel.getByLabel('Project name', {exact: true}).fill('Workspace navigation fixture');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  const saved = () => panel.evaluate(async () => (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog);
  const before = await saved();
  for (const width of [280, 340, 480]) {
    await panel.setViewportSize({width, height: 700});
    await tab('Tests').focus();
    await panel.keyboard.press('Tab');
    expect(await tab('Pages').evaluate(element => document.activeElement === element)).toBe(true);
    await panel.keyboard.press('Enter');
    await panel.getByRole('region', {name: 'Pages workspace'}).waitFor();
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await tab('Project').click();
    await panel.getByRole('region', {name: 'Project workspace'}).waitFor();
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    await tab('Tests').click();
    await panel.getByRole('region', {name: 'Tests workspace'}).waitFor();
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  expect(await saved()).toEqual(before);
  await tab('Project').click();
  await panel.getByText('Edit project definitions as JSON', {exact: true}).click();
  await clickPanel('Open project definitions');
  const input = panel.getByLabel('Project definition JSON', {exact: true});
  const local = JSON.parse(await input.inputValue()) as Project;
  local.name = 'Unsaved local change';
  await input.fill(JSON.stringify(local));
  const peer = await context.newPage();
  await peer.goto(extensionUrl);
  await peer.getByRole('button', {name: 'Project', exact: true}).click();
  await panel.evaluate(() => {
    const storage = chrome.storage.local;
    const original = storage.get.bind(storage) as (key: string) => Promise<Record<string, unknown>>;
    Object.defineProperty(storage, 'get', {configurable: true, value: (key: string) => {
      if (key !== 'pom.projects.v1') return original.call(storage, key);
      Object.defineProperty(storage, 'get', {configurable: true, writable: true, value: original});
      return original.call(storage, key).then(value => new Promise(resolve => {
        window.releaseShellRead = () => resolve(value);
      }));
    }});
  });
  await peer.getByLabel('Project name', {exact: true}).fill('First external update');
  await peer.getByRole('button', {name: 'Rename project', exact: true}).click();
  await panel.waitForFunction(() => Boolean(window.releaseShellRead));
  await peer.getByLabel('Project name', {exact: true}).fill('Updated from another panel');
  await peer.getByRole('button', {name: 'Rename project', exact: true}).click();
  const activeName = () => panel.getByLabel('Active project').locator('option:checked').textContent();
  await expect.poll(activeName).toBe('Updated from another panel');
  await panel.evaluate(() => {window.releaseShellRead?.();});
  await expect.poll(activeName).toBe('Updated from another panel');
  await panel.getByText('The saved project changed. Copy any unsaved edits before reopening the definitions.').waitFor();
  expect(await input.inputValue()).toContain('Unsaved local change');
  expect(await panelButton('Apply project definitions').isEnabled()).toBe(false);
  await tab('Pages').click();
  await tab('Project').click();
  expect(await input.inputValue()).toContain('Unsaved local change');
  await peer.close();
}, 30_000);

it('coordinates two extension contexts and recovers a test-owned draft across Chromium restart', async () => {
  const extension = join(temp, 'extension');
  await build({entryPoints: ['src/infrastructure/projects.ts'], bundle: true, format: 'iife', loader: {'.py': 'text'},
    globalName: 'authoringFixture', outfile: join(extension, 'authoring-fixture.js')});
  await writeFile(join(extension, 'authoring-fixture.html'), '<script src="authoring-fixture.js"></script>');
  const open = async () => {
    const page = await context.newPage();
    await page.goto(new URL('authoring-fixture.html', extensionUrl).href);
    await page.waitForFunction(() => Boolean(window.authoringFixture));
    return page;
  };
  const first = await open();
  const request = await first.evaluate(async () => {
    const service = window.authoringFixture.projectsApplication;
    const current = await service.catalog();
    if (!current.ok) throw Error(current.error.message);
    const stored = await service.execute({kind: 'create-project', name: 'Draft recovery fixture', expectedRevision: current.value.revision});
    if (!stored.ok) throw Error(stored.error.message);
    const project = stored.value.active!;
    const expectedRevision = stored.value.revision;
    const created = await service.createDraft({project, expectedRevision, target: {
      kind: 'new', test: crypto.randomUUID(), name: 'restart_fixture', dataset: crypto.randomUUID(), datasetMode: 'new',
    }});
    if (!created.ok) throw Error(created.error.message);
    const draft = created.value.draft.id;
    const begin = await service.updateDraft({kind: 'begin-editing', project, draft, version: created.value.version});
    if (!begin.ok) throw Error(begin.error.message);
    const page = crypto.randomUUID(), element = crypto.randomUUID();
    const staged = await service.updateDraft({kind: 'edit', project, draft, version: begin.value.version, changes: {
      discoveries: [{kind: 'page', page, route: 'https://fixture.test/'}, {kind: 'element', page, element,
        observation: {tag: 'button', action: 'click', locator: {strategy: 'css', selector: 'button:nth-child(1)'}}}],
      steps: [{id: crypto.randomUUID(), kind: 'action', action: {action: 'click', page, element}}],
    }});
    if (!staged.ok) throw Error(staged.error.message);
    const reviewed = await service.updateDraft({kind: 'review', project, draft, version: staged.value.version});
    if (!reviewed.ok) throw Error(reviewed.error.message);
    return {project, draft, expectedRevision, version: reviewed.value.version};
  });
  await context.close();
  await launchExtension();
  panel = await context.newPage();
  panel.setDefaultTimeout(5000);
  await panel.goto(extensionUrl);
  await panel.getByRole('button', {name: 'Recoverable drafts (1)', exact: true}).click();
  const checkpoint = panel.getByLabel('Recoverable draft', {exact: true});
  await checkpoint.selectOption(request.draft);
  await panel.getByText('restart_fixture', {exact: true}).waitFor();
  const observed = await panel.evaluate(async () => (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog);
  expect(observed.revision).toBe(request.expectedRevision);
  expect(observed.authoring.checkpoints[0]).toMatchObject({id: request.draft, version: request.version});
  const peers = await Promise.all([open(), open()]);
  const recovered = await peers[0].evaluate(({project, draft}) => window.authoringFixture.projectsApplication.draft(project, draft), request);
  expect(recovered).toMatchObject({ok: true, value: {draft: {status: 'ready'}, version: request.version}});
  const holder = await open();
  await holder.evaluate(() => {
    void navigator.locks.request('pom.projects.v1', () => new Promise<void>(() => {}));
  });
  await holder.waitForFunction(async () => (await navigator.locks.query()).held?.some(lock => lock.name === 'pom.projects.v1'));
  const blocked = await peers[0].evaluate(command => window.authoringFixture.projectsApplication.commitDraft(command), request);
  expect(blocked).toMatchObject({ok: false, error: {code: 'lock-unavailable'}});
  await holder.close();
  const attempts = await Promise.all(peers.map(peer => peer.evaluate(command =>
    window.authoringFixture.projectsApplication.commitDraft(command), request)));
  expect(attempts.every(attempt => attempt.ok)).toBe(true);
  expect(attempts.flatMap(attempt => attempt.ok ? [attempt.value.duplicate] : []).sort()).toEqual([false, true]);
  const persisted = await peers[1].evaluate(project => window.authoringFixture.projectsApplication.workspace(project), request.project);
  if (!persisted.ok) throw Error(persisted.error.message);
  expect(persisted.value.library.revision).toBe(request.expectedRevision + 1);
  const project = persisted.value.library.projects.find(item => item.id === request.project)!;
  expect({tests: project.tests.length, pages: project.pages.length, workflows: project.workflows.length}).toEqual({tests: 1, pages: 1, workflows: 0});
  expect(persisted.value.drafts.recoverable).toEqual([]);
  expect(persisted.value.drafts.committed).toHaveLength(1);
}, 30_000);

it('authors a workflow-free test, recovers its entries and executes sync and async pytest', async () => {
  const editor = () => panel.getByRole('region', {name: 'Integrated test editor'});
  const catalog = () => panel.evaluate(async () => (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog);
  await app.goto(fixtureUrl + '/product-search/v1');
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Direct editor fixture');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  await app.bringToFront();
  await clickPanel('Scan active page');
  await panel.getByLabel('Python class', {exact: true}).waitFor();
  await clickPanel('Select all');
  await panel.getByLabel('Page object name', {exact: true}).fill('Manual search page');
  await clickPanel('Save current scan as new page object');
  await clickPanel('Commit reviewed discoveries');
  await panel.getByText('Page object saved.', {exact: true}).waitFor();
  const cube = await catalog();
  const project = required(cube.projects.find((item: Project) => item.id === cube.active));
  const page = required(project.pages[0]);
  const product = page.model.elements.find(item => item.tag === 'input')!;
  const submit = page.model.elements.find(item => item.tag === 'button')!;

  await goWorkspace('Tests');
  await panel.setViewportSize({width: 340, height: 720});
  await editor().getByRole('button', {name: 'New test', exact: true}).click();
  await editor().getByLabel('Draft test name', {exact: true}).fill('Manual search');
  await editor().getByLabel('Pytest markers', {exact: true}).fill('smoke');
  const add = editor().getByRole('button', {name: 'Append entry', exact: true});
  await add.focus();
  await panel.keyboard.press('Enter');
  await editor().getByLabel('Entry type').selectOption('fill');
  await editor().getByLabel('Target page').selectOption(page.id);
  await editor().getByLabel('Target element').selectOption(product.id);
  await editor().getByLabel('Input parameter').fill('product');
  await clickPanel('Add entry');
  await clickPanel('Insert before');
  await editor().getByLabel('Entry type').selectOption('navigation');
  await editor().getByLabel('Same-origin path').fill('/product-search/v1');
  await clickPanel('Add entry');
  await clickPanel('Append entry');
  await editor().getByLabel('Entry type').selectOption('check');
  await editor().getByLabel('Target page').selectOption(page.id);
  await editor().getByLabel('Target element').selectOption(submit.id);
  await clickPanel('Add entry');
  await clickPanel('Save checkpoint');
  await editor().getByText('Draft checkpoint saved (version 1).', {exact: true}).waitFor();
  const saved = await catalog();
  expect(saved.revision).toBe(cube.revision);
  expect(required(saved.projects.find((item: Project) => item.id === project.id)).tests).toHaveLength(0);
  const checkpoint = required(saved.authoring.checkpoints.map(item => JSON.parse(item.serialized) as TestAuthoringDraft)
    .find(draft => draft.project === project.id));
  expect(checkpoint.steps.map((item: {kind: string}) => item.kind)).toEqual(['action', 'action', 'assertion']);
  expect(JSON.stringify(checkpoint)).not.toContain('Laptop');
  for (const width of [280, 340, 480]) {
    await panel.setViewportSize({width, height: 720});
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await panel.setViewportSize({width: 340, height: 720});
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    await mkdir(process.env.POM_INSPECTOR_SCREENSHOTS, {recursive: true});
    await editor().screenshot({path: join(process.env.POM_INSPECTOR_SCREENSHOTS, 'test-editor-checkpoint.png')});
  }
  await goWorkspace('Pages');
  await goWorkspace('Tests');
  await editor().getByText(/Checkpoint version 1/).waitFor();
  await context.close();
  await launchExtension();
  panel = await context.newPage();
  panel.setDefaultTimeout(5000);
  await panel.goto(extensionUrl);
  await clickPanel('Recoverable drafts (1)');
  await panel.getByLabel('Recoverable draft', {exact: true}).selectOption(checkpoint.id);
  await clickPanel('Resume in Tests');
  expect(await editor().getByLabel('Draft test name', {exact: true}).inputValue()).toBe('Manual search');
  expect(await editor().getByRole('radio').count()).toBe(3);
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  const committed = required((await catalog()).projects.find((item: Project) => item.id === project.id));
  expect(committed.workflows).toHaveLength(0);
  expect(required(committed.tests[0]).sequence?.map(item => item.id)).toEqual(checkpoint.steps.map((item: {id: string}) => item.id));

  for (const profile of ['Basic synchronous', 'Basic asynchronous']) {
    await panel.getByLabel('Project Python profile', {exact: true}).selectOption({label: profile});
    await panel.getByText('Project generation profile saved.', {exact: true}).waitFor();
    await expect.poll(async () => (await catalog()).projects.find((item: Project) => item.id === project.id)?.profile.options.execution)
      .toBe(profile === 'Basic synchronous' ? 'sync' : 'async');
    const exported = panel.waitForEvent('download');
    await clickPanel('Export pytest automation');
    const path = await (await exported).path();
    if (!path) throw Error('Missing generated test archive');
    await new Promise<void>((resolve, reject) => {
      const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)),
        path, fixtureUrl, '1', 'recorded'], {windowsHide: true});
      let output = '';
      const timeout = setTimeout(() => child.kill(), 25_000);
      child.stdout.on('data', (chunk: Buffer) => output += chunk.toString());
      child.stderr.on('data', (chunk: Buffer) => output += chunk.toString());
      child.once('error', error => {clearTimeout(timeout); reject(error);});
      child.once('close', code => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else reject(Error(output || 'Generated pytest did not complete.'));
      });
    });
  }

  await clickPanel('Edit selected test');
  await editor().getByLabel('Draft test name').fill('Reviewed manual search');
  await editor().getByRole('radio', {name: 'navigation /product-search/v1', exact: true}).check();
  await clickPanel('Insert after');
  await editor().getByLabel('Entry type').selectOption('navigation');
  await editor().getByLabel('Navigation action').selectOption('wait');
  await editor().getByLabel('Same-origin path').fill('/product-search/v1');
  await clickPanel('Add entry');
  const entries = editor().getByRole('radio');
  await clickPanel('Move entry down');
  expect(await entries.nth(2).isChecked()).toBe(true);
  await clickPanel('Remove entry');
  await clickPanel('Confirm entry removal');
  expect(await entries.count()).toBe(3);
  await clickPanel('Undo sequence change');
  expect(await entries.count()).toBe(4);
  await entries.nth(2).check();
  await clickPanel('Remove entry');
  await clickPanel('Confirm entry removal');
  await entries.first().check();
  await clickPanel('Edit entry');
  await editor().getByLabel('Navigation action').selectOption('wait');
  await clickPanel('Apply entry edit');
  await clickPanel('Save checkpoint');
  await editor().getByText('Draft checkpoint saved (version 1).', {exact: true}).waitFor();
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  const updated = required((await catalog()).projects.find((item: Project) => item.id === project.id));
  expect(updated.tests[0]).toMatchObject({id: required(committed.tests[0]).id, definition: {name: 'reviewed_manual_search'}});
  expect(required(updated.tests[0]).sequence?.map(item => item.id)).toEqual(required(committed.tests[0]).sequence?.map(item => item.id));
}, 90_000);

it('maintains a shared page independently and follows its element from a test', async () => {
  const pages = () => panel.getByRole('region', {name: 'Pages workspace'});
  const editor = () => panel.getByRole('region', {name: 'Integrated test editor'});
  const catalog = async (): Promise<Project> => panel.evaluate(async () => {
    const state = (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog;
    const active = state.projects.find((project: Project) => project.id === state.active);
    if (!active) throw Error("Missing active project.");
    return active;
  });
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Shared maintenance fixture');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  await goWorkspace('Pages');
  await pages().getByLabel('Page object name', {exact: true}).fill('Catalog form');
  await pages().getByLabel('New page class').fill('CatalogForm');
  await pages().getByLabel('New page URL').fill(fixtureUrl + '/product-search/v1');
  await clickPanel('Create manual page');
  await panel.getByText('Page object saved.', {exact: true}).waitFor();
  expect((await catalog()).tests).toHaveLength(0);
  const initialPage = required((await catalog()).pages[0]);
  await pages().getByLabel('Page description').fill('Search form shared by product tests');
  await pages().getByLabel('Recording state marker').fill('product-search');
  await clickPanel('Save page definition');
  await panel.getByText('Page definition saved.', {exact: true}).waitFor();

  await app.goto(fixtureUrl + '/product-search/v1');
  await app.bringToFront();
  await clickPanel('Scan active page');
  await panel.getByLabel('Python class', {exact: true}).waitFor();
  await clickPanel('New shared element');
  await pages().getByLabel('Element name', {exact: true}).fill('product_input');
  const locator = pages().getByLabel('Primary locator JSON');
  for (const [selector, count] of [['.missing-target', 0], ['html, body', 2], ['input[name="product"]', 1]] as const) {
    await locator.fill(JSON.stringify({strategy: 'css', selector}));
    await clickPanel('Check live matches');
    await pages().getByText(count === 1 ? '1 live match' : count + ' live matches', {exact: true}).waitFor();
  }
  await locator.fill(JSON.stringify({strategy: 'test-id', attribute: 'data-testid', value: 'product-input'}));
  await clickPanel('Highlight live matches');
  await pages().getByText('1 live match', {exact: true}).waitFor();
  await clickPanel('Save element definition');
  await panel.getByText('Element definition saved.', {exact: true}).waitFor();
  const saved = required((await catalog()).pages[0]);
  expect(saved.id).toBe(initialPage.id);
  expect(saved.description).toBe('Search form shared by product tests');
  const item = required(saved.model.elements[0]);
  await clickPanel('Select all');
  await clickPanel('Review scan discoveries');
  const review = () => panel.getByRole('region', {name: 'Scan discovery review'});
  await review().getByText(/Shared match/).waitFor();
  await clickPanel('Cancel discovery review');
  expect(required((await catalog()).pages[0]).model.elements).toHaveLength(1);
  await clickPanel('Review scan discoveries');
  await clickPanel('Commit reviewed discoveries');
  await panel.getByText('Selected scanned elements added.', {exact: true}).waitFor();
  const extended = required((await catalog()).pages[0]).model.elements;
  expect(extended.map(element => element.id)).toHaveLength(2);
  expect(required(extended[0]).id).toBe(item.id);
  await pages().getByLabel('Saved element', {exact: true}).selectOption(required(extended[1]).id);
  await clickPanel('Remove saved element');
  await clickPanel('Confirm element removal');
  await panel.getByText('Saved element removed.', {exact: true}).waitFor();

  await goWorkspace('Tests');
  await clickPanel('New test');
  await editor().getByLabel('Draft test name').fill('Shared input check');
  await clickPanel('Append entry');
  await editor().getByLabel('Entry type').selectOption('click');
  await editor().getByLabel('Target page').selectOption(saved.id);
  await editor().getByLabel('Target element').selectOption(item.id);
  await clickPanel('Add entry');
  await clickPanel('Save checkpoint');
  await editor().getByText(/Draft checkpoint saved/).waitFor();
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  await editor().getByText('Committed sequence', {exact: true}).click();
  await clickPanel('Open shared element');
  await expect.poll(() => pages().getByLabel('Saved element', {exact: true}).inputValue()).toBe(item.id);
  await pages().getByRole('list', {name: 'Element usage'}).getByText('Action 1', {exact: true}).waitFor();
  expect(await panelButton('Delete saved page').isEnabled()).toBe(false);
  expect(await panelButton('Remove saved element').isEnabled()).toBe(false);
  await pages().getByLabel('Saved element name').fill('maintained_product');
  await clickPanel('Rename saved element');
  await panel.getByText('Saved element renamed.').waitFor();
  expect(required((await catalog()).pages[0]).model.elements[0]).toMatchObject({id: item.id, name: 'maintained_product'});
  const replacement = {strategy: 'css', selector: 'input[name="product"]'};
  await locator.fill(JSON.stringify(replacement));
  await clickPanel('Check live matches');
  await pages().getByText('1 live match', {exact: true}).waitFor();
  await clickPanel('Save element definition');
  await expect.poll(async () => {
    const element = required(required((await catalog()).pages[0]).model.elements[0]);
    return element.candidates.find(candidate => candidate.id === element.choice)?.locator;
  }).toEqual(replacement);
  const repaired = required(required((await catalog()).pages[0]).model.elements[0]);
  expect(repaired.id).toBe(item.id);
  expect(repaired.candidates.find(candidate => candidate.id === repaired.choice)?.locator).toEqual(replacement);
  await goWorkspace('Tests');
  await clickPanel('Edit selected test');
  await editor().getByLabel('Draft test name').fill('Unsaved local edit');
  await goWorkspace('Pages');
  await pages().getByLabel('Page description').fill('Maintained independently of the draft');
  await clickPanel('Save page definition');
  await panel.getByText('Page definition saved.', {exact: true}).waitFor();
  await goWorkspace('Tests');
  expect(await editor().getByLabel('Draft test name').inputValue()).toBe('Unsaved local edit');
  await panelButton('Rebase draft to current project').waitFor();
  await clickPanel('Discard test draft');
  await clickPanel('Confirm test draft discard');
  await expect.poll(() => editor().getByLabel('Draft test name').count()).toBe(0);
  await panel.reload();
  await goWorkspace('Pages');
  await pages().getByLabel('Saved page object', {exact: true}).selectOption(saved.id);
  await pages().getByLabel('Saved element', {exact: true}).selectOption(item.id);
  expect(await pages().getByLabel('Element name', {exact: true}).inputValue()).toBe('maintained_product');
  for (const width of [280, 340, 480]) {
    await panel.setViewportSize({width, height: 720});
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    await mkdir(process.env.POM_INSPECTOR_SCREENSHOTS, {recursive: true});
    await pages().screenshot({path: join(process.env.POM_INSPECTOR_SCREENSHOTS, 'page-workspace.png')});
  }
  await pages().getByLabel('Page object name', {exact: true}).fill('Unused page');
  await pages().getByLabel('New page class').fill('UnusedPage');
  await clickPanel('Create manual page');
  await panel.getByText('Page object saved.', {exact: true}).waitFor();
  await clickPanel('Delete saved page');
  expect((await catalog()).pages).toHaveLength(2);
  await clickPanel('Confirm page deletion');
  await panel.getByText('Page object deleted.', {exact: true}).waitFor();
  expect((await catalog()).pages.map(page => page.id)).toEqual([saved.id]);
  expect((await catalog()).workflows).toHaveLength(0);
  const exported = panel.waitForEvent('download');
  await clickPanel('Export pytest automation');
  const path = await (await exported).path();
  if (!path) throw Error('Missing maintained test archive');
  await executeProjectArchive(path, 'recorded');
}, 45_000);

it('discovers, reuses and extends workflow-free targets and executes the imported project', async () => {
  const editor = () => panel.getByRole('region', {name: 'Integrated test editor'});
  const review = () => panel.getByRole('region', {name: 'Test capture review'});
  const catalog = () => panel.evaluate(async () => (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog);
  const activeProject = async (): Promise<Project> => {
    const state = await catalog();
    const active = state.projects.find((item: Project) => item.id === state.active);
    if (!active) throw Error("Missing active project.");
    return active;
  };
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Test-owned product search');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();

  let shared: {page: string; element: string}[] = [];
  for (const name of ['First recorded search', 'Second recorded search', 'Dynamic recorded search']) {
    const dynamic = name.startsWith('Dynamic');
    const firstRecording = !shared.length;
    await app.goto(fixtureUrl + '/product-search/v1');
    await app.bringToFront();
    await clickPanel('New and record test');
    expect(await panelButton('Start test recording').isEnabled()).toBe(false);
    await nameAndStartRecording(name);
    await panel.getByText(/Test recording recording/).waitFor();
    if (dynamic) {
      await app.goto(fixtureUrl + '/product-search/v3');
      await panel.getByText('Test recording recording · 1 steps', {exact: true}).waitFor();
      await app.getByRole('button', {name: 'Second offer'}).click();
      await panel.getByText('Test recording recording · 2 steps', {exact: true}).waitFor();
    }
    await app.getByLabel('Product').fill('Laptop');
    await app.getByRole('button', {name: 'Search products'}).click();
    await app.waitForURL('**/product-results?*');
    const transitionCount = dynamic ? 5 : 3;
    await panel.getByText(`Test recording recording · ${transitionCount} steps`, {exact: true}).waitFor();
    await app.getByRole('button', {name: 'Matching product count'}).click();
    await panel.getByText(`Test recording recording · ${transitionCount + 1} steps`, {exact: true}).waitFor();
    if (!dynamic) await app.getByRole('button', {name: firstRecording ? 'Matching product count' : 'Submitted product'}).click();
    const capturedCount = dynamic ? 6 : 5;
    await panel.getByText(`Test recording recording · ${capturedCount} steps`, {exact: true}).waitFor();
    await panelButton('Stop project recording').focus();
    await panel.keyboard.press('Enter');
    await review().getByText(`${capturedCount} acknowledged actions · Ready for target review`, {exact: true}).waitFor();
    const checkpoint = (await catalog()).authoring.checkpoints.map((item: {serialized: string}) => JSON.parse(item.serialized) as TestAuthoringDraft)
      .find((item: {capture?: unknown}) => item.capture);
    if (!checkpoint?.capture) throw Error("Missing capture.");
    expect(checkpoint.capture.steps.map((item: {action: string}) => item.action)).toEqual(dynamic
      ? ['navigation', 'click', 'fill', 'click', 'navigation', 'click'] : ['fill', 'click', 'navigation', 'click', 'click']);
    expect(JSON.stringify(checkpoint)).not.toContain('Laptop');
    expect((await activeProject()).workflows).toHaveLength(0);
    await review().getByText(firstRecording ? /2 new pages · 3 new elements.*1 repeated targets/ :
      dynamic ? /0 new pages · 0 new elements.*3 shared matches.*4 need review/ :
      /0 new pages · 1 new elements.*3 shared matches/).waitFor();
    await clickPanel('Use suggested targets');
    if (firstRecording) {
      for (const width of [280, 340, 480]) {
        await panel.setViewportSize({width, height: 720});
        expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      }
    } else if (dynamic) {
      await review().getByText(/\b1 need review$/).waitFor();
      expect(await review().getByLabel('Recorded target 2', {exact: true}).inputValue()).toBe('');
      await review().getByLabel('Replay navigation 1').selectOption('goto');
      await review().getByLabel('Stage target 2 on page').selectOption(required(shared[0]).page);
    }
    await review().getByText(/\b0 need review$/).waitFor();
    await review().getByLabel(dynamic ? 'Capture parameter 3' : 'Capture parameter 1').fill('product');
    await clickPanel('Save capture review');
    await review().getByText('Capture review checkpoint saved.', {exact: true}).waitFor();
    if (!shared.length) {
      await panel.reload();
      await editor().getByLabel('Open test draft').selectOption(checkpoint.id);
      await review().getByText(/Ready for target review/).waitFor();
      expect(await review().getByLabel('Capture parameter 1').inputValue()).toBe('product');
      expect((await activeProject()).pages).toHaveLength(0);
    }
    await panelButton('Apply reviewed capture').focus();
    await panel.keyboard.press('Enter');
    expect(await editor().getByLabel('Draft test name').inputValue()).toBe(name);
    const staged = (await catalog()).authoring.checkpoints.map((item: {serialized: string}) => JSON.parse(item.serialized) as TestAuthoringDraft)
      .find((item: {id: string}) => item.id === checkpoint.id);
    if (!staged) throw Error("Missing staged draft.");
    const targets = staged.steps.flatMap(item =>
      item.kind === 'action' && 'page' in item.action ? [{page: item.action.page, element: item.action.element}] : []);
    if (firstRecording) {
      shared = targets.slice(0, 3);
      expect(targets[3]).toEqual(shared[2]);
    } else {
      expect(dynamic ? targets.slice(1) : targets.slice(0, 3)).toEqual(shared);
      expect(staged.discoveries.filter((item: {kind: string}) => item.kind === 'element')).toHaveLength(1);
      expect(staged.discoveries.some((item: {kind: string}) => item.kind === 'page')).toBe(false);
    }
    await clickPanel('Append entry');
    await editor().getByLabel('Entry type').selectOption('check');
    await editor().getByLabel('Target page').selectOption(required(shared[2]).page);
    await editor().getByLabel('Target element').selectOption(required(shared[2]).element);
    await clickPanel('Add entry');
    await clickPanel('Save checkpoint');
    await editor().getByText(/Draft checkpoint saved/).waitFor();
    await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
    await clickPanel('Commit test draft');
    await panel.getByText('Test draft committed.', {exact: true}).waitFor();
    expect(await panel.getByLabel('Generate test or suite').inputValue()).toBe('');
    if (firstRecording) {
      await goWorkspace('Pages');
      await panel.getByLabel('Saved page object').selectOption(required(shared[0]).page);
      await panel.getByLabel('Page route pattern').fill('/product-search/:version');
      await clickPanel('Save page route association');
      await panel.getByText('Page route association saved.', {exact: true}).waitFor();
      await goWorkspace('Tests');
    }
  }
  const beforeChangedLocator = await activeProject();
  await app.goto(fixtureUrl + '/product-search/v2');
  await app.bringToFront();
  await clickPanel('New and record test');
  await nameAndStartRecording('Changed locator');
  await panel.getByText(/Test recording recording/).waitFor();
  await app.getByRole('button', {name: 'Find products'}).click();
  await app.waitForURL('**/product-results?*');
  await panel.getByText('Test recording recording · 2 steps', {exact: true}).waitFor();
  await clickPanel('Stop project recording');
  await review().getByText('Ambiguous target or page. Choose explicitly.', {exact: true}).waitFor();
  expect(await review().getByLabel('Recorded target 1', {exact: true}).inputValue()).toBe('');
  expect(await panelButton('Apply reviewed capture').isEnabled()).toBe(false);
  await clickPanel('Discard capture');
  await clickPanel('Confirm capture discard');
  await editor().getByLabel('Draft test name').waitFor();
  await clickPanel('Discard test draft');
  await clickPanel('Confirm test draft discard');
  await expect.poll(() => editor().getByLabel('Draft test name').count()).toBe(0);
  expect(await activeProject()).toEqual(beforeChangedLocator);

  const first = beforeChangedLocator.tests.find(test => test.definition.name === 'first_recorded_search')!;
  await panel.getByLabel('Saved test case').selectOption(first.id);
  await clickPanel('Edit selected test');
  await editor().getByRole('radio').nth(3).check();
  await editor().getByLabel('Recording position').selectOption('after');
  await app.bringToFront();
  await clickPanel('Record test');
  await panel.getByText(/Test recording recording/).waitFor();
  await app.getByRole('button', {name: 'Matching product count'}).click();
  await panel.getByText('Test recording recording · 1 steps', {exact: true}).waitFor();
  await clickPanel('Stop project recording');
  await review().getByText(/1 acknowledged actions · Ready for target review/).waitFor();
  await review().getByLabel('Recorded target 1', {exact: true}).selectOption(required(shared[2]).page + '/' + required(shared[2]).element);
  await clickPanel('Apply reviewed capture');
  await editor().getByRole('radio').nth(5).waitFor();
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();

  const original = await activeProject();
  const extended = original.tests.find(test => test.id === first.id)!;
  expect(extended.sequence).toHaveLength(first.sequence.length + 1);
  expect([...extended.sequence.slice(0, 4), ...extended.sequence.slice(5)]).toEqual(first.sequence);
  expect(extended.sequence[4]).toMatchObject({kind: 'action', action: {...shared[2], action: 'click'}});
  expect(original.tests).toHaveLength(3);
  expect(original.pages).toHaveLength(2);
  expect(original.pages.map(page => page.model.elements.length).sort()).toEqual([2, 3]);
  expect(original.workflows).toHaveLength(0);
  const backup = await download('Export automation project');
  const portable = JSON.parse(backup) as {project: Project; schemaVersion: number};
  expect(Object.keys(portable).sort()).toEqual(['project', 'schemaVersion']);
  expect(Object.keys(portable.project).sort()).toEqual([
    'baseUrlVariable', 'datasets', 'fixture', 'id', 'mode', 'name', 'pages', 'profile', 'suites', 'tests', 'workflows',
  ]);
  await panel.getByLabel('Import automation project').setInputFiles({
    name: 'workflow-free.json', mimeType: 'application/json', buffer: Buffer.from(backup),
  });
  await panel.getByText('Project imported as an independent copy.', {exact: true}).waitFor();
  const imported = await activeProject();
  expect(imported.id).not.toBe(original.id);
  expect(imported.tests).toHaveLength(3);
  expect(imported.pages).toHaveLength(2);
  expect(imported.workflows).toHaveLength(0);
  await goWorkspace('Tests');
  for (const label of ['Basic synchronous', 'Basic asynchronous']) {
    await panel.getByLabel('Project Python profile').selectOption({label});
    await panel.getByText('Project generation profile saved.', {exact: true}).waitFor();
    const exported = panel.waitForEvent('download');
    await clickPanel('Export pytest automation');
    const path = await (await exported).path();
    if (!path) throw Error('Missing generated test archive');
    await new Promise<void>((resolve, reject) => {
      const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)),
        path, fixtureUrl, '1', 'discovery'], {windowsHide: true});
      let output = '';
      const timeout = setTimeout(() => child.kill(), 30_000);
      child.stdout.on('data', (chunk: Buffer) => output += chunk.toString());
      child.stderr.on('data', (chunk: Buffer) => output += chunk.toString());
      child.once('error', error => {clearTimeout(timeout); reject(error);});
      child.once('close', code => {
        clearTimeout(timeout);
        if (code === 0) resolve();
        else reject(Error(output || 'Generated pytest did not complete.'));
      });
    });
  }
}, 110_000);

it('creates, scans, and reuses shared pages while recording two tests', async () => {
  const recordingPage = () => panel.getByRole('region', {name: 'Recording page', exact: true});
  const activeProject = () => panel.evaluate(async () => {
    const catalog = (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog;
    return catalog.projects.find((project: Project) => project.id === catalog.active) as Project;
  });
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Live recording pages fixture');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  async function choose(name: string, create: boolean) {
    if (create) {
      await recordingPage().getByLabel('New recording page name').fill(name);
      await clickPanel('Create recording page');
    } else {
      await recordingPage().getByLabel('Saved page for recording').selectOption({label: name});
      await clickPanel('Use saved page');
    }
    await recordingPage().getByText(new RegExp(`^${name} · `)).waitFor();
  }
  for (const [index, name] of ['First live page test', 'Second live page test'].entries()) {
    await app.goto(fixtureUrl + '/product-search/v1');
    await app.bringToFront();
    await clickPanel('New and record test');
    await nameAndStartRecording(name);
    await choose('Live search page', index === 0);
    if (index === 0) {
      await clickPanel('Scan this recording page');
      const elements = recordingPage().getByRole('checkbox');
      await expect.poll(() => elements.count()).toBeGreaterThanOrEqual(2);
      for (const item of await elements.all()) await item.check();
      await clickPanel('Stage selected scan elements');
      expect((await activeProject()).pages).toHaveLength(0);
    }
    await app.getByRole('button', {name: 'Search products'}).click();
    await app.waitForURL('**/product-results?*');
    await recordingPage().getByText('Live search page · /product-results', {exact: true}).waitFor();
    await app.getByRole('button', {name: 'Matching product count'}).click();
    await panel.getByText('Test recording recording · 3 steps', {exact: true}).waitFor();
    await choose('Live results page', index === 0);
    await app.getByRole('button', {name: 'Submitted product'}).click();
    await panel.getByText('Test recording recording · 4 steps', {exact: true}).waitFor();
    await clickPanel('Stop project recording');
    await expect.poll(() => panelButton('Apply reviewed capture').isEnabled()).toBe(true);
    await clickPanel('Apply reviewed capture');
    await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
    await clickPanel('Commit test draft');
    await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  }
  const project: Project = await activeProject();
  expect(project.pages.map(page => page.name)).toEqual(['Live search page', 'Live results page']);
  expect(required(project.pages[0]).model.elements.length).toBeGreaterThanOrEqual(2);
  const targets = project.tests.map(test => test.sequence.flatMap(entry =>
    entry.kind === 'action' && 'page' in entry.action ? [{page: entry.action.page, element: entry.action.element}] : []));
  expect(required(targets[0]).map(target => target.page)).toEqual([required(project.pages[0]).id, required(project.pages[0]).id, required(project.pages[1]).id]);
  expect(targets[1]).toEqual(targets[0]);
  for (const label of ['Basic synchronous', 'Basic asynchronous']) {
    await panel.getByLabel('Project Python profile').selectOption({label});
    await panel.getByText('Project generation profile saved.', {exact: true}).waitFor();
    const exported = panel.waitForEvent('download');
    await clickPanel('Export pytest automation');
    const path = await (await exported).path();
    if (!path) throw Error('Missing generated test archive');
    await executeProjectArchive(path, 'live-pages');
  }
}, 45_000);

it('recovers acknowledged actions after restarting Chromium with a test capture open', async () => {
  const review = () => panel.getByRole('region', {name: 'Test capture review'});
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Interrupted capture fixture');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  const recordingProject = await panel.getByLabel('Active project').inputValue();
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Other capture project');
  await clickPanel('Create project');
  await expect.poll(() => panel.getByLabel('Active project').inputValue()).not.toBe(recordingProject);
  const otherProject = await panel.getByLabel('Active project').inputValue();
  await panel.getByLabel('Active project').selectOption(recordingProject);
  await panel.getByText('Project switched.', {exact: true}).waitFor();
  await app.goto(fixtureUrl + '/workflow');
  await app.bringToFront();
  await panelButton('New and record test').focus();
  await panel.keyboard.press('Enter');
  await nameAndStartRecording('Recovered recording');
  await panel.getByText(/Test recording recording/).waitFor();
  await panel.getByLabel('New recording page name').fill('Recoverable recording page');
  await clickPanel('Create recording page');
  await panel.getByText(/Recoverable recording page · \/workflow/).waitFor();
  await app.getByRole('button', {name: 'Submit'}).click();
  await goWorkspace('Pages');
  await panel.getByText('Test recording recording · 1 steps', {exact: true}).waitFor();
  await goWorkspace('Project');
  await panel.getByLabel('Active project').selectOption(otherProject);
  await panel.getByText(/different from active project/).waitFor();
  await clickPanel('Pause project recording');
  await panel.getByText('Test recording paused · 1 steps', {exact: true}).waitFor();
  await panel.getByText('1 steps checkpointed', {exact: true}).waitFor();
  await clickPanel('Return to recording test');
  await expect.poll(() => panel.getByLabel('Active project').inputValue()).toBe(recordingProject);
  await review().getByText(/1 acknowledged actions · Capture open/).waitFor();
  await context.close();
  await launchExtension();
  panel = await context.newPage();
  await panel.goto(extensionUrl);
  await clickPanel('Recoverable drafts (1)');
  await panel.getByLabel('Recoverable draft', {exact: true}).selectOption({index: 1});
  await clickPanel('Resume in Tests');
  await review().getByText(/1 acknowledged actions · Recoverable capture/).waitFor();
  await clickPanel('Review saved capture');
  await review().getByText(/1 acknowledged actions · Ready for target review/).waitFor();
  await review().getByRole('list', {name: 'Recording page choices'}).getByText('Recoverable recording page · /workflow', {exact: true}).waitFor();
  await clickPanel('Discard capture');
  await clickPanel('Confirm capture discard');
  await panel.getByLabel('Draft test name', {exact: true}).waitFor();
  expect(await panel.getByRole('radio', {name: /click/}).count()).toBe(0);
  const catalog = await panel.evaluate(async () => (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog);
  expect(required(catalog.projects.find((project: Project) => project.id === recordingProject)).pages).toEqual([]);
}, 30_000);

it('discards an orphaned test capture after deleting its project', async () => {
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Project to delete');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  await app.goto(fixtureUrl + '/workflow');
  await app.bringToFront();
  await clickPanel('New and record test');
  await nameAndStartRecording('Orphaned recording');
  await panel.getByText(/Test recording recording/).waitFor();
  await app.getByRole('button', {name: 'Submit'}).click();
  await panel.getByText('1 steps checkpointed', {exact: true}).waitFor();
  await clickPanel('Delete project');
  await clickPanel('Confirm project deletion');
  await panel.getByText('Project deleted.', {exact: true}).waitFor();
  expect(await panelButton('Return to recording test').count()).toBe(0);
  const orphan = panel.getByRole('option', {name: /^Orphaned recording · /});
  await panel.getByLabel('Recoverable draft', {exact: true}).selectOption(await orphan.getAttribute('value') ?? '');
  await clickPanel('Discard checkpoint');
  await panel.getByText('Discarding this checkpoint also discards its recording.', {exact: true}).waitFor();
  await clickPanel('Confirm checkpoint discard');
  await panel.getByText('No recoverable drafts in this view.', {exact: true}).waitFor();
}, 20_000);

it('keeps the original assertion source when insertion shifts its portable position', async () => {
  await goWorkspace('Project');
  await panel.getByLabel('Import automation project').setInputFiles({
    name: 'editor-project.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({schemaVersion: projectSchemaVersion, project: editorFixture.projects[0]})),
  });
  await panel.getByText('Project imported as an independent copy.', {exact: true}).waitFor();
  await goWorkspace('Tests');
  await panel.getByRole('combobox', {name: 'Saved test case'}).selectOption({label: 'login'});
  await clickPanel('Edit selected test');
  const editor = panel.getByRole('region', {name: 'Integrated test editor'});
  await editor.getByRole('radio', {name: /Workflow: fill_email/}).check();
  await clickPanel('Insert before');
  await editor.getByLabel('Entry type').selectOption('navigation');
  await editor.getByLabel('Same-origin path').fill('/login');
  await clickPanel('Add entry');
  await clickPanel('Save checkpoint');
  await editor.getByText('Draft checkpoint saved (version 1).', {exact: true}).waitFor();
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  const project = await panel.evaluate(async () => {
    const saved = (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog;
    return saved.projects.find((item: Project) => item.id === saved.active) as Project;
  });
  expect(required(project.tests[0]).definition.checks?.[0]).toEqual(required(required(editorFixture.projects[0]).tests[0]).definition.checks[0]);
  expect(required(resolveSuite(project, required(project.suites[0])).cases[0]).checks?.[0]).toMatchObject({kind: 'visible', step: 2});
  expect(required(project.workflows[0]).steps).toEqual(required(required(editorFixture.projects[0]).workflows[0]).steps);
  expect(required(project.datasets[0]).variants).toEqual(required(required(editorFixture.projects[0]).datasets[0]).variants);
});

it.each(['PDF', 'XLSX'] as const)('authors an environment-backed variant and a terminal %s field check through structured controls', async format => {
  const project = readProject(editorFixture.projects[0]);
  const [workflow] = project.workflows;
  if (workflow === undefined) throw Error('Missing workflow.');
  const first = required(workflow.steps[0]);
  if (!('page' in first)) throw Error('Expected a target-bearing step.');
  workflow.steps.push({id: newArtifactId(), action: 'download', page: first.page, element: first.element});
  const source = expandTestSequence(project, required(project.tests[0]).sequence).at(-1)!.id;
  required(project.tests[0]).runtime = downloadArtifacts(source, {maxBytes: 1_048_576});
  expect(required(required(readProject(project).tests[0]).runtime?.artifacts[0]).maxBytes).toBe(1_048_576);
  await goWorkspace('Project');
  await panel.getByLabel('Import automation project').setInputFiles({
    name: 'download-editor-project.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({schemaVersion: projectSchemaVersion, project})),
  });
  await panel.getByText('Project imported as an independent copy.', {exact: true}).waitFor();
  await goWorkspace('Tests');
  await panel.getByRole('combobox', {name: 'Saved test case'}).selectOption({label: 'login'});
  await clickPanel('Edit selected test');
  await panel.getByText('Dataset variants (2)', {exact: true}).click();
  await clickPanel('Add variant');
  const variant = panel.getByRole('group', {name: 'Variant 3', exact: true});
  await variant.getByLabel('Variant name').fill('second');
  await variant.getByLabel(/Input parameter/).fill('POM_SECOND_EMAIL');
  for (const width of [280, 340, 480]) {
    await panel.setViewportSize({width, height: 720});
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await panel.getByText('Terminal download assertions', {exact: true}).click();
  await panel.getByLabel('Document format').selectOption(format.toLowerCase());
  await panel.getByLabel('Field identifier').fill('plan');
  if (format === 'PDF') {
    await panel.getByLabel('PDF text label').fill('Plan ID');
  } else {
    await panel.getByLabel('Worksheet', {exact: true}).fill('Plans');
    await panel.getByLabel('Cell address').fill('A1');
  }
  await panel.getByLabel('Expected value environment variable').fill('POM_PLAN');
  for (const width of [280, 340, 480]) {
    await panel.setViewportSize({width, height: 720});
    expect(await panel.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
  }
  await clickPanel('Apply document field assertion');
  await clickPanel('Save checkpoint');
  await panel.getByText(/Draft checkpoint saved/).waitFor();
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  const saved = await panel.evaluate(async () => {
    const library = (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog;
    return library.projects.find((item: Project) => item.id === library.active) as Project;
  });
  expect(required(saved.datasets[0]).variants[2]).toMatchObject({name: 'second', variables: {[required(required(saved.datasets[0]).columns[0]).id]: 'POM_SECOND_EMAIL'}});
  const profile = required(saved.tests[0]).runtime?.artifacts[0]?.[format === 'PDF' ? 'pdf' : 'xlsx'];
  expect(profile?.checks).toEqual([
    {target: {field: 'plan'}, operator: 'equals', variable: 'POM_PLAN'},
  ]);
}, 15_000);

it('checkpoints a structured PDF-to-XLSX comparison using distinct download occurrences', async () => {
  const project = readProject(editorFixture.projects[0]);
  const [page] = project.pages;
  if (page === undefined) throw Error('Missing page.');
  const [element] = page.model.elements;
  if (element === undefined) throw Error('Missing element.');
  project.workflows = [];
  project.tests = [];
  project.suites = [];
  await goWorkspace('Project');
  await panel.getByLabel('Import automation project').setInputFiles({
    name: 'comparison-project.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({schemaVersion: projectSchemaVersion, project})),
  });
  await panel.getByText('Project imported as an independent copy.', {exact: true}).waitFor();
  await goWorkspace('Tests');
  await clickPanel('New test');
  await panel.getByLabel('Draft test name', {exact: true}).fill('Compare documents');
  for (const action of ['click', 'download', 'download']) {
    await clickPanel('Append entry');
    await panel.getByLabel('Entry type').selectOption(action);
    await panel.getByLabel('Target page').selectOption(page.id);
    await panel.getByLabel('Target element').selectOption(element.id);
    await clickPanel('Add entry');
  }
  const comparison = panel.getByRole('group', {name: 'Document comparison', exact: true});
  await comparison.getByText('Compare a PDF field with an XLSX cell', {exact: true}).click();
  const sources = await Promise.all(['PDF download', 'XLSX download'].map(label =>
    comparison.getByRole('combobox', {name: new RegExp('^' + label)}).inputValue()));
  expect(new Set(sources).size).toBe(2);
  await comparison.getByLabel('PDF text label', {exact: true}).fill('Effective Date');
  await comparison.getByLabel('Worksheet', {exact: true}).fill('Plans');
  await comparison.getByLabel('Cell address', {exact: true}).fill('E1');
  await comparison.getByRole('combobox', {name: /^Value type/}).selectOption('date');
  await clickPanel('Apply document comparison');
  await panel.getByText('1 comparison checks across 2 downloads', {exact: true}).waitFor();
  await clickPanel('Save checkpoint');
  await panel.getByText('Draft checkpoint saved (version 1).', {exact: true}).waitFor();
  await expect.poll(() => panelButton('Commit test draft').isEnabled()).toBe(true);
  await clickPanel('Commit test draft');
  await panel.getByText('Test draft committed.', {exact: true}).waitFor();
  const saved = await panel.evaluate(async () => {
    const library = (await chrome.storage.local.get('pom.projects.v1'))['pom.projects.v1'] as StoredCatalog;
    return library.projects.find((project: Project) => project.id === library.active)?.tests[0] as Project['tests'][number];
  });
  expect(saved.runtime?.artifacts.map(artifact => artifact.source)).toEqual(sources);
}, 25_000);

it('records a project journey across documents and saves newly discovered targets atomically', async () => {
  await app.goto(fixtureUrl + '/product-search');
  const projects = () => panel.getByRole('main', {name: 'Automation projects'});
  await goWorkspace('Project');
  await projects().getByLabel('Project name', {exact: true}).fill('Recorded product journey');
  await clickPanel('Create project');
  await projects().getByText('Project created.', {exact: true}).waitFor();
  await app.bringToFront();
  await clickPanel('Start project recording');
  await projects().getByText(/Project recording recording/).waitFor();
  await goWorkspace('Pages');
  await projects().getByText('Project recording recording · 0 steps', {exact: true}).waitFor();
  await goWorkspace('Project');
  await projects().getByText('Project recording recording · 0 steps', {exact: true}).waitFor();
  await goWorkspace('Tests');
  const currentProject = await panel.getByLabel('Active project').inputValue();
  const anotherProject = await panel.getByLabel('Active project').locator('option').evaluateAll((options, current) =>
    options.map(option => (option as HTMLOptionElement).value).find(value => value && value !== current), currentProject);
  if (anotherProject) {
    await panel.getByLabel('Active project').selectOption(anotherProject);
    await projects().getByText(/different from active project/).waitFor();
    await panel.getByLabel('Active project').selectOption(currentProject);
    await projects().getByText('Project recording recording · 0 steps', {exact: true}).waitFor();
    await expect.poll(() => projects().getByText(/different from active project/).count()).toBe(0);
  }
  await clickPanel('Pause project recording');
  await projects().getByText('Project recording paused · 0 steps', {exact: true}).waitFor();
  await app.reload();
  await projects().getByText('Project recording paused · 1 steps', {exact: true}).waitFor();
  await app.getByLabel('Product').fill('not recorded while paused');
  await clickPanel('Resume project recording');
  await projects().getByText('Project recording recording · 1 steps', {exact: true}).waitFor();
  const unrelated = await context.newPage();
  await unrelated.goto(fixtureUrl + '/product-search');
  await unrelated.getByLabel('Product').fill('not recorded from unrelated tab');
  await unrelated.close();
  await app.getByLabel('Product').fill('Laptop');
  await app.getByRole('button', {name: 'Search products'}).click();
  await app.waitForURL('**/product-results?*');
  await expect.poll(() => projects().getByText('Project recording recording · 4 steps', {exact: true}).count()).toBe(1);
  await app.getByRole('button', {name: 'Matching product count'}).click();
  await clickPanel('Stop project recording');
  await projects().getByText('Project recording stopped · 5 steps', {exact: true}).waitFor();
  await panel.reload();
  await goWorkspace('Project');
  await projects().getByText('Project recording interrupted · 5 steps', {exact: true}).waitFor();
  await openTool('Record workflow');
  const review = panel.locator('fieldset').filter({has: panel.getByText('Workflow review', {exact: true})});
  for (const index of [2, 3, 5]) await review.getByLabel(`Approve recorded target for step ${index}`).check();
  await review.getByLabel('Parameter for step 2').fill('search_term');
  await projects().locator('#workspace-tests > label').filter({hasText: 'Workflow name'}).getByRole('textbox').fill('Recorded Product Search');
  await clickPanel('Review recorded library changes');
  const changes = panel.getByRole('region', {name: 'Proposed recording library changes'});
  expect(await changes.getByRole('listitem').count()).toBe(2);
  await panel.evaluate(() => {
    const storage = chrome.storage.local;
    const original = storage.set.bind(storage) as (items: Record<string, unknown>) => Promise<void>;
    Object.defineProperty(storage, 'set', {configurable: true, value: (items: Record<string, unknown>) => {
      Object.defineProperty(storage, 'set', {configurable: true, writable: true, value: original});
      return Object.hasOwn(items, 'pom.projects.v1') ? Promise.reject(Error('Synthetic project quota error.'))
        : original.call(storage, items);
    }});
  });
  await clickPanel('Accept changes and save reusable workflow');
  await projects().getByText('Project storage did not acknowledge the write. Reload before retrying.', {exact: true}).waitFor();
  expect(await projects().getByText('Synthetic project quota error.', {exact: true}).count()).toBe(0);
  const unchanged = (JSON.parse(await download('Export automation project')) as {project: Project}).project;
  expect(unchanged.pages).toHaveLength(0);
  expect(unchanged.workflows).toHaveLength(0);
  await clickPanel('Accept changes and save reusable workflow');
  await projects().getByText('Recording and reviewed library changes saved.', {exact: true}).waitFor();
  const saved = (JSON.parse(await download('Export automation project')) as {project: Project}).project;
  expect(saved.pages).toHaveLength(2);
  expect(required(saved.workflows[0]).steps.map(step => step.action)).toEqual(['navigation', 'fill', 'click', 'navigation', 'click']);
  expect(JSON.stringify(saved)).not.toContain('Laptop');
  await goWorkspace('Tests');
  await projects().getByLabel('Test case name', {exact: true}).fill('Recorded Product Search');
  await clickPanel('Create test from selected workflow');
  await projects().getByText('Test case saved.', {exact: true}).waitFor();

  for (const mode of ['Basic synchronous', 'Basic asynchronous', 'existing']) {
    if (mode === 'existing') {
      await goWorkspace('Project');
      await projects().getByText('Edit project definitions as JSON', {exact: true}).click();
      await clickPanel('Open project definitions');
      const editor = projects().getByLabel('Project definition JSON');
      const settings = JSON.parse(await editor.inputValue()) as Project;
      settings.mode = 'existing';
      settings.profile.options.execution = 'sync';
      await editor.fill(JSON.stringify(settings));
      await clickPanel('Apply project definitions');
      await projects().getByText('Project definitions saved.', {exact: true}).waitFor();
    } else await projects().getByLabel('Project Python profile').selectOption({label: mode});
    await goWorkspace('Tests');
    await expect.poll(() => panelButton('Export pytest automation').isEnabled()).toBe(true);
    const event = panel.waitForEvent('download');
    await clickPanel('Export pytest automation');
    const path = await (await event).path();
    if (!path) throw Error('No automation package downloaded');
    await new Promise<void>((resolve, reject) => {
      const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)), path,
        fixtureUrl, '1', 'recorded'], {windowsHide: true});
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => output += chunk.toString());
      child.stderr.on('data', (chunk: Buffer) => output += chunk.toString());
      child.once('error', reject);
      child.once('close', code => code === 0 ? resolve() : reject(Error(output)));
    });
  }
}, 70_000);

it('records and replays an explicitly attached same-origin popup', async () => {
  await app.goto(fixtureUrl + '/record-opener');
  const project = panel.getByRole('main', {name: 'Automation projects'});
  await goWorkspace('Project');
  await project.getByLabel('Project name', {exact: true}).fill('Popup recording');
  await clickPanel('Create project');
  await project.getByText('Project created.', {exact: true}).waitFor();
  await app.bringToFront();
  await clickPanel('Start project recording');
  await project.getByText('Project recording recording · 0 steps', {exact: true}).waitFor();
  const opened = app.waitForEvent('popup');
  await app.getByRole('button', {name: 'Open details'}).click();
  const popup = await opened;
  await popup.waitForLoadState();
  await project.getByText('Project recording recording · 1 steps', {exact: true}).waitFor();
  await clickPanel('Attach newly opened popup');
  await project.getByText('Project recording recording · 2 steps', {exact: true}).waitFor();
  await popup.getByRole('button', {name: 'Review details'}).click();
  const closed = popup.waitForEvent('close');
  await clickPanel('Close recorded popup and return');
  await closed;
  await project.getByText('Project recording recording · 4 steps', {exact: true}).waitFor();
  await app.getByRole('button', {name: 'Back in opener'}).click();
  await clickPanel('Stop project recording');
  await project.getByText('Project recording stopped · 5 steps', {exact: true}).waitFor();
  await openTool('Record workflow');
  for (const index of [1, 3, 5]) await panel.getByLabel(`Approve recorded target for step ${index}`).check();
  await project.locator('#workspace-tests > label').filter({hasText: 'Workflow name'}).getByRole('textbox').fill('Recorded Popup');
  await clickPanel('Review recorded library changes');
  await clickPanel('Accept changes and save reusable workflow');
  await project.getByText('Recording and reviewed library changes saved.', {exact: true}).waitFor();
  await project.getByLabel('Test case name', {exact: true}).fill('Recorded Popup');
  await clickPanel('Create test from selected workflow');
  await project.getByText('Test case saved.', {exact: true}).waitFor();
  for (const profile of ['Basic synchronous', 'Basic asynchronous']) {
    await project.getByLabel('Project Python profile').selectOption({label: profile});
    await expect.poll(() => panelButton('Export pytest automation').isEnabled()).toBe(true);
    const event = panel.waitForEvent('download');
    await clickPanel('Export pytest automation');
    const path = await (await event).path();
    if (!path) throw Error('No popup automation package downloaded');
    await new Promise<void>((resolve, reject) => {
      const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)), path,
        fixtureUrl, '1', 'popup'], {windowsHide: true});
      let output = '';
      child.stdout.on('data', (chunk: Buffer) => output += chunk.toString());
      child.stderr.on('data', (chunk: Buffer) => output += chunk.toString());
      child.once('error', reject);
      child.once('close', code => code === 0 ? resolve() : reject(Error(output)));
    });
  }
}, 70_000);

it('records SPA route changes and replays a reviewed destination wait', async () => {
  await app.goto(fixtureUrl + '/record-spa');
  const project = panel.getByRole('main', {name: 'Automation projects'});
  await goWorkspace('Project');
  await project.getByLabel('Project name', {exact: true}).fill('SPA recording');
  await clickPanel('Create project');
  await project.getByText('Project created.', {exact: true}).waitFor();
  await app.bringToFront();
  await clickPanel('Scan active page');
  await panel.getByLabel('Python class').waitFor();
  await clickPanel('Select all');
  await project.getByLabel('Page object name', {exact: true}).fill('SPA Home');
  await clickPanel('Save current scan as new page object');
  await clickPanel('Commit reviewed discoveries');
  await project.getByText('Page object saved.', {exact: true}).waitFor();
  const original = (JSON.parse(await download('Export automation project')) as {project: Project}).project;
  await clickPanel('Start project recording');
  await project.getByText('Project recording recording · 0 steps', {exact: true}).waitFor();
  await app.getByRole('button', {name: 'Open record'}).click();
  await expect.poll(() => project.getByText(/^Project recording/).textContent()).toMatch(/recording .* 2 steps/);
  await app.getByRole('button', {name: 'Review record'}).click();
  await clickPanel('Stop project recording');
  await expect.poll(() => project.getByText(/^Project recording/).textContent()).toMatch(/stopped .* 3 steps/);
  await openTool('Record workflow');
  for (const index of [1, 3]) await panel.getByLabel(`Approve recorded target for step ${index}`).check();
  await panel.getByLabel('Navigation replay for step 2').selectOption('wait');
  await project.locator('#workspace-tests > label').filter({hasText: 'Workflow name'}).getByRole('textbox').fill('Recorded SPA');
  await clickPanel('Review recorded library changes');
  await clickPanel('Accept changes and save reusable workflow');
  await project.getByText('Recording and reviewed library changes saved.', {exact: true}).waitFor();
  const saved = (JSON.parse(await download('Export automation project')) as {project: Project}).project;
  expect(saved.pages).toHaveLength(2);
  expect(required(saved.workflows[0]).steps[0]).toMatchObject({page: required(original.pages[0]).id, element: required(required(original.pages[0]).model.elements[0]).id});
  expect(required(saved.workflows[0]).steps[1]).toEqual({id: expect.any(String) as unknown, action: 'navigation', navigation: 'wait', path: '/record-spa/details'});
  expect(JSON.stringify(saved)).not.toContain('private=fixture');
  await goWorkspace('Tests');
  await project.getByLabel('Test case name', {exact: true}).fill('Recorded SPA');
  await clickPanel('Create test from selected workflow');
  await project.getByText('Test case saved.', {exact: true}).waitFor();
  const event = panel.waitForEvent('download');
  await clickPanel('Export pytest automation');
  const path = await (await event).path();
  if (!path) throw Error('No SPA automation package downloaded');
  await new Promise<void>((resolve, reject) => {
    const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)), path,
      fixtureUrl, '1', 'spa'], {windowsHide: true});
    let output = '';
    child.stdout.on('data', (chunk: Buffer) => output += chunk.toString());
    child.stderr.on('data', (chunk: Buffer) => output += chunk.toString());
    child.once('error', reject);
    child.once('close', code => code === 0 ? resolve() : reject(Error(output)));
  });
}, 70_000);

it('authors and executes a saved two-page project, then repairs the locator through the library', async () => {
  const projects = () => panel.getByRole('main', {name: 'Automation projects'});
  const input = (name: string) => name === 'Workflow name'
    ? projects().locator('#workspace-tests > label').filter({hasText: 'Workflow name'}).getByRole('textbox')
    : projects().getByLabel(name, {exact: true});
  const status = (message: string) => panel.getByText(message, {exact: true}).waitFor();
  const openProjects = () => goWorkspace('Project');
  async function selected(label: string, text: string) {
    const field = projects().getByRole('combobox', {name: label, includeHidden: true});
    await showControl(field);
    await field.selectOption({label: text});
  }
  async function scan() {
    await app.bringToFront();
    await clickPanel('Scan active page');
    await panel.getByLabel('Python class').waitFor();
  }
  async function rename(label: string, value: string) {
    const line = panel.locator('article').filter({has: panel.getByRole('checkbox', {name: label, exact: true})});
    await line.getByLabel('Python element name').fill(value);
  }
  async function savePage(name: string) {
    await goWorkspace('Pages');
    await input('Page object name').fill(name);
    await clickPanel('Save current scan as new page object');
    await clickPanel('Commit reviewed discoveries');
    await status('Page object saved.');
  }
  async function exportZip() {
    const event = panel.waitForEvent('download');
    await clickPanel('Export pytest automation');
    const result = await (await event).path();
    if (!result) throw Error('No automation package downloaded');
    return result;
  }
  async function run(zip: string, revision: string, outcome: string) {
    return await new Promise<string>((resolve, reject) => {
      const child = spawn(python, [fileURLToPath(new URL('./run_project_automation.py', import.meta.url)),
        zip, fixtureUrl, revision, outcome], {windowsHide: true});
      let out = '', error = '';
      child.stdout.on('data', (chunk: Buffer) => out += chunk.toString());
      child.stderr.on('data', (chunk: Buffer) => error += chunk.toString());
      child.once('error', reject);
      child.once('close', code => code === 0 ? resolve(out) : reject(Error(out + error)));
    });
  }
  async function editProject(edit: (value: Project) => void) {
    await goWorkspace('Project');
    const title = panel.getByText('Edit project definitions as JSON', {exact: true});
    if (!(await title.evaluate(element => (element.parentElement as HTMLDetailsElement).open))) await title.click();
    await clickPanel('Open project definitions');
    const field = panel.getByLabel('Project definition JSON');
    const value = JSON.parse(await field.inputValue()) as Project;
    edit(value);
    await field.fill(JSON.stringify(value));
    await clickPanel('Apply project definitions');
    await status('Project definitions saved.');
    return value;
  }

  await app.goto(fixtureUrl + '/product-search');
  await openProjects();
  await input('Project name').fill('Product Search Automation');
  await clickPanel('Create project');
  await status('Project created.');
  await scan();
  await rename('Product', 'search_input');
  await rename('Search products', 'search_button');
  await clickPanel('Select all');
  await savePage('SearchPage');

  await app.getByLabel('Product').fill('Laptop');
  await app.getByRole('button', {name: 'Search products'}).click();
  await app.waitForURL('**/product-results?*');
  await scan();
  await rename('Matching product count', 'result_count');
  await rename('Submitted product', 'submitted_product');
  await rename('Matching product', 'result_item');
  await start();
  await section().locator('select').first().selectOption('exact');
  await app.getByRole('heading', {name: 'Product results'}).hover();
  await expect.poll(() => target().textContent()).toContain('h1');
  await clickPanel('Add target');
  await rename('Product results', 'results_heading');
  await clickPanel('Stop inspection');
  await clickPanel('Select all');
  await savePage('ResultsPage');

  await panel.reload();
  await openProjects();
  await expect.poll(() => panel.getByLabel('Active project').locator('option:checked').textContent()).toBe('Product Search Automation');
  await selected('Saved page object', 'SearchPage');
  await selected('Saved page object', 'ResultsPage');
  await goWorkspace('Tests');
  await input('Workflow name').fill('SearchForProduct');
  await clickPanel('Create workflow');
  await status('Workflow created.');
  async function step(page: string, element: string, action: string, parameter = '') {
    await selected('Saved page object', page);
    await selected('Saved element', element);
    await selected('Step action', action);
    await goWorkspace('Tests');
    await input('Step parameter').fill(parameter);
    await clickPanel('Add step using saved element');
    await status('Workflow step added.');
  }
  await step('SearchPage', 'search_input', 'fill', 'search_term');
  await step('SearchPage', 'search_button', 'click');
  await step('ResultsPage', 'results_heading', 'assert');
  await goWorkspace('Tests');
  await input('Test case name').fill('VerifyProductSearch');
  await clickPanel('Create test from selected workflow');
  await status('Test case saved.');
  await input('Test case name').fill('VerifyNoProduct');
  await clickPanel('Create test from selected workflow');
  await status('Test case saved.');
  await input('Test suite name').fill('ProductSearchRegression');
  await clickPanel('Create test suite');
  await status('Test suite created.');
  for (const name of ['verifyproductsearch', 'verifynoproduct']) {
    const member = panel.getByRole('checkbox', {name, exact: true});
    await member.click();
    await expect.poll(() => member.isChecked()).toBe(true);
  }
  const initial = await editProject(project => {
    project.profile.options.timeoutMs = 1500;
    const results = project.pages.find(page => page.name === 'ResultsPage')!;
    const count = results.model.elements.find(element => element.name === 'result_count')!;
    for (const test of project.tests) {
      const positive = test.definition.name === 'verifyproductsearch';
      const submitted = results.model.elements.find(element => element.name === 'submitted_product')!;
      const item = results.model.elements.find(element => element.name === 'result_item')!;
      const assertions: SavedAssertion[] = [{kind: 'text', page: results.id, element: count.id, variable: positive ? 'POM_ONE' : 'POM_ZERO'},
        {kind: 'text', page: results.id, element: submitted.id, parameter: 'search_term'},
        {kind: positive ? 'visible' : 'hidden', page: results.id, element: item.id}];
      test.sequence.push(...assertions.map(assertion => ({id: newArtifactId(), kind: 'assertion' as const, assertion})));
      const dataset = project.datasets.find(item => item.id === test.dataset)!;
      dataset.variants = (positive ? ['PRODUCT', 'MONITOR', 'KEYBOARD'] : ['ABSENT']).map(value => ({
        id: newArtifactId(), name: value.toLowerCase(), variables: {[required(dataset.columns[0]).id]: 'POM_' + value},
      }));
    }
  });
  await selected('Generate test or suite', 'ProductSearchRegression');
  const original = await exportZip();
  await run(original, '1', 'passing');
  await run(original, '1', 'wrong');
  await run(original, '2', 'broken');
  await app.goto(fixtureUrl + '/product-search/v2');
  await scan();
  await rename('Find products', 'new_search_button');
  await selected('Saved page object', 'SearchPage');
  await selected('Saved element', 'search_button');
  await selected('Scanned replacement element', 'new_search_button');
  await clickPanel('Update saved element locator');
  await status('Saved element locator updated.');
  expect(await panelButton('Delete saved page').isEnabled()).toBe(false);
  await input('Page object name').fill('UpdatedSearchPage');
  await clickPanel('Rename saved page');
  await status('Page object renamed.');
  await run(await exportZip(), '2', 'passing');
  await selected('Project Python profile', 'Basic asynchronous');
  await status('Project generation profile saved.');
  await run(await exportZip(), '2', 'passing');
  const updated = await editProject(project => {
    project.mode = 'existing';
    project.profile.options.execution = 'sync';
  });
  await run(await exportZip(), '2', 'passing');
  expect(updated.pages.find(page => page.name === 'UpdatedSearchPage')?.id).toBe(required(initial.pages[0]).id);
  expect(required(updated.workflows[0]).steps[1]).toEqual(required(initial.workflows[0]).steps[1]);

  const originalProject = await panel.getByLabel('Active project').inputValue();
  await goWorkspace('Project');
  await input('Project name').fill('Independent Project');
  await clickPanel('Create project');
  await status('Project created.');
  await savePage('SearchPage');
  await panel.getByLabel('Active project').selectOption(originalProject);
  await status('Project switched.');
  await selected('Saved page object', 'UpdatedSearchPage');

  const backup = await download('Export automation project');
  await goWorkspace('Project');
  await panel.getByLabel('Import automation project').setInputFiles({name: 'project.json',
    mimeType: 'application/json', buffer: Buffer.from(backup)});
  await status('Project imported as an independent copy.');
  expect(await panel.getByLabel('Active project').inputValue()).not.toBe(originalProject);
  await panel.getByLabel('Active project').selectOption(originalProject);
  await status('Project switched.');
  await context.close();
  await launchExtension();
  panel = await context.newPage();
  panel.setDefaultTimeout(4000);
  await panel.goto(extensionUrl);
  await openProjects();
  await selected('Saved page object', 'UpdatedSearchPage');
  await selected('Saved page object', 'ResultsPage');
  await selected('Saved workflow', 'SearchForProduct');
  await selected('Saved test suite', 'ProductSearchRegression');
}, 180_000);

it('authors, saves, reloads and imports cross-document comparisons in the production panel', async () => {
  const workflow = {schemaVersion: 1, name: 'compare_plans', steps: [
    {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}},
    {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(2)'}},
    {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(3)'}},
  ]};
  await openTool('Record workflow');
  await panel.getByLabel('Import workflow JSON').setInputFiles({
    name: 'reviewed.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(workflow)),
  });
  for (const step of [1, 2, 3]) await panel.getByLabel(`Approve recorded target for step ${step}`).check();
  await openTool('Generate pytest suite');
  await panel.getByText('Configure cross-document assertions', {exact: true}).click();
  await clickPanel('Bind reviewed download step 2');
  await clickPanel('Bind reviewed download step 3');
  await panel.getByLabel('Artifact extraction JSON').fill(JSON.stringify(crossDocumentFixture.artifacts));
  await panel.getByLabel('Left artifact').selectOption('summary');
  await panel.getByLabel('Right artifact').selectOption('workbook');
  await panel.getByLabel('Comparison mode').selectOption('exact');
  await clickPanel('Add comparison');
  const mappings = panel.getByLabel('Assertion mappings JSON');
  await expect.poll(() => mappings.inputValue()).toContain('comparison_1');
  await mappings.fill(JSON.stringify([{...crossDocumentFixture.assertions[0],
    fields: [{left: 'premium', right: 'cost', operator: 'equals', tolerance: '-1'}]}]));
  await panel.getByText('Use a nonnegative decimal tolerance for numeric equality.', {exact: true}).waitFor();
  expect(await panelButton('Apply cross-document assertions').isEnabled()).toBe(false);
  await mappings.fill(JSON.stringify(crossDocumentFixture.assertions));
  await clickPanel('Apply cross-document assertions');
  await panel.getByText('Cross-document assertions applied to the suite.', {exact: true}).waitFor();
  await clickPanel('Save test suite draft');
  await panel.getByText('Test suite draft saved.', {exact: true}).waitFor();
  await panel.reload();
  await openTool('Generate pytest suite');
  await clickPanel('Load test suite draft');
  await panel.getByText('Test suite draft loaded.', {exact: true}).waitFor();
  const exported = panel.waitForEvent('download');
  await clickPanel('Export test suite JSON');
  const path = await (await exported).path();
  expect(path).toBeTruthy();
  await panel.getByLabel('Import test suite').setInputFiles(path);
  await panel.getByText('Test suite imported. Review the cases before generating.', {exact: true}).waitFor();
  await panel.getByText('Configure cross-document assertions', {exact: true}).click();
  await panel.getByLabel('Cross-document case', {exact: true}).selectOption('compare_plans');
  const [assertion] = JSON.parse(await mappings.inputValue()) as object[];
  await mappings.fill(JSON.stringify([{...assertion, id: 'edited_comparison'}]));
  await clickPanel('Apply cross-document assertions');
  await clickPanel('Preview pytest project');
  const preview = panel.getByRole('textbox', {name: 'Pytest file preview'});
  await expect.poll(() => preview.inputValue()).toContain('edited_comparison');
  expect(await preview.inputValue()).not.toContain('coverage_start');
  await clickPanel('Delete saved test suite draft');
}, 25_000);

it.each([
  {name: 'PDF', helper: 'validate_pdf', requirement: 'pypdf==7.2.0'},
  {name: 'XLSX', helper: 'validate_xlsx', requirement: 'openpyxl==3.1.5'},
])('applies a portable $name profile to a reviewed download case in the production panel', async ({name, helper, requirement}) => {
  const suite = {
    schemaVersion: 1, name: 'pdf_suite', baseUrlVariable: 'POM_BASE_URL', mode: 'standalone', fixture: 'workflow_page',
    cases: [{
      name: 'download_plan', workflow: {schemaVersion: 1, name: 'download_plan', steps: [
        {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}, approved: true},
        {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(2)'}},
      ]}, variants: [{id: 'default', variables: {}}], markers: [], download: {maxBytes: 100000},
    }],
  };
  await openTool('Generate pytest suite');
  await panel.getByRole('textbox', {name: 'Test suite JSON'}).fill(JSON.stringify(suite));
  await panel.getByText(`Configure ${name} download validation`, {exact: true}).click();
  await expect.poll(() => panel.getByLabel('Download case').inputValue()).toBe('download_plan');
  await clickPanel(`Apply ${name} profile to download`);
  await panel.getByText(`${name} profile applied to the selected download.`, {exact: true}).waitFor();
  await clickPanel('Preview pytest project');
  await expect.poll(() => panel.getByRole('textbox', {name: 'Pytest file preview'}).inputValue()).toContain('artifact_consumers import');
  await panel.getByLabel('Pytest output file').selectOption('pom_support/artifact_consumers.py');
  await expect.poll(() => panel.getByRole('textbox', {name: 'Pytest file preview'}).inputValue()).toContain(helper);
  await panel.getByLabel('Pytest output file').selectOption('requirements.txt');
  await expect.poll(() => panel.getByRole('textbox', {name: 'Pytest file preview'}).inputValue()).toContain(requirement);
});

it('leaves legacy execution data untouched and imports only authored project fields', async () => {
  const readLegacyRuns = (seed: boolean) => panel.evaluate(async seed => {
    const request = indexedDB.open('pom-run-history', 1);
    request.onupgradeneeded = () => {
      if (!seed) {
        request.transaction?.abort();
        return;
      }
      request.result.createObjectStore('runs', {keyPath: 'id'});
      request.result.createObjectStore('artifacts', {keyPath: 'id'}).createIndex('run', 'runId');
      request.result.createObjectStore('artifact-content');
    };
    const database = await new Promise<IDBDatabase>((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? Error('Request failed.'));
    });
    try {
      const transaction = database.transaction(['runs', 'artifacts', 'artifact-content'], seed ? 'readwrite' : 'readonly');
      const completed = new Promise<void>((resolve, reject) => {
        transaction.oncomplete = () => resolve();
        transaction.onabort = () => reject(transaction.error ?? Error('Transaction aborted.'));
      });
      if (seed) {
        transaction.objectStore('runs').add({id: 'legacy-run'});
        transaction.objectStore('artifacts').add({id: 'legacy-file', runId: 'legacy-run'});
        transaction.objectStore('artifact-content').add('legacy-file-content', 'legacy-file');
      }
      const reads = ['runs', 'artifacts', 'artifact-content'].map(store => transaction.objectStore(store).getAll());
      await completed;
      return reads.map(read => read.result as unknown);
    } finally {
      database.close();
    }
  }, seed);
  expect(await panel.evaluate(async () => (await indexedDB.databases()).map(db => db.name))).not.toContain('pom-run-history');
  const legacyRuns = await readLegacyRuns(true);
  await panel.reload();
  for (const workspace of ['Tests', 'Pages', 'Project']) {
    await goWorkspace(workspace);
    expect(await panel.getByText('Test run history', {exact: true}).count()).toBe(0);
    expect(await panel.getByLabel('Import JUnit XML', {exact: true}).count()).toBe(0);
  }
  const legacy = required(editorFixture.projects[0]);
  await panel.getByLabel('Import automation project').setInputFiles({
    name: 'legacy-with-extra-metadata.json', mimeType: 'application/json',
    buffer: Buffer.from(JSON.stringify({schemaVersion: projectSchemaVersion, project: {
      ...legacy, runHistory: [{id: 'legacy-run'}],
    }})),
  });
  await panel.getByText('Project imported as an independent copy.').waitFor();
  const exported = (JSON.parse(await download('Export automation project')) as {project: Project}).project;
  expect(exported.id).not.toBe(legacy.id);
  expect(exported).toMatchObject({name: legacy.name, pages: legacy.pages, workflows: legacy.workflows,
    datasets: legacy.datasets, tests: legacy.tests, suites: legacy.suites});
  expect(exported).not.toHaveProperty('runHistory');
  expect(await readLegacyRuns(false)).toEqual(legacyRuns);
});

it('preserves live edits across replacement, navigation and a pause', async () => {
  await app.goto(fixtureUrl + '/dynamic');
  await clickPanel('Enable live discovery');
  const live = panel.getByRole('region', {name: 'Live discovery'});
  const status = live.getByRole('status');
  const row = (name: string) => panel.locator('article').filter({has: panel.getByRole('checkbox', {name, exact: true})});
  await expect.poll(() => status.textContent()).toContain('/dynamic');
  const dental = row('Dental plans');
  await dental.getByRole('textbox', {name: 'Python element name'}).fill('dental_action');
  await dental.getByRole('checkbox').check();
  await app.evaluate(() => window.dynamicFixture.replace());
  await expect.poll(() => row('Vision plans').textContent()).toContain('Unavailable in the current application state');
  expect(await dental.getByRole('textbox', {name: 'Python element name'}).inputValue()).toBe('dental_action');
  expect(await dental.getByRole('checkbox').isChecked()).toBe(true);
  expect(await dental.getByRole('button', {name: 'Highlight'}).isEnabled()).toBe(true);
  const generated = await download('Export Python');
  const execution = spawnSync(python, ['-c', [
    'import sys',
    'from pathlib import Path',
    'from playwright.sync_api import sync_playwright',
    'namespace = {}',
    'exec(sys.stdin.buffer.read().decode("utf-8"), namespace)',
    'with sync_playwright() as playwright:',
    '    browser = playwright.chromium.launch()',
    '    page = browser.new_page()',
    '    page.set_content(Path(sys.argv[1]).read_text(encoding="utf-8"))',
    '    plans = namespace["GeneratedPage"](page)',
    '    page.evaluate("dynamicFixture.replace()")',
    '    plans.dental_action.click()',
    '    assert page.locator("#choice").text_content() == "Dental selected"',
    '    browser.close()',
  ].join('\n'), fileURLToPath(new URL('../../fixtures/dynamic.html', import.meta.url))],
    {input: generated, encoding: 'utf8', timeout: 10_000});
  expect(execution.status, execution.error?.message ?? execution.stderr).toBe(0);
  await clickPanel('Pause live discovery');
  await app.evaluate(() => window.dynamicFixture.delayed());
  await app.getByRole('button', {name: 'Request quote'}).waitFor();
  expect(await row('Request quote').count()).toBe(0);
  await clickPanel('Resume live discovery');
  await expect.poll(() => row('Request quote').count()).toBe(1);
  await app.evaluate(() => window.dynamicFixture.navigate());
  await expect.poll(() => status.textContent()).toContain('/dynamic/quote');
  await app.evaluate(() => window.dynamicFixture.replaceRoute());
  await expect.poll(() => status.textContent()).toContain('/dynamic/confirm');
  await app.evaluate(() => history.back());
  await expect.poll(() => status.textContent()).toMatch(/live · \/dynamic ·/);
  await app.evaluate(() => history.forward());
  await expect.poll(() => status.textContent()).toContain('/dynamic/confirm');
  expect(await dental.getByRole('textbox', {name: 'Python element name'}).inputValue()).toBe('dental_action');
  const fullScans = async () => Number((await live.locator('details > p').first().textContent())?.match(/(\d+) full scans/)?.[1]);
  const beforeSamePath = await fullScans();
  await app.evaluate(() => history.pushState({}, '', '?state=quote'));
  await expect.poll(fullScans).toBeGreaterThan(beforeSamePath);
  const beforeHash = await fullScans();
  await app.evaluate(() => { location.hash = 'plans'; });
  await expect.poll(fullScans).toBeGreaterThan(beforeHash);
  await app.reload();
  await expect.poll(() => dental.count()).toBe(2);
  await expect.poll(() => status.textContent()).toContain('live · /dynamic/confirm');
  await expect.poll(() => dental.getByRole('textbox').evaluateAll(inputs => inputs.map(input => (input as HTMLInputElement).value)))
    .toContain('dental_action');
}, 15_000);

it('refreshes external labels and ambiguity and rejects recycled DOM identity', async () => {
  await app.goto(fixtureUrl + '/dynamic');
  await clickPanel('Enable live discovery');
  const row = (name: string) => panel.locator('article').filter({has: panel.getByRole('checkbox', {name, exact: true})});
  await row('Customer 0').getByRole('checkbox').check();
  await app.evaluate(() => {
    window.dynamicFixture.rename();
    window.dynamicFixture.recycle();
    window.dynamicFixture.showDialog();
  });
  await expect.poll(() => row('Compare specialty plans').count()).toBe(1);
  await expect.poll(() => row('Customer 0').textContent()).toContain('Unavailable in the current application state');
  expect(await row('Customer 20').getByRole('checkbox').isChecked()).toBe(false);
  await row('Close details').getByRole('checkbox').check();
  await row('Compare specialty plans').getByRole('checkbox').check();
  await app.evaluate(() => {
    window.dynamicFixture.hideDialog();
    window.dynamicFixture.duplicate();
  });
  await expect.poll(() => row('Close details').textContent()).toContain('Unavailable in the current application state');
  await expect.poll(() => row('Compare specialty plans').locator('option').allTextContents())
    .toEqual(expect.arrayContaining([expect.stringMatching(/data-testid.*Ambiguous/i)]));
}, 15_000);

it('compares incremental and full discovery on dynamic workloads', async () => {
  const timings: object[] = [];
  for (const size of [1_000, 10_000, 50_000]) {
    await app.goto(fixtureUrl + '/dynamic');
    await app.evaluate(size => {
      const parent = document.createElement('div');
      const fragment = document.createDocumentFragment();
      for (let n = 0; n < size; n++) fragment.append(document.createElement('span'));
      parent.append(fragment);
      document.body.append(parent);
    }, size);
    await clickPanel('Enable live discovery');
    const live = panel.getByRole('region', {name: 'Live discovery'});
    await expect.poll(() => live.getByRole('status').textContent()).toContain('live');
    if (!(await live.locator('details').getAttribute('open'))) {
      await live.getByText('Live discovery details').evaluate((element: HTMLElement) => element.click());
    }
    const start = performance.now();
    const name = `New quote ${size}`;
    await app.evaluate(label => {
      const button = document.createElement('button');
      button.textContent = label;
      document.querySelector('#portal')!.append(button);
    }, name);
    await expect.poll(() => panel.getByRole('checkbox', {name, exact: true}).count(), {timeout: 10_000}).toBe(1);
    const incrementalMs = Math.round(performance.now() - start);
    const selectors = () => panel.locator('article select').evaluateAll(elements =>
      elements.map(element => Array.from((element as HTMLSelectElement).options, option => option.text)));
    const incremental = await selectors();
    const fullStart = performance.now();
    await clickPanel('Full rescan');
    await expect.poll(() => live.getByText(/2 full scans/).count(), {timeout: 10_000}).toBe(1);
    const fullMs = Math.round(performance.now() - fullStart);
    expect(await selectors()).toEqual(incremental);
    timings.push({size, incrementalMs, fullMs});
    if (size === 50_000) {
      const burstStarted = performance.now();
      await app.evaluate(() => {
        const portal = document.querySelector('#portal')!;
        for (let n = 0; n < 1000; n++) portal.setAttribute('data-update', String(n));
        const button = document.createElement('button');
        button.textContent = 'After mutation burst';
        portal.append(button);
      });
      await expect.poll(() => panel.getByRole('checkbox', {name: 'After mutation burst'}).count()).toBe(1);
      await expect.poll(() => live.getByText(/256 mutation records.*3 full scans/).count()).toBe(1);
      timings.push({mutationRecords: 1000, settlementMs: Math.round(performance.now() - burstStarted)});
    }
    await clickPanel('Disable live discovery');
  }
  console.info('Dynamic DOM benchmark (panel settlement)', JSON.stringify(timings));
}, 45_000);

it('updates rendered component membership, reordering and duplicate keys', async () => {
  await app.goto(fixtureUrl + '/components');
  await clickPanel('Enable live discovery');
  const live = panel.getByRole('region', {name: 'Live discovery'});
  await panel.getByText('Reusable components (0)', {exact: true}).click();
  await clickPanel('Discover components');
  const suggestion = panel.locator('article').filter({hasText: 'Dental, Vision, Life'});
  await suggestion.getByRole('button', {name: 'Accept component'}).click();
  await live.getByText('Live discovery details').evaluate((element: HTMLElement) => element.click());
  await expect.poll(() => live.getByText(/3 rendered/).count()).toBe(1);
  await app.evaluate(() => {
    const dental = document.querySelector('[data-testid=dental-card]')!;
    dental.parentElement!.append(dental);
  });
  await expect.poll(() => live.getByText(/Reordered/).count()).toBe(1);
  await app.evaluate(() => {
    const dental = document.querySelector('[data-testid=dental-card]')!;
    dental.after(dental.cloneNode(true));
  });
  await expect.poll(() => live.getByText(/4 rendered.*Duplicate keys/).count()).toBe(1);
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    const output = process.env.POM_INSPECTOR_SCREENSHOTS;
    await mkdir(output, {recursive: true});
    await panel.screenshot({path: join(output, 'live-component-collection.png')});
  }
  await app.getByTestId('vision-card').evaluate(node => node.remove());
  await expect.poll(() => live.getByText(/3 rendered/).count()).toBe(1);
  await panel.getByText(/Article component.*definition/).evaluate((element: HTMLElement) => element.click());
  await expect.poll(() => panel.getByText('Component instance unavailable in this application state.').count()).toBe(1);
}, 20_000);

async function download(name: string) {
  const event = panel.waitForEvent('download');
  await clickPanel(name);
  const file = await (await event).path();
  if (!file) throw Error('No exported file');
  return readFile(file, 'utf8');
}

it('records trusted actions without reading values, and generates a reviewed workflow', async () => {
  await app.goto(fixtureUrl + '/workflow');
  await openTool('Record workflow');
  await clickPanel('Start recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  await app.getByLabel('Email').pressSequentially('private@example.test');
  await app.getByLabel('Password').fill('private-fixture-password');
  await app.getByLabel('Remember').check();
  await app.getByRole('button', {name: 'Submit'}).dispatchEvent('click', {button: 0});
  await clickPanel('Pause recording');
  await expect.poll(() => panel.getByText('Workflow paused', {exact: true}).count()).toBe(1);
  await app.getByRole('button', {name: 'Submit'}).click();
  await clickPanel('Resume recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  await app.getByRole('button', {name: 'Submit'}).click();
  await clickPanel('Assert last target is visible');
  await clickPanel('Stop recording');
  await expect.poll(() => panel.getByText('Workflow stopped', {exact: true}).count()).toBe(1);
  expect(await app.locator('output').textContent()).toBe('3');
  expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
  await app.getByRole('button', {name: 'Submit'}).click();
  expect(await app.locator('output').textContent()).toBe('4');
  const json = await download('Export workflow JSON');
  expect(json).not.toContain('private-');
  expect(json).not.toContain('private@example.test');
  expect((JSON.parse(json) as {steps: {action: string}[]}).steps.map((step: {action: string}) => step.action)).toEqual(['fill', 'fill', 'check', 'click', 'assert']);
  for (let index = 1; index <= 5; index++) {
    await panel.getByRole('checkbox', {name: `Approve recorded target for step ${index}`}).check();
  }
  await panel.getByRole('textbox', {name: 'Parameter for step 2'}).fill('password');
  await clickPanel('Preview workflow Python');
  const source = await panel.getByRole('textbox', {name: 'Workflow Python preview'}).inputValue();
  expect(source).toContain('def recorded_flow(self, *, value_1: str, password: str)');
  expect(source).toContain('self.step_2.fill(password)');
  expect(source).not.toContain('private-fixture-password');
  await openTool('Generation profile');
  await panel.getByLabel('Active generation profile').selectOption('typed-async');
  await clickPanel('Preview workflow Python');
  const asyncSource = await panel.getByRole('textbox', {name: 'Workflow Python preview'}).inputValue();
  expect(asyncSource).toContain('async def recorded_flow');
  expect(asyncSource).toContain('await self.step_2.fill(password)');
  await openTool('Generate pytest suite');
  await clickPanel('Add reviewed workflow as test');
  await clickPanel('Save test suite draft');
  const suiteDraft = panel.getByRole('textbox', {name: 'Test suite JSON'});
  await suiteDraft.fill('{}');
  await clickPanel('Load test suite draft');
  await expect.poll(() => suiteDraft.inputValue()).toContain('recorded_flow');
  await clickPanel('Delete saved test suite draft');
  await clickPanel('Preview pytest project');
  const pytest = await panel.getByRole('textbox', {name: 'Pytest file preview'}).inputValue();
  expect(pytest).toContain('def test_recorded_flow');
  expect(pytest).toContain('POM_PASSWORD');
  expect(pytest).not.toContain('private-fixture-password');
  await openTool('Generate pytest suite');
  const execution = spawnSync(python, ['-c', [
    'import asyncio, json, sys',
    'from playwright.async_api import async_playwright',
    'from playwright.sync_api import sync_playwright',
    'data = json.load(sys.stdin)',
    'sync_namespace = {}',
    'exec(compile(data["sync"], "<sync workflow>", "exec"), sync_namespace)',
    'with sync_playwright() as playwright:',
    '    browser = playwright.chromium.launch()',
    '    page = browser.new_page()',
    '    page.set_content(data["html"])',
    '    sync_namespace["RecordedWorkflow"](page).recorded_flow(value_1="example@example.test", password="fixture-only")',
    '    assert page.locator("output").text_content() == "1"',
    '    browser.close()',
    'namespace = {}',
    'exec(compile(data["source"], "<workflow>", "exec"), namespace)',
    'async def main():',
    '    async with async_playwright() as playwright:',
    '        browser = await playwright.chromium.launch()',
    '        page = await browser.new_page()',
    '        await page.set_content(data["html"])',
    '        flow = namespace["RecordedWorkflow"](page)',
    '        await flow.recorded_flow(value_1="example@example.test", password="fixture-only")',
    '        assert await page.locator("output").text_content() == "1"',
    '        assert await page.get_by_label("Remember").is_checked()',
    '        await browser.close()',
    'asyncio.run(main())',
  ].join('\n')], {input: JSON.stringify({source: asyncSource, sync: source,
    html: await readFile(new URL('../../fixtures/workflow.html', import.meta.url), 'utf8')}), encoding: 'utf8', timeout: 12_000});
  expect(execution.status, execution.error?.message ?? execution.stderr).toBe(0);
  await clickPanel('Scan active page');
  await expect.poll(() => panel.getByRole('textbox', {name: 'Python source preview'}).inputValue()).toContain('class GeneratedPage');
  await clickPanel('Add workflow method to scanned page');
  await goWorkspace('Pages');
  await expect.poll(() => panel.getByRole('textbox', {name: 'Python source preview'}).inputValue()).toContain('async def recorded_flow');
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    const output = process.env.POM_INSPECTOR_SCREENSHOTS;
    await mkdir(output, {recursive: true});
    await panel.screenshot({path: join(output, 'workflow-preview.png')});
  }
}, 30_000);

it('records frame and shadow paths and retains same-document navigation as a scrubbed marker', async () => {
  await app.goto(fixtureUrl + '/contexts');
  const button = app.frameLocator('#billing').frameLocator('#nested').getByRole('button', {name: 'Confirm'});
  await button.waitFor();
  await openTool('Record workflow');
  await clickPanel('Start recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  await button.click();
  await app.evaluate(() => history.pushState({}, '', '?private=unexportable-sentinel'));
  await expect.poll(() => panel.getByText('2 steps', {exact: true}).count()).toBe(1);
  await clickPanel('Stop recording');
  await expect.poll(() => panel.getByText('Workflow stopped', {exact: true}).count()).toBe(1);
  const json = await download('Export workflow JSON');
  expect(json).not.toContain('unexportable-sentinel');
  expect(json.match(/"strategy": "frame"/g)).toHaveLength(2);
  expect((JSON.parse(json) as {steps: {action: string}[]}).steps[1]).toEqual({action: 'navigation'});
  await clickPanel('Save workflow draft');
  await expect.poll(() => panel.getByText(/Workflow draft saved locally/).count()).toBe(1);
  await panel.reload();
  await openTool('Record workflow');
  await clickPanel('Recover workflow draft');
  await expect.poll(() => panel.getByText('2 steps', {exact: true}).count()).toBe(1);
  await clickPanel('Clear workflow and draft');
  await expect.poll(() => panel.getByText('0 steps', {exact: true}).count()).toBe(1);
}, 20_000);

it('normalizes double clicks and keeps file and selection metadata out of workflow exports', async () => {
  await app.goto(fixtureUrl + '/workflow');
  await openTool('Record workflow');
  await clickPanel('Start recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  await app.getByRole('button', {name: 'Submit'}).dblclick();
  await app.getByLabel('Plan').focus();
  await app.getByLabel('Plan').press('ArrowDown');
  const choosing = app.waitForEvent('filechooser');
  await app.getByLabel('Attachment').click();
  await (await choosing).setFiles({
    name: 'private-file.txt', mimeType: 'text/plain', buffer: Buffer.from('private-file-body'),
  });
  const downloaded = app.waitForEvent('download');
  await app.getByRole('link', {name: 'Download'}).click();
  await downloaded;
  await clickPanel('Stop recording');
  await expect.poll(() => panel.getByText('Workflow stopped', {exact: true}).count()).toBe(1);
  const saved = await download('Export workflow JSON');
  expect(saved).not.toContain('private-');
  expect((JSON.parse(saved) as {steps: {action: string}[]}).steps.map((step: {action: string}) => step.action)).toEqual(['dblclick', 'select', 'upload', 'download']);
  await clickPanel('Remove step 4');
  await clickPanel('Undo workflow edit');
  await expect.poll(() => panel.getByText('4 steps', {exact: true}).count()).toBe(1);
  await clickPanel('Redo workflow edit');
  for (let index = 1; index <= 3; index++) {
    await panel.getByRole('checkbox', {name: `Approve recorded target for step ${index}`}).check();
  }
  await clickPanel('Preview workflow Python');
  const code = await panel.getByRole('textbox', {name: 'Workflow Python preview'}).inputValue();
  expect(code).toContain('self.step_1.dblclick()');
  expect(code).toContain('self.step_3.set_input_files(value_3)');
}, 20_000);

it('bounds a large trusted recording and releases its listeners', async () => {
  await app.goto(fixtureUrl + '/workflow');
  await openTool('Record workflow');
  await clickPanel('Start recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  const target = await app.getByRole('button', {name: 'Submit'}).boundingBox();
  if (!target) throw Error('Fixture button is unavailable.');
  const x = target.x + target.width / 2;
  const y = target.y + target.height / 2;
  const connection = await context.newCDPSession(app);
  const started = performance.now();
  try {
    for (let index = 0; index < 250; index++) {
      await connection.send('Input.dispatchMouseEvent', {type: 'mousePressed', x, y, button: 'left', clickCount: 1});
      await connection.send('Input.dispatchMouseEvent', {type: 'mouseReleased', x, y, button: 'left', clickCount: 1});
    }
  } finally {
    await connection.detach();
  }
  try {
    await expect.poll(() => panel.getByText(/Workflow stopped.*Recording limit reached/).count(), {timeout: 4000}).toBe(1);
    expect(await panel.getByText('250 steps', {exact: true}).count()).toBe(1);
    expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
  } catch (error) {
    console.info('Bounded recorder fixture diagnostics', {
      fixtureCount: await app.locator('output').textContent(),
      limitStatus: await panel.getByText(/Workflow stopped.*Recording limit reached/).count(),
      expectedStepCount: await panel.getByText('250 steps', {exact: true}).count(),
      overlays: await app.locator('[data-pom-overlay]').count(),
    });
    throw error;
  }
  console.info(`250 trusted actions reached the bounded recorder in ${Math.round(performance.now() - started)} ms.`);
}, 25_000);

it(captureLimitCase, async () => {
  await goWorkspace('Project');
  await panel.getByLabel('Project name', {exact: true}).fill('Bounded test capture fixture');
  await clickPanel('Create project');
  await panel.getByText('Project created.', {exact: true}).waitFor();
  await app.goto(fixtureUrl + '/workflow');
  await app.bringToFront();
  await clickPanel('New and record test');
  await nameAndStartRecording('Bounded recording');
  await panel.getByText(/Test recording recording/).waitFor();
  const target = await app.getByRole('button', {name: 'Submit'}).boundingBox();
  if (!target) throw Error('Fixture button is unavailable.');
  const position = {x: target.x + target.width / 2, y: target.y + target.height / 2, button: 'left' as const, clickCount: 1};
  const connection = await context.newCDPSession(app);
  try {
    for (let index = 0; index < 250; index++) {
      await connection.send('Input.dispatchMouseEvent', {type: 'mousePressed', ...position});
      await connection.send('Input.dispatchMouseEvent', {type: 'mouseReleased', ...position});
    }
  } finally {
    await connection.detach();
  }
  await panel.getByText('Test recording stopped · 250 steps', {exact: true}).waitFor();
  await panel.getByText('Recording limit reached.', {exact: true}).waitFor();
  await panel.getByText('250 acknowledged actions · Ready for target review', {exact: true}).waitFor();
  expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
}, 25_000);

it('interrupts recording for a new document or tab and only continues in the original scope', async () => {
  await app.goto(fixtureUrl + '/workflow');
  await openTool('Record workflow');
  await clickPanel('Start recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  await app.getByRole('button', {name: 'Submit'}).click();
  await app.goto(fixtureUrl + '/login');
  await expect.poll(() => panel.getByText(/^Workflow interrupted/).count()).toBe(1);
  await clickPanel('Continue original recording');
  await expect.poll(() => panel.getByText('Workflow recording', {exact: true}).count()).toBe(1);
  await app.getByLabel('Email').fill('other-private@example.test');
  await expect.poll(() => panel.getByText('3 steps', {exact: true}).count()).toBe(1);
  const unrelated = await context.newPage();
  try {
    await unrelated.goto(fixtureUrl + '/workflow');
    await unrelated.bringToFront();
    await expect.poll(() => panel.getByText(/^Workflow interrupted/).count()).toBe(1);
    await clickPanel('Continue original recording');
    await expect.poll(() => panel.getByText(/Continue in the original tab and origin/).count()).toBe(1);
    await unrelated.getByRole('button', {name: 'Submit'}).click();
    expect(await panel.getByText('3 steps', {exact: true}).count()).toBe(1);
  } finally {
    await unrelated.close();
  }
}, 20_000);

it('persists a custom generation profile and exports deterministic artifact metadata', async () => {
  await app.goto(fixtureUrl + '/login');
  await clickPanel('Scan active page');
  const preview = panel.getByRole('textbox', {name: 'Python source preview'});
  await expect.poll(() => preview.inputValue()).toContain('playwright.sync_api');
  await openTool('Generation profile');
  await panel.getByLabel('Import generation profile').setInputFiles({
    name: 'unsafe.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({
      schemaVersion: 1, id: 'rejected', name: 'Rejected', revision: 1, description: '', options: {packageName: '../escape'},
    })),
  });
  await expect.poll(() => panel.getByText(/Use a safe Python package name/).count()).toBe(1);
  await panel.getByLabel('Active generation profile').selectOption('typed-async');
  await expect.poll(() => preview.inputValue()).toContain('playwright.async_api');
  await panel.getByLabel('Compare profile').selectOption('sync');
  expect(await panel.getByRole('textbox', {name: 'Comparison Python source'}).inputValue()).toContain('playwright.sync_api');
  await panel.getByLabel('Compare profile').selectOption('');
  await clickPanel('Duplicate profile');
  await panel.getByLabel('Profile name').fill('Fixture async profile');
  await panel.getByLabel('Package name').fill('fixture_automation');
  await clickPanel('Save profile');
  await clickPanel('Make default');
  await panel.reload();
  await openTool('Generation profile');
  await expect.poll(() => panel.getByLabel('Active generation profile').locator('option:checked').textContent())
    .toBe('Fixture async profile');
  await clickPanel('Scan active page');
  await expect.poll(() => preview.inputValue()).toContain('playwright.async_api');
  const manifest = JSON.parse(await download('Export generation manifest')) as {execution: string; sha256: Record<string, string>};
  expect(manifest.execution).toBe('async');
  expect(manifest.sha256['fixture_automation/pages/generated_page.py']).toMatch(/^[0-9a-f]{64}$/);
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    const output = process.env.POM_INSPECTOR_SCREENSHOTS;
    await mkdir(output, {recursive: true});
    await panel.screenshot({path: join(output, 'generation-profile-preview.png')});
  }
  await clickPanel('Delete profile');
}, 20_000);

it('scans nested frames and open roots, and exports independently scoped Python locators', async () => {
  await app.goto(fixtureUrl + '/contexts');
  await app.frameLocator('#billing').frameLocator('#nested').getByTestId('submit').waitFor();
  const started = performance.now();
  await clickPanel('Scan active page');
  await expect.poll(() => panel.getByText(/Browsing contexts \(\d+\)/).count()).toBe(1);
  console.info(`Mixed frame and shadow scan reached the panel in ${Math.round(performance.now() - started)} ms.`);
  await panel.getByText(/Browsing contexts \(\d+\)/).evaluate((node: HTMLElement) => node.click());
  await expect.poll(() => panel.getByText(/iframe\[id="isolated"\].*unavailable/).count()).toBe(1);
  const rows = panel.locator('article').filter({has: panel.getByRole('checkbox', {name: 'Confirm', exact: true})});
  expect(await rows.count()).toBe(5);
  const payment = rows.filter({hasText: /iframe.*billing.*#secure|iframe.*billing.*div\[id="secure"\]/}).filter({hasNotText: 'nested'});
  expect(await payment.count()).toBe(1);
  await clickPanel('Clear all');
  await payment.getByRole('checkbox').check();
  await payment.getByRole('textbox').fill('embedded_confirm');
  const code = await download('Export Python');
  expect(code).toContain('.content_frame.');
  const execution = spawnSync(python, ['-c', [
    'import sys',
    'from playwright.sync_api import sync_playwright',
    'namespace = {}',
    'exec(sys.stdin.buffer.read().decode("utf-8"), namespace)',
    'with sync_playwright() as playwright:',
    '    browser = playwright.chromium.connect_over_cdp(sys.argv[1], no_defaults=True)',
    '    page = next(page for context in browser.contexts for page in context.pages if page.url.endswith("/contexts"))',
    '    checkout = namespace["GeneratedPage"](page)',
    '    checkout.embedded_confirm.click()',
    '    assert page.frame_locator("#billing").locator("#result").text_content() == "Frame confirmed"',
  ].join('\n'), `http://127.0.0.1:${debugPort}`], {input: code, encoding: 'utf8', timeout: 10_000});
  expect(execution.status, execution.error?.message ?? execution.stderr).toBe(0);
  await payment.getByRole('button', {name: 'Highlight'}).click();
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(1);
  await app.bringToFront();
  await start();
  await app.frameLocator('#billing').getByTestId('submit').hover();
  await expect.poll(() => target().textContent()).toContain('Confirm');
  await app.frameLocator('#billing').getByTestId('submit').click();
  await expect.poll(() => panel.getByText('Element already in collection.').count()).toBe(1);
}, 20_000);

it('correlates an authorized cross-origin frame with its owner and routes inspection to its document', async () => {
  await app.goto(fixtureUrl + '/contexts?cross-origin');
  await app.frameLocator('#external-payment').getByTestId('payment').waitFor();
  await clickPanel('Scan active page');
  const contexts = panel.getByText(/Browsing contexts \(\d+\)/);
  await contexts.evaluate((node: HTMLElement) => node.click());
  await clickPanel(`Scan embedded frames from http://localhost:${new URL(fixtureUrl).port}`);
  await expect.poll(() => panel.getByText('1 embedded frame(s) accessible.').count()).toBe(1);
  const inspect = panel.getByRole('button', {name: /Inspect iframe.*external-payment/});
  await inspect.evaluate((node: HTMLButtonElement) => node.click());
  await app.frameLocator('#external-payment').getByTestId('payment').hover();
  await expect.poll(() => target().textContent()).toContain('Cardholder');
  await app.frameLocator('#external-payment').getByTestId('payment').click();
  const row = panel.locator('article').filter({hasText: /iframe.*external-payment.*secure/})
    .filter({hasNotText: 'nested'})
    .filter({has: panel.getByRole('checkbox', {name: 'Cardholder', exact: true})});
  expect(await row.count()).toBe(1);
  await expect.poll(() => row.getByRole('checkbox').isChecked()).toBe(false);
  await row.getByRole('checkbox').check();
  expect(await panel.getByRole('textbox', {name: 'Python source preview', exact: true}).inputValue()).toContain('external-payment');
  const json = await download('Export JSON');
  expect(json).not.toContain('synthetic-scoped-payment-value');
  const exported = JSON.parse(json) as PageModel;
  expect(exported.schemaVersion).toBe(3);
  expect(exported.documentKey).toBeUndefined();
  expect(exported.elements.every((element: PageModel['elements'][number]) => !element.referenceId)).toBe(true);
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    const output = process.env.POM_INSPECTOR_SCREENSHOTS;
    await mkdir(output, {recursive: true});
    await panel.screenshot({path: join(output, 'scoped-iframe-inspector.png')});
  }
}, 20_000);

it('refreshes live contexts after embedded navigation and preserves unavailable rows', async () => {
  await app.goto(fixtureUrl + '/contexts');
  await clickPanel('Enable live discovery');
  const status = panel.getByRole('region', {name: 'Live discovery'}).getByRole('status');
  await expect.poll(() => status.textContent()).toContain('/contexts');
  await app.evaluate(() => {
    const frame = document.createElement('iframe');
    frame.id = 'dynamic-frame';
    frame.srcdoc = '<button id="review">Review order</button>';
    document.body.append(frame);
  });
  const review = panel.locator('article').filter({hasText: 'dynamic-frame'})
    .filter({has: panel.getByRole('checkbox', {name: 'Review order', exact: true})});
  await expect.poll(() => review.count()).toBe(1);
  await review.getByRole('textbox').fill('review_order');
  await app.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('#dynamic-frame')!;
    frame.srcdoc = '<button id="submit">Pay order</button>';
  });
  await expect.poll(() => panel.getByRole('checkbox', {name: 'Pay order', exact: true}).count()).toBe(1);
  await expect.poll(() => review.textContent()).toContain('Unavailable');
  expect(await review.getByRole('textbox').inputValue()).toBe('review_order');
  await app.locator('#dynamic-frame').evaluate(frame => frame.remove());
  await expect.poll(() => panel.locator('article').filter({has: panel.getByRole('checkbox', {name: 'Pay order', exact: true})})
    .getByText(/Unavailable in the current application state/).count()).toBe(1);
}, 20_000);

it('inspects repeated plans in the actual extension and preserves edits across duplicate picks', async () => {
  await start();
  const dental = app.getByTestId('dental-plans');
  await dental.locator('svg').hover();
  await expect.poll(() => target().textContent()).toContain('button · button · See plans');
  expect(await app.locator('[data-pom-overlay]').count()).toBe(1);
  expect(await dental.locator('span').evaluate(node => {
    const rect = node.getBoundingClientRect();
    return document.elementFromPoint(rect.left + 3, rect.top + 3) === node;
  })).toBe(true);
  await section().getByText('Target locators', {exact: true}).click();
  expect(await section().getByText(/Role and accessible name.*Ambiguous/).count()).toBeGreaterThan(0);
  if (process.env.POM_INSPECTOR_SCREENSHOTS) {
    const output = process.env.POM_INSPECTOR_SCREENSHOTS;
    await mkdir(output, {recursive: true});
    await app.screenshot({path: join(output, 'inspector-page.png')});
    await panel.screenshot({path: join(output, 'inspector-panel.png')});
  }
  await clickPanel('Parent');
  await expect.poll(() => target().textContent()).toContain('article');
  await clickPanel('Add target');
  await expect.poll(() => field().count()).toBe(1);
  await clickPanel('Original target');
  await expect.poll(() => target().textContent()).toContain('See plans');
  await dental.locator('span').click();
  await expect.poll(() => field().count()).toBe(2);
  expect(await app.locator('#actions').textContent()).toBe('0');
  await field().nth(1).fill('dental_button');
  const row = panel.locator('article').filter({has: field()}).nth(1);
  const picker = row.getByLabel('Locator', {exact: true});
  const validCss = await picker.locator('option').allTextContents();
  const ambiguous = validCss.findIndex(label => label.includes(' · role · ') && label.includes('Ambiguous'));
  expect(ambiguous).toBeGreaterThan(-1);
  await picker.selectOption({index: ambiguous});
  expect(await panel.getByText('Choose a locator that uniquely matches dental_button').count()).toBe(1);
  const index = validCss.findIndex(label => label.includes(' · css · ') && label.includes('Unique target'));
  expect(index).toBeGreaterThan(-1);
  await picker.selectOption({index});
  const override = await picker.inputValue();
  await dental.locator('span').click();
  await expect.poll(() => panel.getByText('Element already in collection.').count()).toBe(1);
  expect(await field().count()).toBe(2);
  expect(await field().nth(1).inputValue()).toBe('dental_button');
  expect(await picker.inputValue()).toBe(override);
  await app.getByTestId('vision-plans').locator('span').click();
  await expect.poll(() => field().count()).toBe(3);
  await app.keyboard.press('Escape');
  await expect.poll(() => section().getByRole('status').textContent()).toContain('Escape');
  expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
  await dental.click();
  expect(Number(await app.locator('#actions').textContent())).toBeGreaterThan(0);
  const exported = JSON.parse(await download('Export JSON')) as PageModel;
  expect(exported.elements.map(element => element.action)).toEqual(['assert', 'click', 'click']);
  expect(required(exported.elements[1]).choice).toBe(override);
  const code = await download('Export Python');
  expect(code).toContain('def click_dental_button');
  expect(code).not.toContain('def assert_');
  const parsed = spawnSync(python, ['-c', 'import ast, sys; ast.parse(sys.stdin.buffer.read().decode("utf-8"))'],
    {input: code, encoding: 'utf8'});
  expect(parsed.status, parsed.stderr || parsed.error?.message).toBe(0);
  for (const element of exported.elements) {
    const selected = element.choice ? element.candidates.find(candidate => candidate.id === element.choice) : element.candidates[0];
    const locator = selected!.locator;
    const match = locator.strategy === 'test-id' ? app.getByTestId(locator.value) :
      locator.strategy === 'css' ? app.locator(locator.selector) : null;
    expect(await match?.count()).toBe(1);
  }
}, 25_000);

it('handles exact and semantic targets, hierarchy, live replacement and panel closure', async () => {
  await app.locator('#account').fill('fixture-sensitive-password');
  await start();
  await app.locator('label span').hover();
  await expect.poll(() => target().textContent()).toContain('input');
  await clickPanel('Add target');
  await expect.poll(() => field().count()).toBe(1);
  expect(await download('Export JSON')).not.toContain('fixture-sensitive');
  await clickPanel('Remove all elements');
  await app.locator('#image-link img').hover();
  await expect.poll(() => target().textContent()).toContain('a · link');
  await section().locator('select').first().selectOption('exact');
  await expect.poll(() => target().textContent()).toContain('img · img');
  await app.getByTestId('dental-plans').locator('svg').hover({position: {x: 2, y: 2}});
  await expect.poll(() => target().textContent()).toContain('svg');
  await clickPanel('Next sibling');
  await expect.poll(() => target().textContent()).toContain('span');
  await clickPanel('Previous sibling');
  await expect.poll(() => target().textContent()).toContain('svg');
  await clickPanel('Parent');
  await expect.poll(() => target().textContent()).toContain('button');
  await clickPanel('Inspect child');
  await expect.poll(() => target().textContent()).toContain('svg');
  await app.evaluate(() => {
    const node = document.createElement('button');
    node.id = 'dynamic-pick';
    node.textContent = 'Dynamic';
    document.querySelector('#dynamic')!.append(node);
  });
  const dynamic = app.locator('#dynamic-pick');
  await dynamic.evaluate((node: HTMLButtonElement) => node.click());
  expect(await field().count()).toBe(0);
  await app.locator('#account').blur();
  await dynamic.hover();
  await expect.poll(() => target().textContent()).toContain('Dynamic');
  await app.keyboard.press('Enter');
  await expect.poll(() => field().count()).toBe(1);
  const old = JSON.parse(await download('Export JSON')) as PageModel;
  await dynamic.evaluate(node => node.replaceWith(node.cloneNode(true)));
  await expect.poll(() => panel.getByText('Detached element.', {exact: false}).count()).toBe(1);
  await dynamic.click();
  await expect.poll(() => field().count()).toBe(2);
  const next = JSON.parse(await download('Export JSON')) as PageModel;
  expect(required(next.elements[0]).stale).toBe(true);
  expect(required(next.elements[1]).id).not.toBe(required(old.elements[0]).id);
  expect(JSON.stringify(next)).not.toContain('fixture-sensitive');
  await panel.close();
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
  await app.getByTestId('dental-plans').click();
  expect(Number(await app.locator('#actions').textContent())).toBeGreaterThan(0);
}, 25_000);

it('keeps scan and picks in one collection and stops after tab change or reload', async () => {
  await app.goto(fixtureUrl + '/login');
  await clickPanel('Scan active page');
  await expect.poll(() => field().count()).toBe(5);
  await field().first().fill('custom_email');
  await start();
  await app.getByTestId('email').click();
  await expect.poll(() => panel.getByText('Element already in collection.').count()).toBe(1);
  expect(await field().count()).toBe(5);
  expect(await field().first().inputValue()).toBe('custom_email');
  const another = await context.newPage();
  await another.goto(fixtureUrl);
  await another.bringToFront();
  await expect.poll(() => section().getByRole('status').textContent()).toMatch(/switching|disconnected/i);
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
  await app.bringToFront();
  await start();
  await app.reload();
  await expect.poll(() => panelButton('Start inspection').count()).toBe(1);
  expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
}, 25_000);

it('keeps isolated overlay bounds aligned after scrolling and resizing', async () => {
  await start();
  const row = app.locator('#coverage-row');
  await row.hover();
  const cdp = await context.newCDPSession(app);
  type Tree = {nodeId: number; attributes?: string[]; children?: Tree[]; shadowRoots?: Tree[]};
  function hoverBox(node: Tree): Tree | undefined {
    const index = node.attributes?.indexOf('data-pom-state') ?? -1;
    if (index >= 0 && node.attributes?.[index + 1] === 'hover') return node;
    for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) {
      const found = hoverBox(child);
      if (found) return found;
    }
  }
  async function boundsMatch() {
    const {root} = await cdp.send('DOM.getDocument', {depth: -1, pierce: true});
    const node = hoverBox(root);
    if (!node) return false;
    const {object} = await cdp.send('DOM.resolveNode', {nodeId: node.nodeId, objectGroup: 'overlay-check'});
    const {result} = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId, returnByValue: true,
      functionDeclaration: 'function() { const r = this.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]; }',
    });
    await cdp.send('Runtime.releaseObjectGroup', {objectGroup: 'overlay-check'});
    const rect = await row.boundingBox();
    return rect && [rect.x, rect.y, rect.width, rect.height]
      .every((number, index) => Math.abs(number - required((result.value as number[])[index])) < 1);
  }
  try {
    await expect.poll(boundsMatch).toBe(true);
    await row.evaluate(node => {
      node.querySelector('td')!.style.minWidth = '220px';
      node.closest('.scroll')!.scrollTop += 8;
    });
    await app.setViewportSize({width: 1000, height: 740});
    await expect.poll(boundsMatch).toBe(true);
    await app.locator('dialog').evaluate((dialog: HTMLDialogElement) => dialog.showModal());
    await app.getByText('Options', {exact: true}).hover();
    await expect.poll(() => target().textContent()).toBe('p');
    expect(await app.locator('dialog [data-pom-overlay]').count()).toBe(1);
  } finally {
    await cdp.detach();
  }
}, 20_000);

it('coalesces hover work on a 2,500-control DOM and reports measured timing', async () => {
  await app.goto(fixtureUrl + '/?large=1');
  expect(await app.locator('[id^=perf-]').count()).toBe(2500);
  await start();
  const boxes = await app.locator('[id^=perf-]').evaluateAll(nodes => nodes.slice(0, 25).map(node => {
    const rect = node.getBoundingClientRect();
    return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
  }));
  const cdp = await context.newCDPSession(app);
  const samples: number[] = [];
  for (let batch = 0; batch < 20; batch++) {
    const start = performance.now();
    await Promise.all(boxes.map(box => cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', ...box})));
    samples.push(performance.now() - start);
  }
  await cdp.detach();
  samples.sort((a, b) => a - b);
  const started = performance.now();
  await app.locator('#perf-49').hover();
  await expect.poll(() => target().textContent()).toContain('Fixture control 49');
  const settle = performance.now() - started;
  console.info(`Inspector 2,500-control fixture, 500 CDP moves in 20 batches: median batch ${required(samples[10]).toFixed(1)} ms, p95 ${required(samples[18]).toFixed(1)} ms, settled panel update ${settle.toFixed(0)} ms.`);
  expect(await app.locator('[data-pom-overlay]').count()).toBe(1);
  await clickPanel('Stop inspection');
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
}, 25_000);

it('rejects invalid commands and makes repeated starts idempotent on one document port', async () => {
  await start();
  await clickPanel('Stop inspection');
  // Open a direct same-extension port to exercise the wire contract in Chromium.
  const states = await panel.evaluate(async settings => {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (tab === undefined) throw Error('Missing tab.');
    const port = chrome.tabs.connect(tab.id!, {name: 'pom-inspector', frameId: 0});
    return new Promise<string[]>(resolveStates => {
      const output: string[] = [];
      port.onMessage.addListener((event: {type: string}) => {
        output.push(event.type);
        if (event.type === 'stopped') {
          port.disconnect();
          resolveStates(output);
        }
      });
      port.postMessage({type: 'start', settings, mode: 'semantic'});
      port.postMessage({type: 'start', settings, mode: 'semantic'});
      port.postMessage({type: 'inspect', id: 'old-document:1'});
      port.postMessage({type: 'navigate', direction: 'invalid'});
      port.postMessage({type: 'stop'});
    });
  }, defaultSettings);
  expect(states).toEqual(['active', 'stale', 'error', 'stopped']);
}, 15_000);

it('discovers, scopes and exports reusable components from the unpacked extension', async () => {
  await app.goto(fixtureUrl + '/components');
  await clickPanel('Scan active page');
  await expect.poll(() => field().count(), {timeout: 10_000}).toBeGreaterThan(3);
  await app.evaluate(() => {
    const wrapper = document.createElement('section');
    for (let i = 0; i < 650; i++) {
      const item = document.createElement('div');
      item.className = 'fixture-row';
      const button = document.createElement('button');
      button.textContent = 'Fixture ' + i;
      item.append(button);
      wrapper.append(item);
    }
    document.body.append(wrapper);
  });
  await panel.getByText('Reusable components (0)', {exact: true}).click();
  const started = performance.now();
  await clickPanel('Discover components');
  const suggestion = panel.locator('article').filter({hasText: 'Dental, Vision, Life'});
  await expect.poll(() => suggestion.count(), {timeout: 10_000}).toBe(1);
  console.info(`Component discovery on the 650-extra-boundary fixture reached the side panel in ${Math.round(performance.now() - started)} ms.`);
  expect(await suggestion.getByText(/3 instances/).count()).toBe(1);
  await suggestion.getByRole('button', {name: 'Accept component'}).click();
  await panel.getByText('Article component · definition', {exact: true}).click();
  await panel.getByLabel('Component Python class').fill('SpecialtyPlanCard');
  await panel.getByLabel('Python class', {exact: true}).fill('PlansPage');
  await clickPanel('Move matching page elements into component');
  await app.bringToFront();
  await start();
  for (const id of ['dental-card', 'vision-card', 'life-card']) {
    await app.getByTestId(id).locator('.status').click({position: {x: 1, y: 1}});
  }
  await clickPanel('Stop inspection');
  const snapshot = JSON.parse(await download('Export JSON')) as PageModel;
  const statusRows = snapshot.elements.filter(element => element.tag === 'div' && element.label === 'Available');
  expect(statusRows).toHaveLength(3);
  const selectRoot = panel.getByLabel('Component root', {exact: true});
  await selectRoot.selectOption(required(statusRows[0]).id);
  await clickPanel('Define component root');
  const childSummary = panel.getByText('Div component · definition', {exact: true});
  await childSummary.click();
  const childDefinition = childSummary.locator('..');
  await childDefinition.getByLabel('Component Python class').fill('StatusBadge');
  await childDefinition.getByLabel('Expose instances on page').uncheck();
  for (const [index, row] of statusRows.slice(1).entries()) {
    await selectRoot.selectOption(row.id);
    await childDefinition.getByRole('button', {name: 'Add selected root as instance'}).click();
    await expect.poll(() => childDefinition.getByText(`Instances (${index + 2})`, {exact: true}).count()).toBe(1);
  }
  const parentDefinition = panel.getByText('Article component · definition', {exact: true}).locator('..');
  await parentDefinition.getByText('Nested components (0)', {exact: true}).click();
  await parentDefinition.getByLabel('Nested definition', {exact: true}).selectOption({label: 'Div component'});
  await parentDefinition.getByRole('button', {name: 'Add nested instance'}).click();
  await expect.poll(() => parentDefinition.getByText('Nested components (1)', {exact: true}).count()).toBe(1);
  await clickPanel('Clear all');
  expect(await panel.getByRole('textbox', {name: 'Python source preview', exact: true}).inputValue()).toContain('root.get_by_role("button", name="See plans", exact=True)');
  const output = panel.waitForEvent('download');
  await clickPanel('Export Python package');
  const archive = await (await output).path();
  if (!archive) throw Error('Missing generated archive.');
  const result = spawnSync(python, [
    fileURLToPath(new URL('./run_component_package.py', import.meta.url)), archive,
    fileURLToPath(new URL('../../fixtures/components.html', import.meta.url)),
  ], {encoding: 'utf8'});
  expect(result.status, result.stderr || result.error?.message).toBe(0);
  const exported = JSON.parse(await download('Export JSON')) as PageModel;
  expect(exported.schemaVersion).toBe(2);
  expect(exported.components?.[0]?.instances).toHaveLength(3);
  expect(exported.components?.[0]?.children).toHaveLength(1);
}, 65_000);

it('shows actionable guidance for unsupported browser pages', async () => {
  await app.goto('about:blank');
  await app.bringToFront();
  await clickPanel('Start inspection');
  await expect.poll(() => panel.getByText(/Open an HTTP or HTTPS page/).count()).toBe(1);
});

it('pairs the actual extension with Python and validates selected locator evidence over CDP', async () => {
  const port = await freePort();
  const token = randomBytes(32).toString('base64url');
  const extensionId = new URL(extensionUrl).hostname;
  const service = spawn(python, ['-m', 'pom_validator.cli', 'serve', '--port', String(port),
    '--debug-port', String(debugPort), '--extension-id', extensionId], {
    env: {...process.env, POM_VALIDATOR_TOKEN: token}, stdio: ['ignore', 'ignore', 'pipe'],
  });
  const exited = new Promise<void>(resolve => service.once('close', () => resolve()));
  let serviceLog = '';
  service.stderr.on('data', (data: Buffer) => {serviceLog += data.toString();});
  try {
    await expect.poll(() => serviceLog, {timeout: 7000}).toContain('service_ready');
    await openTool('Playwright runtime validation');
    await panel.getByLabel('Companion loopback port').fill(String(port));
    await panel.getByLabel('Pairing token').fill(token);
    await panelButton('Pair with companion').click();
    await expect.poll(() => panel.getByText(/Companion paired/).count(), {timeout: 7000}).toBe(1);
    await clickPanel('Connect browser');
    await expect.poll(() => panel.getByText(/Browser connected/).count(), {timeout: 7000}).toBe(1);
    await app.bringToFront();
    await start();
    await app.getByTestId('dental-plans').click();
    await expect.poll(() => field().count()).toBe(1);
    await app.getByTestId('vision-plans').click();
    await expect.poll(() => field().count()).toBe(2);
    await clickPanel('Stop inspection');
    const row = panel.locator('article').filter({has: field()}).first();
    const picker = row.getByLabel('Locator', {exact: true});
    await row.getByRole('button', {name: 'Validate current locator'}).evaluate((button: HTMLButtonElement) => button.click());
    await expect.poll(() => row.getByText(/Current · unique-target · 1 matches/).count(), {timeout: 7000}).toBe(1);
    await row.getByRole('button', {name: 'Validate all candidates'}).evaluate((button: HTMLButtonElement) => button.click());
    await expect.poll(() => picker.locator('option').allTextContents()).toEqual(expect.arrayContaining([
      expect.stringContaining('Playwright: ambiguous'),
    ]));
    const labels = await picker.locator('option').allTextContents();
    await picker.selectOption({index: labels.findIndex(label => label.includes(' · role · '))});
    expect(await row.getByText(/Current · ambiguous · 3 matches · identity confirmed/).count()).toBe(1);
    expect(await panel.getByText(/Playwright found ambiguous/).count()).toBe(1);
    if (process.env.POM_INSPECTOR_SCREENSHOTS) {
      const output = process.env.POM_INSPECTOR_SCREENSHOTS;
      await mkdir(output, {recursive: true});
      await row.screenshot({path: join(output, 'runtime-validation.png')});
    }
    await picker.selectOption('');
    await clickPanel('Validate selected elements');
    await expect.poll(() => panel.getByText(/Validated 2 element/).count()).toBe(1);
    expect(await panel.getByRole('textbox', {name: 'Python source preview', exact: true}).inputValue()).toContain('page.get_by_test_id');
    const exported = await download('Export JSON');
    expect(exported).toContain('"method": "playwright"');
    expect(exported).not.toContain(token);
    const markers = await app.evaluate(() => [...document.querySelectorAll('*')].some(node =>
      node.getAttributeNames().some(name => name.startsWith('data-pom-validation-'))));
    expect(markers).toBe(false);
    const snapshot = JSON.parse(exported) as PageModel;
    const lease = await panel.evaluate(async ({documentKey, referenceId}) => {
      const [active] = await chrome.tabs.query({active: true, currentWindow: true});
      if (active === undefined) throw Error('Missing active.');
      const marker: {attribute: string} = await chrome.tabs.sendMessage(active.id!, {type: 'POM_RUNTIME_MARK', documentKey, referenceId});
      return {tab: active.id!, attribute: marker.attribute};
    }, {documentKey: snapshot.documentKey, referenceId: required(snapshot.elements[0]).referenceId});
    await app.locator('#dental-trigger').evaluate(node => node.replaceWith(node.cloneNode(true)));
    expect(await panel.evaluate(lease => chrome.tabs.sendMessage(lease.tab, {
      type: 'POM_RUNTIME_RELEASE', attribute: lease.attribute,
    }), lease)).toBe(false);
    expect(await app.locator(`[${lease.attribute}-target]`).count()).toBe(0);
    await expect.poll(() => row.getByText(/Historical · unique-target/).count()).toBe(1);
    await clickPanel('Disconnect browser');
    await expect.poll(() => panel.getByText(/Companion paired/).count()).toBe(1);
    await clickPanel('Scan active page');
    await expect.poll(() => field().count()).toBeGreaterThan(1);
    expect(await app.getByTestId('dental-plans').count()).toBe(1);
    await app.goto(fixtureUrl + '/components');
    await clickPanel('Scan active page');
    await expect.poll(() => field().count()).toBeGreaterThan(3);
    await clickPanel('Connect browser');
    await expect.poll(() => panel.getByText(/Browser connected/).count()).toBe(1);
    await panel.getByText('Reusable components (0)', {exact: true}).click();
    await clickPanel('Discover components');
    const component = panel.locator('article').filter({hasText: 'Dental, Vision, Life'});
    await component.getByRole('button', {name: 'Accept component'}).click();
    await panel.getByText('Article component · definition', {exact: true}).click();
    const scopedStarted = performance.now();
    await clickPanel('Validate component with Playwright');
    await panel.getByText('Playwright component evidence', {exact: true}).click({timeout: 12_000});
    await expect.poll(() => panel.getByText(/see_plans_button.*unique-target.*root 1, confirmed/).count(),
      {timeout: 12_000}).toBe(3);
    await expect.poll(() => panel.getByText(/^Validated \d+ element\(s\) with Python Playwright\.$/).count(),
      {timeout: 15_000}).toBe(1);
    console.info(`Three-card scoped validation batch reached the panel in ${Math.round(performance.now() - scopedStarted)} ms.`);
    if (process.env.POM_INSPECTOR_SCREENSHOTS) {
      await panel.screenshot({path: join(process.env.POM_INSPECTOR_SCREENSHOTS, 'components-runtime.png')});
    }
    await app.goto(fixtureUrl + '/contexts?cross-origin');
    await app.frameLocator('#external-payment').getByTestId('payment').waitFor();
    await clickPanel('Scan active page');
    await panel.getByText(/Browsing contexts \(\d+\)/).evaluate((node: HTMLElement) => node.click());
    await clickPanel(`Scan embedded frames from http://localhost:${new URL(fixtureUrl).port}`);
    await expect.poll(() => panel.getByText('1 embedded frame(s) accessible.').count()).toBe(1);
    const payment = panel.locator('article').filter({hasText: /iframe.*external-payment.*secure/})
      .filter({hasNotText: 'nested'})
      .filter({has: panel.getByRole('checkbox', {name: 'Cardholder', exact: true})});
    await payment.getByRole('button', {name: 'Validate current locator'}).click();
    await expect.poll(() => payment.getByText(/Current.*unique-target.*identity confirmed/).count()).toBe(1);
    await app.frameLocator('#external-payment').getByTestId('payment').evaluate(node => node.setAttribute('disabled', ''));
    await expect.poll(() => payment.getByText(/Historical.*unique-target/).count()).toBe(1);
    await app.goto(fixtureUrl + '/login');
    await clickPanel('Scan active page');
    await expect.poll(() => panel.getByRole('checkbox', {name: 'Email', exact: true}).count()).toBe(1);
    await clickPanel('Check preview syntax');
    await expect.poll(() => panel.getByText('The companion accepted Python 3.13 syntax.').count()).toBe(1);
    await openTool('Manage existing page objects');
    const source = Buffer.from(
      "from playwright.sync_api import Page\n\nclass Login:\n    def __init__(self, page):\n        self.email_input = page.locator('#old-email')  # preserve\n",
      'utf8');
    const file = {name: 'login.py', mimeType: 'text/x-python', buffer: source};
    await panel.getByLabel('Open Python files or a JSON model').setInputFiles(file);
    await expect.poll(() => panel.getByText('Opened 1 Python file(s).').count()).toBe(1);
    await clickPanel('Suggest generation profile');
    await openTool('Generation profile');
    await panel.getByText(/login.py imports sync Playwright on line 1/).waitFor();
    await clickPanel('Review inferred profile');
    expect(await panel.getByLabel('Profile name').inputValue()).toBe('login.py profile');
    await clickPanel('Cancel editing');
    await clickPanel('Validate imported locators with Playwright');
    await expect.poll(() => panel.getByText(/Playwright no-match/).count()).toBe(1);
    await clickPanel('Reject proposal');
    await expect.poll(() => panel.getByRole('checkbox', {name: /Approve get_by_test_id/}).count()).toBe(0);
    await clickPanel('Restore proposal');
    await panel.getByRole('checkbox', {name: /Approve get_by_test_id/}).check();
    await panel.getByLabel('Choose current source to preview approved changes').setInputFiles({
      ...file, buffer: Buffer.concat([source, Buffer.from('# intervening edit\n')]),
    });
    await expect.poll(() => panel.getByText(/Source revision conflict/).count()).toBe(1);
    await panel.getByLabel('Choose current source to preview approved changes').setInputFiles(file);
    await expect.poll(() => panel.getByRole('textbox', {name: 'Source diff'}).inputValue()).toContain("get_by_test_id('email')  # preserve");
    if (process.env.POM_INSPECTOR_SCREENSHOTS) {
      await panel.screenshot({path: join(process.env.POM_INSPECTOR_SCREENSHOTS, 'page-object-source-review.png')});
    }
  } finally {
    service.kill();
    await exited;
  }
}, 60_000);

it('releases page listeners and overlay when the extension reloads', async () => {
  await start();
  const dental = app.getByTestId('dental-plans');
  await dental.hover();
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(1);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  await worker.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 0); });
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
  await dental.click();
  expect(Number(await app.locator('#actions').textContent())).toBeGreaterThan(0);
}, 15_000);
