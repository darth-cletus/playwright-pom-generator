import {required} from './required';
import {readCrossDocumentConfiguration, readDocumentAssertions, type CrossDocumentPlan} from './cross-document';
import {readGenerationProfile, type GenerationProfile} from './generation-profile';
import {readCheckExpectation, readDownload, type ElementCheck, type PageCheck, type ParameterType, type TestCase, type TestCheck} from './pytest';
import {locatorIsValid} from './locator';
import {readRecordedStep, type RecordedStep, type Workflow} from './workflow';
import {artifactValueReferences, type ArtifactConsumer, type RuntimeArtifact} from './runtime-artifact';

export type ValueReference =
  | {kind: 'literal'; value: string | number | boolean | null}
  | {kind: 'environment'; name: string; override?: 'pdf' | 'xlsx'}
  | {kind: 'parameter'; id: string; type: ParameterType}
  | {kind: 'workflow-input'; slot: string; type: ParameterType}
  | {kind: 'runtime-value'; operation: string; output: string; type: ParameterType};

type ValidateConsumer = Extract<ArtifactConsumer, {kind: 'validate'}>;
type CompareConsumer = Extract<ArtifactConsumer, {kind: 'compare'}>;
export type RuntimeOperation =
  | {kind: 'download'; id: string; occurrence: string; artifact: RuntimeArtifact}
  | {kind: 'validate'; id: string; consumer: ValidateConsumer; requires: [string]; values?: ValueReference[]}
  | {kind: 'compare'; id: string; consumer: CompareConsumer; requires: [string, string]};
type Action = {occurrence: string; action: RecordedStep};
type Check = PageCheck | (ElementCheck & {locator?: import('./locator').Locator});

export type ExecutionOperation =
  | ({kind: 'action'; id: string; value?: ValueReference; outputs?: {name: string; type: ParameterType}[]} & Action)
  | (Extract<RuntimeOperation, {kind: 'download'}> & Action)
  | Exclude<RuntimeOperation, {kind: 'download'}>
  | {kind: 'assertion' | 'check'; id: string; check: Check; target?: string; after?: string;
      terminal?: true; value?: ValueReference};

export interface OrderedCase {
  id: string;
  name: string;
  workflow: Pick<Workflow, 'name' | 'schemaVersion'>;
  markers: string[];
  dataset: string;
  slots: {slot: string; column: string; type: ParameterType; parameter?: string}[];
  variants: {id: string; name: string; values: {column: string; reference: Extract<ValueReference, {kind: 'environment'}>}[];
    pdfVariables?: Record<string, string>; xlsxVariables?: Record<string, string>}[];
  operations: ExecutionOperation[];
}

export interface OrderedSuite {
  schemaVersion: 1;
  kind: 'ordered-pytest';
  project: string;
  name: string;
  baseUrlVariable: string;
  mode: 'standalone' | 'existing';
  fixture: string;
  profile: GenerationProfile;
  cases: OrderedCase[];
}

export type ExecutionIssue = {code: 'invalid-reference' | 'unsupported-execution'; artifact?: string; consumer?: string; step?: string; path: string};


export class UnsupportedExecutionError extends Error {
  constructor(readonly issue: Omit<ExecutionIssue, 'code'>) {
    super(`unsupported-execution: ${issue.path} (${issue.consumer ?? issue.artifact ?? issue.step})`);
  }
}

export function checkValue(check: Check, valueFor: (parameter: string) => ValueReference): ValueReference | undefined {
  if ('count' in check) return {kind: 'literal', value: check.count};
  if ('parameter' in check) return valueFor(check.parameter);
  if ('variable' in check) return {kind: 'environment', name: check.variable};
}

// Preserve the existing position of trailing checks without constructing a worker plan.
export function trailingCheckIndex(operations: readonly ExecutionOperation[]): number {
  const downloads = operations.filter(op => op.kind === 'download');
  const consumers = operations.filter(op => op.kind === 'validate' || op.kind === 'compare');
  if (!downloads.length || !consumers.length) return operations.length;
  const first = operations.indexOf(required(downloads[0]));
  if (operations.slice(first).some(op => op.kind === 'action')) return operations.length;
  const last = downloads.at(-1)!.occurrence;
  if (consumers.some(op => op.consumer.after !== last)) return operations.length;
  if (downloads.length === 1) return consumers.length === 1 && required(consumers[0]).kind === 'validate' ? first : operations.length;
  if (downloads.length > 8 || consumers.some(op => op.kind !== 'compare')) return operations.length;
  return downloads.every(({artifact}) => {
    const profile = artifact.pdf ?? artifact.xlsx;
    return profile && profile.checks.every(check => check.variable === undefined && 'field' in check.target);
  }) ? first : operations.length;
}

// Optional CLI data only. This file is never an input to pytest execution.
export function comparisonDocument(plan: OrderedCase): CrossDocumentPlan | undefined {
  const consumers = plan.operations.filter(op => op.kind === 'compare');
  if (!consumers.length || trailingCheckIndex(plan.operations) === plan.operations.length) return;
  const downloads = plan.operations.filter(op => op.kind === 'download');
  const actions = plan.operations.flatMap(op => op.kind === 'action' || op.kind === 'download' ? [op.occurrence] : []);
  const portableId = (key: string) => 'id_' + key.replaceAll('-', '');
  return readCrossDocumentConfiguration({schemaVersion: 1,
    artifacts: downloads.map(({artifact, occurrence}) => ({
      id: portableId(artifact.id), name: artifact.name, maxBytes: artifact.maxBytes, step: actions.indexOf(occurrence) + 1,
      ...(artifact.pdf ? {format: 'pdf', profile: artifact.pdf} : {format: 'xlsx', profile: artifact.xlsx}),
    })),
    assertions: consumers.map(({consumer}) => ({
      ...consumer.comparison, id: portableId(consumer.id),
      left: {...consumer.comparison.left, artifact: portableId(consumer.comparison.left.artifact)},
      right: {...consumer.comparison.right, artifact: portableId(consumer.comparison.right.artifact)},
    })),
  }, 'step', step => ({step: step as number}));
}

export function requireSupportedOperations(plan: OrderedCase) {
  const future = plan.operations.find(operation =>
    (operation.kind === 'action' && !!operation.outputs?.length) ||
    ('value' in operation && operation.value?.kind === 'runtime-value'));
  if (future) throw new UnsupportedExecutionError({path: future.id});
}

// Explicit serialization to the standalone v1 recording format. Never used for project generation.
export function portableTestCase(plan: OrderedCase): TestCase {
  requireSupportedOperations(plan);
  const index = trailingCheckIndex(plan.operations);
  const start = plan.operations[index];
  const boundary = start?.kind === 'download' ? start.occurrence : undefined;
  const validation = plan.operations.find(op => op.kind === 'validate');
  const crossDocument = comparisonDocument(plan);
  if (!boundary && plan.operations.some(op => op.kind === 'download')) throw new UnsupportedExecutionError({path: 'runtime'});
  const download = start?.kind === 'download' && validation ? readDownload({...start.artifact,
    sha256Variable: validation.consumer.sha256Variable}) : undefined;
  const actions = plan.operations.filter(item => item.kind === 'action' || item.kind === 'download');
  const positions = new Map(actions.map((item, index) => [item.occurrence, index + 1]));
  const checks = plan.operations.filter((item): item is Extract<ExecutionOperation, {kind: 'assertion' | 'check'}> =>
    item.kind === 'assertion' || item.kind === 'check');
  const projectCheck = (item: typeof checks[number]): TestCheck => {
    const after = item.after === undefined ? 0 : positions.get(item.after)!;
    if (item.kind === 'assertion' && !item.terminal && boundary && after >= positions.get(boundary)!) {
      throw new UnsupportedExecutionError({path: item.id, step: item.after});
    }
    return {...item.check, ...(item.target && {step: positions.get(item.target)!}),
      ...(item.kind === 'assertion' && !item.terminal && {after})} as TestCheck;
  };
  return {name: plan.name, markers: plan.markers, workflow: {...plan.workflow, steps: actions.map(item => item.action)},
    variants: plan.variants.map(({name: id, values, pdfVariables, xlsxVariables}) => ({id, pdfVariables, xlsxVariables,
      variables: Object.fromEntries(plan.slots.map(slot => [slot.slot, values.find(value => value.column === slot.column)!.reference.name])),
    })),
    checks: [...checks.filter(item => item.kind === 'check'), ...checks.filter(item => item.kind === 'assertion')].map(projectCheck),
    parameterTypes: Object.fromEntries(plan.slots.filter(item => item.parameter).map(item => [item.slot, item.type])),
    ...(download && {download}), ...(crossDocument && {crossDocument})};
}

const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const occurrencePattern = new RegExp(uuid.source.slice(0, -1) + '/(?:0|' + uuid.source.slice(1, -1) + ')$');
const environment = /^[A-Z][A-Z0-9_]{0,63}$/;
const types = new Set(['string', 'integer', 'decimal', 'boolean']);
function invalid(test: string, source: string): never {
  throw Error(`invalid-plan: test ${test}, source ${source}`);
}

function shape(input: unknown, keys: string, test: string, source: string): asserts input is Record<string, unknown> {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
    Object.keys(input).some(key => !keys.split(' ').includes(key))) invalid(test, source);
}

export function validateOperationOrder(plan: OrderedCase): void {
  const seen = new Set<string>();
  const produced = new Map<string, RuntimeArtifact>();
  const occurrences = new Set<string>();
  const outputTypes = new Map<string, Map<string, ParameterType>>();
  let boundary: string | undefined;
  for (const operation of plan.operations) {
    const reject = () => invalid(plan.id, operation.id);
    if (!operation.id || seen.has(operation.id)) reject();
    seen.add(operation.id);
    function readValue(value: ValueReference) {
      switch (value.kind) {
        case 'environment':
          shape(value, 'kind name override', plan.id, operation.id);
          if (!environment.test(value.name) || (value.override !== undefined && !['pdf', 'xlsx'].includes(value.override))) reject();
          break;
        case 'literal':
          shape(value, 'kind value', plan.id, operation.id);
          if (value.value !== null && !['string', 'number', 'boolean'].includes(typeof value.value) ||
            typeof value.value === 'number' && !Number.isFinite(value.value)) reject();
          break;
        case 'parameter':
          shape(value, 'kind id type', plan.id, operation.id);
          if (!plan.slots.some(item => item.parameter === value.id && item.type === value.type)) reject();
          break;
        case 'workflow-input':
          shape(value, 'kind slot type', plan.id, operation.id);
          if (!plan.slots.some(item => item.slot === value.slot && !item.parameter && item.type === value.type)) reject();
          break;
        case 'runtime-value':
          shape(value, 'kind operation output type', plan.id, operation.id);
          if (outputTypes.get(value.operation)?.get(value.output) !== value.type) reject();
          break;
        default: reject();
      }
    }
    switch (operation.kind) {
      case 'action':
      case 'download':
        if (!occurrencePattern.test(operation.occurrence) || occurrences.has(operation.occurrence)) reject();
        boundary = operation.occurrence;
        occurrences.add(boundary);
        if (operation.kind === 'download') {
          if (operation.action.action !== 'download' || !uuid.test(operation.artifact.id) || operation.id !== 'artifact:' + operation.artifact.id ||
            operation.artifact.source !== boundary || produced.has(operation.artifact.id)) reject();
          produced.set(operation.artifact.id, operation.artifact);
        } else {
          if (operation.id !== 'action:' + boundary) reject();
          if (operation.value) readValue(operation.value);
          const outputs = new Map((operation.outputs ?? []).map(item => [item.name, item.type]));
          if (outputs.size !== (operation.outputs?.length ?? 0) || [...outputs].some(([name, type]) => !name || !types.has(type))) reject();
          outputTypes.set(operation.id, outputs);
        }
        break;
      case 'validate':
      case 'compare': {
        const consumer = operation.consumer;
        const expected = consumer.kind === 'validate' ? [consumer.artifact]
          : [consumer.comparison.left.artifact, consumer.comparison.right.artifact];
        if (operation.kind !== consumer.kind || !uuid.test(consumer.id) || operation.id !== 'consumer:' + consumer.id || consumer.after !== boundary ||
          operation.requires.length !== expected.length ||
          expected.some((key, index) => operation.requires[index] !== key || !produced.has(key))) reject();
        if (operation.kind === 'validate') {
          const values = operation.values ?? [];
          values.forEach(readValue);
          const expectedValues = artifactValueReferences(produced.get(operation.consumer.artifact)!, operation.consumer.sha256Variable);
          const keys = new Set(expectedValues.map(value => (value.override ?? '') + ':' + value.name));
          if (values.length !== keys.size || values.some(value =>
            value.kind !== 'environment' || !keys.delete((value.override ?? '') + ':' + value.name))) reject();
        }
        break;
      }
      case 'assertion':
      case 'check':
        if (!operation.id.startsWith(operation.kind + ':') || !uuid.test(required(operation.id.split(':')[1])) ||
          operation.kind === 'assertion' && !operation.terminal && operation.after !== boundary) reject();
        if (operation.value) readValue(operation.value);
        break;
      default: reject();
    }
  }
  for (const operation of plan.operations) {
    if ((operation.kind === 'assertion' || operation.kind === 'check') &&
      ((operation.target && !occurrences.has(operation.target)) || (operation.after && !occurrences.has(operation.after)))) {
      invalid(plan.id, operation.id);
    }
  }
}

export function readOrderedSuite(input: unknown): OrderedSuite {
  if (!input || typeof input !== 'object' || (JSON.stringify(input)?.length ?? 0) > 16_000_000) invalid('', 'suite');
  shape(input, 'schemaVersion kind project name baseUrlVariable mode fixture profile cases', '', 'suite');
  const suite = structuredClone(input) as unknown as OrderedSuite;
  if (suite.kind !== 'ordered-pytest' || suite.schemaVersion !== 1 || !uuid.test(suite.project) ||
    !environment.test(suite.baseUrlVariable) || !['standalone', 'existing'].includes(suite.mode) ||
    !Array.isArray(suite.cases) || !suite.cases.length || suite.cases.length > 30) invalid('', 'suite');
  readGenerationProfile(suite.profile);
  const identities = new Set<string>();
  for (const plan of suite.cases) {
    shape(plan, 'id name workflow markers dataset slots variants operations', '', 'case');
    shape(plan.workflow, 'name schemaVersion', plan.id, 'workflow');
    if (!uuid.test(plan.id) || identities.has(plan.id) || !uuid.test(plan.dataset) ||
      !Array.isArray(plan.operations) || plan.operations.length > 600 ||
      !Array.isArray(plan.slots) || plan.slots.length > 250 ||
      !Array.isArray(plan.variants) || !plan.variants.length || plan.variants.length > 20 ||
      !Array.isArray(plan.markers) || plan.markers.some(item => typeof item !== 'string') ||
      ![1, 2].includes(plan.workflow.schemaVersion)) invalid(plan.id, 'case');
    identities.add(plan.id);
    const parameters = plan.slots.flatMap(item => item.parameter === undefined ? [] : [item.parameter]);
    if (new Set(parameters).size !== parameters.length) invalid(plan.id, 'slots');
    const columns = new Set(plan.slots.map(item => item.column));
    if (new Set(plan.slots.map(item => item.slot)).size !== plan.slots.length ||
      plan.slots.some(item => !item.slot || !uuid.test(item.column) || !types.has(item.type) ||
        item.parameter !== undefined && !uuid.test(item.parameter))) invalid(plan.id, 'slots');
    const variants = new Set<string>();
    for (const variant of plan.variants) {
      if (!uuid.test(variant.id) || variants.has(variant.id) || !Array.isArray(variant.values) ||
        variant.values.length !== columns.size || new Set(variant.values.map(item => item.column)).size !== columns.size ||
        variant.values.some(item => !columns.has(item.column) || item.reference.kind !== 'environment' ||
          !environment.test(item.reference.name))) invalid(plan.id, variant.id);
      variants.add(variant.id);
    }
    for (const operation of plan.operations) {
      switch (operation.kind) {
        case 'action':
        case 'download':
          shape(operation, operation.kind === 'action' ? 'kind id occurrence action value outputs' :
            'kind id occurrence action artifact', plan.id, operation.id);
          shape(operation.action, 'action locator tag key parameter approved route popup navigation path identity', plan.id, operation.id);
          readRecordedStep(operation.action, plan.workflow.schemaVersion === 2);
          if (operation.kind === 'download') {
            shape(operation.artifact, 'id name source maxBytes pdf xlsx', plan.id, operation.id);
            readDownload(operation.artifact);
          }
          break;
        case 'assertion':
        case 'check':
          shape(operation, 'kind id check target after terminal value', plan.id, operation.id);
          shape(operation.check, 'kind variable parameter attribute count locator', plan.id, operation.id);
          readCheckExpectation(operation.check, true);
          if ('locator' in operation.check && (!operation.check.locator || !locatorIsValid(operation.check.locator))) {
            invalid(plan.id, operation.id);
          }
          break;
        case 'validate':
          shape(operation, 'kind id consumer requires values', plan.id, operation.id);
          shape(operation.consumer, 'id kind after artifact sha256Variable', plan.id, operation.id);
          readDownload({maxBytes: 1, sha256Variable: operation.consumer.sha256Variable});
          break;
        case 'compare':
          shape(operation, 'kind id consumer requires', plan.id, operation.id);
          shape(operation.consumer, 'id kind after comparison', plan.id, operation.id);
          readDocumentAssertions([{...operation.consumer.comparison, id: operation.consumer.id}],
            (key): key is string => typeof key === 'string' && uuid.test(key));
          break;
        default: invalid(plan.id, 'operation');
      }
    }
    validateOperationOrder(plan);
  }
  return suite;
}

export function serializeOrderedSuite(suite: OrderedSuite): string {
  return JSON.stringify(readOrderedSuite(suite));
}
