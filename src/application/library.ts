// Storage commands for the project library (docs/redesign). Every command applies one edit to the
// latest saved project under one lock and saves it at once (SPEC E2). Never import schema 3 modules here.
import {backupText, restoreBackup} from '../core/library/backup';
import {
  addComponent, addTest, deleteComponent, deleteTest, editFlow, editPage, editSettings, editTest, newProject,
  organizeTest, repeatedTestIds, restoreComponentVersion, restoreTestVersion, setTestArchived, setTestStatus,
  type EditCode, type EditResult, type Settings,
} from '../core/library/edits';
import {applyImport, type ImportOptions, type ImportPlan} from '../core/library/imports';
import {parseProject} from '../core/library/parse';
import {applyRecording, recordingTestId, type Recording, type RecordingNames} from '../core/library/recording';
import type {Flow, Page, Project, Test, TestStatus} from '../core/library/types';
import type {Usage} from '../core/library/usage';

export const libraryKey = 'pom.library.v1';
export const projectKeyPrefix = `${libraryKey}.project.`;

/** The storage the library needs: chrome.storage.local in the extension, a map in tests. */
export interface LibraryStore {
  read(keys: string[]): Promise<Record<string, unknown>>;
  /** Write and remove keys in one storage call. */
  write(entries: Record<string, unknown>, remove?: string[]): Promise<void>;
  exclusive<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T>;
  subscribe(invalidate: (keys: string[]) => void): () => void;
}

export interface ProjectSummary {
  key: string;
  name: string;
  updatedAt: string;
}

export interface OpenProject {
  key: string;
  /** Raised by one on every saved change. */
  revision: number;
  savedAt: string;
  project: Project;
  /** When each page, flow and test last changed, keyed such as test:sign_in. */
  changes: Record<string, string>;
}

type EditMeta = {session?: string; savedAt: string};

interface LibraryIndex {
  format: 'pom.library';
  formatVersion: 1;
  projects: ProjectSummary[];
}

interface ProjectRecord {
  format: 'pom.library.project';
  formatVersion: 1;
  revision: number;
  savedAt: string;
  project: Project;
  /** Last save and editing session of each page, flow and test, keyed such as page:home_page. */
  edits: Record<string, EditMeta>;
}

export type LibraryErrorCode = EditCode | 'missing-project' | 'revision-conflict' | 'read-failed' | 'lock-unavailable' | 'persistence-failed';

export interface LibraryError {
  code: LibraryErrorCode;
  message: string;
  usage?: Usage;
  currentRevision?: number;
  problems?: string[];
}

export type LibraryResult<T> = {ok: true; value: T} | {ok: false; error: LibraryError};

export type LibraryCommand =
  | {type: 'settings'; change: (settings: Settings) => Settings}
  | {type: 'add-test'; test: Omit<Test, 'status' | 'version' | 'history' | 'archived'>}
  | {type: 'edit-test'; id: string; change: (content: Pick<Test, 'name' | 'dataTable' | 'steps'>) => Pick<Test, 'name' | 'dataTable' | 'steps'>}
  | {type: 'organize-test'; id: string; suite?: string; tags?: string[]}
  | {type: 'set-test-status'; id: string; status: TestStatus}
  | {type: 'restore-test-version'; id: string; version: number}
  | {type: 'archive-test' | 'unarchive-test' | 'delete-test'; id: string}
  | {type: 'add-page'; page: Page}
  | {type: 'add-flow'; flow: Flow}
  | {type: 'edit-page'; id: string; change: (page: Omit<Page, 'id' | 'version' | 'history'>) => Omit<Page, 'id' | 'version' | 'history'>}
  | {type: 'edit-flow'; id: string; change: (flow: Omit<Flow, 'id' | 'version' | 'history'>) => Omit<Flow, 'id' | 'version' | 'history'>}
  | {type: 'restore-page-version' | 'restore-flow-version'; id: string; version: number}
  | {type: 'delete-page' | 'delete-flow'; id: string}
  /** Add a finished recording: its new pages, elements and variables, and its test, in one change. */
  | {type: 'apply-recording'; recording: Recording; names: RecordingNames}
  /** Add imported tests as drafts with the pages, elements and variables they need, in one change (SPEC X7). */
  | {type: 'apply-import'; plan: ImportPlan; options: ImportOptions};

export interface EditOptions {
  /** Refuse the change when the project has moved past this revision. */
  expectedRevision?: number;
  /** Page and flow edits in one session share one new version, so autosave does not add one per keystroke. */
  session?: string;
}

class Failure extends Error {
  constructor(readonly error: LibraryError) {
    super(error.message);
  }
}

const messages: Partial<Record<LibraryErrorCode, string>> = {
  'missing-project': 'This project is no longer in the library.',
  'read-failed': 'The saved library could not be read.',
  'lock-unavailable': 'The library is busy. Try again.',
  'persistence-failed': 'The browser did not save the change. Reload before trying again.',
};

function failure(code: LibraryErrorCode, detail: Partial<LibraryError> = {}): Failure {
  return new Failure({code, message: messages[code] ?? code, ...detail});
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readIndex(value: unknown): LibraryIndex {
  if (value === undefined) return {format: 'pom.library', formatVersion: 1, projects: []};
  if (!isRecord(value) || value.format !== 'pom.library' || value.formatVersion !== 1 || !Array.isArray(value.projects)) {
    throw failure('read-failed');
  }
  return {format: 'pom.library', formatVersion: 1, projects: value.projects as ProjectSummary[]};
}

function readRecord(value: unknown): ProjectRecord {
  if (value === undefined) throw failure('missing-project');
  if (!isRecord(value) || value.format !== 'pom.library.project' || value.formatVersion !== 1
    || typeof value.revision !== 'number' || typeof value.savedAt !== 'string') {
    throw failure('read-failed');
  }
  const parsed = parseProject(value.project);
  if (!parsed.ok) throw failure('read-failed', {problems: parsed.errors});
  const edits = isRecord(value.edits) ? value.edits as Record<string, EditMeta> : {};
  return {format: 'pom.library.project', formatVersion: 1, revision: value.revision, savedAt: value.savedAt, project: parsed.project, edits};
}

function opened(key: string, record: ProjectRecord): OpenProject {
  const changes = Object.fromEntries(Object.entries(record.edits).map(([target, meta]) => [target, meta.savedAt]));
  return {key, revision: record.revision, savedAt: record.savedAt, project: record.project, changes};
}

function editKey(command: LibraryCommand): string | null {
  switch (command.type) {
    case 'settings': case 'apply-import': return null;
    case 'add-test': return `test:${command.test.id}`;
    case 'add-page': return `page:${command.page.id}`;
    case 'add-flow': return `flow:${command.flow.id}`;
    case 'apply-recording': return `test:${recordingTestId(command.recording)}`;
    case 'edit-page': case 'restore-page-version': case 'delete-page': return `page:${command.id}`;
    case 'edit-flow': case 'restore-flow-version': case 'delete-flow': return `flow:${command.id}`;
    default: return `test:${command.id}`;
  }
}

function apply(project: Project, command: LibraryCommand, savedAt: string, newVersion: boolean): EditResult {
  switch (command.type) {
    case 'settings': return editSettings(project, command.change);
    case 'add-test': return addTest(project, command.test);
    case 'edit-test': return editTest(project, command.id, command.change, savedAt);
    case 'organize-test': return organizeTest(project, command.id, command);
    case 'set-test-status': return setTestStatus(project, command.id, command.status);
    case 'restore-test-version': return restoreTestVersion(project, command.id, command.version, savedAt);
    case 'archive-test': return setTestArchived(project, command.id, true);
    case 'unarchive-test': return setTestArchived(project, command.id, false);
    case 'delete-test': return deleteTest(project, command.id);
    case 'add-page': return addComponent(project, {kind: 'page', item: command.page});
    case 'add-flow': return addComponent(project, {kind: 'flow', item: command.flow});
    case 'edit-page': return editPage(project, command.id, command.change, {newVersion, savedAt});
    case 'edit-flow': return editFlow(project, command.id, command.change, {newVersion, savedAt});
    case 'restore-page-version': return restoreComponentVersion(project, 'page', command.id, command.version, savedAt);
    case 'restore-flow-version': return restoreComponentVersion(project, 'flow', command.id, command.version, savedAt);
    case 'delete-page': return deleteComponent(project, 'page', command.id);
    case 'delete-flow': return deleteComponent(project, 'flow', command.id);
    case 'apply-recording': return applyRecording(project, command.recording, command.names, savedAt);
    case 'apply-import': return applyImport(project, command.plan, command.options, savedAt);
  }
}

export interface LibraryOptions {
  now?: () => string;
  newKey?: () => string;
}

export function projectLibrary(store: LibraryStore, options: LibraryOptions = {}) {
  const now = options.now ?? (() => new Date().toISOString());
  const newKey = options.newKey ?? (() => crypto.randomUUID());

  async function run<T>(work: () => Promise<T>): Promise<LibraryResult<T>> {
    try {
      return {ok: true, value: await work()};
    } catch (error) {
      if (error instanceof Failure) return {ok: false, error: error.error};
      return {ok: false, error: {code: 'persistence-failed', message: `${messages['persistence-failed']} (${error instanceof Error ? error.message : String(error)})`}};
    }
  }

  async function locked<T>(work: () => Promise<T>, signal?: AbortSignal): Promise<T> {
    try {
      return await store.exclusive(work, signal);
    } catch (error) {
      if (error instanceof Failure) throw error;
      if (error instanceof DOMException && error.name === 'AbortError') throw failure('lock-unavailable');
      throw error;
    }
  }

  async function load(key: string): Promise<{index: LibraryIndex; record: ProjectRecord}> {
    const values = await store.read([libraryKey, projectKeyPrefix + key]);
    const index = readIndex(values[libraryKey]);
    if (!index.projects.some((entry) => entry.key === key)) throw failure('missing-project');
    return {index, record: readRecord(values[projectKeyPrefix + key])};
  }

  async function save(index: LibraryIndex, key: string, record: ProjectRecord): Promise<void> {
    const summary = {key, name: record.project.project.name, updatedAt: record.savedAt};
    const projects = index.projects.some((entry) => entry.key === key)
      ? index.projects.map((entry) => (entry.key === key ? summary : entry))
      : [...index.projects, summary];
    await store.write({[libraryKey]: {...index, projects}, [projectKeyPrefix + key]: record});
  }

  async function add(project: Project, edits: Record<string, EditMeta> = {}): Promise<OpenProject> {
    const values = await store.read([libraryKey]);
    const index = readIndex(values[libraryKey]);
    const key = newKey();
    const record: ProjectRecord = {format: 'pom.library.project', formatVersion: 1, revision: 1, savedAt: now(), project, edits};
    await save(index, key, record);
    return opened(key, record);
  }

  return {
    async listProjects(): Promise<LibraryResult<ProjectSummary[]>> {
      return run(async () => readIndex((await store.read([libraryKey]))[libraryKey]).projects);
    },

    async openProject(key: string): Promise<LibraryResult<OpenProject>> {
      return run(async () => opened(key, (await load(key)).record));
    },

    async createProject(settings: Parameters<typeof newProject>[0], signal?: AbortSignal): Promise<LibraryResult<OpenProject>> {
      return run(() => locked(() => add(newProject(settings)), signal));
    },

    /** Restore a backup as a new project (X6). Reference problems come back with it, to fix in the product. */
    async importBackup(text: string, signal?: AbortSignal): Promise<LibraryResult<{project: OpenProject; problems: string[]; warnings: string[]}>> {
      return run(() => locked(async () => {
        const restored = restoreBackup(text);
        if (!restored.ok) throw failure('invalid', {message: 'This file is not a project backup.', problems: restored.errors});
        const repeated = repeatedTestIds(restored.project);
        if (repeated.length) {
          throw failure('invalid', {message: 'Each test needs its own ID in the project.', problems: repeated.map((id) => `test '${id}' is in more than one suite`)});
        }
        return {project: await add(restored.project), problems: restored.problems, warnings: restored.warnings};
      }, signal));
    },

    async backup(key: string): Promise<LibraryResult<string>> {
      return run(async () => backupText((await load(key)).record.project));
    },

    async deleteProject(key: string, signal?: AbortSignal): Promise<LibraryResult<void>> {
      return run(() => locked(async () => {
        // Only the index is read, so a project whose record cannot be read can still be removed.
        const index = readIndex((await store.read([libraryKey]))[libraryKey]);
        if (!index.projects.some((entry) => entry.key === key)) throw failure('missing-project');
        await store.write({[libraryKey]: {...index, projects: index.projects.filter((entry) => entry.key !== key)}}, [projectKeyPrefix + key]);
      }, signal));
    },

    /** Apply one change and save it. Warnings come from the edit, such as a ready test with no checks (E6). */
    async edit(key: string, command: LibraryCommand, options: EditOptions = {}, signal?: AbortSignal): Promise<LibraryResult<{project: OpenProject; warnings: string[]}>> {
      return run(() => locked(async () => {
        const {index, record} = await load(key);
        if (options.expectedRevision !== undefined && options.expectedRevision !== record.revision) {
          throw failure('revision-conflict', {message: 'This project changed somewhere else. Reload it and try again.', currentRevision: record.revision});
        }
        const target = editKey(command);
        const meta = target ? record.edits[target] : undefined;
        const newVersion = options.session === undefined || meta?.session !== options.session;
        const result = apply(record.project, command, meta?.savedAt ?? record.savedAt, newVersion);
        if (!result.ok) throw failure(result.code, {message: result.message, ...(result.usage ? {usage: result.usage} : {})});
        const parsed = parseProject(result.project);
        if (!parsed.ok) throw failure('invalid', {message: 'The change does not fit the project format.', problems: parsed.errors});
        if (JSON.stringify(result.project) === JSON.stringify(record.project)) return {project: opened(key, record), warnings: result.warnings};

        const savedAt = now();
        const edits = {...record.edits};
        if (target && command.type.startsWith('delete-')) delete edits[target];
        else if (target) edits[target] = {...(options.session === undefined ? {} : {session: options.session}), savedAt};
        const next: ProjectRecord = {...record, revision: record.revision + 1, savedAt, project: result.project, edits};
        await save(index, key, next);
        return {project: opened(key, next), warnings: result.warnings};
      }, signal));
    },

    subscribe(invalidate: (keys: string[]) => void): () => void {
      return store.subscribe((keys) => {
        const ours = keys.filter((key) => key === libraryKey || key.startsWith(projectKeyPrefix));
        if (ours.length) invalidate(ours);
      });
    },
  };
}

export type ProjectLibrary = ReturnType<typeof projectLibrary>;
