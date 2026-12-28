import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {defaultTestCase, generatePytest, readTestSuite, type TestSuite} from '../src/core/pytest';
import {readCrossDocumentPlan} from '../src/core/cross-document';
import {artifactUsage, comparisonArtifacts, copyRuntimeArtifacts, duplicateRuntimeArtifact, resolveRuntimeOperations,
  newArtifactId, readRuntimeArtifacts, resolveDocumentProducers} from '../src/core/project';
import {generationProfiles} from '../src/core/generation-profile';
import type {Workflow} from '../src/core/workflow';
import plan from './cross-document/plan.json';
import orderedRuntimePlan from './cross-document/ordered-runtime-plan.json';
import {portableTestCase, readOrderedSuite} from '../src/core/ordered-execution';

it('validates the runtime fixture while enforcing standalone representability', () => {
  const [test] = readOrderedSuite(orderedRuntimePlan).cases;
  if (test === undefined) throw Error('Missing test.');
  expect(test.operations.map(item => item.kind)).toEqual([
    'action', 'download', 'validate', 'action', 'download', 'validate', 'compare', 'validate', 'action', 'action', 'assertion',
  ]);
  expect(() => portableTestCase(test)).toThrow(/unsupported-execution/);
  const incomplete = structuredClone(orderedRuntimePlan);
  const check = required(required(incomplete.cases[0]).operations[5]);
  check.values = check.values?.filter(value => value.name !== 'POM_XLSX_KEY');
  expect(() => readOrderedSuite(incomplete)).toThrow(/invalid-plan.*consumer:/);
});

it('rejects ambiguous parameter identities and forward runtime references', () => {
  const duplicate = structuredClone(orderedRuntimePlan);
  const {slots} = required(duplicate.cases[0]);
  slots.push({...required(slots[0]), slot: 'alias'});
  expect(() => readOrderedSuite(duplicate)).toThrow(/invalid-plan.*slots/);
  const forward = structuredClone(orderedRuntimePlan);
  const {operations} = required(forward.cases[0]);
  required(operations[0]).value = operations.at(-1)!.value;
  expect(() => readOrderedSuite(forward)).toThrow(/invalid-plan.*action:/);
});

const workflow: Workflow = {schemaVersion: 1, name: 'compare_plans', steps: [
  {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}, approved: true},
  {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(2)'}, approved: true},
  {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(3)'}, approved: true},
]};

it('validates draft comparison bindings without requiring a portable download position', () => {
  const occurrence = (step: number) => `00000000-0000-4000-8000-00000000000${step}/0`;
  const authored = comparisonArtifacts(readCrossDocumentPlan(plan, workflow), occurrence);
  expect(readRuntimeArtifacts(authored)).toEqual(authored);
  expect(authored.artifacts.map(item => item.source)).toEqual([occurrence(2), occurrence(3)]);
  expect(required(authored.consumers[0]).after).toBe(occurrence(3));
  expect(() => readRuntimeArtifacts(plan)).toThrow();

});

it('resolves distinct download occurrences and reports invalid producer ownership', () => {
  const first = '00000000-0000-4000-8000-000000000001/0';
  const second = '00000000-0000-4000-8000-000000000002/0';
  const action = {action: 'download' as const, page: 'page', element: 'same-link'};
  const expanded = [{id: second, action}, {id: first, action}];
  const artifacts = [{id: 'one', source: first}, {id: 'two', source: second}];
  expect(resolveDocumentProducers(expanded, artifacts).positions).toEqual(new Map([[first, 2], [second, 1]]));
  expect(resolveDocumentProducers(expanded.slice(0, 1), artifacts)).toMatchObject({issue: 'missing-producer', artifact: artifacts[0]});
  expect(resolveDocumentProducers([{id: first, action: {action: 'navigation'}}], artifacts))
    .toMatchObject({issue: 'invalid-producer', artifact: artifacts[0]});
  expect(resolveDocumentProducers(expanded, [required(artifacts[0]), {...required(artifacts[1]), source: first}]))
    .toMatchObject({issue: 'duplicate-producer'});
});

it('preserves canonical artifact references and separates placement errors from renderer readiness', () => {
  const action = {action: 'download' as const, page: 'page', element: 'same-link'};
  const occurrences = Array.from({length: 4}, () => newArtifactId() + '/0');
  const [opening, first, second, intervening] = occurrences;
  if (!opening || !first || !second || !intervening) throw Error('Missing occurrence.');
  if (first === undefined || second === undefined) throw Error('Missing first, second.');
  const navigation = {action: 'navigation' as const};
  const expanded = [{id: opening, action: navigation}, {id: first, action}, {id: second, action}];
  const runtime = comparisonArtifacts(readCrossDocumentPlan(plan, workflow), step => required(occurrences[step - 1]));
  const [consumer] = runtime.consumers;
  if (consumer === undefined) throw Error('Missing consumer.');
  const [pdf] = runtime.artifacts;
  if (pdf === undefined) throw Error('Missing pdf.');
  const renamed = {...runtime, artifacts: [{...pdf, name: 'Renamed'}, required(runtime.artifacts[1])]};
  expect(artifactUsage({id: newArtifactId(), runtime}, pdf.id, renamed)[0]).toMatchObject({consumer: consumer.id, after: second});
  expect(resolveRuntimeOperations(expanded, renamed).boundaries?.get(first)?.[0])
    .toMatchObject({kind: 'download', occurrence: first, artifact: {name: 'Renamed', id: pdf.id}});
  const copy = copyRuntimeArtifacts(runtime);
  expect(required(copy.artifacts[0]).id).not.toBe(pdf.id);
  expect(required(copy.consumers[0]).id).not.toBe(consumer.id);
  expect(resolveRuntimeOperations(expanded, copy).boundaries?.get(second)?.slice(1).map(op => op.id))
    .toEqual(copy.consumers.map(item => 'consumer:' + item.id));
  expect(duplicateRuntimeArtifact(pdf, intervening)).toMatchObject({source: intervening, name: pdf.name});
  const missing = {...runtime, artifacts: runtime.artifacts.slice(1)};
  expect(readRuntimeArtifacts(missing)).toEqual(missing);
  expect(resolveRuntimeOperations(expanded, missing).issue).toMatchObject({consumer: consumer.id, artifact: pdf.id, path: 'consumer.artifact'});
  expect(resolveRuntimeOperations(expanded, {...runtime, consumers: [{...consumer, after: first}]}).issue)
    .toMatchObject({consumer: consumer.id, path: 'consumer.before-producer'});
  expect(resolveRuntimeOperations(expanded, {...runtime, consumers: [{...consumer, after: intervening}]}).issue)
    .toMatchObject({consumer: consumer.id, path: 'consumer.after'});
  expect(resolveRuntimeOperations([...expanded.slice(0, 2), {id: intervening, action: navigation}, required(expanded[2])], runtime).boundaries?.get(second)?.[1])
    .toMatchObject({kind: 'compare', consumer: {id: consumer.id, after: second}});
  expect(() => readRuntimeArtifacts({...runtime, consumers: [consumer, consumer]})).toThrow(/distinct/);
});

it('round trips cross-document suites through the existing schema and package pipeline', () => {
  const crossDocument = readCrossDocumentPlan(plan, workflow);
  const suite: TestSuite = {schemaVersion: 1, name: 'plans', baseUrlVariable: 'POM_BASE_URL',
    mode: 'standalone', fixture: 'workflow_page', cases: [defaultTestCase(workflow, false, crossDocument)]};
  const normalized = readTestSuite(suite);
  expect(readTestSuite(JSON.parse(JSON.stringify(normalized)))).toEqual(normalized);
  const files = generatePytest(normalized, generationProfiles[0]);
  expect(JSON.parse(required(files['document-plans/compare_plans.json']))).toEqual(crossDocument);
  expect(files['requirements.txt']).toContain('pypdf==');
  expect(files['requirements.txt']).toContain('openpyxl==');
  expect(required(files['tests/test_compare_plans.py']).match(/_invocation\.acquire\(/g)).toHaveLength(2);
  expect(files['pom_pages/compare_plans.py']).not.toContain('a:nth-child');
});

it('rejects unresolved references, invalid types, operators, tolerances and unreviewed downloads', () => {
  expect(() => readCrossDocumentPlan({...plan, schemaVersion: 2}, workflow)).toThrow(/version/);
  const assertion = plan.assertions[0];
  for (const bad of [
    {...assertion, left: {artifact: 'deleted', extraction: 'plans'}},
    {...assertion, right: {artifact: 'workbook', extraction: 'deleted'}},
    {...assertion, fields: [{left: 'plan', right: 'cost', operator: 'equals'}]},
    {...assertion, fields: [{left: 'premium', right: 'cost', operator: 'run'}]},
    {...assertion, fields: [{left: 'premium', right: 'cost', operator: 'equals', tolerance: '-1'}]},
  ]) expect(() => readCrossDocumentPlan({...plan, assertions: [bad]}, workflow)).toThrow();
  expect(() => readCrossDocumentPlan(plan, {...workflow,
    steps: workflow.steps.map((step, index) => index === 2 ? {...step, approved: false} : step)})).toThrow(/reviewed/);
});
