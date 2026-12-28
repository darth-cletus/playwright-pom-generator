// A recording in progress, and how it becomes library steps (docs/redesign/RECORDER.md). Pure: the
// background worker stores the recording, the content script sends events, and the panel applies it.
import {idFromName} from './describe';
import {addComponent, addTest, editPage, editSettings, editTest, type EditResult} from './edits';
import type {Element, Named, Page, Project, Selector, Step, Value, Variable} from './types';

/** What the content script found out about the element that was used. */
export interface RecordedTarget {
  /** Unique selectors in RECORDER.md order: the preferred one first, then the backup. */
  selectors: Selector[];
  role: string | null;
  /** Accessible name, label, placeholder or text: whatever names the element best. */
  name: string;
  /** Known elements, as page.element, whose selectors find this element. */
  matches: string[];
  /** Matching known elements whose selectors find different elements on this page (RECORDER.md, known limit). */
  split?: string[];
}

export type RecorderEvent =
  | {kind: 'page'; path: string}
  | {kind: 'click'; path: string; target: RecordedTarget}
  /** Password fields send secret: true and never their value (R5). */
  | {kind: 'fill'; path: string; target: RecordedTarget; value?: string; secret?: boolean}
  | {kind: 'check'; path: string; target: RecordedTarget; check: 'text_visible' | 'element_visible'; text?: string}
  | {kind: 'unsupported'; path: string; what: string};

export interface ProposedPage {
  id: string;
  name: string;
  path: string | null;
  /** The path with ID-like parts as *, to recognize the page again. */
  pattern: string;
}

export interface ProposedElement {
  page: string;
  id: string;
  name: string;
  selectors: Selector[];
}

export interface RecordedStep {
  step: Step;
  /** A password field: the step waits for the variable or generated value it stands for. */
  needsValue?: boolean;
  /** Something for the user to check, such as several shared elements matching. */
  flag?: string;
}

export interface NewTest {
  id: string;
  name: string;
  suite: string;
  tags: string[];
}

/** The parts of the project a recording needs. Taken when recording starts. */
export type LibrarySnapshot = Pick<Project, 'pages' | 'flows' | 'variables' | 'environments' | 'dataTables'> & {defaultEnvironment: string};

export interface Recording {
  format: 'pom.recording';
  formatVersion: 1;
  id: string;
  projectKey: string;
  target: {testId: string} | {newTest: NewTest};
  testName: string;
  mode: 'actions' | 'checks';
  /** site: paused on a site that was not allowed (R2). review: finishing. */
  state: 'recording' | 'site' | 'review';
  tabId: number;
  windowId: number;
  library: LibrarySnapshot;
  /** The page the tab shows now: a known page or a proposed one. */
  page?: {id: string; path: string};
  pages: ProposedPage[];
  elements: ProposedElement[];
  variables: Variable[];
  steps: RecordedStep[];
  /** The latest message for the panel, such as an action that cannot be recorded. */
  notice?: string;
  tabClosed?: boolean;
}

export function snapshotOf(project: Project): LibrarySnapshot {
  const {pages, flows, variables, environments, dataTables} = structuredClone(project);
  return {pages, flows, variables, environments, dataTables, defaultEnvironment: project.project.defaultEnvironment};
}

export function newRecording(options: Omit<Recording, 'format' | 'formatVersion' | 'mode' | 'state' | 'pages' | 'elements' | 'variables' | 'steps'>): Recording {
  return {format: 'pom.recording', formatVersion: 1, mode: 'actions', state: 'recording', pages: [], elements: [], variables: [], steps: [], ...options};
}

export function isRecording(value: unknown): value is Recording {
  return !!value && typeof value === 'object' && (value as {format?: unknown}).format === 'pom.recording' && (value as {formatVersion?: unknown}).formatVersion === 1;
}

// --- pages -------------------------------------------------------------------

/** The path without query, fragment or trailing slash. */
/** Names that suggest a password, PIN or other secret. Such a field never keeps typed text (R5). */
export function looksSecret(text: string): boolean {
  return /pass(word|code|phrase)|\bpass\b|pwd|\bpin\b|secret|one[-_ ]?time|\botp\b/i.test(text.replace(/_/g, ' '));
}

export function normalizePath(path: string): string {
  const bare = path.split(/[?#]/)[0] ?? '/';
  const trimmed = bare.replace(/\/+$/, '');
  return trimmed.startsWith('/') ? trimmed || '/' : `/${trimmed}`;
}

/** Numbers, UUIDs, long hex and long letter-and-digit tokens vary between visits, so they match anything. */
export function isVariablePart(part: string): boolean {
  return /^\d+$/.test(part) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(part)
    || /^[0-9a-f]{12,}$/i.test(part) || (part.length >= 10 && /\d/.test(part) && /[a-z]/i.test(part) && !part.includes('-'));
}

export function pathPattern(path: string): string {
  return normalizePath(path).split('/').map((part) => (part && isVariablePart(part) ? '*' : part)).join('/');
}

/** The known page at this path: the same path, or the same with ID-like parts allowed to differ. */
export function recognizePage(pages: readonly Page[], path: string): Page | undefined {
  const normal = normalizePath(path);
  const pattern = pathPattern(path);
  return pages.find((page) => page.path !== null && normalizePath(page.path) === normal)
    ?? pages.find((page) => page.path !== null && pathPattern(page.path) === pattern);
}

function words(part: string): string {
  return decodeURIComponent(part).replace(/\.[a-z0-9]+$/i, '').replace(/[-_+]+/g, ' ').trim();
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** A name for a new page: "Home page" for /, "Cart page" for /cart, "Products page" for /products/123. */
export function pageName(path: string): string {
  const parts = normalizePath(path).split('/').filter(Boolean);
  const fixed = parts.filter((part) => !isVariablePart(part));
  const last = fixed.at(-1);
  if (!last) return parts.length ? 'Item page' : 'Home page';
  return `${capitalize(words(last) || 'Item')} page`;
}

function allPageIds(recording: Recording): string[] {
  return [...recording.library.pages.map((page) => page.id), ...recording.pages.map((page) => page.id)];
}

/** The page for a path: a known page, a page already proposed, or a new proposal. */
function pageFor(recording: Recording, path: string): {recording: Recording; id: string} {
  const known = recognizePage(recording.library.pages, path);
  if (known) return {recording, id: known.id};
  const pattern = pathPattern(path);
  const proposed = recording.pages.find((page) => page.pattern === pattern);
  if (proposed) return {recording, id: proposed.id};
  const name = pageName(path);
  const id = idFromName(name, allPageIds(recording));
  const variable = pattern !== normalizePath(path);
  const page: ProposedPage = {id, name, path: variable ? null : normalizePath(path), pattern};
  return {recording: {...recording, pages: [...recording.pages, page]}, id};
}

/** The path an open step needs: only pages with many addresses store one. */
function openStep(recording: Recording, pageId: string, path: string): Step {
  const known = recording.library.pages.find((page) => page.id === pageId);
  const proposed = recording.pages.find((page) => page.id === pageId);
  const many = known ? known.path === null : proposed?.path === null;
  const query = path.includes('?') ? `?${path.split('?')[1]?.split('#')[0] ?? ''}` : '';
  return many ? {action: 'open', page: pageId, path: {literal: normalizePath(path) + (query.length > 1 ? query : '')}} : {action: 'open', page: pageId};
}

// --- elements ----------------------------------------------------------------

const roleWords: Record<string, string> = {
  link: 'link', button: 'button', checkbox: 'checkbox', radio: 'option', tab: 'tab', menuitem: 'menu item', switch: 'switch',
  combobox: 'list', listbox: 'list', heading: 'heading', img: 'image', searchbox: 'search box', slider: 'slider', option: 'option',
};

/** A name for a new element from its name and role: "Sign in link", "Email", "Place order button". */
export function elementName(target: Pick<RecordedTarget, 'name' | 'role'>): string {
  const base = target.name.replace(/\s+/g, ' ').trim().slice(0, 40).trim() || 'Element';
  const word = target.role ? roleWords[target.role] : undefined;
  const named = word && !base.toLowerCase().endsWith(word) ? `${base} ${word}` : base;
  return capitalize(named);
}

function sameSelectors(a: readonly Selector[], b: readonly Selector[]): boolean {
  return JSON.stringify(a[0]) === JSON.stringify(b[0]);
}

/** The element a step points at: a known element, an element already proposed, or a new proposal on the current page. */
function elementFor(recording: Recording, pageId: string, target: RecordedTarget): {recording: Recording; ref: string; flag?: string} {
  if (target.matches.length) {
    const onPage = target.matches.filter((ref) => ref.startsWith(`${pageId}.`));
    const ref = onPage[0] ?? target.matches[0]!;
    const flag = target.matches.length > 1 ? `Several shared elements match: ${target.matches.join(', ')}. Check that this step uses the right one.`
      : target.split?.includes(ref) ? `The selectors of ${ref} find different elements on this page, and the export uses whichever comes first. Check them in Components.`
        : undefined;
    return {recording, ref, ...(flag ? {flag} : {})};
  }
  const proposed = recording.elements.find((element) => sameSelectors(element.selectors, target.selectors));
  if (proposed) return {recording, ref: `${proposed.page}.${proposed.id}`};
  const name = elementName(target);
  const taken = [
    ...(recording.library.pages.find((page) => page.id === pageId)?.elements.map((element) => element.id) ?? []),
    ...recording.elements.filter((element) => element.page === pageId).map((element) => element.id),
  ];
  const element: ProposedElement = {page: pageId, id: idFromName(name, taken), name, selectors: target.selectors.slice(0, 2)};
  return {recording: {...recording, elements: [...recording.elements, element]}, ref: `${pageId}.${element.id}`};
}

// --- events ------------------------------------------------------------------

/** Add what the content script saw. Events while paused or reviewing are ignored. */
export function addEvent(recording: Recording, event: RecorderEvent): Recording {
  if (recording.state !== 'recording') return recording;
  const located = pageFor(recording, event.path);
  let next = {...located.recording, page: {id: located.id, path: event.path}};
  const steps = [...next.steps];
  if (!steps.length && event.kind !== 'unsupported') steps.push({step: openStep(next, located.id, event.path)});
  const {notice: _old, ...rest} = next;
  next = rest;

  switch (event.kind) {
    case 'page':
      return {...next, steps};
    case 'unsupported':
      return {...next, steps, notice: `${event.what} is not recorded. Add it in the editor after you finish.`};
    case 'click': {
      const found = elementFor(next, located.id, event.target);
      return {...found.recording, steps: [...steps, {step: {action: 'click', element: found.ref}, ...(found.flag ? {flag: found.flag} : {})}]};
    }
    case 'fill': {
      const found = elementFor(next, located.id, event.target);
      // A second guard behind the page's own check: a field named like a password never keeps typed text.
      const secret = event.secret === true || looksSecret(`${found.ref} ${event.target.name}`);
      const value: Value = {literal: secret ? '' : event.value ?? ''};
      const recorded: RecordedStep = {step: {action: 'fill', element: found.ref, value}, ...(secret ? {needsValue: true} : {}), ...(found.flag ? {flag: found.flag} : {})};
      const last = steps.at(-1);
      // Typing into the same field again changes the value instead of adding a step.
      if (last?.step.action === 'fill' && last.step.element === found.ref && !last.needsValue && !secret) steps[steps.length - 1] = recorded;
      else steps.push(recorded);
      return {...found.recording, steps};
    }
    case 'check': {
      if (event.check === 'text_visible' && event.text) return {...next, steps: [...steps, {step: {action: 'check', check: 'text_visible', value: {literal: event.text}}}]};
      const found = elementFor(next, located.id, event.target);
      return {...found.recording, steps: [...steps, {step: {action: 'check', check: 'element_visible', element: found.ref}}]};
    }
  }
}

function referenced(steps: readonly RecordedStep[]): {elements: Set<string>; pages: Set<string>} {
  const elements = new Set<string>();
  const pages = new Set<string>();
  for (const {step} of steps) {
    if ('element' in step) {
      elements.add(step.element);
      pages.add(step.element.split('.')[0] ?? '');
    }
    if (step.action === 'open') pages.add(step.page);
  }
  return {elements, pages};
}

/** Remove the last step, and the proposed pages and elements only it used. */
export function undoStep(recording: Recording): Recording {
  const steps = recording.steps.slice(0, -1);
  const used = referenced(steps);
  const current = recording.page?.id;
  return {
    ...recording, steps,
    elements: recording.elements.filter((element) => used.elements.has(`${element.page}.${element.id}`)),
    pages: recording.pages.filter((page) => used.pages.has(page.id) || page.id === current),
  };
}

/** Say which variable or generated value a password field stands for (R5). */
export function setStepValue(recording: Recording, index: number, value: Value): Recording {
  return {
    ...recording,
    steps: recording.steps.map((entry, at) => {
      if (at !== index || entry.step.action !== 'fill') return entry;
      const {needsValue: _pending, ...rest} = entry;
      return {...rest, step: {...entry.step, value}};
    }),
  };
}

export function hasCheck(recording: Pick<Recording, 'steps'>): boolean {
  return recording.steps.some(({step}) => step.action === 'check');
}

/** The known pages with the proposed pages and elements added, for showing steps in words. */
export function recordingProject(recording: Recording): Project {
  const pages: Page[] = recording.library.pages.map((page) => ({
    ...page, elements: [...page.elements, ...recording.elements.filter((element) => element.page === page.id).map(({id, name, selectors}) => ({id, name, selectors}))],
  }));
  for (const page of recording.pages) {
    pages.push({id: page.id, name: page.name, path: page.path, version: 1,
      elements: recording.elements.filter((element) => element.page === page.id).map(({id, name, selectors}) => ({id, name, selectors}))});
  }
  return {
    schemaVersion: 1, project: {name: '', defaultEnvironment: recording.library.defaultEnvironment}, environments: recording.library.environments,
    variables: [...recording.library.variables, ...recording.variables], dataTables: recording.library.dataTables, pages, flows: recording.library.flows,
    suites: [] as Named[], tests: [],
  };
}

// --- finishing -----------------------------------------------------------------

/** Names the user gave new pages and elements when finishing, keyed by page id and page.element. */
export interface RecordingNames {
  pages: Record<string, string>;
  elements: Record<string, string>;
}

/**
 * Add the recording to the project in one change: new pages and elements with the names given, new
 * variables, then the new test or the steps added to an existing test (a ready test starts a draft).
 * Proposed IDs are made again from the names, unique against the project as it is now.
 */
export function applyRecording(project: Project, recording: Recording, names: RecordingNames, savedAt: string): EditResult {
  if (recording.steps.some((entry) => entry.needsValue)) {
    return {ok: false, code: 'invalid', message: 'Say which value each password field stands for before saving.'};
  }
  const rename = new Map<string, string>();
  let next = project;
  const pageIds = new Map<string, string>();
  const takenPages = new Set(project.pages.map((page) => page.id));
  for (const page of recording.pages) {
    const name = names.pages[page.id]?.trim() || page.name;
    const id = idFromName(name, takenPages);
    takenPages.add(id);
    pageIds.set(page.id, id);
    const added = addComponent(next, {kind: 'page', item: {id, name, path: page.path, version: 1, elements: []}});
    if (!added.ok) return added;
    next = added.project;
  }
  const byPage = new Map<string, Element[]>();
  for (const element of recording.elements) {
    const pageId = pageIds.get(element.page) ?? element.page;
    const page = next.pages.find((item) => item.id === pageId);
    if (!page) return {ok: false, code: 'missing', message: `Page '${pageId}' is no longer in the project.`};
    const list = byPage.get(pageId) ?? [];
    const name = names.elements[`${element.page}.${element.id}`]?.trim() || element.name;
    const id = idFromName(name, [...page.elements.map((item) => item.id), ...list.map((item) => item.id)]);
    list.push({id, name, selectors: element.selectors});
    byPage.set(pageId, list);
    rename.set(`${element.page}.${element.id}`, `${pageId}.${id}`);
  }
  for (const [pageId, elements] of byPage) {
    const isNew = [...pageIds.values()].includes(pageId);
    const edited = editPage(next, pageId, (page) => ({...page, elements: [...page.elements, ...elements]}), {newVersion: !isNew, savedAt});
    if (!edited.ok) return edited;
    next = edited.project;
  }
  if (recording.variables.length) {
    const added = editSettings(next, (settings) => ({...settings, variables: [...settings.variables, ...recording.variables.filter((variable) => !settings.variables.some((item) => item.id === variable.id))]}));
    if (!added.ok) return added;
    next = added.project;
  }
  const remap = (step: Step): Step => {
    if (step.action === 'open') return {...step, page: pageIds.get(step.page) ?? step.page};
    if ('element' in step) return {...step, element: rename.get(step.element) ?? step.element};
    return step;
  };
  const steps = recording.steps.map((entry) => remap(entry.step));
  if ('newTest' in recording.target) {
    const {id, name, suite, tags} = recording.target.newTest;
    if (next.tests.some((test) => test.id === id)) return {ok: false, code: 'exists', message: `A test with the ID ${id} was added while recording. Rename it, then save again.`};
    return addTest(next, {id, name, suite, tags, steps});
  }
  const testId = recording.target.testId;
  // The added steps start with opening the page recording started on, so they work after any earlier step.
  return editTest(next, testId, (content) => ({...content, steps: [...content.steps, ...steps]}), savedAt);
}

export function recordingTestId(recording: Recording): string {
  return 'newTest' in recording.target ? recording.target.newTest.id : recording.target.testId;
}
