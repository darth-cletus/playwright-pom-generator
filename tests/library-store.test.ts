import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {libraryKey, projectKeyPrefix, projectLibrary, type LibraryStore, type ProjectLibrary} from '../src/application/library';
import {exportProject, type Project} from '../src/core/library';

const exampleText = readFileSync(new URL('../docs/redesign/contract/example-project.json', import.meta.url), 'utf8');
const legacyKey = 'pom.projects.v1';

function memoryStore() {
  const data = new Map<string, unknown>();
  const reads: string[] = [];
  const listeners = new Set<(keys: string[]) => void>();
  let queue: Promise<unknown> = Promise.resolve();
  const store: LibraryStore = {
    read(keys) {
      reads.push(...keys);
      return Promise.resolve(Object.fromEntries(keys.filter((key) => data.has(key)).map((key) => [key, structuredClone(data.get(key))])));
    },
    write(entries, remove = []) {
      for (const [key, value] of Object.entries(entries)) data.set(key, structuredClone(value));
      for (const key of remove) data.delete(key);
      for (const listener of listeners) listener([...Object.keys(entries), ...remove]);
      return Promise.resolve();
    },
    exclusive(work) {
      const next = queue.then(work, work);
      queue = next.catch(() => undefined);
      return next;
    },
    subscribe(invalidate) {
      listeners.add(invalidate);
      return () => listeners.delete(invalidate);
    },
  };
  return {store, data, reads};
}

function clock() {
  let tick = 0;
  return () => `2026-12-28T10:${String(Math.floor(tick / 60)).padStart(2, '0')}:${String(tick++ % 60).padStart(2, '0')}Z`;
}

function setup() {
  const memory = memoryStore();
  let keys = 0;
  const library = projectLibrary(memory.store, {now: clock(), newKey: () => `p${++keys}`});
  return {...memory, library};
}

function value<T>(result: {ok: true; value: T} | {ok: false; error: {code: string; message: string}}): T {
  if (!result.ok) throw new Error(`${result.error.code}: ${result.error.message}`);
  return result.value;
}

async function withExample(library: ProjectLibrary): Promise<string> {
  return value(await library.importBackup(exampleText)).project.key;
}

async function current(library: ProjectLibrary, key: string): Promise<Project> {
  return value(await library.openProject(key)).project;
}

function test(project: Project, id: string) {
  const found = project.tests.find((entry) => entry.id === id);
  if (!found) throw new Error(`No test ${id}`);
  return found;
}

describe('project library storage', () => {
  it('starts empty under its own keys and never reads the schema 3 key', async () => {
    const {library, data, reads} = setup();
    data.set(legacyKey, {schemaVersion: 3, projects: ['untouched']});
    expect(value(await library.listProjects())).toEqual([]);
    const created = value(await library.createProject({name: 'Shop', environment: {id: 'staging', name: 'Staging'}, baseUrlVariable: 'SHOP_BASE_URL'}));
    expect(created).toMatchObject({key: 'p1', revision: 1});
    expect(created.project.variables).toEqual([{id: 'base_url', kind: 'env', names: {staging: 'SHOP_BASE_URL'}}]);
    expect([...data.keys()].sort()).toEqual([libraryKey, `${projectKeyPrefix}p1`, legacyKey].sort());
    expect(data.get(legacyKey)).toEqual({schemaVersion: 3, projects: ['untouched']});
    expect(reads).not.toContain(legacyKey);
    expect(value(await library.listProjects())).toEqual([{key: 'p1', name: 'Shop', updatedAt: created.savedAt}]);
  });

  it('saves every change at once and skips changes that change nothing (E2)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const renamed = value(await library.edit(key, {type: 'settings', change: (settings) => ({...settings, project: {...settings.project, name: 'Shop'}})}));
    expect(renamed.project.revision).toBe(2);
    expect(value(await library.listProjects())[0]?.name).toBe('Shop');
    const same = value(await library.edit(key, {type: 'settings', change: (settings) => settings}));
    expect(same.project.revision).toBe(2);
  });

  it('refuses a change based on an old revision, and serializes concurrent changes', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const stale = await library.edit(key, {type: 'organize-test', id: 'sign_in', tags: ['smoke']}, {expectedRevision: 7});
    expect(stale.ok || stale.error).toMatchObject({code: 'revision-conflict', currentRevision: 1});
    await Promise.all([
      library.edit(key, {type: 'organize-test', id: 'sign_in', tags: ['smoke']}),
      library.edit(key, {type: 'organize-test', id: 'order_history', tags: ['slow']}),
    ]);
    const project = value(await library.openProject(key));
    expect(project.revision).toBe(3);
    expect([test(project.project, 'sign_in').tags, test(project.project, 'order_history').tags]).toEqual([['smoke'], ['slow']]);
  });

  it('starts a draft version on the first edit to a ready test, and keeps exporting the ready one (E3)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const before = exportProject(await current(library, key));
    const open = {action: 'open', page: 'home_page'} as const;
    value(await library.edit(key, {type: 'edit-test', id: 'sign_in', change: (content) => ({...content, steps: [...content.steps, open]})}));
    value(await library.edit(key, {type: 'edit-test', id: 'sign_in', change: (content) => ({...content, name: 'Sign in again'})}));
    const edited = test(await current(library, key), 'sign_in');
    expect(edited).toMatchObject({status: 'draft', version: 2, name: 'Sign in again'});
    expect(edited.history).toEqual([{name: 'Sign in', status: 'ready', version: 1, steps: test(JSON.parse(exampleText) as Project, 'sign_in').steps, savedAt: '2026-12-28T10:00:00Z'}]);
    const after = exportProject(await current(library, key));
    expect(after.ok && before.ok && after.files).toEqual(before.ok && before.files);
  });

  it('records when the kept version was last saved', async () => {
    const {library} = setup();
    const key = await withExample(library);
    value(await library.edit(key, {type: 'organize-test', id: 'guest_checkout', tags: ['critical', 'smoke']}));
    value(await library.edit(key, {type: 'edit-test', id: 'guest_checkout', change: (content) => content}));
    expect(test(await current(library, key), 'guest_checkout').history).toBeUndefined();
    value(await library.edit(key, {type: 'edit-test', id: 'guest_checkout', change: (content) => ({...content, name: 'Guest order'})}));
    expect(test(await current(library, key), 'guest_checkout').history?.[0]?.savedAt).toBe('2026-12-28T10:00:01Z');
  });

  it('edits needs_update tests in place, and warns when a test marked ready checks nothing (E6)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    value(await library.edit(key, {type: 'set-test-status', id: 'order_history', status: 'needs_update'}));
    value(await library.edit(key, {type: 'edit-test', id: 'order_history', change: (content) => ({...content, steps: content.steps.slice(0, 3)})}));
    expect(test(await current(library, key), 'order_history')).toMatchObject({status: 'needs_update', version: 1});
    const ready = value(await library.edit(key, {type: 'set-test-status', id: 'order_history', status: 'ready'}));
    expect(ready.warnings).toEqual([]);
    value(await library.edit(key, {type: 'edit-test', id: 'gift_card_payment', change: (content) => content}));
    const flagged = value(await library.edit(key, {type: 'set-test-status', id: 'gift_card_payment', status: 'ready'}));
    expect(flagged.warnings).toEqual(['test gift_card_payment: checks nothing on staging', 'test gift_card_payment: checks nothing on production']);
  });

  it('restores an earlier test version as a new draft and keeps the history (E4)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    value(await library.edit(key, {type: 'edit-test', id: 'sign_in', change: (content) => ({...content, name: 'Changed'})}));
    value(await library.edit(key, {type: 'restore-test-version', id: 'sign_in', version: 1}));
    const restored = test(await current(library, key), 'sign_in');
    expect(restored).toMatchObject({name: 'Sign in', status: 'draft', version: 3});
    expect(restored.history?.map((entry) => [entry.version, entry.status, entry.name])).toEqual([[1, 'ready', 'Sign in'], [2, 'draft', 'Changed']]);
    const missing = await library.edit(key, {type: 'restore-test-version', id: 'sign_in', version: 9});
    expect(missing.ok || missing.error.code).toBe('missing');
  });

  it('archives before deleting, and restores archived tests (L3)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const early = await library.edit(key, {type: 'delete-test', id: 'sign_in'});
    expect(early.ok || early.error.code).toBe('not-archived');
    value(await library.edit(key, {type: 'archive-test', id: 'sign_in'}));
    const exported = exportProject(await current(library, key));
    expect(exported.ok && exported.report.leftOut).toContainEqual({test: 'sign_in', reason: 'archived'});
    value(await library.edit(key, {type: 'unarchive-test', id: 'sign_in'}));
    expect(test(await current(library, key), 'sign_in').archived).toBeUndefined();
    value(await library.edit(key, {type: 'archive-test', id: 'sign_in'}));
    value(await library.edit(key, {type: 'delete-test', id: 'sign_in'}));
    expect((await current(library, key)).tests.map((entry) => entry.id)).not.toContain('sign_in');
  });

  it('asks for an existing suite and a project-wide test ID', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const noSuite = await library.edit(key, {type: 'add-test', test: {id: 'refunds', name: 'Refunds', suite: 'payments', tags: [], steps: []}});
    expect(noSuite.ok || noSuite.error.code).toBe('missing');
    const repeated = await library.edit(key, {type: 'add-test', test: {id: 'sign_in', name: 'Again', suite: 'checkout', tags: [], steps: []}});
    expect(repeated.ok || repeated.error.code).toBe('exists');
    value(await library.edit(key, {type: 'settings', change: (settings) => ({...settings, suites: [...settings.suites, {id: 'payments', name: 'Payments'}]})}));
    value(await library.edit(key, {type: 'add-test', test: {id: 'refunds', name: 'Refunds', suite: 'payments', tags: [], steps: []}}));
    expect(test(await current(library, key), 'refunds')).toMatchObject({status: 'draft', version: 1, suite: 'payments'});
  });

  it('starts one page version per editing session (C5) and restores old versions for every test', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const rename = (value: string) => ({type: 'edit-page', id: 'home_page', change: (page) => ({
      ...page, elements: page.elements.map((element) => (element.id === 'sign_in_link' ? {...element, selectors: [{by: 'role', role: 'link', value}]} : element)),
    })}) satisfies Parameters<ProjectLibrary['edit']>[1];
    value(await library.edit(key, rename('Log'), {session: 'a'}));
    value(await library.edit(key, rename('Log in'), {session: 'a'}));
    let page = (await current(library, key)).pages[0];
    expect([page?.version, page?.history?.length]).toEqual([2, 1]);
    value(await library.edit(key, rename('Sign in now'), {session: 'b'}));
    value(await library.edit(key, rename('Enter')));
    page = (await current(library, key)).pages[0];
    expect([page?.version, page?.history?.map((entry) => entry.version)]).toEqual([4, [1, 2, 3]]);
    value(await library.edit(key, {type: 'restore-page-version', id: 'home_page', version: 1}));
    const restored = exportProject(await current(library, key));
    const original = exportProject(JSON.parse(exampleText) as Project);
    expect(restored.ok && restored.files['pages/home_page.py']).toBe(original.ok && original.files['pages/home_page.py']);
    expect((await current(library, key)).pages[0]?.version).toBe(5);
  });

  it('refuses to delete pages, flows and elements in use, and lists what uses them (C4)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const page = await library.edit(key, {type: 'delete-page', id: 'home_page'});
    expect(page.ok || page.error).toMatchObject({code: 'in-use', usage: {flows: ['sign_in', 'create_account'], tests: ['sign_in', 'order_history', 'create_account', 'guest_checkout']}});
    const flow = await library.edit(key, {type: 'delete-flow', id: 'add_item_to_cart'});
    expect(flow.ok || flow.error).toMatchObject({code: 'in-use', usage: {flows: [], tests: ['guest_checkout']}});
    const element = await library.edit(key, {type: 'edit-page', id: 'cart_page', change: (content) => ({...content, elements: content.elements.slice(1)})});
    expect(element.ok || element.error).toMatchObject({code: 'in-use', usage: {tests: ['guest_checkout']}});
    value(await library.edit(key, {type: 'add-page', page: {id: 'orders_page', name: 'Orders', path: '/orders', version: 1, elements: []}}));
    value(await library.edit(key, {type: 'delete-page', id: 'orders_page'}));
  });

  it('refuses changes that do not fit the project format', async () => {
    const {library} = setup();
    const key = await withExample(library);
    const broken = await library.edit(key, {type: 'edit-test', id: 'sign_in', change: (content) => ({...content, steps: [{action: 'click', element: 'nowhere'}]})});
    expect(broken.ok || broken.error).toMatchObject({code: 'invalid', problems: ['tests[0].steps[0].element: "nowhere" is not a valid page.element reference']});
    expect(value(await library.openProject(key)).revision).toBe(1);
  });

  it('backs up and restores projects, refusing files it cannot address (X6)', async () => {
    const {library} = setup();
    const key = await withExample(library);
    value(await library.edit(key, {type: 'edit-test', id: 'sign_in', change: (content) => ({...content, name: 'Edited'})}));
    const text = value(await library.backup(key));
    const copy = value(await library.importBackup(text));
    expect(copy.project.project).toEqual(await current(library, key));
    expect(copy.project.key).not.toBe(key);
    const twice = JSON.parse(exampleText) as Project;
    twice.tests.push({...structuredClone(test(twice, 'sign_in')), suite: 'checkout'});
    const refused = await library.importBackup(JSON.stringify(twice));
    expect(refused.ok || refused.error).toMatchObject({code: 'invalid', problems: ["test 'sign_in' is in more than one suite"]});
    const notProject = await library.importBackup('{}');
    expect(notProject.ok || notProject.error.code).toBe('invalid');
  });

  it('deletes projects and reports unreadable records', async () => {
    const {library, data} = setup();
    const key = await withExample(library);
    data.set(`${projectKeyPrefix}${key}`, {format: 'pom.library.project', formatVersion: 1, revision: 1, savedAt: 'x', project: {schemaVersion: 1}});
    const unreadable = await library.openProject(key);
    expect(unreadable.ok || unreadable.error.code).toBe('read-failed');
    value(await library.deleteProject(key));
    expect(value(await library.listProjects())).toEqual([]);
    expect(data.has(`${projectKeyPrefix}${key}`)).toBe(false);
    const gone = await library.openProject(key);
    expect(gone.ok || gone.error.code).toBe('missing-project');
  });

  it('tells subscribers about library keys only', async () => {
    const {library, store} = setup();
    const seen: string[][] = [];
    const stop = library.subscribe((keys) => seen.push(keys));
    await store.write({[legacyKey]: {}});
    await withExample(library);
    stop();
    expect(seen).toEqual([[libraryKey, `${projectKeyPrefix}p1`]]);
  });
});
