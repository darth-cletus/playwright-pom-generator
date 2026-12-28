import type {StoredCatalog} from '../fixtures-types';
interface DeveloperPrivate {
  updateProfileConfiguration(options: {inDeveloperMode: boolean}): Promise<void>;
  getExtensionInfo(id: string): Promise<{state: string}>;
}
import {required} from '../../src/core/required';
import {spawnSync} from 'node:child_process';
import {mkdir, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {resolve, join} from 'node:path';
import {build} from 'esbuild';
import {chromium, type Page} from 'playwright';
import {it, expect} from 'vitest';
import type {ProjectCommand} from '../../src/application/projects';
import {affectedTests, copyProjectTest, generateProject, newArtifactId as id, projectStorageKey,
  readLibrary, readProject, resolveSuite, type Project} from '../../src/core/project';
import {pytestPackageZip} from '../../src/core/python-package';
import {generationProfiles} from '../../src/core/generation-profile';
import {orderedFixture} from './ordered-fixture';

const raw = (page: Page) => page.evaluate(async key => (await chrome.storage.local.get(key))[key] as StoredCatalog, projectStorageKey);
const execute = (page: Page, expectedRevision: number, cmd: ProjectCommand) =>
  page.evaluate(command => window.authoringFixture.projectsApplication.execute(command), {...cmd, expectedRevision});
const tab = (page: Page, name: string) => page.getByRole('navigation', {name: 'Workspaces'})
  .getByRole('button', {name, exact: true}).click();

async function barrier(page: Page, after: boolean) {
  await page.evaluate(after => {
    const storage = chrome.storage.local;
    const write = storage.set.bind(storage);
    Object.defineProperty(storage, 'set', {configurable: true, value: async (data: Record<string, unknown>) => {
      if (after) await write(data);
      await new Promise<void>(resume => Reflect.set(window, 'releaseWrite', resume));
      if (!after) await write(data);
    }});
  }, after);
}
const blocked = (page: Page) => page.waitForFunction(() => Reflect.has(window, 'releaseWrite'));

async function restartWorker(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  let version = '', status = '';
  cdp.on('ServiceWorker.workerVersionUpdated', event => {
    for (const worker of event.versions) if (worker.scriptURL.endsWith('/background.js')) {
      version = worker.versionId;
      status = worker.runningStatus;
    }
  });
  await cdp.send('ServiceWorker.enable');
  const scopeURL = new URL('/', page.url()).href;
  await cdp.send('ServiceWorker.startWorker', {scopeURL});
  await expect.poll(() => status).toBe('running');
  await cdp.send('ServiceWorker.stopWorker', {versionId: version});
  await expect.poll(() => status).toBe('stopped');
  await cdp.send('ServiceWorker.startWorker', {scopeURL});
  await expect.poll(() => status).toBe('running');
  await cdp.detach();
}

async function exportsFrom(project: Project, dir: string) {
  const page = required(project.pages[0]);
  const all = project.tests.map(t => t.id);
  const affected = affectedTests(project, page.id, required(page.model.elements[2]).id).map(t => t.id);
  expect(affected).toEqual(all.slice(0, 2));
  for (const [name, tests] of Object.entries({selected: all.slice(0, 1), affected, full: all})) {
    const suite = {name, tests};
    await writeFile(join(dir, name + '-plan.json'), JSON.stringify(resolveSuite(project, suite, 'ordered')));
    for (const [mode, profile] of [['sync', generationProfiles[0]], ['async', generationProfiles[2]]] as const) {
      const zip = pytestPackageZip(generateProject({...project, profile}, suite));
      await writeFile(join(dir, mode + '-' + name + '.zip'), new Uint8Array(await zip.arrayBuffer()));
    }
  }
  const result = spawnSync(process.env.POM_PYTHON ?? 'python',
    ['tests/browser/check_ordered.py', dir, 'recovery'], {encoding: 'utf8', windowsHide: true, timeout: 210_000});
  expect(result.status, result.error?.message ?? result.stderr + result.stdout).toBe(0);
}

it('qualifies persistent authoring recovery across extension, worker and browser lifetimes', async () => {
  await mkdir('release/verification', {recursive: true});
  const dir = await mkdtemp('release/verification/recovery-');
  console.info('Recovery evidence', dir);
  const save = (name: string, data: unknown) => writeFile(join(dir, name + '.json'), JSON.stringify(data));
  const {project, target} = await orderedFixture();
  project.tests.push(copyProjectTest(required(project.tests[0]), 'second'));
  const dataset = id();
  project.datasets.push({id: dataset, name: 'Smoke', columns: [], variants: [{id: id(), name: 'single', variables: {}}]});
  project.tests.push({id: id(), definition: {name: 'smoke', markers: []}, dataset,
    sequence: [{id: id(), kind: 'action', action: {action: 'click', ...target(0)}}]});
  const element = required(required(project.pages[0]).model.elements[2]);
  const replacement = structuredClone(element);
  required(element.candidates[0]).locator = {strategy: 'css', selector: '#obsolete'};
  const backup = {schemaVersion: 3, project: readProject(project)};
  const profile = await mkdtemp(join(tmpdir(), 'pom-recovery-'));
  const extension = resolve(process.env.POM_EXTENSION_DIR ?? 'dist');
  const launch = () => chromium.launchPersistentContext(profile, {channel: 'chromium', headless: true,
    ignoreDefaultArgs: ['--disable-extensions'], args: ['--load-extension=' + extension]});
  const bundle = await build({entryPoints: ['src/infrastructure/projects.ts'], bundle: true,
    format: 'iife', globalName: 'authoringFixture', loader: {'.py': 'text'}, write: false});
  let context = await launch();
  try {
    const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
    const url = worker.url().replace('/background.js', '/sidepanel.html');
    const open = async () => {
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      await expect.poll(() => page.goto(url).then(() => true, () => false), {timeout: 8000}).toBe(true);
      await page.getByLabel('Active project').waitFor();
      // Instrument only this page's JS realm. Never edit the packaged files.
      await page.evaluate(required(bundle.outputFiles[0]).text + '\nglobalThis.authoringFixture = authoringFixture; void 0;');
      return page;
    };
    let a = await open();
    const restore = async (data: unknown, count: number) => {
      await tab(a, 'Project');
      await a.getByLabel('Import automation project').setInputFiles({name: 'backup.json',
        mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(data))});
      await expect.poll(async () => (await raw(a))?.projects.length).toBe(count);
      return readLibrary(await raw(a)).active!;
    };
    const original = await restore(backup, 1);
    let b = await open();
    const initial = await raw(a);
    await save('initial', initial);
    const rename = {kind: 'configure-project', project: original, changes: {name: 'Reports'}} as const;
    await barrier(b, false);
    const first = execute(b, initial.revision, rename);
    await blocked(b);
    const other = {...rename, changes: {baseUrlVariable: 'POM_REPORTS_URL'}};
    const second = execute(a, initial.revision, other);
    await a.waitForFunction(async key => (await navigator.locks.query()).pending?.some(l => l.name === key), projectStorageKey);
    await b.evaluate(() => (Reflect.get(window, 'releaseWrite') as () => void)());
    expect((await first).ok).toBe(true);
    expect(await second).toMatchObject({ok: false, error: {code: 'revision-conflict'}});
    await b.close();
    expect(await execute(a, initial.revision, {...rename, changes: {name: 'stale'}})).toMatchObject({ok: false, error: {code: 'revision-conflict'}});
    expect((await execute(a, initial.revision + 1, other)).ok).toBe(true);
    b = await open();
    await tab(a, 'Tests');
    await a.getByRole('button', {name: 'Preview pytest automation'}).click();
    const preview = a.getByLabel('Generated automation preview');
    await preview.waitFor();
    const old = await raw(a);
    const plan = (p: Project) => resolveSuite(p, {name: 'full', tests: p.tests.map(t => t.id)}, 'ordered');
    const prior = plan(required(readLibrary(old).projects[0]));
    await save('before-repair', prior);
    expect((await execute(b, old.revision, {kind: 'repair-locator', project: original,
      page: required(project.pages[0]).id, element: element.id, replacement})).ok).toBe(true);
    await preview.waitFor({state: 'detached'});
    const repairedPlan = plan(required(readLibrary(await raw(a)).projects[0]));
    expect(JSON.stringify(prior)).toContain('#obsolete');
    expect(repairedPlan).toEqual(JSON.parse(JSON.stringify(prior).replaceAll('#obsolete', '#progress')));
    await save('after-repair', repairedPlan);
    expect((await execute(b, old.revision + 1, {...rename, changes: {baseUrlVariable: 'POM_BASE_URL'}})).ok).toBe(true);
    const repaired = await raw(a);
    const updated = required(readLibrary(repaired).projects[0]);
    expect(plan(updated)).not.toEqual(prior);
    await save('repaired', repaired);
    await tab(a, 'Project');
    const download = a.waitForEvent('download');
    await a.getByRole('button', {name: 'Export automation project'}).click();
    const file = join(dir, 'backup.json');
    await (await download).saveAs(file);
    const portable = JSON.parse(await readFile(file, 'utf8')) as {schemaVersion: number; project: Project};
    expect(portable).toEqual({schemaVersion: 3, project: JSON.parse(JSON.stringify(updated)) as unknown});
    const copy = await restore(portable, 2);
    expect(copy).not.toBe(original);
    const base = await raw(a);
    const owners = await b.evaluate(async ({original, copy, expectedRevision, tests}) => {
      const app = window.authoringFixture.projectsApplication;
      const owners = [];
      if (!tests[0] || !tests[1] || !tests[2]) throw Error('Missing recovery tests.');
      for (const [project, test] of [[original, tests[0]], [original, tests[1]], [copy, tests[0]]] as const) {
        const draft = await app.createDraft({project, expectedRevision, target: {kind: 'existing', test}, editor: true});
        if (!draft.ok) throw Error(draft.error.message);
        owners.push({project, test, draft: draft.value.draft.id, version: draft.value.version, expectedRevision});
      }
      if (!owners[1]) throw Error('Missing draft owner.');
      const capture = await app.beginCapture({...owners[1], insertion: {kind: 'before', anchor: tests[2]}});
      if (!capture.ok) throw Error(capture.error.message);
      const saved = await app.checkpointCapture(capture.value, [{route: 'https://example.test/?private=hidden',
        tag: 'button', action: 'click', locator: {strategy: 'css', selector: 'button:nth-child(1)'}}], false);
      if (!saved.ok) throw Error('capture save ' + saved.error.message);
      return owners;
    }, {original, copy, expectedRevision: base.revision, tests: [required(project.tests[0]).id, required(project.tests[1]).id, required(required(project.tests[1]).sequence[0]).id]});
    await b.close();
    const saved = await raw(a);
    expect(saved.authoring.checkpoints).toHaveLength(3);
    expect(JSON.stringify(saved)).not.toContain('private=hidden');
    await save('checkpoint', saved);
    await save('before-restart-plan', plan(readLibrary(saved).projects.find(p => p.id === copy)!));
    await restartWorker(a);
    expect(await raw(a)).toEqual(saved);
    const oldId = await a.evaluate(() => chrome.runtime.id);
    const manager = await context.newPage();
    await manager.goto('chrome://extensions/');
    await manager.evaluate(() => (chrome as typeof chrome & {developerPrivate: DeveloperPrivate}).developerPrivate.updateProfileConfiguration({inDeveloperMode: true}));
    await a.evaluate(() => chrome.runtime.reload()).catch(() => {});
    await expect.poll(() => a.evaluate(() => chrome.runtime?.id).catch(() => undefined)).not.toBe(oldId);
    await expect.poll(() => manager.evaluate(async id =>
      (await (chrome as typeof chrome & {developerPrivate: DeveloperPrivate}).developerPrivate.getExtensionInfo(id)).state, oldId)).toBe('ENABLED');
    a = await open();
    expect(await raw(a)).toEqual(saved);
    await context.close();
    context = await launch();
    for (let i = 0; i < 2; i++) {
      a = await open();
      expect(await raw(a)).toEqual(saved);
      for (const owner of owners) {
        const recovered = await a.evaluate(o => window.authoringFixture.projectsApplication.draft(o.project, o.draft), owner);
        expect(recovered).toMatchObject({ok: true, value: {draft: {id: owner.draft}}});
        if (owner === owners[1] && recovered.ok) expect(recovered.value.draft.capture?.steps).toHaveLength(1);
      }
      if (!i) await a.close();
    }
    await save('restarted', await raw(a));
    b = await open();
    const stale = required(owners[0]);
    expect((await execute(b, base.revision, {kind: 'update-test', project: original, test: stale.test,
      changes: {definition: {...required(project.tests[0]).definition, markers: ['updated']}}})).ok).toBe(true);
    const commit = (page: Page, request: {project: string; draft: string; version: number; expectedRevision: number}) =>
      page.evaluate(o => window.authoringFixture.projectsApplication.commitDraft(o), request);
    expect(await commit(a, stale)).toMatchObject({ok: false, error: {code: 'revision-conflict'}});
    expect(await a.evaluate(o => window.authoringFixture.projectsApplication.updateDraft({...o, kind: 'rebase'}), stale))
      .toMatchObject({ok: false, error: {code: 'revision-conflict'}});
    const revision = (await raw(a)).revision;
    const request = await b.evaluate(async ({project, expectedRevision}) => {
      const app = window.authoringFixture.projectsApplication;
      const draft = await app.createDraft({project, expectedRevision, target: {kind: 'new', test: crypto.randomUUID(),
        name: 'restart', dataset: crypto.randomUUID(), datasetMode: 'new'}});
      if (!draft.ok) throw Error(draft.error.message);
      const key = {project, draft: draft.value.draft.id};
      const edit = await app.updateDraft({...key, version: draft.value.version, kind: 'begin-editing'});
      if (!edit.ok) throw Error(edit.error.message);
      const staged = await app.updateDraft({...key, version: edit.value.version, kind: 'edit', changes: {
        steps: [{id: crypto.randomUUID(), kind: 'action', action: {action: 'navigation', navigation: 'wait', path: '/login'}}]}});
      if (!staged.ok) throw Error(staged.error.message);
      const ready = await app.updateDraft({...key, version: staged.value.version, kind: 'review'});
      if (!ready.ok) throw Error(ready.error.message);
      return {...key, version: ready.value.version, expectedRevision};
    }, {project: original, expectedRevision: revision});
    const ready = await raw(a);
    await save('ready', ready);
    for (const after of [false, true]) {
      await barrier(b, after);
      const interrupted = commit(b, request).catch(() => undefined);
      await blocked(b);
      await b.close();
      expect(await interrupted).toBeUndefined();
      if (!after) {
        expect(await raw(a)).toEqual(ready);
        await save('pre-write-interruption', await raw(a));
      }
      b = await open();
    }
    const committed = await raw(a);
    expect(readLibrary(committed).projects.find(p => p.id === original)!.tests.filter(t => t.definition.name === 'restart')).toHaveLength(1);
    await save('committed', committed);
    expect(committed.revision).toBe(revision + 1);
    expect(committed.authoring.checkpoints).toEqual(saved.authoring.checkpoints);
    expect(committed.authoring.receipts).toHaveLength(1);
    expect((await commit(b, request)).ok).toBe(true);
    expect(await raw(b)).toEqual(committed);
    for (const cmd of [{kind: 'delete-page', project: copy, page: required(updated.pages[0]).id},
      {kind: 'import-project', backup: {...portable, schemaVersion: 99}},
      {kind: 'import-project', backup: {...portable, project: {...updated, pages: []}}}] as const) {
      expect((await execute(a, committed.revision, cmd)).ok).toBe(false);
      expect(await raw(a)).toEqual(committed);
    }
    for (const message of ['QUOTA_BYTES', 'rejected']) {
      await b.evaluate(message => {
        Object.defineProperty(chrome.storage.local, 'set', {
          configurable: true, value: () => Promise.reject(Error(message))
        });
      }, message);
      expect(await execute(b, committed.revision, {...rename, changes: {name: 'Rejected'}})).toMatchObject({ok: false, error: {code: 'persistence-failed'}});
      expect(await raw(a)).toEqual(committed);
    }
    await b.close();
    const restored = readLibrary(await raw(a)).projects.find(p => p.id === copy)!;
    expect(restored).toEqual({...updated, id: copy});
    expect(plan(restored)).toEqual({...plan(updated), project: copy});
    expect(plan(restored)).toEqual(plan(readLibrary(saved).projects.find(p => p.id === copy)!));
    await exportsFrom(restored, dir);
    expect(await raw(a)).toEqual(committed);
    await save('after-runtime', await raw(a));
    const storage = await a.evaluate(async () => [await chrome.storage.local.get(null), await chrome.storage.session.get(null)]);
    expect(JSON.stringify([storage, portable])).not.toMatch(/synthetic-private-operand|PLAN-001|plan-001|pom-invocation-|private=hidden/);
    expect(required(storage[0])[projectStorageKey]).toEqual(committed);
    for (const invalid of [{...committed, schemaVersion: 99}, {...committed, projects: [null]}]) {
      await a.evaluate(({key, invalid}) => chrome.storage.local.set({[key]: invalid}), {key: projectStorageKey, invalid});
      expect((await execute(a, committed.revision, rename)).ok).toBe(false);
      expect(await raw(a)).toEqual(invalid);
    }
  } finally {
    await context.close();
    await rm(profile, {recursive: true, force: true});
  }
}, 300_000);
