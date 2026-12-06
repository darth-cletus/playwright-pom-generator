import {expect, it} from 'vitest';
import {projectApplication, type ApplicationResult, type ProjectStore} from '../src/application/projects';
import {newArtifactId, testSequence, type ProjectLibrary, type TestSequenceStep} from '../src/core/project';
import {suggestCaptureTargets} from '../src/core/capture-discovery';
import type {DraftTarget, TestAuthoringDraft} from '../src/core/test-draft';
import legacy from './test-drafts/legacy-library.json';
import unfinished from './test-drafts/unfinished.json';

function value<T>(result: ApplicationResult<T>): T {
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.value;
}
function failure(result: ApplicationResult<unknown>, code: string) {
  expect(result).toMatchObject({ok: false, error: {code}});
}

function memoryStore(initial: unknown = legacy) {
  let record = structuredClone(initial);
  let queue = Promise.resolve();
  const listeners = new Set<() => void>();
  const state = {writes: 0, failRead: false, failLock: false, failWrite: false, loseResponse: false, notify: true};
  const store: ProjectStore = {
    async read() {
      if (state.failRead) throw Error('private-read-marker');
      return structuredClone(record);
    },
    async write(next) {
      if (state.failWrite) throw Error('private-write-marker');
      record = structuredClone(next);
      state.writes++;
      if (state.notify) {
        for (const listener of listeners) {
          try { listener(); } catch { /* Browser notifications do not control storage. */ }
        }
      }
      if (state.loseResponse) throw Error('private-ack-marker');
    },
    async exclusive(work, signal) {
      if (state.failLock || signal?.aborted) throw Error('private-lock-marker');
      const previous = queue;
      let release!: () => void;
      queue = new Promise<void>(resolve => { release = resolve; });
      await previous;
      try {
        if (signal?.aborted) throw Error();
        return await work();
      } finally { release(); }
    },
    subscribe(invalidate) {
      listeners.add(invalidate);
      return () => listeners.delete(invalidate);
    },
  };
  return {store, state, app: projectApplication(store), replay: () => listeners.forEach(listener => listener())};
}

const project = legacy.projects[0].id;
const oldTest = legacy.projects[0].tests[0].id;
const observation = {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}} as const;

it('validates explicit page maintenance before writing and preserves original identities on a stale edit', async () => {
  const {app, state} = memoryStore();
  const initial = value(await app.catalog());
  const page = initial.projects[0].pages[0];
  const request = {project, expectedRevision: initial.revision, kind: 'save-page' as const, maintenance: true as const};
  const copy = {...page, id: newArtifactId(), name: 'Duplicate'};
  expect(await app.execute({...request, page: copy})).toMatchObject({
    ok: false, error: {code: 'invalid', message: 'Another page uses this generated class identifier.'},
  });
  const repeated = {...page.model.elements[0], id: newArtifactId(), name: 'second_selector'};
  expect(await app.execute({...request, page: {...page, model: {...page.model, elements: [...page.model.elements, repeated]}}}))
    .toMatchObject({ok: false, error: {code: 'invalid', message: expect.stringContaining('same primary locator')}});
  expect(state.writes).toBe(0);
  state.failWrite = true;
  failure(await app.execute({...request, page: {...page, name: 'Rejected write'}}), 'persistence-failed');
  state.failWrite = false;
  expect(value(await app.catalog())).toEqual(initial);
  const updated = value(await app.execute({...request, page: {...page, name: 'Renamed page', description: 'Shared login page'}}));
  failure(await app.execute({...request, page: {...page, name: 'Stale name'}}), 'revision-conflict');
  expect(updated.projects[0].pages[0]).toMatchObject({id: page.id, name: 'Renamed page', description: 'Shared login page'});
  expect(updated.projects[0].tests).toEqual(initial.projects[0].tests);
  expect(value(await app.catalog())).toEqual(updated);
});

it('rechecks automatic discoveries after a competing commit and reuses the committed identity', async () => {
  const {app} = memoryStore({schemaVersion: 1, revision: 0, projects: []});
  const created = value(await app.execute({kind: 'create-project', name: 'Discovery', expectedRevision: 0}));
  const project = created.active!;
  const step = {...observation, route: 'https://example.test/catalog', identity: {testId: 'filter'}};
  async function proposed(name: string) {
    const test = newArtifactId();
    const base = value(await app.createDraft({project, expectedRevision: created.revision,
      target: {kind: 'new', test, name, dataset: newArtifactId(), datasetMode: 'new'}, editor: true}));
    const request = {project, draft: base.draft.id, version: base.version};
    const owner = value(await app.beginCapture({...request, test, insertion: {kind: 'append'}}));
    const stopped = value(await app.checkpointCapture(owner, [step], true));
    const choice = suggestCaptureTargets(created.projects[0], stopped.draft.capture!)[0]!.choice!;
    const review = {project, draft: request.draft, capture: owner.id, version: stopped.version};
    return {review, choice};
  }
  const first = await proposed('first'), second = await proposed('second');
  const applied = value(await app.reviewCapture(first.review, {kind: 'apply', choices: [first.choice]}));
  const ready = value(await app.updateDraft({kind: 'review', project, draft: applied.draft.id, version: applied.version}));
  value(await app.commitDraft({project, draft: applied.draft.id, version: ready.version, expectedRevision: created.revision}));
  failure(await app.reviewCapture(second.review, {kind: 'apply', choices: [second.choice]}), 'revision-conflict');
  const rebased = value(await app.updateDraft({...second.review, kind: 'rebase'}));
  const current = {...second.review, version: rebased.version};
  const conflict = await app.reviewCapture(current, {kind: 'apply', choices: [second.choice]});
  expect(conflict).toMatchObject({ok: false, error: {diagnostics: [{code: 'discovery-conflict'}]}});
  const catalog = value(await app.catalog()).projects[0];
  const reuse = suggestCaptureTargets(catalog, rebased.draft.capture!)[0]!.choice!;
  const updated = value(await app.reviewCapture(current, {kind: 'apply', choices: [reuse]}));
  expect(updated.draft.discoveries).toEqual([]);
  expect(updated.draft.steps[0]).toMatchObject({action: {page: catalog.pages[0].id, element: catalog.pages[0].model.elements[0].id}});
  expect(value(await app.catalog()).projects[0].pages).toHaveLength(1);
});

it('recovers a test-owned capture after a lost write acknowledgement and applies it once at the stable anchor', async () => {
  const {app, store, state} = memoryStore();
  const initial = value(await app.catalog()).projects[0];
  const base = testSequence(initial.tests[0]);
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: draft.draft.id, version: draft.version, test: oldTest,
    insertion: {kind: 'before' as const, anchor: base[0].id}};
  failure(await app.beginCapture({...request, test: newArtifactId()}), 'invalid');
  const owner = value(await app.beginCapture(request));
  const step = {...observation, route: 'https://example.test/results?secret=fixture#private', value: 'private-fixture'};
  state.loseResponse = true;
  failure(await app.checkpointCapture(owner, [step, step], false), 'persistence-failed');
  state.loseResponse = false;
  const reopened = projectApplication(store);
  const checkpoint = value(await reopened.checkpointCapture(owner, [step, step], false));
  expect(checkpoint.draft.capture?.steps).toEqual(Array(2).fill({...observation, route: 'https://example.test/results'}));
  failure(await reopened.checkpointCapture(owner, [step], true), 'draft-conflict');
  const stopped = value(await reopened.checkpointCapture({...owner, version: checkpoint.version}, [step, step], true));
  const review = {project, draft: request.draft, capture: owner.id, version: stopped.version};
  const target = {page: newArtifactId(), element: newArtifactId()};
  const choices = [{kind: 'stage' as const, index: 0, target, newPage: true}, {kind: 'target' as const, index: 1, target}];
  const applied = value(await reopened.reviewCapture(review, {kind: 'apply', choices}));
  expect(applied.draft.steps.slice(2)).toEqual(base);
  expect(applied.draft.steps[0].id).not.toBe(applied.draft.steps[1].id);
  expect(applied.draft.discoveries).toHaveLength(2);
  expect(value(await reopened.reviewCapture(review, {kind: 'apply', choices}))).toEqual(applied);
  expect(value(await reopened.catalog()).projects[0]).toEqual(initial);
  expect(await reopened.validateDraft(project, request.draft, applied.version)).toMatchObject({
    ok: false, error: {diagnostics: [{code: 'indexed-binding'}]},
  });
});

it('discards only the capture from a saved test draft', async () => {
  const {app} = memoryStore();
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: draft.draft.id, version: draft.version};
  const saved = value(await app.updateDraft({...request, kind: 'save-editor', changes: {metadata: {name: 'Saved edits', markers: []}}}));
  const owner = value(await app.beginCapture({...request, version: saved.version, test: oldTest, insertion: {kind: 'append'}}));
  const stopped = value(await app.checkpointCapture(owner, [], true));
  const capture = {...request, version: stopped.version, capture: owner.id};
  expect((await app.reviewCapture(capture, {kind: 'apply', choices: []})).ok).toBe(false);
  const discarded = value(await app.reviewCapture(capture, {kind: 'discard'}));
  expect(discarded.draft).toEqual(saved.draft);
});

it('requires an explicit rebase after project selection changes and keeps the after anchor', async () => {
  const {app} = memoryStore();
  const initial = value(await app.catalog()).projects[0];
  const base = testSequence(initial.tests[0]);
  const created = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: created.draft.id, version: created.version, test: oldTest};
  const invalid = await app.beginCapture({...request, insertion: {kind: 'after', anchor: newArtifactId()}});
  expect(invalid).toMatchObject({ok: false, error: {diagnostics: [{code: 'anchor-missing'}]}});
  expect(base.at(-1)?.kind).toBe('assertion');
  const afterAssertion = await app.beginCapture({...request, insertion: {kind: 'after', anchor: base.at(-1)!.id}});
  expect(afterAssertion).toMatchObject({ok: false, error: {diagnostics: [{code: 'invalid-operation'}]}});
  const owner = value(await app.beginCapture({...request, insertion: {kind: 'after', anchor: base[0].id}}));
  const switched = value(await app.execute({kind: 'select-project', expectedRevision: 3}));
  const stopped = value(await app.checkpointCapture(owner, [observation, observation], true));
  const review = {project, draft: request.draft, capture: owner.id, version: stopped.version};
  const target = {page: initial.pages[0].id, element: initial.pages[0].model.elements[0].id};
  const apply = {kind: 'apply' as const, choices: [{kind: 'target' as const, index: 0, target}, {kind: 'omit' as const, index: 1}]};
  failure(await app.reviewCapture(review, apply), 'revision-conflict');
  const rebased = value(await app.updateDraft({kind: 'rebase', project, draft: request.draft, version: stopped.version}));
  expect(rebased.draft.baseRevision).toBe(switched.revision);
  expect(rebased.draft.capture).toEqual(stopped.draft.capture);
  const applied = value(await app.reviewCapture({...review, version: rebased.version}, apply));
  expect(applied.draft.steps[0]).toEqual(base[0]);
  expect(applied.draft.steps[1]).toMatchObject({kind: 'action', action: {...target, action: 'click'}});
  expect(applied.draft.steps.slice(2)).toEqual(base.slice(1));
  expect(value(await app.catalog()).projects[0]).toEqual(initial);
});

it('checkpoints a compound editor change and commits explicit assertion rebinding without changing shared workflows', async () => {
  const {app, store} = memoryStore();
  const initial = value(await app.catalog()).projects[0];
  const base = testSequence(initial.tests[0]);
  const navigation: TestSequenceStep = {id: newArtifactId(), kind: 'action', action: {action: 'navigation', navigation: 'wait', path: '/login'}};
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  failure(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}), 'draft-conflict');
  const request = {project, draft: draft.draft.id};
  const replacement = {operation: {kind: 'replace', first: base[0].id, last: base.at(-1)!.id} as const,
    steps: [navigation, ...base], metadata: {name: 'Revised Login', markers: ['smoke', 'browser']}};
  const checkpoint = value(await app.updateDraft({...request, kind: 'save-editor', version: 0, changes: replacement}));
  expect(value(await app.catalog()).projects[0].tests[0].definition.name).toBe('login');
  const reopened = projectApplication(store);
  const blocked = await reopened.validateDraft(project, request.draft, checkpoint.version);
  expect(blocked).toMatchObject({ok: false, error: {diagnostics: [{code: 'indexed-binding'}]}});
  const rebound = value(await reopened.updateDraft({...request, kind: 'save-editor', version: checkpoint.version,
    changes: {rebindings: [{check: 0, source: base[0].id + '/0'}]}}));
  const reviewed = value(await reopened.updateDraft({...request, kind: 'review', version: rebound.version}));
  value(await reopened.commitDraft({...request, version: reviewed.version, expectedRevision: 3}));
  const result = value(await app.catalog()).projects[0];
  expect(result.tests[0]).toMatchObject({id: oldTest, definition: {name: 'revised_login', checks: [{step: 2}],
    markers: ['browser', 'smoke']}});
  expect(testSequence(result.tests[0]).map(item => item.id)).toEqual([navigation.id, ...base.map(item => item.id)]);
  expect(result.workflows).toEqual(initial.workflows);
  expect(result.datasets).toEqual(initial.datasets);
});

it('rebases an unchanged editor base and protects a concurrently modified test or shared workflow', async () => {
  const {app} = memoryStore();
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: draft.draft.id};
  const checkpoint = value(await app.updateDraft({...request, kind: 'save-editor', version: 0,
    changes: {metadata: {name: 'local_login', markers: []}}}));
  value(await app.execute({kind: 'configure-project', project, expectedRevision: 3, changes: {name: 'Renamed project'}}));
  failure(await app.updateDraft({...request, kind: 'save-editor', version: checkpoint.version, changes: {}}), 'revision-conflict');
  const rebased = value(await app.updateDraft({...request, kind: 'rebase', version: checkpoint.version}));
  expect(rebased.draft).toMatchObject({baseRevision: 4, metadata: {name: 'local_login'}});
  const workflow = value(await app.catalog()).projects[0].workflows[0];
  value(await app.execute({kind: 'save-workflow', project, expectedRevision: 4, workflow: {...workflow, name: 'Changed shared workflow'}}));
  failure(await app.updateDraft({...request, kind: 'rebase', version: rebased.version}), 'revision-conflict');
  expect(value(await app.draft(project, request.draft)).draft.metadata?.name).toBe('local_login');
});

async function ready(app: ReturnType<typeof projectApplication>, target: DraftTarget = {
  kind: 'new', test: newArtifactId(), name: 'Independent test', datasetMode: 'new', dataset: newArtifactId(),
}, addDiscovery = true) {
  const expectedRevision = value(await app.catalog()).revision;
  let checkpoint = value(await app.createDraft({project, expectedRevision, target}));
  const draft = checkpoint.draft.id;
  const update = (kind: 'begin-editing' | 'review') => app.updateDraft({kind, project, draft, version: checkpoint.version});
  checkpoint = value(await update('begin-editing'));
  const page = newArtifactId(), element = newArtifactId();
  checkpoint = value(await app.updateDraft({kind: 'edit', project, draft, version: checkpoint.version, changes: {
    discoveries: addDiscovery ? [{kind: 'page', page, route: 'https://fixture.test/next'}, {kind: 'element', page, element, observation}] : [],
    steps: [{id: newArtifactId(), kind: 'action', action: addDiscovery ? {action: 'click', page, element}
      : {action: 'navigation', navigation: 'wait', path: '/login'}}],
  }}));
  expect(value(await app.validateDraft(project, draft, checkpoint.version)).draft.status).toBe('ready');
  expect(value(await app.draft(project, draft)).draft.status).toBe('editing');
  checkpoint = value(await update('review'));
  return {project, draft, version: checkpoint.version, expectedRevision};
}

it('routes legacy catalog, metadata, test lifecycle, import and configuration through one revision boundary', async () => {
  const {app, state} = memoryStore();
  const initial = value(await app.catalog());
  expect(initial.revision).toBe(3);
  const duplicate = value(await app.execute({kind: 'duplicate-project', project, expectedRevision: 3}));
  expect(duplicate.projects[1].pages[0].id).toBe(initial.projects[0].pages[0].id);
  const created = value(await app.execute({kind: 'create-test', project, workflow: initial.projects[0].workflows[0].id,
    name: 'New named test', expectedRevision: 4}));
  const test = created.projects[0].tests[1];
  const query = value(await app.test(project, test.id));
  expect(query.workflows).toEqual([test.workflow]);
  expect(query.dataset.id).toBe(test.dataset);
  const updated = value(await app.execute({kind: 'update-test', project, test: test.id, expectedRevision: 5,
    changes: {definition: {...test.definition, name: 'renamed'}}}));
  expect(updated.projects[0].tests[1]).toMatchObject({id: test.id, dataset: test.dataset});
  const copied = value(await app.execute({kind: 'duplicate-test', project, test: test.id, name: 'copy', expectedRevision: 6}));
  expect(copied.projects[0].tests[2].dataset).toBe(test.dataset);
  failure(await app.execute({kind: 'delete-test', project, test: oldTest, expectedRevision: 7}), 'invalid');
  const removed = value(await app.execute({kind: 'delete-test', project, test: test.id, expectedRevision: 7}));
  expect(removed.projects[0].tests).toHaveLength(2);
  const closed = value(await app.execute({kind: 'select-project', expectedRevision: 8}));
  expect(closed.active).toBeUndefined();
  expect(value(await app.execute({kind: 'select-project', expectedRevision: 9})).revision).toBe(9);
  expect(state.writes).toBe(6);
  const imported = value(await app.execute({kind: 'import-project', expectedRevision: 9, backup: {schemaVersion: 1, project: initial.projects[0]}}));
  expect(imported.active).not.toBe(project);
  failure(await app.execute({kind: 'import-project', expectedRevision: 10, backup: {schemaVersion: 44}}), 'unsupported-schema');
  failure(await app.execute({kind: 'configure-project', project: newArtifactId(), expectedRevision: 10, changes: {name: 'x'}}), 'missing-project');
});

it('rejects dependent deletion and propagates a stable locator change through the test query', async () => {
  const {app} = memoryStore();
  const p = value(await app.catalog()).projects[0];
  const page = p.pages[0], element = page.model.elements[0];
  failure(await app.execute({kind: 'delete-page', project, expectedRevision: 3, page: page.id}), 'invalid');
  failure(await app.execute({kind: 'delete-workflow', project, expectedRevision: 3, workflow: p.workflows[0].id}), 'invalid');
  failure(await app.execute({kind: 'remove-element', project, expectedRevision: 3, page: page.id, element: element.id}), 'invalid');
  expect(value(await app.page(project, page.id, element.id))).toMatchObject({tests: [oldTest], workflows: [p.workflows[0].id]});
  const locator = {strategy: 'css', selector: 'input:nth-child(2)'} as const;
  const changed = value(await app.execute({kind: 'repair-locator', project, page: page.id, element: element.id,
    expectedRevision: 3, replacement: {...element, candidates: [{...element.candidates[0], locator}]}}));
  expect(changed.projects[0].pages[0].model.elements[0].id).toBe(element.id);
  expect(value(await app.test(project, oldTest)).steps[0].locator).toEqual(locator);
});

it('recovers across service instances and atomically exchanges a ready draft for a catalog revision and receipt', async () => {
  const {app, store, state} = memoryStore();
  const request = await ready(app);
  const before = value(await app.catalog());
  expect(before.revision).toBe(3);
  expect(before.projects[0].pages).toHaveLength(1);
  const reopened = projectApplication(store);
  expect(value(await reopened.workspace(project)).drafts.recoverable[0].draft.status).toBe('ready');
  const writes = state.writes;
  const committed = value(await reopened.commitDraft(request));
  expect(committed.duplicate).toBe(false);
  expect(state.writes).toBe(writes + 1);
  const {library, drafts} = value(await app.workspace(project));
  expect(library.revision).toBe(4);
  expect(library.projects[0].pages).toHaveLength(2);
  expect(library.projects[0].tests.at(-1)?.id).toBe(committed.receipt.test);
  expect(library.projects[0].workflows).toEqual(before.projects[0].workflows);
  expect(drafts.recoverable).toEqual([]);
  expect(drafts.committed).toEqual([committed.receipt]);
  expect(value(await app.commitDraft(request))).toEqual({receipt: committed.receipt, duplicate: true});
  expect(state.writes).toBe(writes + 1);
});

it('preserves unpublished work on write failure and reconciles a lost response after persistence', async () => {
  const {app, store, state} = memoryStore();
  const request = await ready(app);
  const before = await store.read();
  state.failWrite = true;
  const failed = await app.commitDraft(request);
  failure(failed, 'persistence-failed');
  expect(JSON.stringify(failed)).not.toContain('private-write-marker');
  expect(await store.read()).toEqual(before);
  state.failWrite = false;
  state.loseResponse = true;
  failure(await app.commitDraft(request), 'persistence-failed');
  state.loseResponse = false;
  const restarted = projectApplication(store);
  expect(value(await restarted.commitDraft(request)).duplicate).toBe(true);
  expect(value(await restarted.catalog()).projects[0].tests).toHaveLength(2);
});

it('rejects delayed panel commands even when they target different projects and keeps the lock reusable', async () => {
  const {app, store, state} = memoryStore();
  const second = projectApplication(store);
  const other = value(await app.execute({kind: 'create-project', name: 'Another', expectedRevision: 3})).active!;
  const [a, b] = await Promise.all([
    app.execute({kind: 'configure-project', project, expectedRevision: 4, changes: {name: 'Winner'}}),
    second.execute({kind: 'configure-project', project: other, expectedRevision: 4, changes: {name: 'Delayed'}}),
  ]);
  expect(value(a).projects[0].name).toBe('Winner');
  expect(b).toMatchObject({ok: false, error: {code: 'revision-conflict', expectedRevision: 4, currentRevision: 5}});
  state.failRead = true;
  failure(await app.execute({kind: 'select-project', project, expectedRevision: 5}), 'read-failed');
  state.failRead = false;
  state.failLock = true;
  failure(await app.execute({kind: 'select-project', project, expectedRevision: 5}), 'lock-unavailable');
  state.failLock = false;
  const aborted = AbortSignal.abort();
  failure(await app.execute({kind: 'select-project', project, expectedRevision: 5}, aborted), 'canceled');
  expect(value(await second.execute({kind: 'select-project', project, expectedRevision: 5})).revision).toBe(6);
});

it('serializes two writers to the same draft and requires review after an explicit rebase', async () => {
  const {app, store} = memoryStore();
  const second = projectApplication(store);
  const created = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}}));
  const draft = created.draft.id;
  const send = {kind: 'begin-editing', project, draft, version: created.version} as const;
  const [winner, delayed] = await Promise.all([app.updateDraft(send), second.updateDraft(send)]);
  const editing = value(winner);
  failure(delayed, 'draft-conflict');
  const other = value(await app.execute({kind: 'create-project', name: 'Switch', expectedRevision: 3})).active!;
  failure(await app.updateDraft({...send, version: editing.version, project: other}), 'missing-artifact');
  const review = await app.updateDraft({kind: 'review', project, draft, version: editing.version});
  failure(review, 'revision-conflict');
  expect(value(await app.draft(project, draft)).diagnostics[0].code).toBe('stale-revision');
  const rebased = value(await second.updateDraft({kind: 'rebase', project, draft, version: editing.version}));
  expect(rebased.draft).toMatchObject({baseRevision: 4, project, status: 'editing'});
  expect(value(await app.discardDraft({project, draft, version: rebased.version})).discarded).toBe(true);
  expect(value(await app.discardDraft({project, draft, version: rebased.version})).discarded).toBe(false);
  expect(value(await app.catalog()).revision).toBe(4);
});

it.each([true, false])('preserves a stale contender on two simultaneous commits, same test = %s', async same => {
  const {app, store} = memoryStore();
  const second = projectApplication(store);
  const a = await ready(app, {kind: 'existing', test: oldTest});
  const b = same ? await ready(second, {kind: 'existing', test: oldTest}) : await ready(second);
  const [first, stale, duplicate] = await Promise.all([app.commitDraft(a), second.commitDraft(b), second.commitDraft(a)]);
  expect(value(first).receipt.revision).toBe(4);
  failure(stale, 'revision-conflict');
  expect(value(duplicate).duplicate).toBe(true);
  expect(value(await second.draft(project, b.draft)).draft.status).toBe('ready');
});

it('keeps malformed checkpoints isolated and reports schema and sanitized read failures', async () => {
  const corrupted = newArtifactId(), unsupported = newArtifactId();
  const serialized = JSON.stringify({...unfinished, id: unsupported, schemaVersion: 99, secret: 'private-marker'});
  const {app} = memoryStore({...legacy, authoring: {schemaVersion: 1, receipts: [], checkpoints: [
    {id: corrupted, version: 1, serialized: '{secret private-marker'},
    {id: unsupported, version: 1, serialized},
    {id: unfinished.id, version: 0, serialized: JSON.stringify(unfinished)},
  ]}});
  const inventory = value(await app.workspace(project)).drafts;
  expect(inventory.recoverable).toHaveLength(1);
  expect(inventory.unreadable.map(item => item.id)).toEqual([corrupted, unsupported]);
  expect(JSON.stringify(inventory.unreadable)).not.toContain('private-marker');
  expect(value(await app.removeUnreadableDraft(corrupted)).discarded).toBe(true);
  failure(await app.removeUnreadableDraft(unfinished.id), 'invalid');
  expect(value(await app.catalog()).revision).toBe(3);
  const incompatible = memoryStore({...legacy, authoring: {schemaVersion: 2}});
  expect(value(await incompatible.app.catalog()).revision).toBe(3);
  failure(await incompatible.app.workspace(), 'unsupported-schema');
});

it('notifies after storage is visible and duplicate or missed invalidations are safe', async () => {
  const {app, state, replay} = memoryStore();
  const updates: Promise<ApplicationResult<ProjectLibrary>>[] = [];
  const unsubscribe = app.subscribe(() => { updates.push(app.catalog()); });
  const request = await ready(app);
  updates.length = 0;
  state.notify = false;
  value(await app.commitDraft(request));
  expect(updates).toHaveLength(0);
  expect(value(await app.catalog()).revision).toBe(4);
  replay();
  replay();
  expect((await Promise.all(updates)).map(update => value(update).revision)).toEqual([4, 4]);
  unsubscribe();
  replay();
  expect(updates).toHaveLength(2);
});

it('leaves no partial change for unresolved targets, invalid anchors or untrusted captured fields', async () => {
  const {app, store} = memoryStore();
  failure(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest},
    operation: {kind: 'before', anchor: newArtifactId()}}), 'invalid');
  let saved = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}}));
  const draft = saved.draft.id;
  saved = value(await app.updateDraft({kind: 'begin-editing', project, draft, version: saved.version}));
  const input = {...observation, route: 'https://fixture.test/login?token=private-token', value: 'private-input'};
  const targets = [{kind: 'unresolved', step: newArtifactId(), candidates: [], observation: input}] satisfies TestAuthoringDraft['targets'];
  saved = value(await app.updateDraft({kind: 'edit', project, draft, version: saved.version, changes: {targets}}));
  expect(JSON.stringify(await store.read())).not.toContain('private-');
  const before = await store.read();
  failure(await app.updateDraft({kind: 'review', project, draft, version: saved.version}), 'invalid');
  failure(await app.commitDraft({project, draft, version: saved.version, expectedRevision: 3}), 'invalid');
  expect(await store.read()).toEqual(before);
});
