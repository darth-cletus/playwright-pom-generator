import {expect, it} from 'vitest';
import {defaultTestCase, generatePytest, readTestSuite, type TestSuite} from '../src/core/pytest';
import {readCrossDocumentPlan} from '../src/core/cross-document';
import {generationProfiles} from '../src/core/generation-profile';
import type {Workflow} from '../src/core/workflow';
import plan from './cross-document/plan.json';

const workflow: Workflow = {schemaVersion: 1, name: 'compare_plans', steps: [
  {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}, approved: true},
  {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(2)'}, approved: true},
  {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(3)'}, approved: true},
]};

it('round trips cross-document suites through the existing schema and package pipeline', () => {
  const crossDocument = readCrossDocumentPlan(plan, workflow);
  const suite: TestSuite = {schemaVersion: 1, name: 'plans', baseUrlVariable: 'POM_BASE_URL',
    mode: 'standalone', fixture: 'workflow_page', cases: [defaultTestCase(workflow, false, crossDocument)]};
  const normalized = readTestSuite(suite);
  expect(readTestSuite(JSON.parse(JSON.stringify(normalized)))).toEqual(normalized);
  const files = generatePytest(normalized, generationProfiles[0]);
  expect(JSON.parse(files['document-plans/compare_plans.json'])).toEqual(crossDocument);
  expect(files['requirements.txt']).toContain('pypdf==');
  expect(files['requirements.txt']).toContain('openpyxl==');
  expect(files['tests/test_compare_plans.py'].match(/expect_download/g)).toHaveLength(2);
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
