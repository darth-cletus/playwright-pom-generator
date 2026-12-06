import {defaultTestCase} from './pytest';
import {identifier} from './python-names';
import {
  expandTestSequence, id, newArtifactId, projectLimit, readLibrary, readTestSequence, resolveWorkflow, reviewedRecordedElement, testSequence, updateSavedElement,
  type Project, type ProjectLibrary, type SavedTarget, type SavedTest, type TestSequenceStep,
} from './project';
import {readRecordedStep, readRecordingIdentity, recordingRoute, recordingToken, workflowLimit, type RecordedStep} from './workflow';
import {captureEntryId, readDraftCapture, type DraftCapture} from './test-capture';
import {suggestCaptureTargets} from './capture-discovery';

export type SequenceOperation =
  | {kind: 'append'}
  | {kind: 'before' | 'after'; anchor: string}
  | {kind: 'replace' | 'remove'; first: string; last: string}
  | {kind: 'move'; step: string; anchor: string; position: 'before' | 'after'};

export type DraftTarget = {kind: 'existing'; test: string; dataset?: string}
  | {kind: 'new'; test: string; name: string; dataset: string; datasetMode: 'new' | 'existing'};
export type DraftStatus = 'created' | 'editing' | 'review' | 'ready' | 'committed' | 'discarded';
export interface DraftMetadata {name: string; markers: string[]}
export interface CheckRebinding {check: number; source?: string}
export interface BindingImpact {
  kind: 'check' | 'download' | 'parameter';
  position: number;
  check?: number;
  label?: string;
}
type Observation = Pick<RecordedStep, 'action' | 'tag' | 'locator' | 'route' | 'key' | 'identity'>;
type Discovery = {kind: 'page'; page: string; route: string; state?: string}
  | {kind: 'element' | 'locator'; page: string; element: string; observation: Observation};
export type TargetReview =
  {step: string; observation?: Observation} & (
    | {kind: 'confirmed' | 'assigned' | 'proposed'; target: SavedTarget}
    | {kind: 'ambiguous' | 'unresolved'; candidates: SavedTarget[]}
  );

export interface TestAuthoringDraft {
  schemaVersion: 1;
  id: string;
  project: string;
  baseRevision: number;
  target: DraftTarget;
  operation: SequenceOperation;
  steps: TestSequenceStep[];
  metadata?: DraftMetadata;
  rebindings?: CheckRebinding[];
  editorBase?: string;
  capture?: DraftCapture;
  lastCapture?: string;
  discoveries: Discovery[];
  targets: TargetReview[];
  status: DraftStatus;
}

const messages = {
  'invalid-draft': 'Check the draft fields and supported limits.',
  'unsupported-version': 'Open this draft with a version that supports its schema.',
  'project-missing': 'Reopen the project that owns this draft.',
  'test-missing': 'Choose an available test.',
  'identity-conflict': 'Choose an unused identity and update its draft references.',
  'anchor-missing': 'Select an available step as the insertion anchor.',
  'invalid-operation': 'Choose an operation and range that fit the test sequence.',
  'stale-revision': 'Review the current project and explicitly rebase the draft.',
  'unresolved-target': 'Confirm or assign a saved target before committing.',
  'discovery-conflict': 'Review the staged changes and their parent artifacts.',
  'invalid-reference': 'Choose an available workflow, dataset, page or element in this project.',
  'indexed-binding': 'Preserve the positions of recorded checks, document downloads and implicit parameters.',
  'invalid-test': 'Check the action order, assertions and parameter bindings against the test definition.',
  'invalid-transition': 'Reopen the draft for editing or complete its review.',
  'not-ready': 'Complete draft review before preparing a commit.',
  'capture-unresolved': 'Review, assign or omit every captured target before applying the recording.',
  'capture-active': 'Apply or discard the pending capture before editing or committing this draft.',
} as const;
type DiagnosticCode = keyof typeof messages;
export interface DraftDiagnostic {
  code: DiagnosticCode;
  severity: 'error';
  category: 'conflict' | 'validation' | 'schema';
  recoverable: boolean;
  message: string;
  artifact?: string;
  step?: string;
  path?: string;
}
type Failure = {ok: false; diagnostics: DraftDiagnostic[]};
export type DraftResult<T> = {ok: true; value: T} | Failure;

function fail(code: DiagnosticCode, context: Pick<DraftDiagnostic, 'artifact' | 'step' | 'path'> = {}): Failure {
  const category = code === 'unsupported-version' ? 'schema'
    : ['stale-revision', 'identity-conflict', 'discovery-conflict', 'anchor-missing'].includes(code) ? 'conflict' : 'validation';
  return {ok: false, diagnostics: [{code, category, severity: 'error', recoverable: category !== 'schema', message: messages[code], ...context}]};
}
const success = <T>(value: T): DraftResult<T> => ({ok: true, value});

export function applyTestSequence(sequence: TestSequenceStep[], operation: SequenceOperation, steps: TestSequenceStep[]): DraftResult<TestSequenceStep[]> {
  const index = (key: string) => sequence.findIndex(step => step.id === key);
  let result: TestSequenceStep[];
  switch (operation.kind) {
    case 'append': {
      // Existing pytest checks are a terminal phase. Append executable entries before it.
      const firstCheck = sequence.findIndex(step => step.kind === 'assertion');
      const end = firstCheck < 0 ? sequence.length : firstCheck;
      result = [...sequence.slice(0, end), ...steps.filter(step => step.kind !== 'assertion'),
        ...sequence.slice(end), ...steps.filter(step => step.kind === 'assertion')];
      break;
    }
    case 'before': case 'after': {
      const anchor = index(operation.anchor);
      if (anchor < 0) return fail('anchor-missing', {step: operation.anchor});
      const position = anchor + Number(operation.kind === 'after');
      result = [...sequence.slice(0, position), ...steps, ...sequence.slice(position)];
      break;
    }
    case 'replace': case 'remove': {
      const first = index(operation.first), last = index(operation.last);
      if (first < 0 || last < 0) return fail('anchor-missing', {step: first < 0 ? operation.first : operation.last});
      if (first > last || operation.kind === 'remove' && steps.length) return fail('invalid-operation');
      result = [...sequence.slice(0, first), ...steps, ...sequence.slice(last + 1)];
      break;
    }
    case 'move': {
      if (steps.length || operation.step === operation.anchor) return fail('invalid-operation');
      const from = index(operation.step), anchor = index(operation.anchor);
      if (from < 0 || anchor < 0) return fail('anchor-missing', {step: from < 0 ? operation.step : operation.anchor});
      const remaining = sequence.filter(step => step.id !== operation.step);
      const position = remaining.findIndex(step => step.id === operation.anchor) + Number(operation.position === 'after');
      result = [...remaining.slice(0, position), sequence[from], ...remaining.slice(position)];
      break;
    }
  }
  const seen = new Set<string>();
  let checking = false;
  for (const step of result) {
    if (seen.has(step.id)) return fail('identity-conflict', {step: step.id});
    seen.add(step.id);
    if (checking && step.kind !== 'assertion') return fail('invalid-operation', {step: step.id});
    checking = step.kind === 'assertion';
  }
  return success(structuredClone(result));
}

function record(value: unknown): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw Error();
  return value as Record<string, unknown>;
}
function bounded(value: unknown): unknown[] {
  if (!Array.isArray(value) || value.length > workflowLimit) throw Error();
  return value;
}
function choice<T extends string>(value: unknown, options: readonly T[]): T {
  if (!options.includes(value as T)) throw Error();
  return value as T;
}
function route(value: unknown) {
  const safe = recordingRoute(value);
  if (!safe) throw Error();
  return safe;
}
function readOperation(input: unknown): SequenceOperation {
  const value = record(input);
  switch (value.kind) {
    case 'append': return {kind: value.kind};
    case 'before': case 'after': return {kind: value.kind, anchor: id(value.anchor)};
    case 'replace': case 'remove': return {kind: value.kind, first: id(value.first), last: id(value.last)};
    case 'move': return {kind: value.kind, step: id(value.step), anchor: id(value.anchor),
      position: choice(value.position, ['before', 'after'])};
    default: throw Error();
  }
}
function readObservation(input: unknown): Observation {
  const value = record(input);
  const {action, locator, tag, key} = readRecordedStep({...value, parameter: undefined});
  if (!locator || !tag) throw Error();
  const identity = readRecordingIdentity(value.identity);
  return {action, locator, tag, ...(key ? {key} : {}), ...(identity && {identity}),
    ...(value.route === undefined ? {} : {route: route(value.route)})};
}
function readTarget(input: unknown): SavedTarget {
  const {page, element} = record(input);
  return {page: id(page), element: id(element)};
}
function readReview(input: unknown): TargetReview {
  const value = record(input);
  const kind = choice(value.kind, ['confirmed', 'assigned', 'proposed', 'ambiguous', 'unresolved']);
  const step = id(value.step);
  const evidence = value.observation === undefined ? {} : {observation: readObservation(value.observation)};
  if (kind === 'ambiguous' || kind === 'unresolved') return {kind, step, ...evidence, candidates: bounded(value.candidates).map(readTarget)};
  return {kind, step, ...evidence, target: readTarget(value.target)};
}
function readDiscovery(input: unknown): Discovery {
  const value = record(input);
  const kind = choice(value.kind, ['page', 'element', 'locator']);
  const page = id(value.page);
  if (kind === 'page') {
    const state = recordingToken(value.state);
    return {kind, page, route: route(value.route), ...(state && {state})};
  }
  return {kind, page, element: id(value.element), observation: readObservation(value.observation)};
}
function readDraftTarget(input: unknown): DraftTarget {
  const value = record(input);
  const test = id(value.test);
  if (value.kind === 'existing') return {kind: value.kind, test,
    ...(value.dataset === undefined ? {} : {dataset: id(value.dataset)})};
  if (value.kind !== 'new' || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 100) throw Error();
  return {kind: value.kind, test, name: value.name.trim(), dataset: id(value.dataset),
    datasetMode: choice(value.datasetMode, ['new', 'existing'])};
}
function readDraftSteps(input: unknown): TestSequenceStep[] {
  return readTestSequence(input).map(step => {
    if (step.kind === 'workflow') return step;
    if (step.kind === 'action') {
      const action = step.action;
      const checked = readRecordedStep('page' in action
        ? {...action, tag: 'button', locator: {strategy: 'css', selector: 'button:nth-child(1)'}}
        : action, true);
      const {locator: _locator, tag: _tag, approved: _approved, route: _route, ...fields} = checked;
      return {...step, action: 'page' in action ? {...fields, page: action.page, element: action.element} : {action: 'navigation', navigation: checked.navigation, path: checked.path}};
    }
    const check = step.assertion;
    if ('variable' in check && (typeof check.variable !== 'string' || !/^[A-Z][A-Z0-9_]{0,63}$/.test(check.variable))) throw Error();
    if ('parameter' in check && (typeof check.parameter !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(check.parameter))) throw Error();
    if ('count' in check && (!Number.isSafeInteger(check.count) || check.count < 0 || check.count > 10000)) throw Error();
    return step;
  });
}

function readMetadata(input: unknown): DraftMetadata {
  const {name, markers} = record(input);
  if (typeof name !== 'string' || !name.trim() || name.length > 100 || !Array.isArray(markers) || markers.length > 8) throw Error();
  if (!markers.every(marker => typeof marker === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(marker))) throw Error();
  return {name: name.trim(), markers};
}

function readRebinding(input: unknown): CheckRebinding {
  const {check, source} = record(input);
  if (typeof check !== 'number' || !Number.isInteger(check) || check < 0 || check >= 20) throw Error();
  if (source === undefined) return {check};
  if (typeof source !== 'string' || !/^[a-f0-9-]{36}\/\d{1,3}$/.test(source)) throw Error();
  return {check, source};
}

export function readTestDraft(input: unknown): DraftResult<TestAuthoringDraft> {
  try {
    const value = record(input);
    if (value.schemaVersion !== 1) return fail('unsupported-version', {path: 'schemaVersion'});
    const baseRevision = value.baseRevision;
    if (typeof baseRevision !== 'number' || !Number.isSafeInteger(baseRevision) || baseRevision < 0) return fail('invalid-draft', {path: 'baseRevision'});
    const editorBase = value.editorBase;
    if (editorBase !== undefined && (typeof editorBase !== 'string' || !/^[a-f0-9]{64}$/.test(editorBase))) throw Error();
    return success({schemaVersion: 1, id: id(value.id), project: id(value.project), baseRevision,
      target: readDraftTarget(value.target), operation: readOperation(value.operation), steps: readDraftSteps(value.steps),
      ...(editorBase === undefined ? {} : {editorBase}),
      ...(value.metadata === undefined ? {} : {metadata: readMetadata(value.metadata)}),
      ...(value.rebindings === undefined ? {} : {rebindings: bounded(value.rebindings).map(readRebinding)}),
      ...(value.capture === undefined ? {} : {capture: readDraftCapture(value.capture)}),
      ...(value.lastCapture === undefined ? {} : {lastCapture: id(value.lastCapture)}),
      discoveries: bounded(value.discoveries).map(readDiscovery), targets: bounded(value.targets).map(readReview),
      status: choice(value.status, ['created', 'editing', 'review', 'ready', 'committed', 'discarded'])});
  } catch {
    return fail('invalid-draft');
  }
}

export function serializeTestDraft(draft: TestAuthoringDraft): DraftResult<string> {
  const parsed = readTestDraft(draft);
  if (!parsed.ok) return parsed;
  const serialized = JSON.stringify(parsed.value);
  return serialized.length <= projectLimit ? success(serialized) : fail('invalid-draft');
}

function ownership(library: ProjectLibrary, draft: TestAuthoringDraft): DraftResult<{project: Project; test?: SavedTest}> {
  const project = library.projects.find(item => item.id === draft.project);
  if (!project) return fail('project-missing', {artifact: draft.project});
  const test = project.tests.find(item => item.id === draft.target.test);
  if (draft.target.kind === 'existing' && !test) return fail('test-missing', {artifact: draft.target.test});
  if (draft.target.kind === 'new' && test) return fail('identity-conflict', {artifact: draft.target.test});
  return success({project, test});
}

export function createTestDraft(library: ProjectLibrary, project: string, target: DraftTarget,
  operation: SequenceOperation = {kind: 'append'}, draftId = newArtifactId()): DraftResult<TestAuthoringDraft> {
  const parsed = readTestDraft({schemaVersion: 1, id: draftId, project, baseRevision: library.revision, target,
    operation, steps: [], discoveries: [], targets: [], status: 'created'});
  if (!parsed.ok) return parsed;
  const owner = ownership(library, parsed.value);
  return owner.ok ? parsed : owner;
}

export function recoverTestDraft(library: ProjectLibrary, serialized: string): DraftResult<{draft: TestAuthoringDraft; diagnostics: DraftDiagnostic[]}> {
  if (serialized.length > projectLimit) return fail('invalid-draft');
  try {
    const parsed = readTestDraft(JSON.parse(serialized));
    if (!parsed.ok) return parsed;
    const draft = parsed.value;
    const owner = ownership(library, draft);
    const diagnostics = owner.ok ? [] : owner.diagnostics;
    if (draft.baseRevision !== library.revision) diagnostics.push(...fail('stale-revision').diagnostics);
    return success({draft, diagnostics});
  } catch {
    return fail('invalid-draft');
  }
}

export function transitionTestDraft(draft: TestAuthoringDraft, status: Exclude<DraftStatus, 'ready' | 'committed'>): DraftResult<TestAuthoringDraft> {
  const transitions: Record<DraftStatus, DraftStatus[]> = {
    created: ['editing', 'discarded'], editing: ['review', 'discarded'],
    review: ['editing', 'discarded'], ready: ['editing', 'discarded'], committed: [], discarded: [],
  };
  return transitions[draft.status]?.includes(status) ? readTestDraft({...draft, status}) : fail('invalid-transition');
}

export function editTestDraft(draft: TestAuthoringDraft,
  changes: Partial<Pick<TestAuthoringDraft, 'operation' | 'steps' | 'discoveries' | 'targets' | 'metadata' | 'rebindings'>>
    & {dataset?: string; datasetMode?: 'new' | 'existing'}): DraftResult<TestAuthoringDraft> {
  if (draft.status !== 'editing') return fail('invalid-transition');
  const target = {...draft.target, ...(changes.dataset === undefined ? {} : {dataset: changes.dataset}),
    ...(changes.datasetMode === undefined ? {} : {datasetMode: changes.datasetMode})};
  return readTestDraft({...draft, target, operation: changes.operation ?? draft.operation, steps: changes.steps ?? draft.steps,
    discoveries: changes.discoveries ?? draft.discoveries, targets: changes.targets ?? draft.targets,
    metadata: changes.metadata ?? draft.metadata, rebindings: changes.rebindings ?? draft.rebindings});
}

export function stageDiscoveries(project: Project, draft: TestAuthoringDraft): DraftResult<Project> {
  const candidate = structuredClone(project);
  const touched = new Set<string>();
  for (const item of draft.discoveries) {
    if (item.kind !== 'page') continue;
    if (candidate.pages.some(page => page.id === item.page)) return fail('discovery-conflict', {artifact: item.page});
    const segment = new URL(item.route).pathname.split('/').reverse().find(part => /^[a-zA-Z][a-zA-Z0-9_-]{0,47}$/.test(part));
    const name = item.state ?? segment ?? 'Recorded page';
    candidate.pages.push({id: item.page, name, model: {url: item.route, className: identifier(name), elements: []},
      ...(item.state && {recordingState: item.state})});
  }
  for (const item of draft.discoveries) {
    if (item.kind === 'page') continue;
    const index = candidate.pages.findIndex(page => page.id === item.page);
    const page = candidate.pages[index];
    const key = item.page + '/' + item.element;
    if (!page || touched.has(key)) return fail('discovery-conflict', {artifact: item.element});
    touched.add(key);
    const existing = page.model.elements.find(element => element.id === item.element);
    if ((item.kind === 'locator') !== !!existing) return fail('discovery-conflict', {artifact: item.element});
    if (existing && existing.tag !== item.observation.tag) return fail('discovery-conflict', {artifact: item.element});
    const element = reviewedRecordedElement(page, item.element, item.observation);
    candidate.pages[index] = existing ? updateSavedElement(page, existing.id, element)
      : {...page, model: {...page.model, elements: [...page.model.elements, element]}};
  }
  return success(candidate);
}

export function draftSequence(project: Project, draft: TestAuthoringDraft) {
  const test = project.tests.find(item => item.id === draft.target.test);
  return applyTestSequence(test ? testSequence(test) : [], draft.operation, draft.steps);
}

export function applyCaptureToDraft(library: ProjectLibrary, draft: TestAuthoringDraft): DraftResult<TestAuthoringDraft> {
  const capture = draft.capture;
  if (capture?.status !== 'review') return fail('invalid-transition');
  if (draft.baseRevision !== library.revision) return fail('stale-revision', {artifact: draft.project});
  const owner = ownership(library, draft);
  if (!owner.ok) return owner;
  const {project, test} = owner.value;
  const before = draftSequence(project, draft);
  if (!before.ok) return before;
  const choices = new Map(capture.choices.map(choice => [choice.index, choice]));
  const projected = stageDiscoveries(project, draft);
  if (!projected.ok) return projected;
  const suggestions = capture.choices.some(choice => 'automatic' in choice && choice.automatic)
    ? suggestCaptureTargets(projected.value, capture) : [];
  const discoveries = [...draft.discoveries];
  const targets = [...draft.targets];
  const steps: TestSequenceStep[] = [];
  for (const [index, recorded] of capture.steps.entries()) {
    const choice = choices.get(index);
    const step = captureEntryId(capture.id, index);
    if (choice?.kind === 'omit') continue;
    if (recorded.action === 'navigation') {
      if (choice && choice.kind !== 'navigation') return fail('capture-unresolved', {step});
      if (choice?.mode && choice.mode !== 'observed') {
        const route = recordingRoute(recorded.route);
        if (!route) return fail('capture-unresolved', {step});
        steps.push({id: step, kind: 'action', action: {action: 'navigation', navigation: choice.mode, path: new URL(route).pathname}});
      } else {
        steps.push({id: step, kind: 'action', action: {action: 'navigation'}});
      }
      continue;
    }
    if (!choice || choice.kind === 'navigation' || !recorded.locator || !recorded.tag) return fail('capture-unresolved', {step});
    const target = choice.target;
    const suggested = suggestions[index]?.choice;
    if (choice.automatic && (suggested?.kind !== choice.kind || suggested.target.page !== target.page ||
        suggested.target.element !== target.element || (suggested.kind === 'stage' && choice.kind === 'stage' &&
        suggested.newPage !== choice.newPage))) return fail('discovery-conflict', {step});
    if (choice.kind === 'stage') {
      const proposed = discoveries.find(item => item.kind === 'page' && item.page === target.page);
      if (choice.newPage && proposed?.kind === 'page' &&
          (proposed.route !== recorded.route || proposed.state !== recorded.identity?.state)) return fail('discovery-conflict', {step});
      if (choice.newPage && !proposed) {
        if (!recorded.route) return fail('capture-unresolved', {step});
        discoveries.push({kind: 'page', page: target.page, route: recorded.route, state: recorded.identity?.state});
      }
      discoveries.push({kind: 'element', ...target, observation: recorded});
    }
    const {action, key, popup} = recorded;
    steps.push({id: step, kind: 'action', action: {...target, action,
      ...(key && {key}), ...(popup && {popup}), ...(choice.parameter && {parameter: choice.parameter})}});
    targets.push({kind: 'assigned', step, target, observation: recorded});
  }
  if (steps.length === 0) return fail('capture-unresolved');
  const merged = applyTestSequence(before.value, capture.insertion, steps);
  if (!merged.ok) return merged;
  const base = test ? testSequence(test) : [];
  const operation: SequenceOperation = base.length
    ? {kind: 'replace', first: base[0].id, last: base[base.length - 1].id} : {kind: 'append'};
  const candidate = readTestDraft({...draft, capture: undefined, lastCapture: capture.id, status: 'editing',
    operation, steps: merged.value, discoveries, targets});
  if (!candidate.ok) return candidate;
  // Reject collisions and missing explicit targets without modifying the checkpoint.
  try {
    const staged = stageDiscoveries(project, candidate.value);
    if (!staged.ok) return staged;
    for (const step of steps) {
      if (step.kind !== 'action' || !('page' in step.action)) continue;
      const {page, element} = step.action;
      if (!staged.value.pages.some(item => item.id === page && item.model.elements.some(target => target.id === element))) {
        return fail('invalid-reference', {step: step.id});
      }
    }
  } catch {return fail('discovery-conflict');}
  return candidate;
}

type ExpandedStep = ReturnType<typeof expandTestSequence>[number];

function sameStep(before: ExpandedStep | undefined, after: ExpandedStep | undefined) {
  if (!before || !after || before.id !== after.id) return false;
  const fields = (step: ExpandedStep) => Object.entries(step.action).filter(([, value]) => value !== undefined)
    .sort(([left], [right]) => left.localeCompare(right));
  return JSON.stringify(fields(before)) === JSON.stringify(fields(after));
}

function implicitParameter(step: ExpandedStep) {
  return ['fill', 'select', 'upload'].includes(step.action.action) && !('parameter' in step.action && step.action.parameter);
}

export function testBindingImpact(project: Project, test: SavedTest, sequence: TestSequenceStep[]): BindingImpact[] {
  const before = expandTestSequence(project, testSequence(test)), after = expandTestSequence(project, sequence);
  const impact: BindingImpact[] = [];
  for (const [check, assertion] of (test.definition.checks ?? []).entries()) {
    if ('step' in assertion && !sameStep(before[assertion.step - 1], after[assertion.step - 1])) {
      impact.push({kind: 'check', check, position: assertion.step, label: assertion.kind});
    }
  }
  for (const artifact of test.definition.crossDocument?.artifacts ?? []) {
    if (!sameStep(before[artifact.step - 1], after[artifact.step - 1])) impact.push({kind: 'download', position: artifact.step});
  }
  if (test.definition.download && !sameStep(before.at(-1), after.at(-1))) {
    impact.push({kind: 'download', position: before.length});
  }
  for (const [index, item] of before.entries()) {
    if (!implicitParameter(item)) continue;
    const position = after.findIndex(next => next.id === item.id);
    const successor = after[index];
    if (position >= 0 && position !== index || successor && successor.id !== item.id && implicitParameter(successor)) {
      impact.push({kind: 'parameter', position: index + 1, label: 'value_' + (index + 1)});
    }
  }
  return impact;
}

function rebindChecks(project: Project, test: SavedTest, sequence: TestSequenceStep[], rebindings: CheckRebinding[]) {
  const impact = testBindingImpact(project, test, sequence);
  const choices = new Map(rebindings.map(binding => [binding.check, binding]));
  const affected = new Set(impact.flatMap(item => item.check === undefined ? [] : [item.check]));
  if (impact.some(item => item.check === undefined || !choices.has(item.check))
      || choices.size !== rebindings.length || rebindings.some(item => !affected.has(item.check))) {
    return fail('indexed-binding');
  }
  if (choices.size === 0) return success(test.definition.checks);
  const steps = expandTestSequence(project, sequence);
  const checks = [];
  for (const [index, check] of (test.definition.checks ?? []).entries()) {
    const replacement = choices.get(index);
    if (!replacement) {checks.push(check); continue;}
    if (replacement.source === undefined) continue;
    const position = steps.findIndex(step => step.id === replacement.source && 'page' in step.action);
    if (position < 0 || !('step' in check)) return fail('indexed-binding', {path: 'checks.' + index});
    checks.push({...check, step: position + 1});
  }
  return success(checks);
}

export interface PreparedTestCommit {expectedRevision: number; project: Project; draftId: string; testId: string}

function candidateFor(library: ProjectLibrary, draft: TestAuthoringDraft): DraftResult<PreparedTestCommit> {
  if (draft.capture) return fail('capture-active');
  const owner = ownership(library, draft);
  if (!owner.ok) return owner;
  const {project, test} = owner.value;
  const sequence = applyTestSequence(test ? testSequence(test) : [], draft.operation, draft.steps);
  if (!sequence.ok) return sequence;
  if (draft.baseRevision !== library.revision) return fail('stale-revision', {artifact: project.id});
  const reviews = new Set<string>();
  for (const review of draft.targets) {
    if (review.kind === 'ambiguous' || review.kind === 'unresolved' || review.kind === 'proposed' || !('target' in review)) {
      return fail('unresolved-target', {step: review.step});
    }
    const step = draft.steps.find(item => item.id === review.step);
    const target = step?.kind === 'action' ? step.action : step?.kind === 'assertion' ? step.assertion : undefined;
    if (reviews.has(review.step) || !target || !('page' in target) || target.page !== review.target.page || target.element !== review.target.element) {
      return fail('invalid-reference', {step: review.step});
    }
    reviews.add(review.step);
  }
  try {
    const staged = stageDiscoveries(project, draft);
    if (!staged.ok) return staged;
    const next = staged.value;
    for (const step of sequence.value) {
      const target = step.kind === 'action' ? step.action : step.kind === 'assertion' ? step.assertion : undefined;
      if (step.kind === 'workflow' && !next.workflows.some(workflow => workflow.id === step.workflow)
        || target && 'page' in target && !next.pages.some(page => page.id === target.page && page.model.elements.some(element => element.id === target.element))) {
        return fail('invalid-reference', {step: step.id});
      }
    }
    if (test) {
      const checks = rebindChecks(project, test, sequence.value, draft.rebindings ?? []);
      if (!checks.ok) return checks;
      const dataset = draft.target.dataset ?? test.dataset;
      if (!next.datasets.some(item => item.id === dataset)) return fail('invalid-reference', {artifact: dataset, path: 'target.dataset'});
      next.tests = next.tests.map(item => item.id === test.id ? {id: test.id, dataset,
        definition: {...test.definition, checks: checks.value, ...(draft.metadata &&
          {name: identifier(draft.metadata.name), markers: draft.metadata.markers})}, sequence: sequence.value} : item);
    } else if (draft.target.kind === 'new') {
      const {dataset, datasetMode} = draft.target;
      const name = draft.metadata?.name ?? draft.target.name;
      const existing = next.datasets.some(item => item.id === dataset);
      if (datasetMode === 'new' && existing) return fail('identity-conflict', {artifact: dataset});
      if (datasetMode === 'existing' && !existing) return fail('invalid-reference', {artifact: dataset});
      const steps = expandTestSequence(next, sequence.value).map(item => item.action);
      const workflow = resolveWorkflow(next, {id: draft.target.test, name: identifier(name), steps});
      const {workflow: _workflow, variants, ...definition} = defaultTestCase(workflow, steps.at(-1)?.action === 'download');
      if (datasetMode === 'new') next.datasets.push({id: dataset, name, variants});
      if (draft.rebindings?.length) return fail('indexed-binding');
      next.tests.push({id: draft.target.test, dataset, definition: {...definition, markers: draft.metadata?.markers ?? definition.markers},
        sequence: sequence.value});
    }
    readLibrary({...library, projects: library.projects.map(item => item.id === next.id ? next : item)});
    return success({expectedRevision: library.revision, project: next, draftId: draft.id, testId: draft.target.test});
  } catch {
    return fail('invalid-test', {artifact: draft.target.test});
  }
}

export function reviewTestDraft(library: ProjectLibrary, draft: TestAuthoringDraft): DraftResult<TestAuthoringDraft> {
  const parsed = readTestDraft(draft);
  if (!parsed.ok) return parsed;
  if (parsed.value.status !== 'review') return fail('invalid-transition');
  const candidate = candidateFor(library, parsed.value);
  return candidate.ok ? success({...parsed.value, status: 'ready'}) : candidate;
}

export function prepareTestCommit(library: ProjectLibrary, draft: TestAuthoringDraft): DraftResult<PreparedTestCommit> {
  const parsed = readTestDraft(draft);
  if (!parsed.ok) return parsed;
  return parsed.value.status === 'ready' ? candidateFor(library, parsed.value) : fail('not-ready');
}

export function rebaseTestDraft(library: ProjectLibrary, draft: TestAuthoringDraft, operation = draft.operation): DraftResult<TestAuthoringDraft> {
  if (draft.status === 'committed' || draft.status === 'discarded') return fail('invalid-transition');
  const parsed = readTestDraft({...draft, operation, baseRevision: library.revision, status: 'editing'});
  if (!parsed.ok) return parsed;
  const owner = ownership(library, parsed.value);
  if (!owner.ok) return owner;
  // Legacy positions are revision-local. Require the caller to explicitly select the operation again.
  if (draft.baseRevision !== library.revision && owner.value.test && !owner.value.test.sequence && operation === draft.operation && operation.kind !== 'append') {
    return fail('stale-revision', {path: 'operation'});
  }
  const sequence = applyTestSequence(owner.value.test ? testSequence(owner.value.test) : [], operation, parsed.value.steps);
  return sequence.ok ? parsed : sequence;
}

/** The application calls this only after persisting the prepared candidate durably. */
export function acknowledgeTestCommit(draft: TestAuthoringDraft, prepared: PreparedTestCommit): DraftResult<TestAuthoringDraft> {
  return draft.status === 'ready' && prepared.draftId === draft.id && prepared.project.id === draft.project
    && prepared.expectedRevision === draft.baseRevision && prepared.testId === draft.target.test
    ? readTestDraft({...draft, status: 'committed'}) : fail('invalid-transition');
}
