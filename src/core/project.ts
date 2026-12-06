import {readGenerationProfile, generationProfiles, type GenerationProfile} from './generation-profile';
import {locatorKey, selectedCandidate} from './locator';
import {serializePage, type PageModel} from './model';
import {defaultTestCase, generatePytest, readTestSuite, type TestCase, type TestCheck, type TestSuite} from './pytest';
import {identifier} from './python-names';
import {readPageModel} from './review';
import {readRecordedStep, readRecordingIdentity, readWorkflow, recordingRoute, recordingToken, workflowLimit, workflowModel, type RecordedStep, type Workflow} from './workflow';

export interface SavedPage {id: string; name: string; model: PageModel; routePattern?: string; recordingState?: string; description?: string}
type Interaction = Omit<RecordedStep, 'locator' | 'tag' | 'approved' | 'identity'>;
export type ProjectStep = {action: 'navigation'; navigation?: RecordedStep['navigation']; path?: string} | (Interaction & {page: string; element: string});
export interface SavedWorkflow {id: string; name: string; steps: ProjectStep[]}
export interface SavedDataset {id: string; name: string; variants: TestCase['variants']}
export type SavedAssertion =
  | {kind: 'visible' | 'hidden'; page: string; element: string}
  | ({kind: 'text'; page: string; element: string} & ({variable: string} | {parameter: string}))
  | {kind: 'count'; page: string; element: string; count: number}
  | {kind: 'title' | 'url'; variable: string};
export type TestSequenceStep = {id: string} & (
  | {kind: 'action'; action: ProjectStep}
  | {kind: 'workflow'; workflow: string}
  | {kind: 'assertion'; assertion: SavedAssertion}
);
export interface SavedTest {
  id: string;
  workflow?: string;
  sequence?: TestSequenceStep[];
  additionalWorkflows?: string[];
  actions?: ProjectStep[];
  assertions?: SavedAssertion[];
  dataset: string;
  definition: Omit<TestCase, 'workflow' | 'variants'>;
}
export interface SavedSuite {id: string; name: string; tests: string[]}
export interface Project {
  id: string;
  name: string;
  baseUrlVariable: string;
  mode: TestSuite['mode'];
  fixture: string;
  profile: GenerationProfile;
  pages: SavedPage[];
  workflows: SavedWorkflow[];
  datasets: SavedDataset[];
  tests: SavedTest[];
  suites: SavedSuite[];
}
export interface ProjectLibrary {schemaVersion: 1; revision: number; active?: string; projects: Project[]}

export const projectStorageKey = 'pom.projects.v1';
export const newArtifactId = () => crypto.randomUUID();
export const emptyLibrary: ProjectLibrary = {schemaVersion: 1, revision: 0, projects: []};
export const projectLimit = 4_000_000;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export function id(value: unknown): string {
  if (typeof value !== 'string' || !uuid.test(value)) throw Error('Invalid project artifact identifier.');
  return value;
}
function name(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || value.length > 100) throw Error('Enter a name from 1 to 100 characters.');
  return value.trim();
}
function row(input: unknown): Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw Error('Invalid project definition.');
  return input as Record<string, unknown>;
}
function list(input: unknown, maximum = 100): unknown[] {
  if (!Array.isArray(input) || input.length > maximum) throw Error('Project list exceeds its supported size or has an invalid format.');
  return input;
}
function lookup<T extends {id: string}>(items: T[], key: string, description: string): T {
  const found = items.find(item => item.id === key);
  if (!found) throw Error(`Missing ${description} ${key} in this project.`);
  return found;
}
function distinct<T extends {id: string}>(items: T[]) {
  if (new Set(items.map(item => item.id)).size !== items.length) throw Error('Use distinct artifact identifiers.');
  return items;
}
export function newProject(title: string): Project {
  return {id: newArtifactId(), name: name(title), baseUrlVariable: 'POM_BASE_URL', mode: 'standalone',
    fixture: 'workflow_page', profile: generationProfiles[0], pages: [], workflows: [], datasets: [], tests: [], suites: []};
}

function routePattern(value: unknown): string | undefined {
  if (value === undefined || value === '') return;
  if (typeof value !== 'string' || value.length > 250 ||
    !/^\/(?:[:a-zA-Z0-9_%.-]+(?:\/[:a-zA-Z0-9_%.-]+)*\/?)?$/.test(value) ||
    value.split('/').some(part => part.includes(':') && !/^:[a-zA-Z][a-zA-Z0-9_]*$/.test(part))) {
    throw Error('Enter an absolute URL path pattern with named segments such as /products/:id.');
  }
  return value;
}

export function pageMatchesUrl(page: SavedPage, url: string) {
  const current = recordingRoute(url), saved = recordingRoute(page.model.url);
  if (!current || !saved) return false;
  if (!page.routePattern) return current === saved;
  const target = new URL(current), source = new URL(saved);
  const actual = target.pathname.split('/'), expected = page.routePattern.split('/');
  return target.origin === source.origin && actual.length === expected.length &&
    expected.every((segment, index) => segment.startsWith(':') ? !!actual[index] : segment === actual[index]);
}

export function savePageSnapshot(title: string, scan: PageModel): SavedPage {
  const selected = scan.elements.filter(element => element.selected && !element.stale);
  if (!selected.length) throw Error('Select at least one available element before saving a page object.');
  const model = readPageModel(serializePage({...scan, url: recordingRoute(scan.url) ?? '', elements: selected.map(element => ({...element, id: newArtifactId()}))}));
  return {id: newArtifactId(), name: name(title), model};
}

export function updateSavedElement(page: SavedPage, elementId: string, replacement: PageModel['elements'][number]): SavedPage {
  lookup(page.model.elements, elementId, 'saved element');
  if (replacement.stale || !selectedCandidate(replacement)) throw Error('Select an available scanned locator.');
  const elements = page.model.elements.map(element => element.id === elementId
    ? {...replacement, id: element.id, name: element.name, action: element.action, selected: true} : element);
  return {...page, model: readPageModel(serializePage({...page.model, elements}))};
}

export function resolveWorkflow(project: Project, record: SavedWorkflow): Workflow {
  return readWorkflow({schemaVersion: 2, name: identifier(record.name), steps: record.steps.map((step, index) => {
    if (!('page' in step)) return step;
    const page = lookup(project.pages, step.page, 'page object');
    const element = lookup(page.model.elements, step.element, `element on ${page.name}`);
    const candidate = selectedCandidate(element);
    if (!candidate || element.stale || candidate.validation.status !== 'unique-target') {
      throw Error(`Workflow ${record.name} step ${index + 1} needs a unique locator on ${page.name}.`);
    }
    return {action: step.action, key: step.key, parameter: step.parameter, popup: step.popup,
      locator: candidate.locator, tag: element.tag, approved: true};
  })});
}

export type SavedTarget = {page: string; element: string};
export function reviewedRecordedElement(page: SavedPage, key: string, step: RecordedStep): PageModel['elements'][number] {
  const {action, tag, locator} = readRecordedStep(step);
  if (action === 'navigation' || !tag || !locator) throw Error('Choose a reviewed structural target.');
  const testId = locator.strategy === 'css' ? readRecordingIdentity(step.identity)?.testId : undefined;
  const preferred = testId ? {strategy: 'test-id' as const, attribute: 'data-testid', value: testId} : locator;
  const base = testId ? identifier(testId) : tag + '_' + (page.model.elements.length + 1);
  const names = new Set(page.model.elements.map(item => item.name));
  let name = base;
  for (let suffix = 2; names.has(name); suffix++) name = base + '_' + suffix;
  return {id: key, name, label: name, tag, action: action === 'key' ? 'press' : action === 'download' ? 'click' : action,
    selected: true, choice: testId ? locatorKey(preferred) : null, candidates: [{
      id: locatorKey(preferred), locator: preferred, score: 50, basis: 'Reviewed recorded target',
      warnings: testId ? [] : ['Depends on DOM order.'], explanations: [], validation: {method: 'dom-css', status: 'unique-target'},
    }, ...(testId ? [{
      id: locatorKey(locator), locator, score: 20, basis: 'Recorded structural evidence',
      warnings: ['Depends on DOM order.'], explanations: [],
      validation: {method: 'dom-css' as const, status: 'unique-target' as const},
    }] : [])]};
}

export function recordingTargets(project: Project, step: RecordedStep): SavedTarget[] {
  if (!step.locator) return [];
  const key = locatorKey(step.locator);
  const pages = step.route ? project.pages.filter(page => pageMatchesUrl(page, step.route!)) : project.pages;
  return pages.flatMap(page => page.model.elements.filter(element => element.tag === step.tag &&
    element.candidates.some(candidate => locatorKey(candidate.locator) === key))
    .map(element => ({page: page.id, element: element.id})));
}

export function bindRecording(project: Project, workflow: Workflow, title: string,
  assignments: Readonly<Record<number, SavedTarget>> = {}): SavedWorkflow {
  const recording = readWorkflow(workflow);
  const steps = recording.steps.map((step, index): ProjectStep => {
    if (step.action === 'navigation') return {action: 'navigation', ...(step.navigation ? {navigation: step.navigation, path: step.path} : {})};
    if (!step.approved || !step.locator) throw Error(`Approve recorded target for step ${index + 1}.`);
    const matches = recordingTargets(project, step);
    const target = assignments[index] ?? (matches.length === 1 ? matches[0] : undefined);
    if (!target) throw Error(`Step ${index + 1} has ${matches.length} saved matches. Assign its page and element explicitly.`);
    return {...target, action: step.action, ...(step.parameter ? {parameter: step.parameter} : {}),
      ...(step.key ? {key: step.key} : {}), ...(step.popup ? {popup: step.popup} : {})};
  });
  if (!steps.some(step => step.action !== 'navigation')) throw Error('Record at least one reviewed application action.');
  const saved = {id: newArtifactId(), name: name(title), steps};
  const resolved = resolveWorkflow(project, saved);
  const executable = {...resolved, steps: resolved.steps.filter(step => step.action !== 'download')};
  if (executable.steps.some(step => step.action !== 'navigation')) workflowModel(executable);
  return saved;
}

export function recordingProposal(project: Project, workflow: Workflow, title: string,
  assignments: Readonly<Record<number, SavedTarget>> = {}) {
  const pages = [...project.pages];
  const targets = {...assignments};
  const changes: {page: string; route: string; added: boolean; elements: string[]}[] = [];
  const changesByPage = new Map<string, typeof changes[number]>();
  const recording = readWorkflow(workflow);
  for (const [index, step] of recording.steps.entries()) {
    if (!step.locator || targets[index]) continue;
    const route = step.route;
    if (!route) throw Error(`Step ${index + 1} has no verified page association. Assign its saved target explicitly.`);
    const scope = {...project, pages};
    const matchingPages = pages.filter(page => pageMatchesUrl(page, route));
    const matches = recordingTargets(scope, step);
    if (matchingPages.length > 1 || matches.length > 1) {
      throw Error(`Step ${index + 1} has ambiguous saved targets on ${new URL(route).pathname}. Assign its page and element explicitly.`);
    }
    if (matches.length === 1) {targets[index] = matches[0]; continue;}
    const match = matchingPages[0];
    const path = new URL(route).pathname;
    const pageName = 'Recorded ' + path;
    const page = match ?? {id: newArtifactId(), name: pageName.slice(0, 100),
      model: {url: route, className: 'RecordedPage', elements: []}};
    const row = reviewedRecordedElement(page, newArtifactId(), step);
    const updated = {...page, model: {...page.model, elements: [...page.model.elements, row]}};
    if (match) pages[pages.indexOf(match)] = updated;
    else pages.push(updated);
    let change = changesByPage.get(page.id);
    if (!change) {
      change = {page: page.name, route: path, added: !match, elements: []};
      changesByPage.set(page.id, change);
      changes.push(change);
    }
    change.elements.push(row.name);
    targets[index] = {page: page.id, element: row.id};
  }
  const saved = bindRecording({...project, pages}, recording, title, targets);
  return {changes, workflow: saved, project: {...project, pages, workflows: [...project.workflows, saved]}};
}

export function newProjectTest(project: Project, workflowId: string, title: string) {
  const workflow = resolveWorkflow(project, lookup(project.workflows, workflowId, 'workflow'));
  const {workflow: _snapshot, variants, ...definition} = defaultTestCase(workflow, workflow.steps.at(-1)?.action === 'download');
  const dataset = {id: newArtifactId(), name: name(title), variants};
  const test = {id: newArtifactId(), workflow: workflowId, dataset: dataset.id, definition: {...definition, name: identifier(title)}};
  return {dataset, test};
}

export function resolveSuite(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>): TestSuite {
  return readTestSuite({schemaVersion: 1, name: identifier(suite.name), baseUrlVariable: project.baseUrlVariable,
    mode: project.mode, fixture: project.fixture, cases: suite.tests.map(key => {
      const test = lookup(project.tests, key, 'test case');
      const sequence = testSequence(test);
      const firstWorkflow = sequence.find(step => step.kind === 'workflow');
      const source = {id: test.id, name: firstWorkflow
        ? lookup(project.workflows, firstWorkflow.workflow, 'workflow').name : test.definition.name};
      const workflow = resolveWorkflow(project, {...source, steps: expandTestSequence(project, sequence).map(item => item.action)});
      const dataset = lookup(project.datasets, test.dataset, 'dataset');
      const assertions = sequence.flatMap(step => step.kind === 'assertion' ? [step.assertion] : []).map((check): TestCheck => {
        if (!('page' in check)) return check.kind === 'url' ? {kind: 'url', variable: check.variable}
          : {kind: 'title', variable: check.variable};
        const {page, element, ...spec} = check;
        const [target] = resolveWorkflow(project, {...source, steps: [{action: 'assert', page, element}]}).steps;
        return {...spec, locator: target.locator!};
      });
      return {...test.definition, workflow, variants: dataset.variants, checks: [...(test.definition.checks ?? []), ...assertions]};
    })});
}

export function expandTestSequence(project: Project, sequence: TestSequenceStep[]) {
  return sequence.flatMap(step => {
    const actions = step.kind === 'action' ? [step.action] : step.kind === 'workflow'
      ? lookup(project.workflows, step.workflow, 'workflow').steps : [];
    return actions.map((action, index) => ({id: step.id + '/' + index, action}));
  });
}

export function testSequence(test: SavedTest): TestSequenceStep[] {
  const steps: TestSequenceStep[] = test.sequence ?? [
    ...[test.workflow, ...(test.additionalWorkflows ?? [])].flatMap((workflow, index) =>
      workflow === undefined ? [] : [{id: legacyStepId(index), kind: 'workflow' as const, workflow}]),
    ...(test.actions ?? []).map((action, index) => ({id: legacyStepId(100 + index), kind: 'action' as const, action})),
  ];
  return [...steps, ...(test.sequence ? [] : test.assertions ?? []).map((assertion, index) =>
    ({id: legacyStepId(1000 + index), kind: 'assertion' as const, assertion}))];
}

function legacyStepId(index: number) {
  return `00000000-0000-0000-0000-${index.toString(16).padStart(12, '0')}`;
}

export function testWorkflowIds(test: SavedTest): string[] {
  return testSequence(test).flatMap(step => step.kind === 'workflow' ? [step.workflow] : []);
}

export function generateProject(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>) {
  const files = generatePytest(resolveSuite(project, suite), project.profile, false, project.mode === 'existing');
  const ownership = JSON.parse(files['test-manifest.json']);
  const tests = suite.tests.map(key => lookup(project.tests, key, 'test case'));
  ownership.project = {id: project.id, suite: 'id' in suite ? suite.id : undefined, tests: tests.map(test => ({
    id: test.id, name: test.definition.name, workflows: testWorkflowIds(test),
    dataset: test.dataset, files: [`tests/test_${test.definition.name}.py`, `pom_pages/${test.definition.name}.py`],
  }))};
  files['test-manifest.json'] = JSON.stringify(ownership, null, 2) + '\n';
  return files;
}

export function pageDependents(project: Project, page: string, element?: string) {
  return project.workflows.filter(workflow => workflow.steps.some(step => 'page' in step && step.page === page &&
    (element === undefined || step.element === element)));
}

export function affectedTests(project: Project, page: string, element?: string) {
  const workflows = new Set(pageDependents(project, page, element).map(item => item.id));
  return project.tests.filter(test => testSequence(test).some(step => {
    if (step.kind === 'workflow') return workflows.has(step.workflow);
    const target = step.kind === 'action' ? step.action : step.assertion;
    return 'page' in target && target.page === page && (element === undefined || target.element === element);
  }));
}

function readSteps(input: unknown): ProjectStep[] {
  return list(input, workflowLimit).map((source): ProjectStep => {
    const step = row(source);
    if (step.action === 'navigation') return {action: 'navigation', ...(step.navigation === undefined ? {} : {navigation: step.navigation as RecordedStep['navigation'], path: step.path as string})};
    return {page: id(step.page), element: id(step.element), action: step.action as Interaction['action'],
      key: step.key as Interaction['key'], parameter: step.parameter as Interaction['parameter'], popup: step.popup as Interaction['popup']};
  });
}

function readAssertion(input: unknown): SavedAssertion {
  const check = row(input);
  if (check.kind === 'title' || check.kind === 'url') return {kind: check.kind, variable: check.variable as string};
  const target = {page: id(check.page), element: id(check.element)};
  switch (check.kind) {
    case 'visible': case 'hidden': return {...target, kind: check.kind};
    case 'text': return check.parameter === undefined
      ? {...target, kind: check.kind, variable: check.variable as string}
      : {...target, kind: check.kind, parameter: check.parameter as string};
    case 'count': return {...target, kind: check.kind, count: check.count as number};
    default: throw Error('Unsupported project assertion.');
  }
}

export function readTestSequence(input: unknown): TestSequenceStep[] {
  const sequence = distinct(list(input, workflowLimit + 20).map((entry): TestSequenceStep => {
    const item = row(entry);
    const key = id(item.id);
    if (item.kind === 'workflow') return {id: key, kind: item.kind, workflow: id(item.workflow)};
    if (item.kind === 'assertion') return {id: key, kind: item.kind, assertion: readAssertion(item.assertion)};
    if (item.kind === 'action') return {id: key, kind: item.kind, action: readSteps([item.action])[0]};
    throw Error('Unsupported test sequence step.');
  }));
  return sequence;
}

export function readProject(input: unknown): Project {
  const value = row(input);
  const config = readTestSuite({schemaVersion: 1, name: 'project', baseUrlVariable: value.baseUrlVariable,
    mode: value.mode, fixture: value.fixture, cases: []});
  const project: Project = {id: id(value.id), name: name(value.name), baseUrlVariable: config.baseUrlVariable, mode: config.mode,
    fixture: config.fixture, profile: readGenerationProfile(value.profile),
    pages: distinct(list(value.pages).map(entry => {
      const item = row(entry);
      const model = readPageModel(JSON.stringify(item.model));
      model.url = recordingRoute(model.url) ?? '';
      model.elements.forEach(element => id(element.id));
      const pattern = routePattern(item.routePattern);
      const state = recordingToken(item.recordingState);
      if (item.recordingState !== undefined && !state) throw Error('Enter a stable recording state token.');
      if (item.description !== undefined && (typeof item.description !== 'string' || item.description.length > 500)) {
        throw Error('Use a page description up to 500 characters.');
      }
      const description = typeof item.description === 'string' ? item.description.trim() : '';
      if (pattern && !model.url) throw Error('A URL pattern needs an HTTP or HTTPS source page.');
      return {id: id(item.id), name: name(item.name), model, ...(pattern ? {routePattern: pattern} : {}),
        ...(state ? {recordingState: state} : {}), ...(description ? {description} : {})};
    })),
    workflows: distinct(list(value.workflows).map(entry => {
      const item = row(entry);
      const steps = readSteps(item.steps);
      return {id: id(item.id), name: name(item.name), steps};
    })),
    datasets: distinct(list(value.datasets).map(entry => {
      const item = row(entry);
      const variants = list(item.variants, 20).map(variant => {
        const {id: key, variables, pdfVariables, xlsxVariables} = row(variant);
        if (typeof key !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(key)) throw Error('Invalid variant identifier.');
        const env = (map: unknown): Record<string, string> => {
          const pairs = Object.entries(row(map));
          if (pairs.length > workflowLimit || pairs.some(([parameter, variable]) => !/^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(parameter) ||
            typeof variable !== 'string' || !/^[A-Z][A-Z0-9_]{0,63}$/.test(variable))) throw Error('Datasets must use environment references.');
          return Object.fromEntries(pairs) as Record<string, string>;
        };
        return {id: key, variables: env(variables), ...(pdfVariables === undefined ? {} : {pdfVariables: env(pdfVariables)}),
          ...(xlsxVariables === undefined ? {} : {xlsxVariables: env(xlsxVariables)})};
      });
      if (!variants.length) throw Error('Add at least one test data variant.');
      return {id: id(item.id), name: name(item.name), variants: distinct(variants)};
    })),
    tests: distinct(list(value.tests).map(entry => {
      const item = row(entry);
      if (item.sequence !== undefined && (item.workflow !== undefined || item.additionalWorkflows !== undefined || item.actions !== undefined || item.assertions !== undefined)) {
        throw Error('Use one test sequence representation.');
      }
      return {id: id(item.id), ...(item.sequence === undefined ? {workflow: id(item.workflow)} :
        {sequence: readTestSequence(item.sequence)}), dataset: id(item.dataset),
        ...(item.additionalWorkflows === undefined ? {} : {additionalWorkflows: list(item.additionalWorkflows, 10).map(id)}),
        ...(item.actions === undefined ? {} : {actions: readSteps(item.actions)}),
        ...(item.assertions === undefined ? {} : {assertions: list(item.assertions, 20).map(readAssertion)}),
        definition: row(item.definition) as unknown as SavedTest['definition']};
    })),
    suites: distinct(list(value.suites).map(entry => {
      const item = row(entry);
      const tests = list(item.tests, 30).map(id);
      if (new Set(tests).size !== tests.length) throw Error('Use distinct tests in a suite.');
      return {id: id(item.id), name: name(item.name), tests};
    })),
  };
  project.workflows.forEach(workflow => resolveWorkflow(project, workflow));
  project.tests = project.tests.map(test => {
    const sequence = distinct(testSequence(test));
    const firstAssertion = sequence.findIndex(step => step.kind === 'assertion');
    if (firstAssertion >= 0 && sequence.slice(firstAssertion).some(step => step.kind !== 'assertion')) {
      throw Error('Place saved test assertions after executable actions.');
    }
    const savedChecks = sequence.filter(step => step.kind === 'assertion').length;
    const {workflow: _workflow, variants: _variants, ...definition} = resolveSuite(project, {name: 'test', tests: [test.id]}).cases[0];
    return {...test, definition: {...definition, checks: definition.checks?.slice(0, definition.checks.length - savedChecks)}};
  });
  if (new Set(project.tests.map(test => test.definition.name)).size !== project.tests.length) {
    throw Error('Use distinct generated test case names in this project.');
  }
  project.suites.forEach(suite => resolveSuite(project, suite));
  return project;
}

export function readLibrary(input: unknown): ProjectLibrary {
  if (JSON.stringify(input)?.length > projectLimit) throw Error('The local project library exceeds 4 MB.');
  const {schemaVersion, revision, active, projects: source} = row(input);
  if (schemaVersion !== 1 || typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) {
    throw Error('Unsupported project library version.');
  }
  const projects = distinct(list(source, 20).map(readProject));
  const key = active === undefined ? undefined : lookup(projects, id(active), 'active project').id;
  return {schemaVersion: 1, revision, projects, ...(key === undefined ? {} : {active: key})};
}
