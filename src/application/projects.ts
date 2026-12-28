import {required} from '../core/required';
import {
  artifactReferences, copyProjectTest, emptyLibrary, id, newArtifactId, newProject, newProjectTest, pageUsage, projectLimit, projectSchemaVersion, readLibrary, readProject,
  lowerOrderedSuite, testReferences, testSequence, testWorkflowIds, updateSavedElement, workflowUsage,
  type Project, type ProjectLibrary, type SavedPage, type SavedTest, type SavedWorkflow,
} from '../core/project';
import {
  applyCaptureToDraft, applyTestSequence, createTestDraft, draftSequence, editTestDraft, prepareTestCommit, projectCapturePages, rebaseTestDraft, recoverTestDraft,
  reviewTestDraft, serializeTestDraft, testBindingImpact, transitionTestDraft,
  type DraftDiagnostic, type DraftResult, type DraftTarget, type SequenceOperation, type TestAuthoringDraft,
} from '../core/test-draft';
import {validatePageMaintenance} from '../core/page-maintenance';
import {captureEntryId, readCaptureInsertion, readDraftCapture, type CaptureChoice, type CaptureOwner, type CapturePage, type CaptureStart} from '../core/test-capture';
import {liveCaptureChoices} from '../core/capture-discovery';
import type {RecordedStep} from '../core/workflow';

export interface ProjectStore {
  read(): Promise<unknown>;
  write(record: unknown): Promise<void>;
  exclusive<T>(operation: () => Promise<T>, signal?: AbortSignal): Promise<T>;
  subscribe(invalidate: () => void): () => void;
}

type ErrorCode = 'invalid' | 'missing-project' | 'missing-artifact' | 'revision-conflict' | 'draft-conflict'
  | 'lock-unavailable' | 'persistence-failed' | 'read-failed' | 'unsupported-schema' | 'recovery-required'
  | 'capacity' | 'canceled';

const errorMessages: Record<ErrorCode, string> = {
  invalid: 'Review the proposed project or draft changes.',
  'missing-project': 'The selected project is no longer available.',
  'missing-artifact': 'The selected artifact is no longer available.',
  'revision-conflict': 'The project library changed in another panel. Review the current project and try again.',
  'draft-conflict': 'The draft changed. Reload the latest checkpoint before editing.',
  'lock-unavailable': 'Project storage is busy or unavailable. Try again.',
  'persistence-failed': 'Project storage did not acknowledge the write. Reload before retrying.',
  'read-failed': 'Local projects could not be read. Try again.',
  'unsupported-schema': 'Open these local projects with a compatible extension version.',
  'recovery-required': 'This stored draft cannot be read. Preserve it or explicitly discard it.',
  capacity: 'Local project or draft storage is full. Remove unused drafts or reduce the project size.',
  canceled: 'The command was canceled before obtaining the project lock.',
};

export type ApplicationError = {
  code: ErrorCode; message: string; resolution: 'retry' | 'review' | 'recover';
  expectedRevision?: number; currentRevision?: number; artifact?: string; diagnostics?: DraftDiagnostic[];
  references?: {test?: string; workflow?: string; entry?: string; action?: string; occurrence?: string; artifact?: string; consumer?: string; path?: string}[];
};
export type ApplicationResult<T> = {ok: true; value: T} | {ok: false; error: ApplicationError};

class CommandFailure extends Error {
  readonly issue: ApplicationError;
  constructor(code: ErrorCode, detail: Partial<Omit<ApplicationError, 'code'>> = {}) {
    super(errorMessages[code]);
    this.issue = {code, message: this.message, resolution: 'review', ...detail};
  }
}

function unwrap<T>(result: DraftResult<T>, library: ProjectLibrary, draft?: TestAuthoringDraft): T {
  if (result.ok) return result.value;
  const code = result.diagnostics[0].code;
  const detail = {diagnostics: result.diagnostics, artifact: draft?.target.test};
  if (code === 'stale-revision') throw new CommandFailure('revision-conflict', {
    ...detail, expectedRevision: draft?.baseRevision, currentRevision: library.revision,
  });
  if (code === 'project-missing' || code === 'test-missing') throw new CommandFailure(
    code === 'project-missing' ? 'missing-project' : 'missing-artifact', detail);
  if (code === 'unsupported-version') throw new CommandFailure('unsupported-schema', detail);
  throw new CommandFailure('invalid', detail);
}

export type ProjectCommand = (
  | {kind: 'create-project'; name: string}
  | {kind: 'select-project'; project?: string}
  | {kind: 'import-project'; backup: unknown}
  | {kind: 'duplicate-project'; project: string; name?: string}
  | {kind: 'delete-project'; project: string}
  | {kind: 'configure-project'; project: string; changes: Partial<Pick<Project, 'name' | 'baseUrlVariable' | 'mode' | 'fixture' | 'profile'>>}
  | {kind: 'create-test'; project: string; workflow: string; name: string}
  | {kind: 'update-test'; project: string; test: string; changes: Partial<Pick<SavedTest, 'definition' | 'dataset'>>}
  | {kind: 'duplicate-test'; project: string; test: string; name: string}
  | {kind: 'delete-test'; project: string; test: string}
  | {kind: 'save-page'; project: string; page: SavedPage; maintenance?: true}
  | {kind: 'delete-page'; project: string; page: string}
  | {kind: 'save-workflow'; project: string; workflow: SavedWorkflow}
  | {kind: 'delete-workflow'; project: string; workflow: string}
  | {kind: 'remove-element'; project: string; page: string; element: string}
  | {kind: 'repair-locator'; project: string; page: string; element: string; replacement: SavedPage['model']['elements'][number]}
  | {kind: 'replace-project'; project: string; candidate: Project}
);

type DraftEdit = Parameters<typeof editTestDraft>[1];
type CheckpointBody = {id: string; version: number; serialized: string};
export type CommitReceipt = {id: string; project: string; test: string; version: number; revision: number};
export interface DraftCheckpoint {draft: TestAuthoringDraft; version: number; diagnostics: DraftDiagnostic[]}
export interface DraftInventory {
  recoverable: DraftCheckpoint[];
  committed: CommitReceipt[];
  unreadable: {id: string; error: ApplicationError}[];
}
type DraftCommand = {project: string; draft: string; version: number} & (
  | {kind: 'edit'; changes: DraftEdit}
  | {kind: 'save-editor'; changes: DraftEdit}
  | {kind: 'begin-editing'}
  | {kind: 'review'}
  | {kind: 'rebase'; operation?: SequenceOperation}
);
type AuthoringRecords = {schemaVersion: 1; checkpoints: unknown[]; receipts: CommitReceipt[]};

const maxDrafts = 32;
const maxReceipts = 64;
const emptyAuthoring = (): AuthoringRecords => ({schemaVersion: 1, checkpoints: [], receipts: []});

function object(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
function counter(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}
function parseCatalog(raw: unknown) {
  if (raw === undefined) return structuredClone(emptyLibrary);
  const {authoring: _authoring, ...catalog} = object(raw);
  if (catalog.schemaVersion !== projectSchemaVersion) throw new CommandFailure('unsupported-schema');
  try { return readLibrary(catalog); }
  catch { throw new CommandFailure('read-failed', {resolution: 'recover'}); }
}
function parseAuthoring(raw: unknown, catalogRevision: number): AuthoringRecords {
  if (raw === undefined) return emptyAuthoring();
  const {schemaVersion, checkpoints, receipts} = object(raw);
  if (schemaVersion !== 1 || !Array.isArray(checkpoints) || !Array.isArray(receipts)) {
    throw new CommandFailure('unsupported-schema');
  }
  try {
    if (checkpoints.length > maxDrafts || receipts.length > maxReceipts) throw Error();
    const parsed = receipts.map(value => {
      const {id: key, project, test, version, revision} = object(value);
      if (!counter(version) || !counter(revision) || revision === 0 || revision > catalogRevision) throw Error();
      return {id: id(key), project: id(project), test: id(test), version, revision};
    });
    // A commit exchanges exactly one checkpoint for a receipt under the same draft ID.
    const keys = new Set(parsed.map(receipt => receipt.id));
    if (keys.size !== parsed.length) throw Error();
    for (const checkpoint of checkpoints) {
      const key = object(checkpoint).id;
      if (typeof key !== 'string') continue; // Unaddressable drafts stay in the unreadable inventory.
      if (keys.has(key)) throw Error();
      keys.add(key);
    }
    return {schemaVersion: 1, checkpoints, receipts: parsed};
  } catch {
    throw new CommandFailure('recovery-required', {resolution: 'recover',
      message: 'Stored draft or commit records are inconsistent. Preserve the local data and export the readable project before recovery.'});
  }
}

function getProject(library: ProjectLibrary, key: string) {
  const project = library.projects.find(item => item.id === key);
  if (!project) throw new CommandFailure('missing-project', {artifact: key});
  return project;
}
function getArtifact<T extends {id: string}>(items: T[], key: string): T {
  const item = items.find(value => value.id === key);
  if (!item) throw new CommandFailure('missing-artifact', {artifact: key});
  return item;
}

function replaceProject(library: ProjectLibrary, project: Project): ProjectLibrary {
  return {...library, projects: library.projects.map(item => item.id === project.id ? project : item)};
}
function createProject(library: ProjectLibrary, project: Project): ProjectLibrary {
  return {...library, active: project.id, projects: [...library.projects, project]};
}

function saveArtifact<T extends {id: string}>(items: T[], next: T): T[] {
  return items.some(item => item.id === next.id)
    ? items.map(item => item.id === next.id ? next : item)
    : [...items, next];
}

function applyCatalog(library: ProjectLibrary, command: ProjectCommand): ProjectLibrary {
  if (command.kind === 'create-project') return createProject(library, newProject(command.name));
  if (command.kind === 'import-project') {
    const backup = object(command.backup);
    if (backup.schemaVersion !== projectSchemaVersion) throw new CommandFailure('unsupported-schema');
    return createProject(library, {...readProject(backup.project), id: newArtifactId()});
  }
  if (command.kind === 'select-project') {
    if (command.project !== undefined) getProject(library, command.project);
    return {...library, active: command.project};
  }
  const project = getProject(library, command.project);
  switch (command.kind) {
    case 'duplicate-project':
      return createProject(library, {...project, id: newArtifactId(), name: command.name?.trim() || project.name});
    case 'delete-project':
      return {...library, active: library.active === project.id ? undefined : library.active,
        projects: library.projects.filter(item => item.id !== project.id)};
    case 'configure-project': {
      const {name, baseUrlVariable, mode, fixture, profile} = command.changes;
      return replaceProject(library, {...project, name: name ?? project.name, baseUrlVariable: baseUrlVariable ?? project.baseUrlVariable,
        mode: mode ?? project.mode, fixture: fixture ?? project.fixture, profile: profile ?? project.profile});
    }
    case 'replace-project':
      if (command.candidate.id !== project.id) throw new CommandFailure('invalid');
      return replaceProject(library, command.candidate);
    case 'create-test': {
      getArtifact(project.workflows, command.workflow);
      const {test, dataset} = newProjectTest(project, command.workflow, command.name);
      return replaceProject(library, {...project, tests: [...project.tests, test], datasets: [...project.datasets, dataset]});
    }
    case 'update-test': {
      const test = getArtifact(project.tests, command.test);
      const next = {...test, dataset: command.changes.dataset ?? test.dataset, definition: command.changes.definition ?? test.definition};
      return replaceProject(library, {...project, tests: project.tests.map(item => item.id === next.id ? next : item)});
    }
    case 'duplicate-test': {
      const test = getArtifact(project.tests, command.test);
      const copy = copyProjectTest(test, command.name);
      return replaceProject(library, {...project, tests: [...project.tests, copy]});
    }
    case 'delete-test': {
      const test = getArtifact(project.tests, command.test);
      const suites = project.suites.filter(suite => suite.tests.includes(test.id));
      if (suites.length) throw new CommandFailure('invalid', {artifact: test.id,
        references: suites.map(suite => ({test: test.id, artifact: suite.id, path: 'suite.tests'})),
        message: 'Remove the test from its suites before deleting it.'});
      return replaceProject(library, {...project, tests: project.tests.filter(item => item.id !== command.test)});
    }
    case 'save-page':
      if (command.maintenance) {
        try {validatePageMaintenance(project, command.page);}
        catch (error) {throw new CommandFailure('invalid', {message: error instanceof Error ? error.message : 'Invalid page definition.'});}
      }
      return replaceProject(library, {...project, pages: saveArtifact(project.pages, command.page)});
    case 'delete-page':
      getArtifact(project.pages, command.page);
      assertUnusedPage(project, command.page);
      return replaceProject(library, {...project, pages: project.pages.filter(item => item.id !== command.page)});
    case 'save-workflow': {
      const next = {...project, workflows: saveArtifact(project.workflows, command.workflow)};
      const uses = workflowUsage(project, command.workflow.id);
      const affected = project.tests.filter(test => uses.some(use => use.test === test.id)).flatMap(test =>
        testBindingImpact(project, test, testSequence(test), next).map(impact => ({test: test.id, workflow: command.workflow.id,
          occurrence: impact.occurrence, artifact: impact.artifact ?? impact.check, consumer: impact.consumer, path: impact.kind})));
      const first = affected[0];
      if (first) {
        throw new CommandFailure('invalid', {artifact: first.artifact ?? first.consumer ?? first.test,
          references: affected, message: 'Resolve the dependent test bindings before saving this workflow.'});
      }
      return replaceProject(library, next);
    }
    case 'delete-workflow': {
      getArtifact(project.workflows, command.workflow);
      const references = workflowUsage(project, command.workflow);
      if (references.length) throw new CommandFailure('invalid', {artifact: command.workflow, references,
        message: 'Remove or replace the workflow invocations before deleting this workflow.'});
      return replaceProject(library, {...project, workflows: project.workflows.filter(item => item.id !== command.workflow)});
    }
    case 'remove-element':
    case 'repair-locator': {
      const page = getArtifact(project.pages, command.page);
      getArtifact(page.model.elements, command.element);
      if (command.kind === 'remove-element') assertUnusedPage(project, page.id, command.element);
      const replacement = command.kind === 'repair-locator' ? updateSavedElement(page, command.element, command.replacement)
        : {...page, model: {...page.model, elements: page.model.elements.filter(item => item.id !== command.element)}};
      return replaceProject(library, {...project, pages: saveArtifact(project.pages, replacement)});
    }
  }
}

function assertUnusedPage(project: Project, page: string, element?: string) {
  const usage = pageUsage(project, page, element);
  if (usage.workflows.length || usage.tests.length) throw new CommandFailure('invalid', {artifact: element ?? page,
    references: [...usage.references, ...usage.workflowReferences],
    message: 'Remove or replace the page and element references before deleting the saved target.'});
}

function readCheckpoint(library: ProjectLibrary, value: unknown): DraftCheckpoint {
  const checkpoint = object(value);
  if (!counter(checkpoint.version) || typeof checkpoint.serialized !== 'string') throw new CommandFailure('recovery-required', {resolution: 'recover'});
  const recovered = recoverTestDraft(library, checkpoint.serialized);
  if (!recovered.ok || recovered.value.draft.id !== checkpoint.id
      || ['committed', 'discarded'].includes(recovered.value.draft.status)) {
    throw new CommandFailure('recovery-required', {resolution: 'recover', diagnostics: recovered.ok ? undefined : recovered.diagnostics});
  }
  return {...recovered.value, version: checkpoint.version};
}

function checkRevision(expected: number, current: number, code: 'revision-conflict' | 'draft-conflict') {
  if (expected !== current) throw new CommandFailure(code, {expectedRevision: expected, currentRevision: current});
}

function inventory(library: ProjectLibrary, authoring: AuthoringRecords, project?: string): DraftInventory {
  const recoverable: DraftCheckpoint[] = [];
  const unreadable: DraftInventory['unreadable'] = [];
  for (const item of authoring.checkpoints) {
    try {
      const checkpoint = readCheckpoint(library, item);
      if (!project || checkpoint.draft.project === project) recoverable.push(checkpoint);
    } catch (error) {
      const key = object(item).id;
      let draftId = '';
      try { draftId = id(key); } catch { /* The record no longer has an addressable draft ID. */ }
      unreadable.push({id: draftId, error: error instanceof CommandFailure ? error.issue :
        new CommandFailure('recovery-required', {resolution: 'recover'}).issue});
    }
  }
  return {recoverable, unreadable, committed: authoring.receipts.filter(item => !project || item.project === project)};
}

function validateDraft(library: ProjectLibrary, draft: TestAuthoringDraft) {
  if (draft.status === 'ready') {
    unwrap(prepareTestCommit(library, draft), library, draft);
    return draft;
  }
  const reviewing = draft.status === 'review' ? draft : unwrap(transitionTestDraft(draft, 'review'), library, draft);
  return unwrap(reviewTestDraft(library, reviewing), library, draft);
}

async function revisionDigest(value: unknown) {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)));
  return Array.from(new Uint8Array(digest), value => value.toString(16).padStart(2, '0')).join('');
}

function editorBase(project: Project, test: SavedTest) {
  const dependencies = new Set(testWorkflowIds(test));
  const scope = {test, workflows: project.workflows.filter(item => dependencies.has(item.id)).map(({id, steps}) => ({id, steps}))};
  return revisionDigest(scope);
}

function variantBase(project: Project, draft: TestAuthoringDraft) {
  const dataset = draft.target.dataset ?? project.tests.find(test => test.id === draft.target.test)?.dataset;
  return revisionDigest(project.datasets.find(item => item.id === dataset) ?? null);
}

export function projectApplication(store: ProjectStore) {
  async function result<T>(work: () => Promise<T>, fallback: ErrorCode): Promise<ApplicationResult<T>> {
    try { return {ok: true, value: await work()}; }
    catch (error) {
      return {ok: false, error: error instanceof CommandFailure ? error.issue :
        new CommandFailure(fallback, {resolution: fallback === 'invalid' ? 'review' : 'retry'}).issue};
    }
  }

  async function load() {
    try { return await store.read(); }
    catch { throw new CommandFailure('read-failed', {resolution: 'retry'}); }
  }
  async function snapshot() {
    const raw = await load();
    const library = parseCatalog(raw);
    return {library, authoring: parseAuthoring(object(raw).authoring, library.revision)};
  }
  function run<T>(work: (state: Awaited<ReturnType<typeof snapshot>>) => Promise<T>, signal?: AbortSignal) {
    let acquired = false;
    return result(async () => {
      try {
        return await store.exclusive(async () => {
          acquired = true;
          return work(await snapshot());
        }, signal);
      } catch (error) {
        if (acquired) throw error;
        throw new CommandFailure(signal?.aborted ? 'canceled' : 'lock-unavailable', {resolution: 'retry'});
      }
    }, 'invalid');
  }
  async function persist(library: ProjectLibrary, authoring: AuthoringRecords) {
    const record = {...library, authoring};
    try { await store.write(record); }
    catch (error) {
      const quota = error instanceof Error && (error.name === 'QuotaExceededError' || /quota[_ ]?bytes|quota exceeded/i.test(error.message));
      throw new CommandFailure('persistence-failed', quota
        ? {resolution: 'review', message: 'Local storage quota exceeded. Free space or reduce the change before retrying.'}
        : {resolution: 'retry'});
    }
  }
  function checked(library: ProjectLibrary, authoring: AuthoringRecords, project: string, draft: string, version?: number) {
    const index = authoring.checkpoints.findIndex(value => object(value).id === draft);
    if (index < 0) throw new CommandFailure('missing-artifact', {artifact: draft});
    const checkpoint = readCheckpoint(library, authoring.checkpoints[index]);
    if (checkpoint.draft.project !== project) throw new CommandFailure('missing-artifact', {artifact: draft});
    if (version !== undefined) checkRevision(version, checkpoint.version, 'draft-conflict');
    return {index, checkpoint};
  }
  async function saveDraft(library: ProjectLibrary, authoring: AuthoringRecords, draft: TestAuthoringDraft, version: number, index: number) {
    if (!counter(version)) throw new CommandFailure('capacity');
    const serialized = unwrap(serializeTestDraft(draft), library, draft);
    const body: CheckpointBody = {id: draft.id, version, serialized};
    const checkpoints = [...authoring.checkpoints];
    if (index < 0) checkpoints.push(body);
    else checkpoints[index] = body;
    await persist(library, {...authoring, checkpoints});
    return readCheckpoint(library, body);
  }

  return {
    catalog: () => result(async () => parseCatalog(await load()), 'read-failed'),
    subscribe: (invalidate: () => void) => store.subscribe(invalidate),
    execute: (command: ProjectCommand & {expectedRevision: number}, signal?: AbortSignal) => run(async ({library, authoring}) => {
      checkRevision(command.expectedRevision, library.revision, 'revision-conflict');
      const next = readLibrary(applyCatalog(library, command));
      if (JSON.stringify(next) === JSON.stringify(library)) return library;
      if (library.revision === Number.MAX_SAFE_INTEGER) throw new CommandFailure('capacity');
      next.revision = library.revision + 1;
      if (JSON.stringify(next).length > projectLimit) throw new CommandFailure('capacity');
      await persist(next, authoring);
      return next;
    }, signal),
    test: (projectId: string, testId: string) => result(async () => {
      const library = parseCatalog(await load());
      const project = getProject(library, projectId);
      const test = getArtifact(project.tests, testId);
      const dataset = getArtifact(project.datasets, test.dataset);
      const suite = lowerOrderedSuite(project, {name: 'current_test', tests: [testId]});
      return {revision: library.revision, test, dataset, sequence: testSequence(test), artifacts: artifactReferences(test), workflows: testWorkflowIds(test),
        steps: required(suite.cases[0]).operations.flatMap(op => 'action' in op ? [op.action] : []), suites: project.suites.filter(item => item.tests.includes(test.id)).map(item => item.id)};
    }, 'read-failed'),
    page: (projectId: string, pageId: string, elementId?: string) => result(async () => {
      const library = parseCatalog(await load());
      const project = getProject(library, projectId);
      const page = getArtifact(project.pages, pageId);
      const element = elementId === undefined ? undefined : getArtifact(page.model.elements, elementId);
      const usage = pageUsage(project, pageId, elementId);
      return {revision: library.revision, page, element, workflows: usage.workflows.map(item => item.id),
        tests: usage.tests.map(item => item.id)};
    }, 'read-failed'),
    dependencies: (projectId: string, testId: string, draftId?: string) => result(async () => {
      const {library, authoring} = await snapshot();
      const project = getProject(library, projectId);
      if (draftId === undefined) return testReferences(project, getArtifact(project.tests, testId));
      const {checkpoint: {draft}} = checked(library, authoring, projectId, draftId);
      if (draft.target.test !== testId) throw new CommandFailure('missing-artifact', {artifact: draftId});
      const test = project.tests.find(item => item.id === testId);
      const sequence = unwrap(draftSequence(project, draft), library, draft);
      return testReferences(project, {id: testId, sequence, runtime: draft.runtime ?? test?.runtime,
        dataset: draft.target.dataset ?? test?.dataset ?? '', inputColumns: draft.inputColumns ??
          (draft.target.dataset === undefined || draft.target.dataset === test?.dataset ? test?.inputColumns : undefined),
        parameters: draft.parameters ?? test?.parameters,
        definition: test?.definition ?? {name: '', markers: []}});
    }, 'read-failed'),
    createDraft: (request: {project: string; expectedRevision: number; target: DraftTarget; operation?: SequenceOperation; editor?: boolean}, signal?: AbortSignal) =>
      run(async ({library, authoring}) => {
        checkRevision(request.expectedRevision, library.revision, 'revision-conflict');
        if (authoring.checkpoints.length >= maxDrafts) throw new CommandFailure('capacity');
        const draft = unwrap(createTestDraft(library, request.project, request.target, request.operation), library);
        const project = getProject(library, request.project);
        const target = draft.target.kind === 'existing' ? getArtifact(project.tests, draft.target.test) : undefined;
        unwrap(applyTestSequence(target ? testSequence(target) : [], draft.operation, []), library, draft);
        if (request.editor && target) {
          if (inventory(library, authoring, project.id).recoverable.some(item => item.draft.target.test === target.id)) {
            throw new CommandFailure('draft-conflict', {message: 'Resume the existing draft for this test.', artifact: target.id});
          }
          draft.editorBase = await editorBase(project, target);
        }
        return saveDraft(library, authoring, draft, 0, -1);
      }, signal),
    updateDraft: (command: DraftCommand, signal?: AbortSignal) => run(async ({library, authoring}) => {
      const {index, checkpoint} = checked(library, authoring, command.project, command.draft, command.version);
      const {draft} = checkpoint;
      if (draft.capture && (draft.capture.status === 'open' || command.kind !== 'rebase')) {
        throw new CommandFailure('invalid', {message: 'Apply or discard the pending capture before editing this draft.'});
      }
      let next: TestAuthoringDraft;
      switch (command.kind) {
        case 'begin-editing': next = unwrap(transitionTestDraft(draft, 'editing'), library, draft); break;
        case 'edit': {
          if (command.changes.runtime !== undefined || command.changes.variants !== undefined ||
            command.changes.columns !== undefined || command.changes.inputColumns !== undefined) {
            checkRevision(draft.baseRevision, library.revision, 'revision-conflict');
          }
          next = unwrap(editTestDraft(draft, command.changes), library, draft);
          break;
        }
        case 'save-editor': {
          checkRevision(draft.baseRevision, library.revision, 'revision-conflict');
          const editing = draft.status === 'editing' ? draft : unwrap(transitionTestDraft(draft, 'editing'), library, draft);
          next = unwrap(editTestDraft(editing, command.changes), library, draft);
          validateDraft(library, next);
          break;
        }
        case 'rebase': {
          let operation = command.operation;
          if ((draft.variants || draft.columns) && draft.variantBase !== await variantBase(getProject(library, draft.project), draft)) {
            throw new CommandFailure('revision-conflict', {
              message: 'The edited dataset changed. Inspect the retained checkpoint before starting a fresh edit.',
              expectedRevision: draft.baseRevision, currentRevision: library.revision,
            });
          }
          if (draft.editorBase) {
            const project = getProject(library, draft.project), test = getArtifact(project.tests, draft.target.test);
            if (draft.editorBase !== await editorBase(project, test)) throw new CommandFailure('revision-conflict', {
              message: 'The test or a referenced workflow changed. Inspect the retained checkpoint before starting a fresh edit.',
              expectedRevision: draft.baseRevision, currentRevision: library.revision, artifact: test.id,
            });
            operation = structuredClone(operation ?? draft.operation);
          }
          next = unwrap(rebaseTestDraft(library, draft, operation), library, draft);
          break;
        }
        case 'review': {
          next = validateDraft(library, draft);
          if ((next.variants || next.columns) && !next.variantBase) {
            next.variantBase = await variantBase(getProject(library, draft.project), next);
          }
          break;
        }
      }
      if (!next.editorBase && draft.target.kind === 'existing' &&
        (command.kind === 'save-editor' || (command.kind === 'edit' && command.changes.runtime !== undefined))) {
        const project = getProject(library, draft.project);
        next.editorBase = await editorBase(project, getArtifact(project.tests, draft.target.test));
      }
      if ((command.kind === 'edit' || command.kind === 'save-editor') &&
        (command.changes.variants !== undefined || command.changes.columns !== undefined)) {
        next.variantBase = next.variants || next.columns ? await variantBase(getProject(library, draft.project), next) : undefined;
      }
      return saveDraft(library, authoring, next, checkpoint.version + 1, index);
    }, signal),
    beginCapture: (request: CaptureStart, signal?: AbortSignal) => run(async ({library, authoring}) => {
      const {index, checkpoint} = checked(library, authoring, request.project, request.draft, request.version);
      const {draft} = checkpoint;
      if (draft.target.test !== request.test || draft.capture) throw new CommandFailure('invalid', {message: 'Choose an owned draft without a pending capture.'});
      checkRevision(draft.baseRevision, library.revision, 'revision-conflict');
      const project = getProject(library, request.project);
      const test = draft.target.kind === 'existing' ? getArtifact(project.tests, draft.target.test) : undefined;
      const sequence = unwrap(draftSequence(project, draft), library, draft);
      const insertion = readCaptureInsertion(request.insertion);
      const capture = {id: newArtifactId(), insertion, status: 'open' as const, steps: [], choices: []};
      // Validate the action phase as well as the anchor. An empty insert can pass after a terminal assertion.
      unwrap(applyTestSequence(sequence, insertion,
        [{id: captureEntryId(capture.id, 0), kind: 'action', action: {action: 'navigation'}}]), library, draft);
      const ownerBase = draft.editorBase ?? (test ? await editorBase(project, test) : undefined);
      const saved = await saveDraft(library, authoring, {...draft, capture, editorBase: ownerBase}, checkpoint.version + 1, index);
      const owner: CaptureOwner = {id: capture.id, project: draft.project, draft: draft.id, test: draft.target.test, version: saved.version};
      return owner;
    }, signal),
    checkpointCapture: (owner: CaptureOwner, steps: RecordedStep[], terminal: boolean, pages?: CapturePage[]) => run(async ({library, authoring}) => {
      const {index, checkpoint} = checked(library, authoring, owner.project, owner.draft);
      const {draft} = checkpoint;
      if (draft.target.test !== owner.test || draft.capture?.id !== owner.id) {
        throw new CommandFailure('draft-conflict', {message: 'The capture is no longer open for checkpoint updates.'});
      }
      const capture = readDraftCapture({...draft.capture, steps, ...(pages && {pages}), status: terminal ? 'review' : 'open'});
      if (capture.pages && library.projects.some(item => item.id === draft.project)) {
        const {project} = unwrap(projectCapturePages(getProject(library, draft.project), draft, capture), library, draft);
        capture.choices = liveCaptureChoices(project, capture);
      }
      if (checkpoint.version === owner.version + 1 && JSON.stringify(capture) === JSON.stringify(draft.capture)) return checkpoint;
      checkRevision(owner.version, checkpoint.version, 'draft-conflict');
      if (draft.capture.status !== 'open') {
        throw new CommandFailure('draft-conflict', {message: 'The capture is no longer open for checkpoint updates.'});
      }
      const acknowledged = draft.capture.steps;
      if (capture.steps.length < acknowledged.length || acknowledged.some((step, index) => {
        const next = required(capture.steps[index]);
        return JSON.stringify(step) !== JSON.stringify(next) &&
          (step.popup !== undefined || next.popup === undefined || JSON.stringify({...next, popup: undefined}) !== JSON.stringify(step));
      })) {
        throw new CommandFailure('draft-conflict', {message: 'The new checkpoint does not extend the acknowledged capture.'});
      }
      if (!terminal && JSON.stringify(capture) === JSON.stringify(draft.capture)) return checkpoint;
      return saveDraft(library, authoring, {...draft, capture}, checkpoint.version + 1, index);
    }),
    reviewCapture: (request: {project: string; draft: string; version: number; capture: string},
      action: {kind: 'finish' | 'discard'} | {kind: 'save' | 'apply'; choices: CaptureChoice[]}) => run(async ({library, authoring}) => {
      const {index, checkpoint} = checked(library, authoring, request.project, request.draft);
      const {draft} = checkpoint;
      if (action.kind === 'apply' && !draft.capture && draft.lastCapture === request.capture) return checkpoint;
      checkRevision(request.version, checkpoint.version, 'draft-conflict');
      if (draft.capture?.id !== request.capture) throw new CommandFailure('missing-artifact');
      if (action.kind === 'discard') return saveDraft(library, authoring, {...draft, capture: undefined}, checkpoint.version + 1, index);
      if (action.kind === 'finish') {
        const capture = {...draft.capture, status: 'review' as const};
        if (capture.pages) {
          const {project} = unwrap(projectCapturePages(getProject(library, draft.project), draft, capture), library, draft);
          capture.choices = liveCaptureChoices(project, capture);
        }
        return saveDraft(library, authoring, {...draft, capture}, checkpoint.version + 1, index);
      }
      if (!('choices' in action) || draft.capture.status !== 'review') throw new CommandFailure('invalid');
      const capture = readDraftCapture({...draft.capture, choices: action.choices});
      const candidate = {...draft, capture};
      const next = action.kind === 'apply' ? unwrap(applyCaptureToDraft(library, candidate), library, draft) : candidate;
      return saveDraft(library, authoring, next, checkpoint.version + 1, index);
    }),
    workspace: (project?: string) => result(async () => {
      const {library, authoring} = await snapshot();
      return {library, drafts: inventory(library, authoring, project)};
    }, 'read-failed'),
    validateDraft: (project: string, draft: string, version: number) => result(async () => {
      const {library, authoring} = await snapshot();
      const {checkpoint} = checked(library, authoring, project, draft, version);
      return {draft: validateDraft(library, checkpoint.draft), revision: library.revision};
    }, 'read-failed'),
    draft: (project: string, draft: string) => result(async () => {
      const {library, authoring} = await snapshot();
      return checked(library, authoring, project, draft).checkpoint;
    }, 'read-failed'),
    discardDraft: (request: {project: string; draft: string; version: number}, signal?: AbortSignal) =>
      run(async ({library, authoring}) => {
        if (authoring.receipts.some(item => item.id === request.draft)) throw new CommandFailure('invalid');
        if (!authoring.checkpoints.some(item => object(item).id === request.draft)) return {discarded: false};
        const {index, checkpoint} = checked(library, authoring, request.project, request.draft, request.version);
        if (checkpoint.draft.capture && library.projects.some(project => project.id === checkpoint.draft.project)) {
          throw new CommandFailure('invalid', {message: 'Discard the pending capture before discarding this draft.'});
        }
        unwrap(transitionTestDraft(checkpoint.draft, 'discarded'), library, checkpoint.draft);
        await persist(library, {...authoring, checkpoints: authoring.checkpoints.filter((_, position) => position !== index)});
        return {discarded: true};
      }, signal),
    removeUnreadableDraft: (draftId: string, signal?: AbortSignal) => run(async ({library, authoring}) => {
      id(draftId);
      const index = authoring.checkpoints.findIndex(item => object(item).id === draftId);
      if (index < 0) throw new CommandFailure('missing-artifact');
      try { readCheckpoint(library, authoring.checkpoints[index]); }
      catch {
        await persist(library, {...authoring, checkpoints: authoring.checkpoints.filter((_, position) => position !== index)});
        return {discarded: true};
      }
      throw new CommandFailure('invalid');
    }, signal),
    commitDraft: (request: {project: string; draft: string; version: number; expectedRevision: number}, signal?: AbortSignal) =>
      run(async ({library, authoring}) => {
        const previous = authoring.receipts.find(item => item.id === request.draft);
        if (previous) {
          if (previous.project !== request.project) throw new CommandFailure('missing-artifact');
          checkRevision(request.version, previous.version, 'draft-conflict');
          checkRevision(request.expectedRevision, previous.revision - 1, 'revision-conflict');
          return {receipt: previous, duplicate: true};
        }
        const {index, checkpoint} = checked(library, authoring, request.project, request.draft, request.version);
        checkRevision(request.expectedRevision, library.revision, 'revision-conflict');
        const ready = checkpoint.draft.status === 'ready' ? checkpoint.draft : validateDraft(library, checkpoint.draft);
        const prepared = unwrap(prepareTestCommit(library, ready), library, ready);
        const next = readLibrary({...replaceProject(library, prepared.project), revision: prepared.expectedRevision + 1});
        const receipt: CommitReceipt = {id: prepared.draftId, project: request.project, test: prepared.testId,
          revision: next.revision, version: request.version};
        await persist(next, {...authoring, receipts: [...authoring.receipts, receipt].slice(-maxReceipts),
          checkpoints: authoring.checkpoints.filter((_, position) => position !== index)});
        return {receipt, duplicate: false};
      }, signal),
  };
}

export type ProjectApplication = ReturnType<typeof projectApplication>;
