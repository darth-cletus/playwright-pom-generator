import {expect, it} from 'vitest';
import {generationProfiles} from '../src/core/generation-profile';
import type {ElementModel, PageModel} from '../src/core/model';
import {affectedTests, bindRecording, emptyLibrary, generateProject, newArtifactId, newProject, newProjectTest,
  pageDependents, pageMatchesUrl, readLibrary, readProject, resolveSuite, savePageSnapshot, updateSavedElement,
  type Project, type SavedWorkflow} from '../src/core/project';
import {pytestPackageZip} from '../src/core/python-package';
import {readCrossDocumentPlan} from '../src/core/cross-document';
import {defaultTestCase} from '../src/core/pytest';
import type {Workflow} from '../src/core/workflow';
import comparison from './cross-document/plan.json';

function element(name: string, selector: string, tag = 'button'): ElementModel {
  return {id: name, referenceId: 'live-' + name, name, label: name, tag, selected: true, choice: null,
    action: tag === 'input' ? 'fill' : 'click', candidates: [{id: 'css', locator: {strategy: 'css', selector},
      score: 90, basis: 'Fixture locator', warnings: [], explanations: [], validation: {method: 'dom-css', status: 'unique-target'}}]};
}
function page(url: string, elements: ElementModel[]): PageModel {
  return {url, className: 'ProductPage', elements, documentKey: 'live'};
}
function setup() {
  const project = newProject('Product Search Automation');
  const search = savePageSnapshot('SearchPage', page('https://example.test/search?private=secret', [
    element('search', 'input:nth-child(1)', 'input'), element('go', 'button:nth-child(2)'),
  ]));
  const results = savePageSnapshot('ResultsPage', page('https://example.test/results', [element('count', '#count')]));
  project.pages.push(search, results);
  const workflow: SavedWorkflow = {id: newArtifactId(), name: 'SearchForProduct', steps: [
    {action: 'fill', page: search.id, element: search.model.elements[0].id, parameter: 'search_term'},
    {action: 'click', page: search.id, element: search.model.elements[1].id},
    {action: 'assert', page: results.id, element: results.model.elements[0].id},
  ]};
  project.workflows.push(workflow);
  const {test, dataset} = newProjectTest(project, workflow.id, 'VerifyProductSearch');
  project.tests.push({...test, assertions: [{kind: 'text', page: results.id, element: results.model.elements[0].id, variable: 'POM_COUNT'}]});
  project.datasets.push(dataset);
  const suite = {id: newArtifactId(), name: 'SearchRegression', tests: [test.id]};
  project.suites.push(suite);
  return {project, search, results, workflow, suite, test};
}

it('round trips one authoritative project and isolates copied projects by catalog identity', () => {
  const {project, search} = setup();
  const copy = {...project, id: newArtifactId()};
  const first = readLibrary({...emptyLibrary, active: project.id, projects: [project, copy]});
  expect(readLibrary(JSON.parse(JSON.stringify(first)))).toEqual(first);
  expect(first.projects[0].id).not.toBe(first.projects[1].id);
  first.projects[1].pages[0].name = 'Separate';
  expect(first.projects[0].pages[0].name).toBe('SearchPage');
  expect(search.model.url).toBe('https://example.test/search');
  expect(search.model.documentKey).toBeUndefined();
  expect(search.model.elements[0].referenceId).toBeUndefined();
  expect(pageMatchesUrl(search, 'https://example.test/search?page=2')).toBe(true);
  expect(pageMatchesUrl(search, 'https://other.test/search')).toBe(false);
  expect(() => readLibrary({...first, projects: [project, project]})).toThrow(/distinct/);
  expect(() => readLibrary({...first, schemaVersion: 2})).toThrow(/version/);
});

it('resolves effective locators after repair and enumerates affected tests without changing identity', () => {
  const {project, search, suite, workflow, test} = setup();
  const normalized = readProject(project);
  expect(normalized.tests[0].definition.checks).toEqual([]);
  expect(pageDependents(project, search.id)).toEqual([workflow]);
  expect(affectedTests(project, search.id).map(item => item.id)).toEqual([test.id]);
  const old = search.model.elements[1];
  project.pages[0] = {...updateSavedElement(search, old.id, element('changed', '#updated')), name: 'Renamed'};
  expect(project.pages[0].model.elements[1].id).toBe(old.id);
  expect(project.pages[0].model.elements[1].name).toBe(old.name);
  const files = generateProject(project, suite);
  expect(files['pom_pages/verifyproductsearch.py']).toContain('#updated');
  expect(files['tests/test_verifyproductsearch.py']).toContain('to_have_text');
  expect(JSON.parse(files['test-manifest.json']).project.tests[0].id).toBe(test.id);
  project.pages.splice(0, 1);
  expect(() => resolveSuite(project, suite)).toThrow(/Missing page object/);
});

it('rejects recorded ambiguities and preserves the original value-blind recorder contract', () => {
  const {project, search} = setup();
  const recording: Workflow = {schemaVersion: 1, name: 'search_recording', steps: [
    {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(2)'}, approved: true},
  ]};
  const saved = bindRecording(project, recording, 'Search');
  expect(saved.steps).toEqual([{action: 'click', page: search.id, element: search.model.elements[1].id}]);
  project.pages.push({...search, id: newArtifactId()});
  expect(() => bindRecording(project, recording, 'Search')).toThrow(/2 saved matches/);
});

it('generates all applicable fixture modes and rejects non-environment datasets and foreign references', () => {
  const {project, suite} = setup();
  for (const [mode, profile] of [['standalone', generationProfiles[0]], ['standalone', generationProfiles[2]],
    ['existing', generationProfiles[0]]] as const) {
    const files = generateProject({...project, mode, profile}, suite);
    expect(files['pom_pages/verifyproductsearch.py']).toBeTruthy();
    expect(pytestPackageZip(files).size).toBeGreaterThan(100);
  }
  const wrong: Project = {...project, datasets: [{...project.datasets[0], variants: [{id: 'default', variables: {
    search_term: 'literal password',
  }}]}]};
  expect(() => readProject(wrong)).toThrow(/environment references/);
  expect(() => resolveSuite({...project, datasets: []}, suite)).toThrow(/Missing dataset/);
});

it('packages the existing cross-document runtime through project generation', () => {
  const project = newProject('Documents');
  const saved = savePageSnapshot('Downloads', page('https://example.test', [
    element('prepare', 'button:nth-child(1)'), element('pdf', 'a:nth-child(2)', 'a'), element('xlsx', 'a:nth-child(3)', 'a'),
  ]));
  project.pages.push(saved);
  const recording: Workflow = {schemaVersion: 1, name: 'compare', steps: [
    {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}, approved: true},
    {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(2)'}, approved: true},
    {action: 'download', tag: 'a', locator: {strategy: 'css', selector: 'a:nth-child(3)'}, approved: true},
  ]};
  const workflow = bindRecording(project, recording, 'Compare');
  project.workflows.push(workflow);
  const {workflow: _source, variants, ...definition} = defaultTestCase(recording, false, readCrossDocumentPlan(comparison, recording));
  const dataset = {id: newArtifactId(), name: 'Documents', variants};
  project.datasets.push(dataset);
  const test = {id: newArtifactId(), workflow: workflow.id, dataset: dataset.id, definition};
  project.tests.push(test);
  const files = generateProject(readProject(project), {name: 'Documents', tests: [test.id]});
  expect(files['pom_support/cross_document.py']).toBeTruthy();
  expect(pytestPackageZip(files).size).toBeGreaterThan(100);
  expect(() => pytestPackageZip({'document-plans/../outside.json': '{}'})).toThrow(/Invalid package path/);
});

it('measures catalog import, page save, project switching and selected generation on a representative library', () => {
  const {project, suite} = setup();
  const pages = Array.from({length: 18}, (_, index) => savePageSnapshot('Product ' + index,
    page('https://example.test/products/' + index,
      Array.from({length: 5}, (_, control) => element('control_' + control, '#control_' + control)))));
  project.pages.push(...pages);
  const other = newProject('Second project');
  const catalog = {...emptyLibrary, projects: [project, other], active: project.id};
  const timings: Record<string, number> = {};
  function measure<T>(operation: string, action: () => T): T {
    const start = performance.now();
    const result = action();
    timings[operation] = Number((performance.now() - start).toFixed(2));
    return result;
  }
  const restored = measure('import and open', () => readLibrary(JSON.parse(JSON.stringify(catalog))));
  expect(restored.projects[0].pages).toHaveLength(20);
  measure('page save', () => readLibrary({...restored, projects: [
    {...project, pages: [...project.pages, savePageSnapshot('New page', page('https://example.test/new', [element('new', '#new')]))]}, other,
  ]}));
  expect(measure('switch', () => readLibrary({...restored, active: other.id})).active).toBe(other.id);
  expect(measure('resolve and generate', () => generateProject(project, suite))['test-manifest.json']).toBeTruthy();
  console.info('Project library timings in ms', JSON.stringify(timings));
});
