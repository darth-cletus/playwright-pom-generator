import {required} from './required';
import {checkValue, comparisonDocument, portableTestCase, trailingCheckIndex, requireSupportedOperations, validateOperationOrder, type OrderedCase, type OrderedSuite, type ExecutionOperation, type RuntimeOperation, type ValueReference} from './ordered-execution';
import {readGenerationProfile, generationProfiles, type GenerationProfile} from './generation-profile';
import {readDocumentAssertions, type CrossDocumentPlan, type DocumentProfile, type DocumentAssertion} from './cross-document';
import {locatorKey, selectedCandidate} from './locator';
import {serializePage, type PageModel} from './model';
import {defaultTestCase, generateOrderedPytest, validateOrderedSuite, readExecutionSettings, parameterTypes, readCheckExpectation, readDownload, readTestSuite, type ElementCheck, type PageCheck,
  type ProjectPageExports, type SharedLocator,
  type ParameterType, type TestCase, type TestCheck, type TestDownload, type TestSuite} from './pytest';
import {identifier} from './python-names';
import {generateSource, projectClassName} from './python';
import {readPageModel} from './review';
import {artifactValueReferences, type ArtifactConsumer, type RuntimeArtifact, type RuntimeArtifacts} from './runtime-artifact';
import {readRecordedStep, readRecordingIdentity, readWorkflow, recordingRoute, recordingToken, workflowLimit, workflowModel, type RecordedStep, type Workflow} from './workflow';

export interface SavedPage {id: string; name: string; model: PageModel; routePattern?: string; recordingState?: string; description?: string}
type Interaction = Omit<RecordedStep, 'locator' | 'tag' | 'approved' | 'identity'>;
export type ProjectStep = {action: 'navigation'; navigation?: RecordedStep['navigation']; path?: string} | (Interaction & {page: string; element: string});
export type SavedWorkflowStep = ProjectStep & {id: string};
export interface SavedWorkflow {id: string; name: string; steps: SavedWorkflowStep[]}
type SavedCheckTarget<T> = T extends {step: number} ? Omit<T, 'step' | 'after'> & {source: string} : Omit<T, 'after'>;
export type SavedCheck = SavedCheckTarget<TestCheck> & {id: string};
export type {ArtifactConsumer, RuntimeArtifact, RuntimeArtifacts} from './runtime-artifact';
export interface SavedParameter {id: string; name: string; type: ParameterType; column: string}
export interface DatasetColumn {id: string; name: string}
export type SavedVariant = TestCase['variants'][number] & {name: string};
export interface SavedDataset {id: string; name: string; columns: DatasetColumn[]; variants: SavedVariant[]}
export type SavedAssertion = PageCheck | (ElementCheck & SavedTarget);
export type TestSequenceStep = {id: string} & (
  | {kind: 'action'; action: ProjectStep}
  | {kind: 'workflow'; workflow: string}
  | {kind: 'assertion'; assertion: SavedAssertion}
);
export interface SavedTest {
  id: string;
  sequence: TestSequenceStep[];
  dataset: string;
  inputColumns?: Record<string, string>;
  parameters?: SavedParameter[];
  runtime?: RuntimeArtifacts;
  definition: Omit<TestCase, 'workflow' | 'variants' | 'checks' | 'download' | 'crossDocument'> & {
    checks?: SavedCheck[];
  };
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
export const projectSchemaVersion = 3;
export interface ProjectLibrary {schemaVersion: typeof projectSchemaVersion; revision: number; active?: string; projects: Project[]}

export const projectStorageKey = 'pom.projects.v1';
export const newArtifactId = () => crypto.randomUUID();
export const emptyLibrary: ProjectLibrary = {schemaVersion: projectSchemaVersion, revision: 0, projects: []};
export const projectLimit = 4_000_000;
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
export function id(value: unknown): string {
  if (typeof value !== 'string' || !uuid.test(value)) throw Error('Invalid project artifact identifier.');
  return value;
}
export function isArtifactId(value: unknown): value is string {
  return typeof value === 'string' && uuid.test(value);
}

export function readParameters(value: unknown): SavedParameter[] {
  const items = distinct(list(value, 40).map(input => {
    const {id: key, name: label, type, column} = row(input);
    if (!parameterTypes.includes(type as ParameterType)) throw Error('Choose a parameter type and a valid dataset column.');
    const display = name(label);
    return {id: id(key), name: display, type: type as ParameterType, column: id(column)};
  }));
  if (new Set(items.map(item => identifier(item.name))).size !== items.length) {
    throw Error('Use parameter names with distinct generated identifiers.');
  }
  return items;
}

export function parameterName(parameters: SavedParameter[], reference: string): string {
  return isArtifactId(reference) ? identifier(lookup(parameters, reference, 'test parameter').name) : reference;
}

export function bindParameters(steps: ProjectStep[], parameters: SavedParameter[]): ProjectStep[] {
  return steps.map(step => 'parameter' in step && step.parameter
    ? {...step, parameter: parameterName(parameters, step.parameter)} : step);
}
export function actionOccurrence(value: unknown): string {
  if (typeof value !== 'string') throw Error('Select an action occurrence.');
  const [entry, action, extra] = value.split('/');
  if (extra !== undefined) throw Error('Select an action occurrence.');
  id(entry);
  if (action !== '0') id(action);
  return value;
}

export function resolveDocumentProducers(
  expanded: ReturnType<typeof expandTestSequence>,
  artifacts: readonly {id: string; source: string}[],
) {
  const byOccurrence = new Map(expanded.map((item, index) => [item.id, {action: item.action, step: index + 1}]));
  const used = new Set<string>();
  const positions = new Map<string, number>();
  for (const artifact of artifacts) {
    const source = actionOccurrence(artifact.source);
    const occurrence = byOccurrence.get(source);
    if (!occurrence) return {issue: 'missing-producer', artifact} as const;
    if (occurrence.action.action !== 'download') return {issue: 'invalid-producer', artifact} as const;
    if (used.has(source)) return {issue: 'duplicate-producer', artifact} as const;
    used.add(source);
    positions.set(source, occurrence.step);
  }
  return {positions};
}

export function readRuntimeArtifacts(input: unknown): RuntimeArtifacts {
  const {artifacts, consumers} = row(input);
  return {
    artifacts: distinct(list(artifacts, 20).map(item => {
      const value = row(item);
      if ('step' in value || 'after' in value || 'sha256Variable' in value) throw Error('Use stable runtime bindings.');
      const {id: key, name: label, source, maxBytes, pdf, xlsx} = value;
      return {id: id(key), name: name(label), source: actionOccurrence(source), ...readDownload({maxBytes, pdf, xlsx})!};
    })),
    consumers: distinct(list(consumers, 20).map((item): ArtifactConsumer => {
      const value = row(item);
      const base = {id: id(value.id), after: actionOccurrence(value.after)};
      if (value.kind === 'validate') {
        const {sha256Variable} = readDownload({maxBytes: 1, sha256Variable: value.sha256Variable})!;
        return {...base, kind: 'validate', artifact: id(value.artifact), ...(sha256Variable && {sha256Variable})};
      }
      if (value.kind !== 'compare') throw Error('Choose an artifact consumer kind.');
      const {id: _id, ...comparison} = required(readDocumentAssertions([{...row(value.comparison), id: base.id}], isArtifactId)[0]);
      return {...base, kind: 'compare', comparison};
    })),
  };
}

export function downloadArtifacts(source: string, config: TestDownload, prior?: RuntimeArtifacts): RuntimeArtifacts {
  const {sha256Variable, ...profile} = config;
  const artifact = {id: prior?.artifacts[0]?.id ?? newArtifactId(), name: prior?.artifacts[0]?.name ?? 'Download', source, ...profile};
  return {artifacts: [artifact], consumers: [{id: prior?.consumers[0]?.id ?? newArtifactId(),
    kind: 'validate', artifact: artifact.id, after: source, ...(sha256Variable && {sha256Variable})}]};
}

export function comparisonArtifacts(plan: CrossDocumentPlan, sourceFor: (step: number) => string): RuntimeArtifacts {
  const artifacts = plan.artifacts.map(({name, step, maxBytes, ...item}): RuntimeArtifact => ({
    id: newArtifactId(), name, source: sourceFor(step), maxBytes,
    ...(item.format === 'pdf' ? {pdf: item.profile} : {xlsx: item.profile}),
  }));
  const last = plan.artifacts.reduce((max, artifact) => Math.max(max, artifact.step), 0);
  const reference = (ref: DocumentAssertion['left']) => ({...ref, artifact: required(artifacts[
    plan.artifacts.findIndex(artifact => artifact.id === ref.artifact)]).id});
  return {artifacts, consumers: plan.assertions.map(({id: _id, left, right, ...spec}) => ({
    kind: 'compare', id: newArtifactId(), after: sourceFor(last), comparison: {...spec, left: reference(left), right: reference(right)},
  }))};
}

export function artifactReferences(test: Pick<SavedTest, 'id' | 'runtime'>, runtime = test.runtime) {
  return {
    producers: (runtime?.artifacts ?? []).map(artifact => ({test: test.id, artifact: artifact.id, source: artifact.source})),
    consumers: (runtime?.consumers ?? []).map(consumer => ({test: test.id, consumer: consumer.id, after: consumer.after,
      artifacts: consumer.kind === 'validate' ? [consumer.artifact] : [consumer.comparison.left.artifact, consumer.comparison.right.artifact]})),
  };
}

export function artifactUsage(test: Pick<SavedTest, 'id' | 'runtime'>, artifact: string, overlay = test.runtime) {
  return artifactReferences(test, overlay).consumers.filter(item => item.artifacts.includes(artifact));
}

export function copyRuntimeArtifacts(runtime: RuntimeArtifacts, occurrence = (key: string) => key): RuntimeArtifacts {
  const copy = structuredClone(runtime);
  const keys = new Map(copy.artifacts.map(item => [item.id, newArtifactId()]));
  const copyReference = (ref: DocumentAssertion['left']) => ({...ref, artifact: keys.get(ref.artifact)!});
  return {
    artifacts: copy.artifacts.map(item => ({...item, id: keys.get(item.id)!, source: occurrence(item.source)})),
    consumers: copy.consumers.map(item => item.kind === 'validate'
      ? {...item, id: newArtifactId(), after: occurrence(item.after), artifact: keys.get(item.artifact)!}
      : {...item, id: newArtifactId(), after: occurrence(item.after), comparison: {...item.comparison,
        left: copyReference(item.comparison.left), right: copyReference(item.comparison.right)}}),
  };
}

export function duplicateRuntimeArtifact(artifact: RuntimeArtifact, source: string): RuntimeArtifact {
  return {...structuredClone(artifact), id: newArtifactId(), source: actionOccurrence(source)};
}

export function resolveRuntimeOperations(expanded: ReturnType<typeof expandTestSequence>, runtime?: RuntimeArtifacts):
  {issue: import('./ordered-execution').ExecutionIssue; boundaries?: never} |
  {issue?: never; boundaries: Map<string, RuntimeOperation[]>} {
  const boundaries = new Map<string, RuntimeOperation[]>();
  if (!runtime) return {boundaries};
  const producers = resolveDocumentProducers(expanded, runtime.artifacts);
  if (producers.issue) return {issue: {code: 'invalid-reference', artifact: producers.artifact.id,
    step: producers.artifact.source, path: producers.issue}};
  const positions = new Map(expanded.map((step, index) => [step.id, index + 1]));
  const profiles = runtime.artifacts.flatMap((item): DocumentProfile[] => {
    const {id, name, maxBytes, pdf, xlsx} = item;
    if (pdf) return [{id, name, maxBytes, format: 'pdf', profile: pdf}];
    if (xlsx) return [{id, name, maxBytes, format: 'xlsx', profile: xlsx}];
    return [];
  });
  for (const reference of artifactReferences({id: '', runtime}).consumers) {
    const boundary = positions.get(reference.after);
    if (boundary === undefined) return {issue: {code: 'invalid-reference', consumer: reference.consumer,
      step: reference.after, path: 'consumer.after'}};
    for (const key of reference.artifacts) {
      const artifact = runtime.artifacts.find(item => item.id === key);
      if (!artifact || producers.positions.get(artifact.source)! > boundary) {
        return {issue: {code: 'invalid-reference', artifact: key, consumer: reference.consumer, step: reference.after,
          path: artifact ? 'consumer.before-producer' : 'consumer.artifact'}};
      }
    }
    const consumer = runtime.consumers.find(item => item.id === reference.consumer);
    if (consumer?.kind === 'compare') {
      try {readDocumentAssertions([{id: consumer.id, ...consumer.comparison}], isArtifactId, profiles);}
      catch {
        return {issue: {code: 'invalid-reference', consumer: consumer.id, step: reference.after, path: 'consumer.comparison'}};
      }
    }
  }
  for (const artifact of runtime.artifacts) {
    boundaries.set(artifact.source, [{kind: 'download', id: 'artifact:' + artifact.id, occurrence: artifact.source, artifact}]);
  }
  for (const consumer of runtime.consumers) {
    const operations = boundaries.get(consumer.after) ?? [];
    if (consumer.kind === 'validate') {
      const artifact = runtime.artifacts.find(item => item.id === consumer.artifact)!;
      const values = artifactValueReferences(artifact, consumer.sha256Variable);
      operations.push({kind: 'validate', id: 'consumer:' + consumer.id, consumer,
        requires: [consumer.artifact], ...(values.length && {values})});
    } else {
      operations.push({kind: 'compare', id: 'consumer:' + consumer.id, consumer,
        requires: [consumer.comparison.left.artifact, consumer.comparison.right.artifact]});
    }
    boundaries.set(consumer.after, operations);
  }
  return {boundaries};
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

export function readDatasetVariants(input: unknown): SavedDataset['variants'] {
  const variants = list(input, 20).map(variant => {
    const {id: key, name: label, variables, pdfVariables, xlsxVariables} = row(variant);
    const env = (map: unknown, columns = false): Record<string, string> => {
      const pairs = Object.entries(row(map));
      if (pairs.length > workflowLimit || pairs.some(([parameter, variable]) => !(columns ? isArtifactId(parameter) : /^[a-zA-Z][a-zA-Z0-9_]{0,63}$/.test(parameter)) ||
        typeof variable !== 'string' || !/^[A-Z][A-Z0-9_]{0,63}$/.test(variable))) throw Error('Datasets must use environment references.');
      return Object.fromEntries(pairs) as Record<string, string>;
    };
    return {id: id(key), name: name(label), variables: env(variables, true), ...(pdfVariables === undefined ? {} : {pdfVariables: env(pdfVariables)}),
      ...(xlsxVariables === undefined ? {} : {xlsxVariables: env(xlsxVariables)})};
  });
  if (!variants.length) throw Error('Add at least one test data variant.');
  if (new Set(variants.map(variant => identifier(variant.name))).size !== variants.length) {
    throw Error('Choose variant names that produce distinct pytest identifiers.');
  }
  return distinct(variants);
}

export function readDatasetColumns(input: unknown): DatasetColumn[] {
  return distinct(list(input, workflowLimit).map(value => {
    const column = row(value);
    return {id: id(column.id), name: name(column.name)};
  }));
}

export function readInputColumns(input: unknown): Record<string, string> {
  const entries = Object.entries(row(input));
  if (entries.length > workflowLimit || entries.some(([key]) => !/^[a-z][a-z0-9_]{0,47}$/.test(key))) {
    throw Error('Choose valid workflow input bindings.');
  }
  return Object.fromEntries(entries.map(([key, value]) => [key, id(value)]));
}

export function workflowInputSlots(actions: ProjectStep[]): string[] {
  return [...new Set(actions.flatMap((action, index) => {
    const slot = workflowInputSlot(action, index);
    return slot === undefined ? [] : [slot];
  }))];
}

function workflowInputSlot(action: ProjectStep, index: number) {
  const parameter = 'parameter' in action ? action.parameter : undefined;
  if (['fill', 'select', 'upload'].includes(action.action) && !isArtifactId(parameter)) {
    return parameter || 'value_' + (index + 1);
  }
}

export function datasetReferences(test: Pick<SavedTest, 'id' | 'dataset' | 'inputColumns' | 'parameters'>) {
  return [
    ...Object.entries(test.inputColumns ?? {}).map(([key, column]) => ({
      test: test.id, dataset: test.dataset, column, path: 'inputColumns.' + key,
    })),
    ...(test.parameters ?? []).map(parameter => ({
      test: test.id, dataset: test.dataset, column: parameter.column, path: 'parameters.' + parameter.id + '.column',
    })),
  ];
}

export function datasetUsage(project: Project, dataset: SavedDataset, overlay?: SavedTest) {
  const consumers = project.tests.filter(test => test.id !== overlay?.id);
  if (overlay) consumers.push(overlay);
  const tests = consumers.filter(test => test.dataset === dataset.id);
  return {tests, columns: tests.flatMap(datasetReferences), variants: dataset.variants.flatMap(variant =>
    Object.keys(variant.variables).map(column => ({dataset: dataset.id, variant: variant.id, column, path: 'variables.' + column})))};
}

// Portable defaults are used only when authoring a new dataset.
export function datasetDefaults(variants: TestCase['variants'], existing: Record<string, string> = {}) {
  const inputColumns = Object.fromEntries(Object.keys(variants[0]?.variables ?? {})
    .map(key => [key, Object.hasOwn(existing, key) ? required(existing[key]) : newArtifactId()]));
  const columns = [...new Map(Object.entries(inputColumns).map(([name, id]) => [id, {id, name}])).values()];
  return {inputColumns, columns, variants: variants.map(({id: name, variables, ...overrides}) => ({
    ...overrides, id: newArtifactId(), name,
    variables: Object.fromEntries(Object.entries(variables).map(([key, value]) => [required(inputColumns[key]), value])),
  }))};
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

export function resolveWorkflow(project: Project, record: Pick<SavedWorkflow, 'name'> & {steps: ProjectStep[]}): Workflow {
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
  const steps = recording.steps.map((step, index): SavedWorkflowStep => {
    const id = newArtifactId();
    if (step.action === 'navigation') return {id, action: 'navigation', ...(step.navigation ? {navigation: step.navigation, path: step.path} : {})};
    if (!step.approved || !step.locator) throw Error(`Approve recorded target for step ${index + 1}.`);
    const matches = recordingTargets(project, step);
    const target = assignments[index] ?? (matches.length === 1 ? matches[0] : undefined);
    if (!target) throw Error(`Step ${index + 1} has ${matches.length} saved matches. Assign its page and element explicitly.`);
    return {id, ...target, action: step.action, ...(step.parameter ? {parameter: step.parameter} : {}),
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
    if (matches.length === 1) {targets[index] = required(matches[0]); continue;}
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
  const record = lookup(project.workflows, workflowId, 'workflow');
  const workflow = resolveWorkflow(project, record);
  const last = record.steps.at(-1);
  const {workflow: _snapshot, variants, checks: _checks, crossDocument: _crossDocument, download, ...definition} =
    defaultTestCase(workflow, last?.action === 'download');
  const {inputColumns, ...data} = datasetDefaults(variants);
  const dataset = {id: newArtifactId(), name: name(title), ...data};
  const invocation = newArtifactId();
  const test: SavedTest = {id: newArtifactId(), sequence: [{id: invocation, kind: 'workflow', workflow: workflowId}],
    dataset: dataset.id, inputColumns, definition: {...definition, name: identifier(title)},
    ...(download && last ? {runtime: downloadArtifacts(invocation + '/' + last.id, download)} : {})};
  return {dataset, test};
}

export function resolveSuite(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>): TestSuite;
export function resolveSuite(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>, format: 'ordered'): OrderedSuite;
export function resolveSuite(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>, format?: 'ordered') {
  const ordered = lowerOrderedSuite(project, suite);
  if (format === 'ordered') return ordered;
  const {name, baseUrlVariable, mode, fixture} = ordered;
  return readTestSuite({schemaVersion: 1, name, baseUrlVariable, mode, fixture, cases: ordered.cases.map(portableTestCase)});
}

export function lowerOrderedSuite(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>): OrderedSuite {
  const cases = suite.tests.map((key): OrderedCase => {
      const test = lookup(project.tests, key, 'test case');
      const sequence = testSequence(test);
      const firstWorkflow = sequence.find(step => step.kind === 'workflow');
      const source = {id: test.id, name: firstWorkflow
        ? lookup(project.workflows, firstWorkflow.workflow, 'workflow').name : test.definition.name};
      const expanded = expandTestSequence(project, sequence);
      const parameters = readParameters(test.parameters ?? []);
      const rawActions = expanded.map(item => item.action);
      const workflow = resolveWorkflow(project, {...source, steps: bindParameters(rawActions, parameters)});
      const dataset = lookup(project.datasets, test.dataset, 'dataset');
      const namedInputs = workflowInputSlots(rawActions);
      const bindings = new Map([...namedInputs].map(key => [key, test.inputColumns?.[key]]));
      for (const parameter of parameters) {
        const key = identifier(parameter.name);
        if (bindings.has(key)) throw Error('Choose a parameter name distinct from the other inputs.');
        bindings.set(key, parameter.column);
      }
      const columns = new Set(dataset.columns.map(column => column.id));
      for (const reference of datasetReferences(test)) {
        if (!columns.has(reference.column)) throw Error(`Test ${reference.test} field ${reference.path} references a column outside dataset ${dataset.id}.`);
      }
      for (const [key, column] of bindings) {
        if (!column || !columns.has(column)) throw Error(`Test ${test.id} input ${key} requires a column from dataset ${dataset.id}.`);
      }
      const slots = [...bindings].map(([slot, column]) => {
        const parameter = parameters.find(item => identifier(item.name) === slot);
        return {slot, column: column!, type: parameter?.type ?? 'string', ...(parameter && {parameter: parameter.id})} as const;
      });
      const variants = dataset.variants.map(({id, name, variables, pdfVariables, xlsxVariables}) => {
        const values = slots.map(({column}) => {
          const variable = variables[column];
          if (typeof variable !== 'string' || !/^[A-Z][A-Z0-9_]{0,63}$/.test(variable)) {
            throw Error(`invalid-reference: test ${test.id}, dataset ${dataset.id}, variant ${id}, column ${column}`);
          }
          return {column, reference: {kind: 'environment' as const, name: variable}};
        });
        return {id, name: identifier(name), values: [...new Map(values.map(value => [value.column, value])).values()],
          ...(pdfVariables && {pdfVariables}), ...(xlsxVariables && {xlsxVariables})};
      });
      const runtime = resolveRuntimeOperations(expanded, test.runtime);
      if (runtime.issue) throw Error(`${runtime.issue.code}: ${runtime.issue.path} (${runtime.issue.consumer ?? runtime.issue.artifact})`);
      const valueFor = (reference: string): ValueReference => {
        const binding = slots.find(item => item.parameter === reference || item.slot === reference);
        if (!binding) throw Error(`invalid-reference: test ${test.id}, value binding ${reference}`);
        return binding.parameter ? {kind: 'parameter', id: binding.parameter, type: binding.type}
          : {kind: 'workflow-input', slot: binding.slot, type: binding.type};
      };
      const actions = new Map(expanded.map(({id}, index) => [id, {action: required(workflow.steps[index]), index}]));
      const byEntry = new Map<string, typeof expanded>();
      for (const item of expanded) {
        const key = required(item.id.split('/')[0]);
        const group = byEntry.get(key) ?? [];
        group.push(item);
        byEntry.set(key, group);
      }
      const operations: ExecutionOperation[] = [];
      const terminal: ExecutionOperation[] = [];
      let occurrence: string | undefined;
      for (const check of distinct(test.definition.checks ?? [])) {
        const {id: checkId, ...spec} = check;
        id(checkId);
        if ('step' in spec || 'after' in spec) throw Error('Use a stable action reference for a saved assertion.');
        const source = 'source' in spec ? actionOccurrence(spec.source) : undefined;
        if (source && !actions.has(source)) throw Error(`invalid-reference: check ${checkId}, occurrence ${source}`);
        const config = {...readCheckExpectation(spec, true), ...('locator' in spec && {locator: spec.locator})};
        terminal.push({kind: 'check', id: 'check:' + checkId, check: config, target: source,
          value: checkValue(config, valueFor)});
      }
      for (const entry of sequence) {
        if (entry.kind === 'assertion') {
          const check = 'parameter' in entry.assertion ? {...entry.assertion,
            parameter: parameterName(parameters, entry.assertion.parameter)} : entry.assertion;
          const config = 'page' in check ? (() => {
            const {page, element, ...spec} = check;
            const [target] = resolveWorkflow(project, {...source, steps: [{action: 'assert', page, element}]}).steps;
            if (target === undefined) throw Error('Missing target.');
            return {...spec, locator: target.locator!};
          })() : check;
          const isTerminal = occurrence === expanded.at(-1)?.id;
          const operation = {kind: 'assertion' as const, id: 'assertion:' + entry.id, check: config, after: occurrence,
            value: checkValue(config, valueFor), ...(isTerminal && {terminal: true as const})};
          // Existing end-of-workflow checks run before the renderer's terminal downloads.
          if (isTerminal) terminal.push(operation);
          else operations.push(operation);
          continue;
        }
        for (const item of byEntry.get(entry.id) ?? []) {
          const {action, index} = actions.get(item.id)!;
          occurrence = item.id;
          const boundary = runtime.boundaries.get(occurrence) ?? [];
          const download = boundary.find(item => item.kind === 'download');
          const slot = workflowInputSlot(item.action, index);
          const value = 'parameter' in item.action && isArtifactId(item.action.parameter) ? valueFor(item.action.parameter)
            : slot === undefined ? undefined : valueFor(slot);
          operations.push(download ? {...download, action} : {kind: 'action', id: 'action:' + occurrence, occurrence, action, value},
            ...boundary.filter(item => item.kind !== 'download'));
        }
      }
      if (terminal.length) operations.splice(trailingCheckIndex(operations), 0, ...terminal);
      const plan = {id: test.id, name: test.definition.name, workflow: {name: workflow.name, schemaVersion: workflow.schemaVersion},
        markers: test.definition.markers, dataset: dataset.id, slots, variants, operations};
      validateOperationOrder(plan);
      requireSupportedOperations(plan);
      return plan;
    });
  const ordered: OrderedSuite = {schemaVersion: 1, kind: 'ordered-pytest', project: project.id,
    name: identifier(suite.name), baseUrlVariable: project.baseUrlVariable, mode: project.mode, fixture: project.fixture,
    profile: project.profile, cases};
  validateOrderedSuite(ordered);
  return structuredClone(ordered);
}

export function expandTestSequence(project: Project, sequence: TestSequenceStep[]) {
  return sequence.flatMap(step => {
    if (step.kind === 'action') return [{id: step.id + '/0', action: step.action}];
    if (step.kind !== 'workflow') return [];
    return lookup(project.workflows, step.workflow, 'workflow').steps.map(({id, ...action}) =>
      ({id: step.id + '/' + id, action}));
  });
}

export function testSequence(test: SavedTest): TestSequenceStep[] {
  return test.sequence;
}

export function copyProjectTest(original: SavedTest, title: string): SavedTest {
  const test = structuredClone(original);
  const entries = new Map(test.sequence.map(entry => [entry.id, newArtifactId()]));
  const parameters = new Map((test.parameters ?? []).map(parameter => [parameter.id, newArtifactId()]));
  const occurrence = (value: string) => {
    const [entry, local] = value.split('/');
    if (entry === undefined) throw Error('Missing entry.');
    return entries.get(entry)! + '/' + local;
  };
  const parameterBinding = <T extends {parameter?: string}>(input: T): T =>
    input.parameter && parameters.has(input.parameter) ? {...input, parameter: parameters.get(input.parameter)} : input;
  return {...test, id: newArtifactId(), parameters: test.parameters?.map(parameter => ({...parameter, id: parameters.get(parameter.id)!})),
    sequence: test.sequence.map(entry => {
      const id = entries.get(entry.id)!;
      if (entry.kind === 'action' && 'parameter' in entry.action) return {...entry, id, action: parameterBinding(entry.action)};
      if (entry.kind === 'assertion' && 'parameter' in entry.assertion) return {...entry, id, assertion: parameterBinding(entry.assertion)};
      return {...entry, id};
    }),
    definition: {...test.definition, name: identifier(title), checks: test.definition.checks?.map(check => ({
      ...check, id: newArtifactId(), ...('source' in check && {source: occurrence(check.source)}),
    }))},
    runtime: test.runtime && copyRuntimeArtifacts(test.runtime, occurrence),
  };
}

export function testWorkflowIds(test: SavedTest): string[] {
  return sequenceReferences(testSequence(test)).workflows.map(item => item.workflow);
}

// Allocate against the whole catalog so an overlapping export cannot rename a dependency.
function pageNames(pages: SavedPage[]) {
  const counts = new Map<string, number>();
  const increment = (key: string) => counts.set(key, (counts.get(key) ?? 0) + 1);
  const names = distinct(pages).map(({id, name, model}) => {
    let module = identifier(name).replace(/_+/g, '_').slice(0, 60).replace(/_$/, '');
    if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/.test(module)) module = 'page_' + module;
    const className = projectClassName(model.className);
    increment('module:' + module);
    increment('class:' + className);
    return {id, module, className};
  });
  for (const item of names) {
    const suffix = '__' + item.id.replaceAll('-', '');
    if (counts.get('module:' + item.module)! > 1) item.module += suffix;
    if (counts.get('class:' + item.className)! > 1) {
      item.className += suffix;
      while (counts.has('class:' + item.className)) item.className += '_';
    }
  }
  return names.sort((a, b) => a.id.localeCompare(b.id));
}

export function generateProject(project: Project, suite: Pick<SavedSuite, 'name' | 'tests'>) {
  const plans = lowerOrderedSuite(project, suite);
  const tests = suite.tests.map(key => lookup(project.tests, key, 'test case'));
  const targets = tests.map((test, index) => {
    const actions = expandTestSequence(project, testSequence(test));
    const byOccurrence = new Map(actions.map(({id, action}) => [id, 'page' in action ? action : undefined]));
    const assertions = new Map<string, SavedTarget>(test.sequence.flatMap(entry => entry.kind === 'assertion' && 'page' in entry.assertion
      ? [[`assertion:${entry.id}`, entry.assertion] as const] : []));
    const {operations} = required(plans.cases[index]);
    return {
      name: test.definition.name,
      actions: operations.flatMap(operation => operation.kind === 'action' || operation.kind === 'download'
        ? [byOccurrence.get(operation.occurrence)] : []),
      checks: [...operations.filter(operation => operation.kind === 'check'),
        ...operations.filter(operation => operation.kind === 'assertion')].map(operation =>
        operation.kind === 'check' && operation.target ? byOccurrence.get(operation.target) : assertions.get(operation.id)),
    };
  });
  const selected = new Map<string, Set<string>>();
  for (const target of targets.flatMap(item => [...item.actions, ...item.checks])) {
    if (!target) continue;
    const elements = selected.get(target.page) ?? new Set();
    elements.add(target.element);
    selected.set(target.page, elements);
  }
  const pages: ProjectPageExports['files'] = {};
  const members = new Map<string, Map<string, SharedLocator>>();
  const mappings = pageNames(project.pages).filter(page => selected.has(page.id));
  for (const {id, module, className} of mappings) {
    const {model} = lookup(project.pages, id, 'page object');
    const selectedElements = selected.get(id)!;
    const pageProfile = {...project.profile, options: {...project.profile.options, navigationPath: '',
      baseClass: '', baseModule: '', superPage: false, superRoot: false, forwardBaseDependencies: false, dependencies: [], logger: ''}};
    const output = generateSource({className, url: model.url,
      elements: model.elements.filter(element => selectedElements.has(element.id)).map(element => ({...element, selected: true})),
      generation: {assertions: false, interactions: false, methods: []}}, 'browser', pageProfile);
    pages[`pom_pages/${module}.py`] = output.source;
    members.set(id, new Map([...output.members].map(([element, member]) =>
      [element, {module, className, member}])));
  }
  const bind = (target?: SavedTarget) => {
    if (!target) return undefined;
    const member = members.get(target.page)?.get(target.element);
    if (!member) throw Error(`Missing generated element ${target.element} on page ${target.page}.`);
    return member;
  };
  const cases = new Map(targets.map(({name, actions, checks}) => [name, {actions: actions.map(bind), checks: checks.map(bind)}]));
  for (const plan of plans.cases) {
    const document = comparisonDocument(plan);
    if (document) pages[`document-plans/${plan.name}.json`] = JSON.stringify(document, null, 2) + '\n';
  }
  const files = generateOrderedPytest(plans, {files: pages, cases});
  const ownership: unknown = JSON.parse(required(files['test-manifest.json']));
  row(ownership).project = {id: project.id, pages: mappings, suite: 'id' in suite ? suite.id : undefined, tests: tests.map((test, index) => ({
    id: test.id, name: test.definition.name, workflows: testWorkflowIds(test),
    pages: [...new Set([...required(targets[index]).actions, ...required(targets[index]).checks].flatMap(target => target ? [target.page] : []))].sort(),
    dataset: test.dataset, files: [`tests/test_${test.definition.name}.py`, `pom_workflows/${test.definition.name}.py`,
      ...new Set([...cases.get(test.definition.name)!.actions, ...cases.get(test.definition.name)!.checks]
        .flatMap(target => target ? [`pom_pages/${target.module}.py`] : []))],
  }))};
  files['test-manifest.json'] = JSON.stringify(ownership, null, 2) + '\n';
  return files;
}

export function sequenceReferences(sequence: TestSequenceStep[]) {
  const targets: {entry: string; target: SavedTarget}[] = [];
  const workflows: {entry: string; workflow: string}[] = [];
  for (const step of sequence) {
    if (step.kind === 'workflow') {
      workflows.push({entry: step.id, workflow: step.workflow});
    } else {
      const target = step.kind === 'action' ? step.action : step.assertion;
      if ('page' in target) targets.push({entry: step.id, target: {page: target.page, element: target.element}});
    }
  }
  return {targets, workflows};
}

export function testReferences(project: Project, test: SavedTest) {
  const sequence = sequenceReferences(test.sequence);
  const invocations = new Map(sequence.workflows.map(item => [item.entry, item.workflow]));
  const expanded = expandTestSequence(project, test.sequence.filter(item => item.kind !== 'workflow' ||
    project.workflows.some(workflow => workflow.id === item.workflow)));
  const workflowTargets = expanded.flatMap(({id: occurrence, action}) => {
    const [entry, local] = occurrence.split('/');
    if (entry === undefined) throw Error('Missing entry.');
    const workflow = invocations.get(entry);
    return workflow && 'page' in action ?
      [{entry, workflow, action: local, occurrence, target: {page: action.page, element: action.element}}] : [];
  });
  const parameters = [
    ...expanded.flatMap(({id: occurrence, action}) => 'parameter' in action && action.parameter ?
      [{entry: occurrence.split('/')[0], occurrence, parameter: action.parameter}] : []),
    ...test.sequence.flatMap(entry => entry.kind === 'assertion' && 'parameter' in entry.assertion ?
      [{entry: entry.id, parameter: entry.assertion.parameter}] : []),
  ];
  const inputs = expanded.flatMap(({id: occurrence, action}, index) => {
    const slot = workflowInputSlot(action, index);
    return slot === undefined ? [] : [{occurrence, slot, column: test.inputColumns?.[slot]}];
  });
  return {test: test.id, dataset: test.dataset, ...sequence, workflowTargets, columns: datasetReferences(test),
    parameters, inputs, artifacts: artifactReferences(test), checks: (test.definition.checks ?? []).flatMap(check =>
      'source' in check ? [{check: check.id, occurrence: check.source}] : []),
    suites: project.suites.filter(suite => suite.tests.includes(test.id)).map(suite => suite.id)};
}

export function workflowTargetsFor(workflow: SavedWorkflow) {
  return workflow.steps.flatMap(step => 'page' in step ?
    [{workflow: workflow.id, action: step.id, target: {page: step.page, element: step.element}}] : []);
}

export function workflowUsage(project: Project, workflow: string) {
  return project.tests.flatMap(test => sequenceReferences(test.sequence).workflows
    .filter(reference => reference.workflow === workflow).map(reference => ({test: test.id, ...reference})));
}

export function pageDependents(project: Project, page: string, element?: string) {
  return project.workflows.filter(workflow => workflowTargetsFor(workflow).some(({target}) =>
    matchesTarget(target, page, element)));
}

function matchesTarget(target: SavedTarget, page: string, element?: string) {
  return target.page === page && (element === undefined || target.element === element);
}

export function pageUsage(project: Project, page: string, element?: string) {
  const workflows = pageDependents(project, page, element);
  const workflowReferences = workflows.flatMap(workflowTargetsFor).filter(({target}) => matchesTarget(target, page, element));
  const ids = new Set(workflows.map(item => item.id));
  const references = project.tests.flatMap(test => {
    const refs = testReferences(project, test);
    return [...refs.targets, ...refs.workflowTargets.filter(item => ids.has(item.workflow))]
      .filter(({target}) => matchesTarget(target, page, element)).map(reference => ({test: test.id, ...reference}));
  });
  const consumers = new Set(references.map(item => item.test));
  return {workflows, tests: project.tests.filter(test => consumers.has(test.id)), references, workflowReferences};
}

export function affectedTests(project: Project, page: string, element?: string) {
  return pageUsage(project, page, element).tests;
}

function readSteps(input: unknown): ProjectStep[] {
  return list(input, workflowLimit).map((source): ProjectStep => {
    const step = row(source);
    if (step.action === 'navigation') return {action: 'navigation', ...(step.navigation === undefined ? {} : {navigation: step.navigation as RecordedStep['navigation'], path: step.path as string})};
    return {page: id(step.page), element: id(step.element), action: step.action as Interaction['action'],
      key: step.key as Interaction['key'], parameter: step.parameter as Interaction['parameter'], popup: step.popup as Interaction['popup']};
  });
}

export function readAssertion(input: unknown): SavedAssertion {
  const check = row(input);
  const spec = readCheckExpectation(check, true);
  return spec.kind === 'title' || spec.kind === 'url' ? spec : {...spec, page: id(check.page), element: id(check.element)};
}

export function readTestSequence(input: unknown): TestSequenceStep[] {
  const sequence = distinct(list(input, workflowLimit + 20).map((entry): TestSequenceStep => {
    const item = row(entry);
    const key = id(item.id);
    if (item.kind === 'workflow') return {id: key, kind: item.kind, workflow: id(item.workflow)};
    if (item.kind === 'assertion') return {id: key, kind: item.kind, assertion: readAssertion(item.assertion)};
    if (item.kind === 'action') return {id: key, kind: item.kind, action: required(readSteps([item.action])[0])};
    throw Error('Unsupported test sequence step.');
  }));
  return sequence;
}

function readSavedDefinition(input: unknown): SavedTest['definition'] {
  const value = row(input);
  if ('download' in value || 'crossDocument' in value) throw Error('Use canonical runtime artifacts.');
  return value as unknown as SavedTest['definition'];
}

export function readProject(input: unknown): Project {
  const value = row(input);
  const project: Project = {id: id(value.id), name: name(value.name), ...readExecutionSettings(value),
    profile: readGenerationProfile(value.profile),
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
      const actions = list(item.steps, workflowLimit);
      const steps = distinct(readSteps(actions).map((action, index) => ({...action, id: id(row(actions[index]).id)})));
      return {id: id(item.id), name: name(item.name), steps};
    })),
    datasets: distinct(list(value.datasets).map(entry => {
      const item = row(entry);
      const columns = readDatasetColumns(item.columns);
      const variants = readDatasetVariants(item.variants);
      for (const variant of variants) {
        if (Object.keys(variant.variables).some(key => !columns.some(column => column.id === key))) {
          throw Error(`Variant ${variant.id} references a column outside dataset ${id(item.id)}.`);
        }
      }
      return {id: id(item.id), name: name(item.name), columns, variants};
    })),
    tests: distinct(list(value.tests).map(entry => {
      const item = row(entry);
      if (['workflow', 'additionalWorkflows', 'actions', 'assertions'].some(field => field in item)) {
        throw Error('Use the current test sequence representation.');
      }
      return {id: id(item.id), sequence: readTestSequence(item.sequence), dataset: id(item.dataset),
        ...(item.inputColumns === undefined ? {} : {inputColumns: readInputColumns(item.inputColumns)}),
        ...(item.parameters === undefined ? {} : {parameters: readParameters(item.parameters)}),
        ...(item.runtime === undefined ? {} : {runtime: readRuntimeArtifacts(item.runtime)}),
        definition: readSavedDefinition(item.definition)};
    })),
    suites: distinct(list(value.suites).map(entry => {
      const item = row(entry);
      const tests = list(item.tests, 30).map(id);
      if (new Set(tests).size !== tests.length) throw Error('Use distinct tests in a suite.');
      return {id: id(item.id), name: name(item.name), tests};
    })),
  };
  distinct(project.datasets.flatMap(dataset => dataset.columns));
  distinct(project.datasets.flatMap(dataset => dataset.variants));
  distinct(project.tests.flatMap(test => test.runtime?.artifacts ?? []));
  distinct(project.tests.flatMap(test => test.runtime?.consumers ?? []));
  project.workflows.forEach(workflow => resolveWorkflow(project, workflow));

  project.tests = project.tests.map(test => {
    distinct(testSequence(test));
    const plan = required(lowerOrderedSuite(project, {name: 'test', tests: [test.id]}).cases[0]);
    const checks = plan.operations.flatMap((op): SavedCheck[] => {
      if (op.kind !== 'check') return [];
      return [{...op.check, id: op.id.slice('check:'.length), ...(op.target && {source: op.target})} as SavedCheck];
    });
    return {...test, definition: {name: plan.name, markers: plan.markers, checks}};
  });
  if (new Set(project.tests.map(test => test.definition.name)).size !== project.tests.length) {
    throw Error('Use distinct generated test case names in this project.');
  }
  project.suites.forEach(suite => lowerOrderedSuite(project, suite));
  return project;
}

export function readLibrary(input: unknown): ProjectLibrary {
  if (JSON.stringify(input)?.length > projectLimit) throw Error('The local project library exceeds 4 MB.');
  const {schemaVersion, revision, active, projects: source} = row(input);
  if (schemaVersion !== projectSchemaVersion || typeof revision !== 'number' || !Number.isSafeInteger(revision) || revision < 0) {
    throw Error('Unsupported project library version.');
  }
  const projects = distinct(list(source, 20).map(readProject));
  const key = active === undefined ? undefined : lookup(projects, id(active), 'active project').id;
  return {schemaVersion: projectSchemaVersion, revision, projects, ...(key === undefined ? {} : {active: key})};
}
