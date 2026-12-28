import {required} from '../../src/core/required';
import {readFile} from 'node:fs/promises';
import type {ElementModel} from '../../src/core/model';
import {newArtifactId as id, newProject, savePageSnapshot, readRuntimeArtifacts} from '../../src/core/project';

export function control(name: string, selector: string): ElementModel {
  return {id: name, name, label: name, tag: name === 'field' ? 'input' : 'button', selected: true, choice: null,
    action: name === 'field' ? 'fill' : 'click', candidates: [{id: 'candidate', locator: {strategy: 'css', selector},
      score: 90, basis: 'Synthetic fixture', warnings: [], explanations: [], validation: {method: 'dom-css', status: 'unique-target'}}]};
}

export async function orderedFixture() {
  const project = newProject('Ordered exports');
  const page = savePageSnapshot('Reports', {url: 'https://example.test/', className: 'ReportPage',
    elements: ['step', 'shared', 'progress', 'finish', 'pdf', 'xlsx', 'opener', 'closer'].map(name => control(name, '#' + name))});
  project.pages.push(page);
  const target = (i: number) => ({page: page.id, element: required(page.model.elements[i]).id});
  const workflow = {id: id(), name: 'get_report', steps: [
    {id: id(), action: 'click' as const, ...target(0)}, {id: id(), action: 'download' as const, ...target(1)},
  ]};
  project.workflows.push(workflow);
  const first = id(), second = id(), dataset = id(), column = id(), parameter = id();
  const plan: unknown = JSON.parse(await readFile('tests/cross-document/ordered-runtime-plan.json', 'utf8'));
  const raw = (plan as {cases: [{operations: {artifact?: unknown; consumer?: unknown}[]}]}).cases[0].operations;
  const runtime = readRuntimeArtifacts({artifacts: [required(raw[1]).artifact, required(raw[4]).artifact],
    consumers: [required(raw[2]).consumer, required(raw[5]).consumer, required(raw[6]).consumer, required(raw[7]).consumer]});
  for (const [index, artifact] of runtime.artifacts.entries()) {
    const source = (index ? second : first) + '/' + required(workflow.steps[1]).id;
    for (const consumer of runtime.consumers) if (consumer.after === artifact.source) consumer.after = source;
    artifact.source = source;
  }
  // Revalidate the first acquisition after the second one.
  runtime.consumers[3] = {...required(runtime.consumers[0]), id: id(), after: required(runtime.artifacts[1]).source};
  project.datasets.push({id: dataset, name: 'Inputs', columns: [{id: column, name: 'Progress'}], variants: [
    {id: id(), name: 'primary', variables: {[column]: 'POM_PROGRESS'}},
    {id: id(), name: 'alternate', variables: {[column]: 'POM_ALT_PROGRESS'},
      pdfVariables: {POM_PDF_KEY: 'POM_ALT_PDF_KEY'}, xlsxVariables: {POM_XLSX_KEY: 'POM_ALT_XLSX_KEY'}},
  ]});
  project.tests.push({id: id(), definition: {name: 'ordered', markers: []}, runtime, dataset,
    parameters: [{id: parameter, name: 'progress', column, type: 'integer'}],
    sequence: [{id: first, kind: 'workflow', workflow: workflow.id}, {id: second, kind: 'workflow', workflow: workflow.id},
      {id: id(), kind: 'action', action: {action: 'fill', ...target(2), parameter}},
      {id: id(), kind: 'action', action: {action: 'click', ...target(3)}},
      {id: id(), kind: 'assertion', assertion: {kind: 'title', parameter}}]});
  return {project, target};
}
