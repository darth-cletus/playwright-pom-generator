// Pure project edits with the versioning rules of SPEC E3, E4, C4, C5 and L3. Storage applies these
// to the latest saved project, so every change saves as it happens (E2).
import type {Flow, Page, Project, Test, TestStatus} from './types';
import {flowUsage, pageUsage, usage, type Usage} from './usage';
import {hasGap, validate} from './validate';

export type EditResult = {ok: true; project: Project; warnings: string[]} | {ok: false; code: EditCode; message: string; usage?: Usage};

export type EditCode = 'missing' | 'exists' | 'in-use' | 'not-archived' | 'invalid';

/** Settings that change without versions. Pages, flows and tests change through their own edits. */
export type Settings = Pick<Project, 'project' | 'environments' | 'variables' | 'dataTables' | 'suites'>;

const fail = (code: EditCode, message: string, found?: Usage): EditResult =>
  ({ok: false, code, message, ...(found ? {usage: found} : {})});
const done = (project: Project, warnings: string[] = []): EditResult => ({ok: true, project, warnings});

function replace<T extends {id: string}>(items: readonly T[], item: T): T[] {
  return items.map((entry) => (entry.id === item.id ? item : entry));
}

function inUse(found: Usage): boolean {
  return found.flows.length > 0 || found.tests.length > 0;
}

/** A new project with one environment and the base_url variable every project needs. */
export function newProject(options: {name: string; environment: {id: string; name: string}; baseUrlVariable: string}): Project {
  return {
    schemaVersion: 1,
    project: {name: options.name, defaultEnvironment: options.environment.id},
    environments: [options.environment],
    variables: [{id: 'base_url', kind: 'env', names: {[options.environment.id]: options.baseUrlVariable}}],
    dataTables: [], pages: [], flows: [], suites: [], tests: [],
  };
}

export function editSettings(project: Project, change: (settings: Settings) => Settings): EditResult {
  const {project: meta, environments, variables, dataTables, suites} = project;
  const next = change(structuredClone({project: meta, environments, variables, dataTables, suites}));
  return done({...project, ...next});
}

// --- tests -----------------------------------------------------------------

function snapshot(test: Test, savedAt: string): NonNullable<Test['history']>[number] {
  return {
    name: test.name, status: test.status, version: test.version,
    ...(test.dataTable === undefined ? {} : {dataTable: test.dataTable}),
    steps: structuredClone(test.steps), savedAt,
  };
}

/** Test IDs the product cannot address: the contract allows one ID per suite, the product one per project. */
export function repeatedTestIds(project: Project): string[] {
  const ids = project.tests.map((test) => test.id);
  return [...new Set(ids.filter((id, index) => ids.indexOf(id) !== index))];
}

/** Add a test. Every test belongs to one suite, which must exist. New tests start as drafts at version 1. */
export function addTest(project: Project, test: Omit<Test, 'status' | 'version' | 'history' | 'archived'>): EditResult {
  if (project.tests.some((entry) => entry.id === test.id)) return fail('exists', `Test '${test.id}' already exists.`);
  if (!project.suites.some((suite) => suite.id === test.suite)) return fail('missing', `Suite '${test.suite}' does not exist.`);
  return done({...project, tests: [...project.tests, {...structuredClone(test), status: 'draft', version: 1}]});
}

function findTest(project: Project, id: string): Test | undefined {
  return project.tests.find((test) => test.id === id);
}

/**
 * Change a test's content: name, data table or steps. The first edit to a ready test keeps the ready
 * state in history and starts a new draft version (E3). Drafts and needs_update tests change in place.
 * savedAt is when the version being kept was last saved.
 */
export function editTest(
  project: Project, id: string, change: (content: Pick<Test, 'name' | 'dataTable' | 'steps'>) => Pick<Test, 'name' | 'dataTable' | 'steps'>,
  savedAt: string,
): EditResult {
  const test = findTest(project, id);
  if (!test) return fail('missing', `Test '${id}' does not exist.`);
  if (test.archived) return fail('invalid', `Test '${id}' is archived. Restore it before editing.`);
  const {dataTable, ...rest} = change(structuredClone({name: test.name, steps: test.steps, ...(test.dataTable === undefined ? {} : {dataTable: test.dataTable})}));
  const content = {...rest, ...(dataTable === undefined ? {} : {dataTable})};
  const unchanged = JSON.stringify({name: test.name, steps: test.steps, dataTable: test.dataTable})
    === JSON.stringify({name: content.name, steps: content.steps, dataTable: content.dataTable});
  if (unchanged) return done(project);
  const {dataTable: _old, ...kept} = test;
  const edited: Test = test.status === 'ready'
    ? {...kept, ...content, status: 'draft', version: test.version + 1, history: [...(test.history ?? []), snapshot(test, savedAt)]}
    : {...kept, ...content};
  return done({...project, tests: replace(project.tests, edited)});
}

/** Move or tag a test. Suite and tags are not versioned, so this never starts a draft. */
export function organizeTest(project: Project, id: string, change: {suite?: string; tags?: string[]}): EditResult {
  const test = findTest(project, id);
  if (!test) return fail('missing', `Test '${id}' does not exist.`);
  const suite = change.suite ?? test.suite;
  if (!project.suites.some((entry) => entry.id === suite)) return fail('missing', `Suite '${suite}' does not exist.`);
  const tags = change.tags ? [...new Set(change.tags)] : test.tags;
  return done({...project, tests: replace(project.tests, {...test, suite, tags})});
}

/** Change status without a new version. Marking ready warns about environments with no checks (E6). */
export function setTestStatus(project: Project, id: string, status: TestStatus): EditResult {
  const test = findTest(project, id);
  if (!test) return fail('missing', `Test '${id}' does not exist.`);
  if (status === 'ready' && hasGap(test.steps)) {
    return fail('invalid', 'Replace or delete the steps that were not converted before marking this test ready.');
  }
  const next = {...project, tests: replace(project.tests, {...test, status})};
  const prefix = `test ${id}: checks nothing on `;
  const warnings = status === 'ready' ? validate(next).warnings.filter((warning) => warning.startsWith(prefix)) : [];
  return done(next, warnings);
}

/** Restore an earlier version as a new draft, keeping the history (E4). */
export function restoreTestVersion(project: Project, id: string, version: number, savedAt: string): EditResult {
  const test = findTest(project, id);
  if (!test) return fail('missing', `Test '${id}' does not exist.`);
  const entry = test.history?.find((item) => item.version === version);
  if (!entry) return fail('missing', `Test '${id}' has no version ${version}.`);
  const {dataTable: _old, ...kept} = test;
  const restored: Test = {
    ...kept, name: entry.name, steps: structuredClone(entry.steps), ...(entry.dataTable === undefined ? {} : {dataTable: entry.dataTable}),
    status: 'draft', version: test.version + 1, history: [...(test.history ?? []), snapshot(test, savedAt)],
  };
  return done({...project, tests: replace(project.tests, restored)});
}

/** Archive or restore a test (L3). Archived tests are never exported. */
export function setTestArchived(project: Project, id: string, archived: boolean): EditResult {
  const test = findTest(project, id);
  if (!test) return fail('missing', `Test '${id}' does not exist.`);
  const {archived: _flag, ...rest} = test;
  return done({...project, tests: replace(project.tests, archived ? {...rest, archived: true} : rest)});
}

/** Delete a test for good. Only archived tests can be deleted (L3). */
export function deleteTest(project: Project, id: string): EditResult {
  const test = findTest(project, id);
  if (!test) return fail('missing', `Test '${id}' does not exist.`);
  if (!test.archived) return fail('not-archived', `Archive test '${id}' before deleting it.`);
  return done({...project, tests: project.tests.filter((entry) => entry !== test)});
}

// --- pages and flows -------------------------------------------------------

type Component = {kind: 'page'; item: Page} | {kind: 'flow'; item: Flow};

/** Add a page or flow at version 1. */
export function addComponent(project: Project, component: Component): EditResult {
  const items: {id: string}[] = component.kind === 'page' ? project.pages : project.flows;
  if (items.some((item) => item.id === component.item.id)) return fail('exists', `${component.kind} '${component.item.id}' already exists.`);
  const {history: _history, ...item} = structuredClone(component.item);
  return component.kind === 'page'
    ? done({...project, pages: [...project.pages, {...(item as Page), version: 1}]})
    : done({...project, flows: [...project.flows, {...(item as Flow), version: 1}]});
}

function versioned<T extends Page | Flow>(item: T, next: T, newVersion: boolean, savedAt: string): T {
  if (!newVersion) return {...next, version: item.version, ...(item.history ? {history: item.history} : {})};
  const {id: _id, history, ...kept} = structuredClone(item);
  return {...next, version: item.version + 1, history: [...(history ?? []), {...kept, savedAt}]};
}

/**
 * Change a page. A new version keeps the current state in history (C5); storage starts one per editing
 * session so that autosave does not create a version per keystroke. The ID cannot change here (C8).
 */
export function editPage(project: Project, id: string, change: (page: Omit<Page, 'id' | 'version' | 'history'>) => Omit<Page, 'id' | 'version' | 'history'>, options: {newVersion: boolean; savedAt: string}): EditResult {
  const page = project.pages.find((entry) => entry.id === id);
  if (!page) return fail('missing', `Page '${id}' does not exist.`);
  const {id: _id, version: _version, history: _history, ...content} = structuredClone(page);
  const next = {...change(content), id, version: page.version};
  const removed = page.elements.filter((element) => !next.elements.some((entry) => entry.id === element.id));
  for (const element of removed) {
    const found = usage(project, `${id}.${element.id}`);
    if (inUse(found)) return fail('in-use', `Element '${id}.${element.id}' is in use.`, found);
  }
  return done({...project, pages: replace(project.pages, versioned(page, next, options.newVersion, options.savedAt))});
}

export function editFlow(project: Project, id: string, change: (flow: Omit<Flow, 'id' | 'version' | 'history'>) => Omit<Flow, 'id' | 'version' | 'history'>, options: {newVersion: boolean; savedAt: string}): EditResult {
  const flow = project.flows.find((entry) => entry.id === id);
  if (!flow) return fail('missing', `Flow '${id}' does not exist.`);
  const {id: _id, version: _version, history: _history, ...content} = structuredClone(flow);
  const next = {...change(content), id, version: flow.version};
  return done({...project, flows: replace(project.flows, versioned(flow, next, options.newVersion, options.savedAt))});
}

/** Restore an earlier page or flow version for every test that uses it (C5), as a new version. */
export function restoreComponentVersion(project: Project, kind: 'page' | 'flow', id: string, version: number, savedAt: string): EditResult {
  const items: (Page | Flow)[] = kind === 'page' ? project.pages : project.flows;
  const item = items.find((entry) => entry.id === id);
  if (!item) return fail('missing', `${kind} '${id}' does not exist.`);
  const entry = item.history?.find((old) => old.version === version);
  if (!entry) return fail('missing', `${kind} '${id}' has no version ${version}.`);
  const {savedAt: _saved, version: _version, ...content} = structuredClone(entry);
  return kind === 'page'
    ? editPage(project, id, () => content as Omit<Page, 'id' | 'version' | 'history'>, {newVersion: true, savedAt})
    : editFlow(project, id, () => content as Omit<Flow, 'id' | 'version' | 'history'>, {newVersion: true, savedAt});
}

/** Delete a page or flow. One in use cannot be deleted, and the result lists what uses it (C4). */
export function deleteComponent(project: Project, kind: 'page' | 'flow', id: string): EditResult {
  const items: {id: string}[] = kind === 'page' ? project.pages : project.flows;
  if (!items.some((item) => item.id === id)) return fail('missing', `${kind} '${id}' does not exist.`);
  const found = kind === 'page' ? pageUsage(project, id) : flowUsage(project, id);
  if (inUse(found)) return fail('in-use', `${kind === 'page' ? 'Page' : 'Flow'} '${id}' is in use.`, found);
  return kind === 'page'
    ? done({...project, pages: project.pages.filter((page) => page.id !== id)})
    : done({...project, flows: project.flows.filter((flow) => flow.id !== id)});
}

/**
 * The project as exported with another default environment. Variables without an entry for an
 * environment mean "same as the default", so those entries are written out first and keep their meaning.
 */
export function withDefaultEnvironment(project: Project, env: string): Project {
  const old = project.project.defaultEnvironment;
  if (env === old) return project;
  return {
    ...project,
    project: {...project.project, defaultEnvironment: env},
    variables: project.variables.map((variable) => variable.kind !== 'env' ? variable : {
      ...variable,
      names: Object.fromEntries(project.environments.map((item) => [item.id, item.id in variable.names ? variable.names[item.id] ?? null : variable.names[old] ?? null])),
    }),
  };
}
