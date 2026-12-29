// Cross-document comparison plans. The feature is hidden until the contract describes download checks
// (redesign plan, section 0), but the plan reader is kept and checked so it can return.
import {expect, it} from 'vitest';
import {readCrossDocumentPlan} from '../src/core/cross-document';
import plan from './cross-document/plan.json';

const workflow = {steps: [
  {action: 'click', approved: true},
  {action: 'download', approved: true},
  {action: 'download', approved: true},
]};

it('reads a plan bound to the final reviewed download steps', () => {
  const read = readCrossDocumentPlan(plan, workflow);
  expect(read.artifacts.map(artifact => artifact.step)).toEqual([2, 3]);
  expect(readCrossDocumentPlan(JSON.parse(JSON.stringify(read)), workflow)).toEqual(read);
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
  expect(() => readCrossDocumentPlan(plan, {
    steps: workflow.steps.map((step, index) => index === 2 ? {...step, approved: false} : step)})).toThrow(/reviewed/);
});
