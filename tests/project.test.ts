import {projectManifest} from './fixtures-types';
import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {generationProfiles} from '../src/core/generation-profile';
import type {ElementModel, PageModel} from '../src/core/model';
import {affectedTests, bindRecording, comparisonArtifacts, copyProjectTest, datasetDefaults, downloadArtifacts, emptyLibrary, generateProject, newArtifactId, newProject, newProjectTest,
  pageDependents, pageMatchesUrl, readLibrary, readProject, resolveSuite, savePageSnapshot, updateSavedElement,
  type Project, type SavedWorkflow} from '../src/core/project';
import {pytestPackageZip} from '../src/core/python-package';
import {readCrossDocumentConfiguration, readCrossDocumentPlan} from '../src/core/cross-document';
import {readOrderedSuite, serializeOrderedSuite} from '../src/core/ordered-execution';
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
    {id: newArtifactId(), action: 'fill', page: search.id, element: required(search.model.elements[0]).id, parameter: 'search_term'},
    {id: newArtifactId(), action: 'click', page: search.id, element: required(search.model.elements[1]).id},
    {id: newArtifactId(), action: 'assert', page: results.id, element: required(results.model.elements[0]).id},
  ]};
  project.workflows.push(workflow);
  const {test, dataset} = newProjectTest(project, workflow.id, 'VerifyProductSearch');
  project.tests.push({...test, sequence: [...test.sequence, {id: newArtifactId(), kind: 'assertion',
    assertion: {kind: 'text', page: results.id, element: required(results.model.elements[0]).id, variable: 'POM_COUNT'}}]});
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
  expect(required(first.projects[0]).id).not.toBe(required(first.projects[1]).id);
  required(required(first.projects[1]).pages[0]).name = 'Separate';
  expect(required(required(first.projects[0]).pages[0]).name).toBe('SearchPage');
  expect(search.model.url).toBe('https://example.test/search');
  expect(search.model.documentKey).toBeUndefined();
  expect(required(search.model.elements[0]).referenceId).toBeUndefined();
  expect(pageMatchesUrl(search, 'https://example.test/search?page=2')).toBe(true);
  expect(pageMatchesUrl(search, 'https://other.test/search')).toBe(false);
  expect(() => readLibrary({...first, projects: [project, project]})).toThrow(/distinct/);
});

it('rejects both historical catalog versions without silently migrating the project', () => {
  const {project} = setup();
  for (const schemaVersion of [1, 2]) {
    const input = {...emptyLibrary, schemaVersion, active: project.id, projects: [project]};
    const original = structuredClone(input);
    expect(() => readLibrary(input)).toThrow(/version/);
    expect(input).toEqual(original);
  }
});

it('lowers workflow-free interleaving, preserves typed bindings and isolates copies', () => {
  const {project, search, suite} = setup();
  const test = required(project.tests[0]);
  const dataset = required(project.datasets[0]);
  const column = required(dataset.columns[0]);
  const parameter = newArtifactId();
  const action = (kind: 'fill' | 'click' | 'download') => ({id: newArtifactId(), kind: 'action' as const, action: {
    action: kind, page: search.id, element: required(search.model.elements[kind === 'fill' ? 0 : 1]).id,
    ...(kind === 'fill' && {parameter}),
  }});
  const first = action('download'), second = action('download'), middle = action('click'), tail = action('click');
  const assertion = {id: newArtifactId(), kind: 'assertion' as const, assertion: {
    kind: 'count' as const, page: search.id, element: required(search.model.elements[0]).id, count: 0,
  }};
  test.sequence = [action('fill'), first, middle, second, tail, assertion];
  test.parameters = [{id: parameter, name: 'Term', type: 'string', column: column.id}];
  test.inputColumns = {};
  dataset.variants.push({id: newArtifactId(), name: 'alternate', variables: {[column.id]: 'POM_ALTERNATE'}});
  const plan = readCrossDocumentConfiguration(comparison, 'step', step => ({step: Number(step)}));
  test.runtime = comparisonArtifacts(plan, step => (step === 2 ? first : second).id + '/0');
  const validator = required(downloadArtifacts(first.id + '/0', {maxBytes: 2000, sha256Variable: 'POM_DIGEST'}).consumers[0]);
  if (validator.kind !== 'validate') throw Error();
  test.runtime.consumers.unshift({...validator, artifact: required(test.runtime.artifacts[0]).id});
  const original = JSON.stringify(project);
  const lowered = resolveSuite(project, suite, 'ordered');
  const [execution] = lowered.cases;
  if (execution === undefined) throw Error('Missing execution.');
  expect(execution.operations.map(item => item.kind)).toEqual([
    'action', 'download', 'validate', 'action', 'download', 'compare', 'compare', 'action', 'assertion',
  ]);
  expect(execution.operations[0]).toMatchObject({value: {kind: 'parameter', id: parameter, type: 'string'}});
  expect(execution.operations.at(-1)).toMatchObject({value: {kind: 'literal', value: 0}, after: tail.id + '/0'});
  expect(execution.variants.map(item => item.id)).toEqual(dataset.variants.map(item => item.id));
  const serialized = serializeOrderedSuite(lowered);
  expect(serializeOrderedSuite(readOrderedSuite(JSON.parse(serialized)))).toBe(serialized);
  expect(serializeOrderedSuite(resolveSuite(project, suite, 'ordered'))).toBe(serialized);
  expect(serialized).not.toMatch(/"runtimePath"|"filename"|"outcomes"|"history"/);
  expect(JSON.stringify(project)).toBe(original);
  expect(() => resolveSuite(project, suite)).toThrow(/unsupported-execution/);
  for (const profile of [generationProfiles[0], generationProfiles[2]]) {
    const files = generateProject(readProject({...project, profile}), suite);
    const source = files[`tests/test_${execution.name}.py`];
    expect(source).toContain('Invocation.from_plan');
    expect(source).toContain('for op in _case["operations"]');
    expect(source).toContain(first.id + '/0');
    expect(source).toContain(second.id + '/0');
    expect(source).not.toMatch(/legacy_inputs|compare_plan/);
    for (const worker of ['artifact_consumers', 'pdf_validation', 'xlsx_validation', 'cross_document']) {
      expect(files[`pom_support/${worker}.py`]).toBeTruthy();
    }
  }
  const malformed = JSON.parse(serialized) as {cases: [{operations: Record<string, unknown>[]}]};
  [malformed.cases[0].operations[1], malformed.cases[0].operations[2]] =
    [required(malformed.cases[0].operations[2]), required(malformed.cases[0].operations[1])];
  expect(() => readOrderedSuite(malformed)).toThrow(/invalid-plan/);
  for (const value of [null, false, 0, '']) {
    const literal = JSON.parse(serialized) as {cases: [{operations: Record<string, unknown>[]}]};
    required(literal.cases[0].operations[0]).value = {kind: 'literal', value};
    expect(required(readOrderedSuite(literal).cases[0]).operations[0]).toMatchObject({value: {kind: 'literal', value}});
  }
  const unknown = JSON.parse(serialized) as {cases: [{operations: Record<string, unknown>[]}]};
  required(unknown.cases[0].operations[0]).kind = 'future-operation';
  expect(() => readOrderedSuite(unknown)).toThrow(/invalid-plan/);
  const future = JSON.parse(serialized) as {cases: [{operations: Record<string, unknown>[]}]};
  const operations = future.cases[0].operations;
  required(operations[0]).outputs = [{name: 'matched', type: 'boolean'}];
  const runtimeValue = {kind: 'runtime-value', operation: required(operations[0]).id, output: 'matched', type: 'boolean'};
  required(operations.at(-1)).value = runtimeValue;
  expect(required(readOrderedSuite(future).cases[0]).operations.at(-1)).toMatchObject({value: {kind: 'runtime-value', output: 'matched'}});
  runtimeValue.type = 'integer';
  expect(() => readOrderedSuite(future)).toThrow(/invalid-plan/);
  const copy = copyProjectTest(test, 'Copy');
  project.tests.push(copy);
  const copied = required(resolveSuite(project, {name: 'Copy', tests: [copy.id]}, 'ordered').cases[0]);
  expect(copied.dataset).toBe(execution.dataset);
  expect(copied.operations.every(operation => !execution.operations.some(item => item.id === operation.id))).toBe(true);
  test.runtime.consumers.reverse();
  expect(required(resolveSuite(project, suite, 'ordered').cases[0]).operations.filter(item => item.kind === 'compare').map(item => item.consumer.id))
    .toEqual(test.runtime.consumers.filter(item => item.kind === 'compare').map(item => item.id));
});

it('lowers the same workflow action independently in repeated invocations after workflow reordering', () => {
  const {project, workflow, suite} = setup();
  const test = required(project.tests[0]);
  const first = required(test.sequence[0]);
  const second = {id: newArtifactId(), kind: 'workflow' as const, workflow: workflow.id};
  test.sequence = [first, second, ...test.sequence.slice(1)];
  const target = required(workflow.steps[1]).id;
  const sources = [first.id, second.id].map(invocation => invocation + '/' + target);
  test.definition.checks = sources.map(source => ({id: newArtifactId(), kind: 'visible', source}));
  const checks = () => required(resolveSuite(readProject(project), suite).cases[0]).checks?.slice(0, 2);
  expect(checks()).toEqual([{kind: 'visible', step: 2}, {kind: 'visible', step: 5}]);
  [workflow.steps[0], workflow.steps[1]] = [required(workflow.steps[1]), required(workflow.steps[0])];
  expect(checks()).toEqual([{kind: 'visible', step: 1}, {kind: 'visible', step: 4}]);
  expect(required(readProject(project).tests[0]).definition.checks).toEqual(test.definition.checks);
});

it('resolves effective locators after repair and enumerates affected tests without changing identity', () => {
  const {project, search, suite, workflow, test} = setup();
  const normalized = readProject(project);
  expect(required(normalized.tests[0]).definition.checks).toEqual([]);
  expect(pageDependents(project, search.id)).toEqual([workflow]);
  expect(affectedTests(project, search.id).map(item => item.id)).toEqual([test.id]);
  const old = required(search.model.elements[1]);
  project.pages[0] = {...updateSavedElement(search, old.id, element('changed', '#updated')), name: 'Renamed'};
  expect(required(project.pages[0].model.elements[1]).id).toBe(old.id);
  expect(required(project.pages[0].model.elements[1]).name).toBe(old.name);
  const files = generateProject(project, suite);
  const shared = Object.entries(files).filter(([path, source]) => path.startsWith('pom_pages/') && source.includes('#updated'));
  expect(shared).toHaveLength(1);
  expect(files['pom_workflows/verifyproductsearch.py']).toContain(required(shared[0])[0].slice('pom_pages/'.length, -3));
  expect(files['tests/test_verifyproductsearch.py']).toContain('to_have_text');
  expect(projectManifest(required(files['test-manifest.json'])).project.tests.at(0)?.id).toBe(test.id);
  project.pages.splice(0, 1);
  expect(() => resolveSuite(project, suite)).toThrow(/Missing page object/);
});

it('rejects recorded ambiguities and preserves the original value-blind recorder contract', () => {
  const {project, search} = setup();
  const recording: Workflow = {schemaVersion: 1, name: 'search_recording', steps: [
    {action: 'click', tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(2)'}, approved: true},
  ]};
  const saved = bindRecording(project, recording, 'Search');
  expect(saved.steps).toEqual([{id: expect.any(String) as unknown, action: 'click', page: search.id, element: required(search.model.elements[1]).id}]);
  project.pages.push({...search, id: newArtifactId()});
  expect(() => bindRecording(project, recording, 'Search')).toThrow(/2 saved matches/);
});

it('exports one shared Python page class for two tests using the same saved page', () => {
  const {project, search} = setup();
  const [test] = project.tests;
  if (test === undefined) throw Error('Missing test.');
  const second = copyProjectTest(test, 'Second search');
  project.tests.push(second);
  const files = generateProject(project, {name: 'Shared search', tests: [test.id, second.id]});
  const manifest = projectManifest(required(files['test-manifest.json']));
  const [first, copy] = manifest.project.tests;
  if (!first || !copy) throw Error('Missing manifest test.');
  const shared = first.files.filter((path: string) => path.startsWith('pom_pages/') && copy.files.includes(path));
  const expectedClass = search.model.className + '__' + search.id.replaceAll('-', '');
  const searchModule = shared.find((path: string) => required(files[path]).includes('class ' + expectedClass));
  expect(searchModule).toBeDefined();
  const moduleName = required(searchModule).slice('pom_pages/'.length, -3);
  expect(shared).toContain('pom_pages/searchpage.py');
  const resultsModule = 'resultspage';
  expect(shared).toContain(`pom_pages/${resultsModule}.py`);
  for (const {name} of [first, copy]) {
    expect(files[`pom_workflows/${name}.py`]).toContain(`from pom_pages import ${moduleName}`);
    expect(files[`pom_workflows/${name}.py`]).toContain(`${moduleName}.${expectedClass}(self.page)`);
    expect(files[`pom_pages/${name}.py`]).toBeUndefined();
    expect(files[`tests/test_${name}.py`]).toContain(`from pom_pages import ${resultsModule}`);
  }
});

it('generates all applicable fixture modes and rejects non-environment datasets and foreign references', () => {
  const {project, suite} = setup();
  for (const [mode, profile] of [['standalone', generationProfiles[0]], ['standalone', generationProfiles[2]],
    ['existing', generationProfiles[0]]] as const) {
    const files = generateProject({...project, mode, profile}, suite);
    expect(files['pom_workflows/verifyproductsearch.py']).toBeTruthy();
    expect(pytestPackageZip(files).size).toBeGreaterThan(100);
  }
  const wrong: Project = {...project, datasets: [{...required(project.datasets[0]), variants: [{...required(required(project.datasets[0]).variants[0]), variables: {
    [required(required(project.datasets[0]).columns[0]).id]: 'literal password',
  }}]}]};
  expect(() => readProject(wrong)).toThrow(/environment references/);
  expect(() => resolveSuite({...project, datasets: []}, suite)).toThrow(/Missing dataset/);
});

it('rejects duplicate dataset identities and wrong-owner column references', () => {
  const {project} = setup();
  const [dataset] = project.datasets;
  if (dataset === undefined) throw Error('Missing dataset.');
  const [column] = dataset.columns;
  if (column === undefined) throw Error('Missing column.');
  const foreign = {id: newArtifactId(), name: 'Foreign column'};
  const unrelated: Project['datasets'][number] = {id: newArtifactId(), name: 'Other', columns: [foreign],
    variants: [{id: newArtifactId(), name: 'default', variables: {[foreign.id]: 'POM_OTHER'}}]};
  project.datasets.push(unrelated);
  expect(() => readProject(project)).not.toThrow();
  unrelated.columns.push(column);
  expect(() => readProject(project)).toThrow(/distinct artifact identifiers/);
  unrelated.columns.pop();
  unrelated.variants.push({...required(dataset.variants[0]), name: 'Other variant'});
  expect(() => readProject(project)).toThrow(/outside dataset/);
  unrelated.variants[1] = {...required(unrelated.variants[1]), variables: {}};
  expect(() => readProject(project)).toThrow(/distinct artifact identifiers/);
  unrelated.variants.pop();
  required(project.tests[0]).inputColumns = {search_term: foreign.id};
  expect(() => readProject(project)).toThrow(/outside dataset/);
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
  const {workflow: _source, variants, checks: _checks, download: _download, crossDocument, ...definition} =
    defaultTestCase(recording, false, readCrossDocumentPlan(comparison, recording));
  const {inputColumns, ...data} = datasetDefaults(variants);
  const dataset = {id: newArtifactId(), name: 'Documents', ...data};
  project.datasets.push(dataset);
  const invocation = newArtifactId();
  const test = {id: newArtifactId(), sequence: [{id: invocation, kind: 'workflow' as const, workflow: workflow.id}],
    dataset: dataset.id, inputColumns, definition, runtime: comparisonArtifacts(crossDocument!,
      step => invocation + '/' + required(workflow.steps[step - 1]).id)};
  project.tests.push(test);
  const files = generateProject(readProject(project), {name: 'Documents', tests: [test.id]});
  expect(files['pom_support/cross_document.py']).toBeTruthy();
  const worker = JSON.parse(required(files[`document-plans/${test.definition.name}.json`])) as {artifacts: {step: number}[]; assertions: {id: string}[]};
  expect(worker.artifacts.map((item: {step: number}) => item.step)).toEqual([2, 3]);
  expect(worker.assertions.map((item: {id: string}) => item.id))
    .toEqual(test.runtime.consumers.map(item => 'id_' + item.id.replaceAll('-', '')));
  expect(worker).toEqual(required(resolveSuite(project, {name: 'Documents', tests: [test.id]}).cases[0]).crossDocument);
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
  expect(required(restored.projects[0]).pages).toHaveLength(20);
  measure('page save', () => readLibrary({...restored, projects: [
    {...project, pages: [...project.pages, savePageSnapshot('New page', page('https://example.test/new', [element('new', '#new')]))]}, other,
  ]}));
  expect(measure('switch', () => readLibrary({...restored, active: other.id})).active).toBe(other.id);
  expect(measure('resolve and generate', () => generateProject(project, suite))['test-manifest.json']).toBeTruthy();
  console.info('Project library timings in ms', JSON.stringify(timings));
});

it('proposes scoped recording candidates, reuses dynamic route targets, and never mutates the library during review', async () => {
  const {recordingProposal} = await import('../src/core/project');
  const project = newProject('Recording');
  const saved = savePageSnapshot('Products', page('https://example.test/products/1', [
    element('open', 'button:nth-child(1)'),
  ]));
  project.pages.push({...saved, routePattern: '/products/:id'});
  const open = {action: 'click' as const, tag: 'button', approved: true,
    locator: {strategy: 'css' as const, selector: 'button:nth-child(1)'}};
  const workflow: Workflow = {schemaVersion: 2, name: 'recorded', steps: [
    {...open, route: 'https://example.test/products/2?private=token'},
    {...open, route: 'https://example.test/orders'},
    {...open, route: 'https://example.test/orders?tab=summary'},
  ]};
  const proposal = recordingProposal(project, workflow, 'Recorded Products');
  expect(project.pages).toHaveLength(1);
  expect(project.workflows).toHaveLength(0);
  expect(proposal.project.pages).toHaveLength(2);
  expect(proposal.changes).toEqual([{page: 'Recorded /orders', route: '/orders', added: true, elements: ['button_1']}]);
  expect(proposal.workflow.steps[0]).toMatchObject({page: saved.id, element: required(saved.model.elements[0]).id});
  expect(proposal.workflow.steps[1]).toMatchObject({...required(proposal.workflow.steps[2]), id: expect.any(String) as unknown});
  expect(required(proposal.workflow.steps[1]).id).not.toBe(required(proposal.workflow.steps[2]).id);
  expect(JSON.stringify(proposal.project)).not.toContain('private=token');
  const other = {...saved, id: newArtifactId(), routePattern: '/products/:sku'};
  expect(() => recordingProposal({...project, pages: [...project.pages, other]}, workflow, 'Ambiguous')).toThrow(/ambiguous/);
  expect(recordingProposal({...project, pages: [...project.pages, other]}, workflow, 'Resolved',
    {0: {page: saved.id, element: required(saved.model.elements[0]).id}}).project.workflows).toHaveLength(1);
  expect(() => recordingProposal(project, {...workflow, steps: [{...open, route: 'https://example.test/new', approved: false}]},
    'Unapproved')).toThrow(/Approve/);
  const newTarget: Workflow = {...workflow, steps: [{...open, route: 'https://example.test/products/3',
    locator: {strategy: 'css', selector: 'button:nth-child(2)'}}]};
  const added = recordingProposal(project, newTarget, 'Add a target');
  expect(added.changes).toEqual([{page: 'Products', route: '/products/3', added: false, elements: ['button_2']}]);
  expect(required(required(added.project.pages[0]).model.elements[0]).id).toBe(required(saved.model.elements[0]).id);
  const duplicate = {...required(saved.model.elements[0]), id: newArtifactId()};
  const ambiguous = {...project, pages: [{...required(project.pages[0]), model: {
    ...saved.model, elements: [...saved.model.elements, duplicate],
  }}]};
  expect(() => recordingProposal(ambiguous, {...workflow, steps: workflow.steps.slice(0, 1)}, 'Ambiguous element')).toThrow(/ambiguous/);

  const start = performance.now();
  const long = recordingProposal(project, {...workflow, steps: Array.from({length: 200}, () => required(workflow.steps[0]))}, 'Long recording');
  expect(long.project.pages).toHaveLength(1);
  expect(long.workflow.steps).toHaveLength(200);
  console.info('Review of 200 recorded steps in ms', (performance.now() - start).toFixed(2));
});

it('renders reviewed navigation and popup transitions through the existing workflow generator', async () => {
  const {workflowModel} = await import('../src/core/workflow');
  const {generate} = await import('../src/core/python');
  const target = {action: 'click' as const, tag: 'button', approved: true,
    locator: {strategy: 'css' as const, selector: 'button:nth-child(1)'}};
  const workflow: Workflow = {schemaVersion: 2, name: 'recorded', steps: [
    {action: 'navigation', navigation: 'goto', path: '/search'},
    {...target, popup: 'open'},
    {action: 'navigation', navigation: 'wait', path: '/details'},
    {...target, popup: 'close'},
  ]};
  const code = generate(workflowModel(workflow));
  expect(code).toContain('self.page.goto(_pom_urljoin(self.page.url, "/search"))');
  expect(code).toContain('with self.page.expect_popup()');
  expect(code).toContain('_popup_page.wait_for_url(lambda url: _pom_urlsplit(url).path == "/details")');
  expect(code).toContain('_popup_page.close()');
  expect(generate(workflowModel(workflow), 'browser', generationProfiles[2])).toContain('async with self.page.expect_popup()');
  expect(() => workflowModel({...workflow, steps: workflow.steps.slice(0, -1)})).toThrow(/Close the recorded popup/);
  expect(() => workflowModel({...workflow, steps: [{action: 'navigation', navigation: 'goto', path: '//other.test'}]})).toThrow(/same-origin path/);
});

it('keeps canonical page identities distinct across colliding project names and export scopes', () => {
  const {project, search, results, suite} = setup();
  search.name = 'Class';
  results.name = 'class!';
  const first = generateProject(project, suite);
  const classes = Object.entries(first).filter(([path]) => path.startsWith('pom_pages/'))
    .flatMap(([, source]) => [...source.matchAll(/^class (\w+)/gm)].map(match => match[1]));
  expect(classes).toHaveLength(2);
  expect(new Set(classes).size).toBe(2);
  const mappings = projectManifest(required(first['test-manifest.json'])).project.pages;
  expect(mappings.map((page: {id: string}) => page.id).sort()).toEqual([search.id, results.id].sort());
  project.pages.reverse();
  expect(projectManifest(required(generateProject(project, suite)['test-manifest.json'])).project.pages).toEqual(mappings);
  const [test] = project.tests;
  if (test === undefined) throw Error('Missing test.');
  test.sequence = [{kind: 'action', id: newArtifactId(), action: {
    action: 'click', page: search.id, element: required(search.model.elements[1]).id,
  }}];
  test.inputColumns = {};
  const selected = projectManifest(required(generateProject(project, suite)['test-manifest.json'])).project.pages;
  expect(selected).toEqual(mappings.filter((page: {id: string}) => page.id === search.id));
});

it('regenerates only live page members and rejects deleted stable references', () => {
  const {project, search, suite} = setup();
  const second = copyProjectTest(required(project.tests[0]), 'Another search');
  project.tests.push(second);
  suite.tests.push(second.id);
  const original = generateProject(project, suite);
  const mappings = (files: Record<string, string>) => projectManifest(required(files['test-manifest.json'])).project.pages;
  const [field] = search.model.elements;
  if (field === undefined) throw Error('Missing field.');
  search.model.url = 'https://example.test/products/123';
  search.routePattern = '/products/:id';
  expect(pageMatchesUrl(search, 'https://example.test/products/456')).toBe(true);
  field.name = 'renamed_control';
  const extra = {...element('unrelated', '#unrelated'), id: newArtifactId()};
  search.model.elements.push(extra);
  suite.tests.reverse();
  required(project.datasets[0]).variants.reverse();
  const revised = generateProject(project, suite);
  expect(mappings(revised)).toEqual(mappings(original));
  expect(revised['pom_pages/searchpage.py']).toContain('renamed_control');
  expect(revised['pom_pages/searchpage.py']).not.toContain('#unrelated');
  for (const test of project.tests) {
    expect(revised[`pom_workflows/${test.definition.name}.py`]).toContain('.renamed_control.fill(');
  }
  search.name = 'CON';
  search.model.className = 'class';
  const renamed = generateProject(project, suite);
  expect(renamed['pom_pages/page_con.py']).toContain('class Page_element_class:');
  search.model.elements = search.model.elements.filter(item => item.id !== field.id);
  expect(() => generateProject(project, suite)).toThrow(field.id);
  project.pages = project.pages.filter(item => item.id !== search.id);
  expect(() => generateProject(project, suite)).toThrow(search.id);
});
