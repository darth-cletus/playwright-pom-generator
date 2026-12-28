import {projectManifest} from './fixtures-types';
import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {
  affectedTests, downloadArtifacts, emptyLibrary, generateProject, newArtifactId, newProject, readLibrary, resolveSuite,
  testSequence, testWorkflowIds, type ProjectLibrary, type TestSequenceStep,
} from '../src/core/project';
import {readTestSuite} from '../src/core/pytest';
import {
  acknowledgeTestCommit, applyTestSequence, createTestDraft, editTestDraft, inspectDraftExecution, prepareTestCommit, readTestDraft,
  rebaseTestDraft, recoverTestDraft, reviewTestDraft, serializeTestDraft, testBindingImpact, transitionTestDraft,
  type DraftResult, type DraftTarget, type SequenceOperation,
} from '../src/core/test-draft';
import current from './test-drafts/project-library.json';
import unfinished from './test-drafts/unfinished.json';

function value<T>(result: DraftResult<T>): T {
  if (!result.ok) throw Error(JSON.stringify(result.diagnostics));
  return result.value;
}

function fixture() {
  const library = readLibrary(current);
  const project = required(library.projects[0]);
  const [page] = project.pages;
  if (page === undefined) throw Error('Missing page.');
  const [test] = project.tests;
  if (test === undefined) throw Error('Missing test.');
  const element = required(page.model.elements[0]);
  const existing = {kind: 'existing', test: test.id} as const;
  return {library, project, page, test, element, existing};
}
function action(): TestSequenceStep {
  return {id: newArtifactId(), kind: 'action', action: {action: 'navigation', navigation: 'wait', path: '/login'}};
}
function draftFor(library: ProjectLibrary, project: string, target: DraftTarget, changes: Parameters<typeof editTestDraft>[1]) {
  const draft = value(transitionTestDraft(value(createTestDraft(library, project, target)), 'editing'));
  return value(transitionTestDraft(value(editTestDraft(draft, changes)), 'review'));
}
function diagnostic(result: DraftResult<unknown>, code: string) {
  expect(result).toMatchObject({ok: false, diagnostics: [{code}]});
}

it('reports protected implicit input and terminal download bindings before review', () => {
  const {library, project, test, page, element, existing} = fixture();
  const workflow = required(project.workflows[0]);
  workflow.steps = [
    {id: newArtifactId(), action: 'fill', page: page.id, element: element.id},
    {id: newArtifactId(), action: 'download', page: page.id, element: element.id},
  ];
  const column = required(required(project.datasets[0]).columns[0]).id;
  test.inputColumns = {value_1: column};
  required(project.datasets[0]).variants = [{id: newArtifactId(), name: 'default', variables: {[column]: 'POM_EMAIL'}}];
  const [workflowEntry] = testSequence(test);
  if (workflowEntry === undefined) throw Error('Missing workflowEntry.');
  test.definition.checks = [];
  test.runtime = downloadArtifacts(workflowEntry.id + '/' + required(workflow.steps[1]).id, {maxBytes: 100});
  const next = [action(), ...testSequence(test)];
  expect(testBindingImpact(project, test, next)).toContainEqual({kind: 'parameter', position: 1, label: 'value_1'});
  const before = draftFor(library, project.id, existing, {operation: {kind: 'before', anchor: workflowEntry.id}, steps: [required(next[0])]});
  diagnostic(reviewTestDraft(library, before), 'indexed-binding');
  const after = draftFor(library, project.id, existing, {operation: {kind: 'after', anchor: workflowEntry.id}, steps: [action()]});
  expect(required(value(prepareTestCommit(library, value(reviewTestDraft(library, after)))).project.tests[0]).runtime).toEqual(test.runtime);
});

it('commits delayed validation and rejects a consumer moved ahead of its producer', () => {
  const {library, project, test, page, element, existing} = fixture();
  const producer = {id: newArtifactId(), kind: 'action', action: {action: 'download', page: page.id, element: element.id}} as const;
  const boundary = action();
  const runtime = downloadArtifacts(producer.id + '/0', {maxBytes: 100});
  const review = draftFor(library, project.id, existing, {steps: [producer, boundary],
    runtime: {...runtime, consumers: [{...required(runtime.consumers[0]), after: boundary.id + '/0'}]}});
  const checkpoint = value(readTestDraft(JSON.parse(value(serializeTestDraft(review)))));
  expect(checkpoint.runtime).toEqual(review.runtime);
  const before = JSON.stringify(library);
  const plan = value(inspectDraftExecution(library, checkpoint));
  expect(required(plan.cases[0]).operations.filter(item => item.kind !== 'check').slice(-3).map(item => item.kind))
    .toEqual(['download', 'action', 'validate']);
  expect(JSON.stringify(library)).toBe(before);
  const committed = value(prepareTestCommit(library, value(reviewTestDraft(library, checkpoint))));
  expect(committed.project.tests.find(item => item.id === test.id)?.runtime).toEqual(checkpoint.runtime);
  diagnostic(reviewTestDraft(library, {...review, steps: [boundary, producer]}), 'invalid-reference');
  const fresh = draftFor(library, project.id, {kind: 'new', name: 'Interleaved', test: newArtifactId(),
    dataset: newArtifactId(), datasetMode: 'new'}, {steps: [producer, boundary], runtime});
  const created = value(prepareTestCommit(library, value(reviewTestDraft(library, fresh))));
  expect(created.project.tests.at(-1)?.runtime).toEqual(runtime);
  const repaired = value(reviewTestDraft(library, {...review, steps: [boundary, producer], runtime}));
  expect(value(prepareTestCommit(library, repaired)).project.tests.find(item => item.id === test.id)?.runtime).toEqual(runtime);
});

it('owns either a proposed test or an existing test within exactly one project', () => {
  const {library, project, existing, test} = fixture();
  const second = newProject('Unrelated');
  library.projects.push(second);
  const proposed = {kind: 'new', test: newArtifactId(), name: 'New test', dataset: newArtifactId(), datasetMode: 'new'} as const;
  expect(value(createTestDraft(library, project.id, proposed))).toMatchObject({project: project.id, baseRevision: 3, target: proposed});
  diagnostic(createTestDraft(library, second.id, existing), 'test-missing');
  diagnostic(createTestDraft(library, newArtifactId(), existing), 'project-missing');
  diagnostic(createTestDraft(library, project.id, {...proposed, test: test.id}), 'identity-conflict');
});

it('applies deterministic append, insert, replace, remove and move operations', () => {
  const [a, b, c, d] = [action(), action(), action(), action()] as const;
  const cases: [SequenceOperation, TestSequenceStep[], TestSequenceStep[]][] = [
    [{kind: 'append'}, [d], [a, b, c, d]],
    [{kind: 'before', anchor: a.id}, [d], [d, a, b, c]],
    [{kind: 'after', anchor: c.id}, [d], [a, b, c, d]],
    [{kind: 'after', anchor: a.id}, [d], [a, d, b, c]],
    [{kind: 'replace', first: b.id, last: b.id}, [d], [a, d, c]],
    [{kind: 'replace', first: b.id, last: c.id}, [d], [a, d]],
    [{kind: 'remove', first: a.id, last: b.id}, [], [c]],
    [{kind: 'move', step: a.id, anchor: c.id, position: 'after'}, [], [b, c, a]],
  ];
  for (const [operation, steps, expected] of cases) {
    expect(value(applyTestSequence([a, b, c], operation, steps))).toEqual(expected);
  }
  expect(value(applyTestSequence([], {kind: 'append'}, [a]))).toEqual([a]);
  diagnostic(applyTestSequence([a, b], {kind: 'replace', first: b.id, last: a.id}, [c]), 'invalid-operation');
  diagnostic(applyTestSequence([a, b], {kind: 'before', anchor: c.id}, [d]), 'anchor-missing');
  diagnostic(applyTestSequence([a, b], {kind: 'append'}, [a]), 'identity-conflict');
});

it('commits test and staged library changes together without creating a reusable workflow', () => {
  const {library, project, page, element} = fixture();
  const before = structuredClone(library);
  const test = newArtifactId(), dataset = newArtifactId(), pageId = newArtifactId();
  const firstElement = newArtifactId(), secondElement = newArtifactId(), firstStep = newArtifactId();
  const observation = {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}} as const;
  const review = draftFor(library, project.id, {kind: 'new', test, name: 'Recorded test', dataset, datasetMode: 'new'}, {
    steps: [
      {kind: 'action', id: firstStep, action: {action: 'click', page: pageId, element: firstElement}},
      {kind: 'action', id: newArtifactId(), action: {action: 'click', page: page.id, element: secondElement}},
      {kind: 'assertion', id: newArtifactId(), assertion: {kind: 'visible', page: page.id, element: element.id}},
    ],
    discoveries: [
      {kind: 'element', page: pageId, element: firstElement, observation},
      {kind: 'page', page: pageId, route: 'https://fixture.test/next?private=drop'},
      {kind: 'element', page: page.id, element: secondElement, observation},
    ],
    targets: [{step: firstStep, kind: 'assigned', target: {page: pageId, element: firstElement}, observation}],
  });
  const ready = value(reviewTestDraft(library, review));
  expect(required(value(recoverTestDraft(library, value(serializeTestDraft(ready)))).draft.targets[0]).observation).toEqual(observation);
  const prepared = value(prepareTestCommit(library, ready));
  expect(value(prepareTestCommit(library, ready))).toEqual(prepared);
  expect(library).toEqual(before);
  expect(prepared.project.tests[0]).toEqual(project.tests[0]);
  expect(prepared.project.workflows).toEqual(project.workflows);
  expect(required(prepared.project.pages[1]).model.url).toBe('https://fixture.test/next');
  expect(affectedTests(prepared.project, pageId, firstElement).map(item => item.id)).toEqual([test]);
  const restored = required(readLibrary({...library, projects: [prepared.project]}).projects[0]);
  const files = generateProject(restored, {name: 'recorded', tests: [test]});
  expect(Object.entries(files).some(([path, source]) => path.startsWith('pom_pages/') && source.includes('button:nth-child(1)'))).toBe(true);
  expect(files['pom_workflows/recorded_test.py']).not.toContain('button:nth-child(1)');
  expect(files['tests/test_recorded_test.py']).toContain('to_be_visible');
  expect(projectManifest(required(files['test-manifest.json'])).project.tests.at(0)?.workflows).toEqual([]);
  expect(value(acknowledgeTestCommit(ready, prepared)).status).toBe('committed');
});

it('keeps stable assertion sources, identities and portable suite semantics', () => {
  const {library, project, test, existing, page, element} = fixture();
  const portable = resolveSuite(project, required(project.suites[0]));
  expect(readTestSuite(JSON.parse(JSON.stringify(portable)))).toEqual(portable);
  expect(readLibrary(JSON.parse(JSON.stringify(library)))).toEqual(library);
  const [workflowStep, assertion] = testSequence(test);
  if (workflowStep === undefined) throw Error('Missing workflowStep.');
  const review = draftFor(library, project.id, existing, {steps: [action()]});
  const prepared = value(prepareTestCommit(library, value(reviewTestDraft(library, review))));
  const after = required(prepared.project.tests[0]);
  expect(after.id).toBe(test.id);
  expect(after.dataset).toBe(test.dataset);
  expect(testWorkflowIds(after)).toEqual(testWorkflowIds(test));
  expect(after.sequence?.[0]).toEqual(workflowStep);
  expect(after.sequence?.[1]).toEqual(assertion);
  const resolved = resolveSuite(prepared.project, required(project.suites[0]));
  expect(required(resolved.cases[0]).variants).toEqual(required(portable.cases[0]).variants);
  expect(required(resolved.cases[0]).checks).toEqual([
    required(portable.cases[0]).checks![0], {...required(portable.cases[0]).checks![1], after: 1},
  ]);
  const updatedPage = required(prepared.project.pages[0]);
  expect(updatedPage.id).toBe(page.id);
  expect(required(updatedPage.model.elements[0]).id).toBe(element.id);
  const insert = draftFor(library, project.id, existing, {operation: {kind: 'before', anchor: workflowStep.id}, steps: [action()]});
  const inserted = value(prepareTestCommit(library, value(reviewTestDraft(library, insert))));
  expect(required(resolveSuite(inserted.project, required(project.suites[0])).cases[0]).checks).toEqual([
    {...required(portable.cases[0]).checks![0], step: 2}, ...required(portable.cases[0]).checks!.slice(1),
  ]);
});

it('reports stale, deleted and conflicting artifacts without editing the original draft', () => {
  const {library, project, test, existing, page, element} = fixture();
  const click: TestSequenceStep = {id: newArtifactId(), kind: 'action', action: {action: 'click', page: page.id, element: element.id}};
  const review = draftFor(library, project.id, existing, {steps: [click]});
  const ready = value(reviewTestDraft(library, review));
  const before = structuredClone(ready);
  const stale = {...library, revision: 4};
  diagnostic(prepareTestCommit(stale, ready), 'stale-revision');
  diagnostic(prepareTestCommit({...stale, projects: [{...project, tests: []}]}, ready), 'test-missing');
  diagnostic(reviewTestDraft({...library, projects: [{...project, pages: []}]}, review), 'invalid-reference');
  const rebased = value(rebaseTestDraft(stale, ready));
  expect(rebased).toMatchObject({baseRevision: 4, status: 'editing'});
  expect(ready).toEqual(before);
  const [anchor] = testSequence(test);
  if (anchor === undefined) throw Error('Missing anchor.');
  const positioned = {...ready, operation: {kind: 'after', anchor: newArtifactId()} as const};
  diagnostic(rebaseTestDraft(stale, positioned), 'anchor-missing');
  expect(value(rebaseTestDraft(stale, positioned, {kind: 'after', anchor: anchor.id})).baseRevision).toBe(4);
  const changes = [{kind: 'page', page: page.id, route: 'https://fixture.test/login'}] as const;
  diagnostic(reviewTestDraft(library, {...review, discoveries: [...changes]}), 'discovery-conflict');
  diagnostic(reviewTestDraft(library, {...review, discoveries: [{kind: 'element', page: newArtifactId(), element: newArtifactId(),
    observation: {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}}}]}), 'discovery-conflict');
});

it('repairs a locator in place and checks all dependent artifacts', () => {
  const {library, project, existing, page, element} = fixture();
  const review = draftFor(library, project.id, existing, {discoveries: [{kind: 'locator', page: page.id,
    element: element.id, observation: {action: 'fill', tag: 'input', locator: {strategy: 'css', selector: 'input:nth-child(2)'}}}]});
  const prepared = value(prepareTestCommit(library, value(reviewTestDraft(library, review))));
  expect(required(prepared.project.pages[0]).model.elements[0]).toMatchObject({id: element.id, name: element.name});
  expect(required(required(resolveSuite(prepared.project, required(project.suites[0])).cases[0]).workflow.steps[0]).locator)
    .toEqual({strategy: 'css', selector: 'input:nth-child(2)'});
});

it('round trips unfinished and stale drafts and strips captured values and transient fields', () => {
  const {library} = fixture();
  const input = structuredClone(unfinished);
  Object.assign(input, {cookie: 'private-cookie', browserHandle: 'private-handle'});
  Object.assign(required(input.targets[0]).observation, {value: 'private-password', route: 'https://fixture.test/login?token=private-token'});
  const draft = value(readTestDraft(input));
  const serialized = value(serializeTestDraft(draft));
  expect(serialized).not.toContain('private-');
  expect(value(recoverTestDraft(library, serialized))).toEqual({draft, diagnostics: []});
  const stale = value(recoverTestDraft({...library, revision: 4}, serialized));
  expect(stale.draft).toEqual(draft);
  expect(required(stale.diagnostics[0]).code).toBe('stale-revision');
  diagnostic(recoverTestDraft(library, '{'), 'invalid-draft');
  diagnostic(readTestDraft({...input, schemaVersion: 27}), 'unsupported-version');
  diagnostic(readTestDraft({...input, project: null}), 'invalid-draft');
  diagnostic(reviewTestDraft(library, {...draft, status: 'review'}), 'unresolved-target');
  diagnostic(prepareTestCommit(library, draft), 'not-ready');
});

it('isolates edits, rejects invalid lifecycle transitions and discards without catalog changes', () => {
  const {library, project, existing} = fixture();
  const before = structuredClone(library);
  const one = value(createTestDraft(library, project.id, existing));
  const two = value(createTestDraft(library, project.id, existing));
  diagnostic(transitionTestDraft(one, 'review'), 'invalid-transition');
  const editing = value(transitionTestDraft(one, 'editing'));
  const steps = [action()];
  const edited = value(editTestDraft(editing, {steps}));
  required(steps[0]).id = newArtifactId();
  expect(required(edited.steps[0]).id).not.toBe(required(steps[0]).id);
  expect(two.steps).toEqual([]);
  const discarded = value(transitionTestDraft(edited, 'discarded'));
  diagnostic(editTestDraft(discarded, {steps: []}), 'invalid-transition');
  diagnostic(rebaseTestDraft(library, discarded), 'invalid-transition');
  expect(library).toEqual(before);
});

it('rejects unconfirmed targets, incomplete assertions and missing dataset parameter bindings', () => {
  const {library, project, page, element, existing} = fixture();
  const step = {id: newArtifactId(), kind: 'action', action: {action: 'fill', page: page.id,
    element: element.id, parameter: 'new_parameter'}} as const;
  const review = draftFor(library, project.id, existing, {steps: [step]});
  diagnostic(reviewTestDraft(library, review), 'invalid-reference');
  const target = {page: page.id, element: element.id};
  diagnostic(reviewTestDraft(library, {...review, targets: [{kind: 'proposed', step: step.id, target}]}), 'unresolved-target');
  diagnostic(readTestDraft({...review, steps: [{kind: 'assertion', id: step.id,
    assertion: {kind: 'text', ...target}}]}), 'invalid-draft');
  diagnostic(reviewTestDraft(library, {...review, steps: [{kind: 'assertion', id: step.id,
    assertion: {kind: 'text', ...target, parameter: 'missing'}}]}), 'invalid-test');
  const empty = newProject('Empty');
  const initial = draftFor({...emptyLibrary, projects: [empty]}, empty.id,
    {kind: 'new', test: newArtifactId(), name: 'Empty', dataset: newArtifactId(), datasetMode: 'new'}, {});
  diagnostic(reviewTestDraft({...emptyLibrary, projects: [empty]}, initial), 'invalid-test');
});

it('uses an explicitly selected compatible dataset without changing a shared dataset or sibling test', () => {
  const {library, project, test, page, element, existing} = fixture();
  const sibling = {...test, id: newArtifactId(), definition: {...test.definition, name: 'sibling'}};
  const shared = required(project.datasets[0]);
  const column = newArtifactId();
  const email = newArtifactId();
  const extended = {...shared, id: newArtifactId(), columns: [{id: column, name: 'other_email'}, {id: email, name: 'email'}],
    variants: shared.variants.map(variant => ({...variant, id: newArtifactId(),
      variables: {[column]: 'POM_OTHER_EMAIL', [email]: 'POM_EMAIL'}}))};
  project.tests.push(sibling);
  project.datasets.push(extended);
  const review = draftFor(library, project.id, {...existing, dataset: extended.id}, {inputColumns: {email, other_email: column}, steps: [{
    id: newArtifactId(), kind: 'action', action: {action: 'fill', page: page.id, element: element.id, parameter: 'other_email'},
  }]});
  const ready = value(reviewTestDraft(library, review));
  const after = value(prepareTestCommit(library, ready)).project;
  expect(required(after.tests[0]).dataset).toBe(extended.id);
  expect(after.tests[1]).toEqual(sibling);
  expect(after.datasets).toEqual(project.datasets);
});

it('preserves column bindings and variant values through rename, reorder and draft recovery', () => {
  const {library, project, test, existing} = fixture();
  const [dataset] = project.datasets;
  if (dataset === undefined) throw Error('Missing dataset.');
  const email = required(dataset.columns[0]);
  const unused = {id: newArtifactId(), name: 'Unused'};
  dataset.columns.unshift(unused);
  const columns = [{...email, name: 'Login address'}, unused];
  const variants = [...dataset.variants].reverse().map((variant, index) => ({...variant, name: 'Login ' + index}));
  const review = draftFor(library, project.id, existing, {columns, variants});
  const ready = value(reviewTestDraft(library, review));
  const restored = value(readTestDraft(JSON.parse(value(serializeTestDraft(ready)))));
  const after = value(prepareTestCommit(library, restored)).project;
  expect(after.datasets[0]).toEqual({...dataset, columns, variants});
  expect(required(after.tests[0]).inputColumns).toEqual(test.inputColumns);
  expect(required(resolveSuite(after, {name: 'Login', tests: [test.id]}).cases[0]).variants).toEqual([
    {id: 'login_0', variables: {email: 'POM_ALT_EMAIL'}},
    {id: 'login_1', variables: {email: 'POM_EMAIL'}},
  ]);
  expect(reviewTestDraft(library, {...review, columns: [unused]})).toMatchObject({
    ok: false, diagnostics: [{code: 'invalid-reference', artifact: test.id, path: 'inputColumns.email'}],
  });
  expect(value(reviewTestDraft(library, {...review, columns: [required(columns[0])]})).status).toBe('ready');
});
