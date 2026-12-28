import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {projectApplication, type ApplicationResult, type ProjectStore} from '../src/application/projects';
import {comparisonArtifacts, downloadArtifacts, generateProject, newArtifactId, readLibrary, testSequence, type ProjectLibrary, type TestSequenceStep} from '../src/core/project';
import {readCrossDocumentConfiguration} from '../src/core/cross-document';
import {suggestCaptureTargets} from '../src/core/capture-discovery';
import type {DraftTarget, TestAuthoringDraft} from '../src/core/test-draft';
import legacy from './test-drafts/project-library.json';
import unfinished from './test-drafts/unfinished.json';
import comparison from './cross-document/plan.json';

function value<T>(result: ApplicationResult<T>): T {
  if (!result.ok) throw Error(JSON.stringify(result.error));
  return result.value;
}
function failure(result: ApplicationResult<unknown>, code: string) {
  expect(result).toMatchObject({ok: false, error: {code}});
}

it('remaps owned references, keeps shared bindings and isolates a selected incomplete overlay', async () => {
  const library = readLibrary(legacy);
  const [owner] = library.projects;
  if (owner === undefined) throw Error('Missing owner.');
  const [test] = owner.tests;
  if (test === undefined) throw Error('Missing test.');
  const [workflow] = owner.workflows;
  if (workflow === undefined) throw Error('Missing workflow.');
  const [page] = owner.pages;
  const sharedPage = {...structuredClone(required(page)), id: newArtifactId(), name: 'Second page'};
  owner.pages.push(sharedPage);
  const target = {page: sharedPage.id, element: required(sharedPage.model.elements[0]).id};
  const [data] = owner.datasets;
  if (data === undefined) throw Error('Missing data.');
  const column = {id: newArtifactId(), name: 'Recipient'};
  data.columns.push(column);
  for (const variant of data.variants) variant.variables[column.id] = 'POM_RECIPIENT';
  const parameter = newArtifactId();
  test.parameters = [{id: parameter, name: 'Recipient', column: column.id, type: 'string'}];
  const direct = (action: 'fill' | 'download'): TestSequenceStep => ({id: newArtifactId(), kind: 'action', action: {
    action, ...target, ...(action === 'fill' && {parameter}),
  }});
  const first = direct('download'), last = direct('download');
  test.sequence.push({kind: 'workflow', id: newArtifactId(), workflow: workflow.id}, direct('fill'),
    {id: newArtifactId(), kind: 'assertion', assertion: {kind: 'value', ...target, parameter}}, first, last);
  const plan = readCrossDocumentConfiguration(comparison, 'step', step => ({step: Number(step)}));
  test.runtime = comparisonArtifacts(plan, step => (step === 2 ? first : last).id + '/0');
  const {app, state} = memoryStore(library);
  const original = value(await app.dependencies(owner.id, test.id));
  expect(original.workflows).toHaveLength(2);
  expect(new Set(original.workflowTargets.map(item => item.occurrence)).size).toBe(original.workflowTargets.length);
  const duplicated = required(value(await app.execute({kind: 'duplicate-test', project: owner.id, test: test.id,
    name: 'Copy comparison', expectedRevision: 3})).projects[0]);
  const copy = duplicated.tests.at(-1)!;
  const dependencies = value(await app.dependencies(owner.id, copy.id));
  expect(copy.dataset).toBe(test.dataset);
  expect(dependencies.workflows.map(item => item.workflow)).toEqual(original.workflows.map(item => item.workflow));
  expect(dependencies.workflowTargets.every(item => !original.workflowTargets.some(old => old.occurrence === item.occurrence))).toBe(true);
  expect(required(copy.parameters![0]).id).not.toBe(parameter);
  expect(dependencies.parameters.filter(item => item.parameter === required(copy.parameters![0]).id)).toHaveLength(2);
  expect(copy.runtime?.artifacts.every(item => !test.runtime?.artifacts.some(old => item.id === old.id || item.source === old.source))).toBe(true);
  expect(generateProject(duplicated, {name: 'Both', tests: [test.id, copy.id]})['test-manifest.json']).toContain(copy.id);
  expect(await app.execute({kind: 'delete-workflow', project: owner.id, workflow: workflow.id, expectedRevision: 4}))
    .toMatchObject({ok: false, error: {references: arrayContaining([{test: test.id, workflow: workflow.id, entry: required(original.workflows[0]).entry}])}});
  const changedWorkflow = {...workflow, steps: workflow.steps.map(step => ({...step, parameter: 'other_email'}))};
  const incompatible = await app.execute({kind: 'save-workflow', project: owner.id, workflow: changedWorkflow, expectedRevision: 4});
  expect(incompatible).toMatchObject({ok: false, error: {references: arrayContaining([
    expect.objectContaining({test: test.id, occurrence: required(original.workflowTargets[0]).occurrence}),
    expect.objectContaining({test: copy.id, occurrence: required(dependencies.workflowTargets[0]).occurrence}),
  ])}});
  expect(state.writes).toBe(1);
  const checkpoint = value(await app.createDraft({project: owner.id, expectedRevision: 4, editor: true,
    target: {kind: 'existing', test: test.id}}));
  const request = {project: owner.id, draft: checkpoint.draft.id};
  const editing = value(await app.updateDraft({...request, kind: 'begin-editing', version: checkpoint.version}));
  const saved = value(await app.updateDraft({...request, kind: 'edit', version: editing.version,
    changes: {operation: {kind: 'remove', first: last.id, last: last.id}}}));
  expect(value(await app.dependencies(owner.id, test.id, request.draft)).targets.some(item => item.entry === last.id)).toBe(false);
  expect(value(await app.dependencies(owner.id, test.id))).toEqual(original);
  expect(await app.validateDraft(owner.id, request.draft, saved.version))
    .toMatchObject({ok: false, error: {diagnostics: [expect.objectContaining({path: 'missing-producer', step: last.id + '/0'})]}});
  expect(await app.commitDraft({...request, version: saved.version, expectedRevision: 4}))
    .toMatchObject({ok: false, error: {diagnostics: [expect.objectContaining({path: 'missing-producer', step: last.id + '/0'})]}});
  expect(value(await app.draft(owner.id, request.draft))).toEqual(saved);
  expect(value(await app.catalog()).revision).toBe(4);
});

function memoryStore(initial: unknown = legacy) {
  let record = structuredClone(initial);
  let queue = Promise.resolve();
  const listeners = new Set<() => void>();
  const state = {writes: 0, failRead: false, failLock: false, failWrite: false, quotaExceeded: false, loseResponse: false, notify: true};
  const store: ProjectStore = {
    read() {
      if (state.failRead) return Promise.reject(Error('private-read-marker'));
      return Promise.resolve(structuredClone(record));
    },
    write(next) {
      if (state.quotaExceeded) return Promise.reject(new DOMException('private-quota-marker', 'QuotaExceededError'));
      if (state.failWrite) return Promise.reject(Error('private-write-marker'));
      record = structuredClone(next);
      state.writes++;
      if (state.notify) {
        for (const listener of listeners) {
          try { listener(); } catch { /* Browser notifications do not control storage. */ }
        }
      }
      if (state.loseResponse) return Promise.reject(Error('private-ack-marker'));
      return Promise.resolve();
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

const project = required(legacy.projects[0]).id;
const oldTest = required(required(legacy.projects[0]).tests[0]).id;
const observation = {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}} as const;

it('validates explicit page maintenance before writing and preserves original identities on a stale edit', async () => {
  const {app, state} = memoryStore();
  const initial = value(await app.catalog());
  const page = required(required(initial.projects[0]).pages[0]);
  const request = {project, expectedRevision: initial.revision, kind: 'save-page' as const, maintenance: true as const};
  const copy = {...page, id: newArtifactId(), name: 'Duplicate'};
  expect(await app.execute({...request, page: copy})).toMatchObject({
    ok: false, error: {code: 'invalid', message: 'Another page uses this generated class identifier.'},
  });
  const repeated = {...required(page.model.elements[0]), id: newArtifactId(), name: 'second_selector'};
  expect(await app.execute({...request, page: {...page, model: {...page.model, elements: [...page.model.elements, repeated]}}}))
    .toMatchObject({ok: false, error: {code: 'invalid', message: stringContaining('same primary locator')}});
  expect(state.writes).toBe(0);
  state.failWrite = true;
  failure(await app.execute({...request, page: {...page, name: 'Rejected write'}}), 'persistence-failed');
  state.failWrite = false;
  expect(value(await app.catalog())).toEqual(initial);
  const updated = value(await app.execute({...request, page: {...page, name: 'Renamed page', description: 'Shared login page'}}));
  failure(await app.execute({...request, page: {...page, name: 'Stale name'}}), 'revision-conflict');
  expect(required(updated.projects[0]).pages[0]).toMatchObject({id: page.id, name: 'Renamed page', description: 'Shared login page'});
  expect(required(updated.projects[0]).tests).toEqual(required(initial.projects[0]).tests);
  expect(value(await app.catalog())).toEqual(updated);
});

it('rechecks automatic discoveries after a competing commit and reuses the committed identity', async () => {
  const {app} = memoryStore({schemaVersion: 3, revision: 0, projects: []});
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
    const choice = suggestCaptureTargets(required(created.projects[0]), stopped.draft.capture!)[0]!.choice!;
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
  const catalog = required(value(await app.catalog()).projects[0]);
  const reuse = suggestCaptureTargets(catalog, rebased.draft.capture!)[0]!.choice!;
  const updated = value(await app.reviewCapture(current, {kind: 'apply', choices: [reuse]}));
  expect(updated.draft.discoveries).toEqual([]);
  expect(updated.draft.steps[0]).toMatchObject({action: {page: required(catalog.pages[0]).id, element: required(required(catalog.pages[0]).model.elements[0]).id}});
  expect(required(value(await app.catalog()).projects[0]).pages).toHaveLength(1);
});

it('recovers a test-owned capture after a lost write acknowledgement and applies it once at the stable anchor', async () => {
  const {app, store, state} = memoryStore();
  const initial = required(value(await app.catalog()).projects[0]);
  const base = testSequence(required(initial.tests[0]));
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: draft.draft.id, version: draft.version, test: oldTest,
    insertion: {kind: 'before' as const, anchor: required(base[0]).id}};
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
  expect(required(applied.draft.steps[0]).id).not.toBe(required(applied.draft.steps[1]).id);
  expect(applied.draft.discoveries).toHaveLength(2);
  expect(value(await reopened.reviewCapture(review, {kind: 'apply', choices}))).toEqual(applied);
  expect(value(await reopened.catalog()).projects[0]).toEqual(initial);
  expect((await reopened.validateDraft(project, request.draft, applied.version)).ok).toBe(true);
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

it.each([false, true])('discards an orphaned checkpoint with a pending capture (stopped: %s)', async stopped => {
  const {app} = memoryStore();
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: draft.draft.id, version: draft.version, test: oldTest};
  const owner = value(await app.beginCapture({...request, insertion: {kind: 'append'}}));
  const capture = value(await app.checkpointCapture(owner, [observation], stopped));
  const discard = {...request, version: capture.version};
  failure(await app.discardDraft(discard), 'invalid');
  value(await app.execute({kind: 'delete-project', project, expectedRevision: 3}));
  expect(value(await app.workspace()).drafts.recoverable).toContainEqual(expect.objectContaining({version: capture.version}));
  failure(await app.discardDraft({...discard, version: draft.version}), 'draft-conflict');
  expect(value(await app.discardDraft(discard))).toEqual({discarded: true});
  expect(value(await app.workspace()).drafts.recoverable).toEqual([]);
});

it('requires an explicit rebase after project selection changes and keeps the after anchor', async () => {
  const {app} = memoryStore();
  const initial = required(value(await app.catalog()).projects[0]);
  const base = testSequence(required(initial.tests[0]));
  const created = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  const request = {project, draft: created.draft.id, version: created.version, test: oldTest};
  const invalid = await app.beginCapture({...request, insertion: {kind: 'after', anchor: newArtifactId()}});
  expect(invalid).toMatchObject({ok: false, error: {diagnostics: [{code: 'anchor-missing'}]}});
  expect(base.at(-1)?.kind).toBe('assertion');
  const owner = value(await app.beginCapture({...request, insertion: {kind: 'after', anchor: required(base[0]).id}}));
  const switched = value(await app.execute({kind: 'select-project', expectedRevision: 3}));
  const stopped = value(await app.checkpointCapture(owner, [observation, observation], true));
  const review = {project, draft: request.draft, capture: owner.id, version: stopped.version};
  const target = {page: required(initial.pages[0]).id, element: required(required(initial.pages[0]).model.elements[0]).id};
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
  const initial = required(value(await app.catalog()).projects[0]);
  const base = testSequence(required(initial.tests[0]));
  const navigation: TestSequenceStep = {id: newArtifactId(), kind: 'action', action: {action: 'navigation', navigation: 'wait', path: '/login'}};
  const draft = value(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}));
  failure(await app.createDraft({project, expectedRevision: 3, target: {kind: 'existing', test: oldTest}, editor: true}), 'draft-conflict');
  const request = {project, draft: draft.draft.id};
  const replacementEntry = {...required(base[0]), id: newArtifactId()};
  const check = required(required(initial.tests[0]).definition.checks![0]);
  const source = replacementEntry.id + '/' + required(required(initial.workflows[0]).steps[0]).id;
  const replacement = {operation: {kind: 'replace', first: required(base[0]).id, last: base.at(-1)!.id} as const,
    steps: [navigation, replacementEntry, ...base.slice(1)], metadata: {name: 'Revised Login', markers: ['smoke', 'browser']}};
  const blocked = await app.updateDraft({...request, kind: 'save-editor', version: 0, changes: replacement});
  expect(blocked).toMatchObject({ok: false, error: {diagnostics: [{code: 'indexed-binding'}]}});
  expect(value(await app.draft(project, request.draft))).toEqual(draft);
  expect(required(required(value(await app.catalog()).projects[0]).tests[0]).definition.name).toBe('login');
  const reopened = projectApplication(store);
  const rebound = value(await reopened.updateDraft({...request, kind: 'save-editor', version: draft.version,
    changes: {...replacement, rebindings: [{check: check.id, source}]}}));
  expect(rebound.draft.status).toBe('editing');
  value(await reopened.commitDraft({...request, version: rebound.version, expectedRevision: 3}));
  const result = required(value(await app.catalog()).projects[0]);
  expect(result.tests[0]).toMatchObject({id: oldTest, definition: {name: 'revised_login', checks: [{id: check.id, source}],
    markers: ['browser', 'smoke']}});
  expect(testSequence(required(result.tests[0])).map(item => item.id)).toEqual(replacement.steps.map(item => item.id));
  expect(result.workflows).toEqual(initial.workflows);
  expect(result.datasets).toEqual(initial.datasets);
});

it('rejects a shared workflow edit that replaces an indexed assertion source', async () => {
  const {app} = memoryStore();
  const initial = required(value(await app.catalog()).projects[0]);
  const workflow = required(initial.workflows[0]);
  const [first] = workflow.steps;
  if (first === undefined) throw Error('Missing first.');
  expect('page' in first).toBe(true);
  if (!('page' in first)) throw Error('Expected a target-bearing step.');
  const result = await app.execute({kind: 'save-workflow', project, expectedRevision: 3,
    workflow: {...workflow, steps: [{...first, action: 'dblclick'}, ...workflow.steps.slice(1)]}});
  expect(result.ok).toBe(false);
  expect(value(await app.catalog()).projects[0]).toEqual(initial);
});

it('recovers test data and artifact configuration together and commits them at the catalog boundary', async () => {
  const {app, store} = memoryStore();
  const initial = required(value(await app.catalog()).projects[0]);
  const base = required(initial.tests[0]).sequence;
  const [page] = initial.pages;
  if (page === undefined) throw Error('Missing page.');
  const entry = newArtifactId();
  const draft = value(await app.createDraft({project, expectedRevision: 3, editor: true,
    target: {kind: 'existing', test: oldTest}}));
  const request = {project, draft: draft.draft.id};
  const variants = [{id: newArtifactId(), name: 'checkpoint', variables: {[required(required(initial.datasets[0]).columns[0]).id]: 'POM_CHECKPOINT_EMAIL'}}];
  const runtime = downloadArtifacts(entry + '/0', {maxBytes: 2000});
  const saved = value(await app.updateDraft({...request, version: draft.version, kind: 'save-editor', changes: {
    operation: {kind: 'replace', first: required(base[0]).id, last: base.at(-1)!.id},
    steps: [...base, {id: entry, kind: 'action', action: {action: 'download', page: page.id, element: required(page.model.elements[0]).id}}],
    variants, runtime,
  }}));
  expect(value(await app.catalog()).projects[0]).toEqual(initial);
  const recovered = projectApplication(store);
  const reviewed = value(await recovered.updateDraft({...request, version: saved.version, kind: 'review'}));
  expect(reviewed.draft).toMatchObject({variants, runtime});
  value(await recovered.commitDraft({...request, version: reviewed.version, expectedRevision: 3}));
  const committed = required(value(await recovered.catalog()).projects[0]);
  expect(required(committed.datasets[0]).variants).toEqual(variants);
  expect(required(committed.tests[0]).runtime).toEqual(runtime);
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
  const workflow = required(required(value(await app.catalog()).projects[0]).workflows[0]);
  value(await app.execute({kind: 'save-workflow', project, expectedRevision: 4, workflow: {...workflow, name: 'Changed shared workflow'}}));
  const renamed = value(await app.updateDraft({...request, kind: 'rebase', version: rebased.version}));
  expect(renamed.draft.baseRevision).toBe(5);
  value(await app.execute({kind: 'save-workflow', project, expectedRevision: 5, workflow: {...workflow, steps: [
    ...workflow.steps, {id: newArtifactId(), action: 'navigation', navigation: 'wait', path: '/login'},
  ]}}));
  failure(await app.updateDraft({...request, kind: 'rebase', version: renamed.version}), 'revision-conflict');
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
  expect(required(required(duplicate.projects[1]).pages[0]).id).toBe(required(required(initial.projects[0]).pages[0]).id);
  const created = value(await app.execute({kind: 'create-test', project, workflow: required(required(initial.projects[0]).workflows[0]).id,
    name: 'New named test', expectedRevision: 4}));
  const test = required(required(created.projects[0]).tests[1]);
  const query = value(await app.test(project, test.id));
  expect(query.workflows).toEqual([required(required(initial.projects[0]).workflows[0]).id]);
  expect(query.dataset.id).toBe(test.dataset);
  const updated = value(await app.execute({kind: 'update-test', project, test: test.id, expectedRevision: 5,
    changes: {definition: {...test.definition, name: 'renamed'}}}));
  expect(required(updated.projects[0]).tests[1]).toMatchObject({id: test.id, dataset: test.dataset});
  const copied = value(await app.execute({kind: 'duplicate-test', project, test: test.id, name: 'copy', expectedRevision: 6}));
  expect(required(required(copied.projects[0]).tests[2]).dataset).toBe(test.dataset);
  failure(await app.execute({kind: 'delete-test', project, test: oldTest, expectedRevision: 7}), 'invalid');
  const removed = value(await app.execute({kind: 'delete-test', project, test: test.id, expectedRevision: 7}));
  expect(required(removed.projects[0]).tests).toHaveLength(2);
  const closed = value(await app.execute({kind: 'select-project', expectedRevision: 8}));
  expect(closed.active).toBeUndefined();
  expect(value(await app.execute({kind: 'select-project', expectedRevision: 9})).revision).toBe(9);
  expect(state.writes).toBe(6);
  const imported = value(await app.execute({kind: 'import-project', expectedRevision: 9, backup: {schemaVersion: 3, project: initial.projects[0]}}));
  expect(imported.active).not.toBe(project);
  failure(await app.execute({kind: 'import-project', expectedRevision: 10, backup: {schemaVersion: 44}}), 'unsupported-schema');
  failure(await app.execute({kind: 'configure-project', project: newArtifactId(), expectedRevision: 10, changes: {name: 'x'}}), 'missing-project');
});

it('rejects dependent deletion and propagates a stable locator change through the test query', async () => {
  const {app} = memoryStore();
  const p = required(value(await app.catalog()).projects[0]);
  const page = required(p.pages[0]), element = required(page.model.elements[0]);
  failure(await app.execute({kind: 'delete-page', project, expectedRevision: 3, page: page.id}), 'invalid');
  failure(await app.execute({kind: 'delete-workflow', project, expectedRevision: 3, workflow: required(p.workflows[0]).id}), 'invalid');
  failure(await app.execute({kind: 'remove-element', project, expectedRevision: 3, page: page.id, element: element.id}), 'invalid');
  expect(value(await app.page(project, page.id, element.id))).toMatchObject({tests: [oldTest], workflows: [required(p.workflows[0]).id]});
  const locator = {strategy: 'css', selector: 'input:nth-child(2)'} as const;
  const changed = value(await app.execute({kind: 'repair-locator', project, page: page.id, element: element.id,
    expectedRevision: 3, replacement: {...element, candidates: [{...required(element.candidates[0]), locator}]}}));
  expect(required(required(required(changed.projects[0]).pages[0]).model.elements[0]).id).toBe(element.id);
  expect(required(value(await app.test(project, oldTest)).steps[0]).locator).toEqual(locator);
});

it('recovers across service instances and atomically exchanges a ready draft for a catalog revision and receipt', async () => {
  const {app, store, state} = memoryStore();
  const request = await ready(app);
  const before = value(await app.catalog());
  expect(before.revision).toBe(3);
  expect(required(before.projects[0]).pages).toHaveLength(1);
  const reopened = projectApplication(store);
  expect(required(value(await reopened.workspace(project)).drafts.recoverable[0]).draft.status).toBe('ready');
  const writes = state.writes;
  const committed = value(await reopened.commitDraft(request));
  expect(committed.duplicate).toBe(false);
  expect(state.writes).toBe(writes + 1);
  const {library, drafts} = value(await app.workspace(project));
  expect(library.revision).toBe(4);
  expect(required(library.projects[0]).pages).toHaveLength(2);
  expect(required(library.projects[0]).tests.at(-1)?.id).toBe(committed.receipt.test);
  expect(required(library.projects[0]).workflows).toEqual(required(before.projects[0]).workflows);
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
  expect(required(value(await restarted.catalog()).projects[0]).tests).toHaveLength(2);
});

it('preserves the acknowledged draft and catalog when the commit exceeds storage quota', async () => {
  const {app, store, state} = memoryStore();
  const request = await ready(app);
  const before = await store.read();
  const writes = state.writes;
  state.quotaExceeded = true;
  const failed = await app.commitDraft(request);
  failure(failed, 'persistence-failed');
  expect(JSON.stringify(failed)).not.toContain('private-quota-marker');
  expect(await store.read()).toEqual(before);
  expect(state.writes).toBe(writes);
  state.quotaExceeded = false;
  const reloaded = projectApplication(store);
  expect(value(await reloaded.commitDraft(request)).duplicate).toBe(false);
  expect(value(await reloaded.commitDraft(request)).duplicate).toBe(true);
  expect(state.writes).toBe(writes + 1);
});

it('rejects delayed panel commands even when they target different projects and keeps the lock reusable', async () => {
  const {app, store, state} = memoryStore();
  const second = projectApplication(store);
  const other = value(await app.execute({kind: 'create-project', name: 'Another', expectedRevision: 3})).active!;
  const [a, b] = await Promise.all([
    app.execute({kind: 'configure-project', project, expectedRevision: 4, changes: {name: 'Winner'}}),
    second.execute({kind: 'configure-project', project: other, expectedRevision: 4, changes: {name: 'Delayed'}}),
  ]);
  expect(required(value(a).projects[0]).name).toBe('Winner');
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
  expect(required(value(await app.draft(project, draft)).diagnostics[0]).code).toBe('stale-revision');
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
  const serialized = JSON.stringify({...unfinished, id: unsupported, schemaVersion: 2, secret: 'private-marker'});
  const {app, store} = memoryStore({...legacy, authoring: {schemaVersion: 1, receipts: [], checkpoints: [
    {id: corrupted, version: 1, serialized: '{secret private-marker'},
    {id: unsupported, version: 1, serialized},
    {id: unfinished.id, version: 0, serialized: JSON.stringify(unfinished)},
  ]}});
  const inventory = value(await app.workspace(project)).drafts;
  expect(inventory.recoverable).toHaveLength(1);
  expect(inventory.unreadable.map(item => item.id)).toEqual([corrupted, unsupported]);
  expect(JSON.stringify(inventory.unreadable)).not.toContain('private-marker');
  expect(value(await app.removeUnreadableDraft(corrupted)).discarded).toBe(true);
  expect(await store.read()).toMatchObject({authoring: {checkpoints: arrayContaining([{id: unsupported, version: 1, serialized}])}});
  failure(await app.removeUnreadableDraft(unfinished.id), 'invalid');
  expect(value(await app.catalog()).revision).toBe(3);
  const incompatible = memoryStore({...legacy, authoring: {schemaVersion: 2}});
  expect(value(await incompatible.app.catalog()).revision).toBe(3);
  failure(await incompatible.app.workspace(), 'unsupported-schema');
  const unsupportedCatalog = {...legacy, schemaVersion: 2};
  const older = memoryStore(unsupportedCatalog);
  failure(await older.app.catalog(), 'unsupported-schema');
  failure(await older.app.execute({kind: 'create-project', expectedRevision: 3, name: 'New'}), 'unsupported-schema');
  expect(older.state.writes).toBe(0);
  expect(await older.store.read()).toEqual(unsupportedCatalog);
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

it.each([0, 1, 2])('preserves ambiguous checkpoint identities and refuses inconsistent receipts (%i)', async index => {
  const original = memoryStore();
  const request = await ready(original.app);
  const record = await original.store.read() as typeof legacy & {authoring: {checkpoints: unknown[]; receipts: unknown[]}};
  const {checkpoints} = record.authoring;
  const authoring = [
    {checkpoints: [...checkpoints, ...checkpoints], receipts: []},
    {checkpoints, receipts: [{id: request.draft, project, test: oldTest, version: request.version, revision: 4}]},
    {checkpoints: [], receipts: [{id: request.draft, project, test: oldTest, version: request.version, revision: 4}]},
  ][index];
  const raw = {...record, authoring: {schemaVersion: 1, ...authoring}};
  const {app, store, state} = memoryStore(raw);
  failure(await app.commitDraft(request), 'recovery-required');
  expect(await store.read()).toEqual(raw);
  expect(state.writes).toBe(0);
  expect(value(await app.catalog()).revision).toBe(3);
});

it('distinguishes storage quota rejection from unacknowledged persistence without leaking the error', async () => {
  const {app, state, store} = memoryStore();
  const before = await store.read();
  state.quotaExceeded = true;
  const result = await app.execute({kind: 'import-project', expectedRevision: 3,
    backup: {schemaVersion: 3, project: legacy.projects[0]}});
  expect(result).toMatchObject({ok: false, error: {code: 'persistence-failed', message: stringMatching(/quota/i)}});
  expect(JSON.stringify(result)).not.toContain('private-quota-marker');
  expect(await store.read()).toEqual(before);
});

it('rejects checkpoint version exhaustion before writing an unreadable next version', async () => {
  const checkpoint = {id: unfinished.id, version: Number.MAX_SAFE_INTEGER, serialized: JSON.stringify(unfinished)};
  const {app, state} = memoryStore({...legacy, authoring: {schemaVersion: 1, receipts: [], checkpoints: [checkpoint]}});
  failure(await app.updateDraft({kind: 'edit', project, draft: checkpoint.id, version: checkpoint.version,
    changes: {steps: []}}), 'capacity');
  expect(state.writes).toBe(0);
});

it('recognizes only retained receipts and never recreates an evicted commit', async () => {
  const {app, store} = memoryStore();
  const oldest = await ready(app, undefined, false);
  value(await app.commitDraft(oldest));
  for (let index = 0; index < 64; index++) {
    if (index === 63) expect(value(await app.commitDraft(oldest)).duplicate).toBe(true);
    const request = await ready(app, {kind: 'new', name: 'receipt_' + index, test: newArtifactId(),
      datasetMode: 'new', dataset: newArtifactId()}, false);
    const {receipt} = value(await app.commitDraft(request));
    value(await app.execute({project, kind: 'delete-test', test: receipt.test, expectedRevision: receipt.revision}));
  }
  const before = await store.read();
  const reopened = projectApplication(store);
  expect(value(await reopened.workspace(project)).drafts.committed).toHaveLength(64);
  failure(await reopened.commitDraft(oldest), 'missing-artifact');
  expect(await store.read()).toEqual(before);
});

function arrayContaining(value: Parameters<typeof expect.arrayContaining>[0]): unknown {
  return expect.arrayContaining(value);
}

function stringContaining(value: Parameters<typeof expect.stringContaining>[0]): unknown {
  return expect.stringContaining(value);
}

function stringMatching(value: Parameters<typeof expect.stringMatching>[0]): unknown {
  return expect.stringMatching(value);
}
