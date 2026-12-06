import {expect, it} from 'vitest';
import {
  affectedTests, emptyLibrary, generateProject, newArtifactId, newProject, readLibrary, resolveSuite,
  testSequence, testWorkflowIds, type ProjectLibrary, type TestSequenceStep,
} from '../src/core/project';
import {readTestSuite} from '../src/core/pytest';
import {
  acknowledgeTestCommit, applyTestSequence, createTestDraft, editTestDraft, prepareTestCommit, readTestDraft,
  rebaseTestDraft, recoverTestDraft, reviewTestDraft, serializeTestDraft, testBindingImpact, transitionTestDraft,
  type DraftResult, type DraftTarget, type SequenceOperation,
} from '../src/core/test-draft';
import legacy from './test-drafts/legacy-library.json';
import unfinished from './test-drafts/unfinished.json';

function value<T>(result: DraftResult<T>): T {
  if (!result.ok) throw Error(JSON.stringify(result.diagnostics));
  return result.value;
}

function fixture() {
  const library = readLibrary(legacy);
  const project = library.projects[0];
  const [page] = project.pages;
  const [test] = project.tests;
  const [element] = page.model.elements;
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
  const workflow = project.workflows[0];
  workflow.steps = [{action: 'fill', page: page.id, element: element.id}, {action: 'download', page: page.id, element: element.id}];
  project.datasets[0].variants = [{id: 'default', variables: {value_1: 'POM_EMAIL'}}];
  test.definition = {...test.definition, checks: [], download: {maxBytes: 100}};
  const [workflowEntry] = testSequence(test);
  const next = [action(), ...testSequence(test)];
  expect(testBindingImpact(project, test, next)).toContainEqual({kind: 'parameter', position: 1, label: 'value_1'});
  const before = draftFor(library, project.id, existing, {operation: {kind: 'before', anchor: workflowEntry.id}, steps: [next[0]]});
  diagnostic(reviewTestDraft(library, before), 'indexed-binding');
  const after = draftFor(library, project.id, existing, {operation: {kind: 'after', anchor: workflowEntry.id}, steps: [action()]});
  diagnostic(reviewTestDraft(library, after), 'indexed-binding');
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
  const [a, b, c, d] = Array.from({length: 4}, action);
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
  expect(value(recoverTestDraft(library, value(serializeTestDraft(ready)))).draft.targets[0].observation).toEqual(observation);
  const prepared = value(prepareTestCommit(library, ready));
  expect(value(prepareTestCommit(library, ready))).toEqual(prepared);
  expect(library).toEqual(before);
  expect(prepared.project.tests[0]).toEqual(project.tests[0]);
  expect(prepared.project.workflows).toEqual(project.workflows);
  expect(prepared.project.pages[1].model.url).toBe('https://fixture.test/next');
  expect(affectedTests(prepared.project, pageId, firstElement).map(item => item.id)).toEqual([test]);
  const restored = readLibrary({...library, projects: [prepared.project]}).projects[0];
  const files = generateProject(restored, {name: 'recorded', tests: [test]});
  expect(files['pom_pages/recorded_test.py']).toContain('button:nth-child(1)');
  expect(files['tests/test_recorded_test.py']).toContain('to_be_visible');
  expect(JSON.parse(files['test-manifest.json']).project.tests[0].workflows).toEqual([]);
  expect(value(acknowledgeTestCommit(ready, prepared)).status).toBe('committed');
});

it('keeps legacy variants, indexed assertions, identities and portable suite semantics', () => {
  const {library, project, test, existing, page, element} = fixture();
  const portable = resolveSuite(project, project.suites[0]);
  expect(readTestSuite(JSON.parse(JSON.stringify(portable)))).toEqual(portable);
  expect(readLibrary(JSON.parse(JSON.stringify(library)))).toEqual(library);
  const [workflowStep, assertion] = testSequence(test);
  const review = draftFor(library, project.id, existing, {steps: [action()]});
  const prepared = value(prepareTestCommit(library, value(reviewTestDraft(library, review))));
  const after = prepared.project.tests[0];
  expect(after.id).toBe(test.id);
  expect(after.dataset).toBe(test.dataset);
  expect(testWorkflowIds(after)).toEqual([test.workflow]);
  expect(after.sequence?.[0]).toEqual(workflowStep);
  expect(after.sequence?.at(-1)).toEqual(assertion);
  const resolved = resolveSuite(prepared.project, project.suites[0]);
  expect(resolved.cases[0].variants).toEqual(portable.cases[0].variants);
  expect(resolved.cases[0].checks).toEqual(portable.cases[0].checks);
  const updatedPage = prepared.project.pages[0];
  expect(updatedPage.id).toBe(page.id);
  expect(updatedPage.model.elements[0].id).toBe(element.id);
  const insert = draftFor(library, project.id, existing, {operation: {kind: 'before', anchor: workflowStep.id}, steps: [action()]});
  diagnostic(reviewTestDraft(library, insert), 'indexed-binding');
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
  const positioned = {...ready, operation: {kind: 'after', anchor: anchor.id} as const};
  diagnostic(rebaseTestDraft(stale, positioned), 'stale-revision');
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
  expect(prepared.project.pages[0].model.elements[0]).toMatchObject({id: element.id, name: element.name});
  expect(resolveSuite(prepared.project, project.suites[0]).cases[0].workflow.steps[0].locator)
    .toEqual({strategy: 'css', selector: 'input:nth-child(2)'});
});

it('round trips unfinished and stale drafts and strips captured values and transient fields', () => {
  const {library} = fixture();
  const input = structuredClone(unfinished);
  Object.assign(input, {cookie: 'private-cookie', browserHandle: 'private-handle'});
  Object.assign(input.targets[0].observation, {value: 'private-password', route: 'https://fixture.test/login?token=private-token'});
  const draft = value(readTestDraft(input));
  const serialized = value(serializeTestDraft(draft));
  expect(serialized).not.toContain('private-');
  expect(value(recoverTestDraft(library, serialized))).toEqual({draft, diagnostics: []});
  const stale = value(recoverTestDraft({...library, revision: 4}, serialized));
  expect(stale.draft).toEqual(draft);
  expect(stale.diagnostics[0].code).toBe('stale-revision');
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
  steps[0].id = newArtifactId();
  expect(edited.steps[0].id).not.toBe(steps[0].id);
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
  diagnostic(reviewTestDraft(library, review), 'invalid-test');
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
  const shared = project.datasets[0];
  const extended = {...shared, id: newArtifactId(), variants: shared.variants.map(variant =>
    ({...variant, variables: {...variant.variables, other_email: 'POM_OTHER_EMAIL'}}))};
  project.tests.push(sibling);
  project.datasets.push(extended);
  const review = draftFor(library, project.id, {...existing, dataset: extended.id}, {steps: [{
    id: newArtifactId(), kind: 'action', action: {action: 'fill', page: page.id, element: element.id, parameter: 'other_email'},
  }]});
  const ready = value(reviewTestDraft(library, review));
  const after = value(prepareTestCommit(library, ready)).project;
  expect(after.tests[0].dataset).toBe(extended.id);
  expect(after.tests[1]).toEqual(sibling);
  expect(after.datasets).toEqual(project.datasets);
});
