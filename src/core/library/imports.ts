// Importing tests from other files (SPEC X7, user scenario 4): a JSON backup from this tool, a Selenium
// IDE file (.side) or a Playwright recording in Python. Each reader turns its file into the same plain
// actions; planImport maps them onto the project's shared pages and elements the way the recorder does,
// and applyImport saves the chosen tests as drafts in one change. Steps never hold selectors: a target
// becomes a known element when its first selector matches one, or a new element on a shared page.
// Typed values that look like passwords are never kept: they become references to test values.
import {idFromName, stepText} from './describe';
import {addComponent, addTest, editPage, editSettings, editTest, type EditResult} from './edits';
import {parseProjectText} from './parse';
import {elementName, looksSecret, normalizePath, pageName, pathPattern, recognizePage} from './recording';
import type {Element, Page, Project, Rule, Selector, Step, Value} from './types';

export type ImportFormat = 'backup' | 'selenium' | 'playwright';

/** Where a target was used: a page address, or for pages with many addresses no path and the page's name. */
export interface PageRef {
  path: string | null;
  name?: string;
}

export interface ImportTarget {
  /** The preferred selector first, then at most one backup. */
  selectors: Selector[];
  /** What names the element best, such as its accessible name or ID. */
  name: string;
  role: string | null;
  page: PageRef;
  /** A name the file already gives the element, such as one from a backup. */
  elementName?: string;
}

type Noted = {note?: string};

export type ImportAction = Noted & (
  | {kind: 'open'; page: PageRef; path?: Value}
  | {kind: 'click'; target: ImportTarget}
  | {kind: 'fill'; target: ImportTarget; value: Value}
  | {kind: 'check_element'; target: ImportTarget}
  | {kind: 'check_text' | 'check_url'; value: Value}
  | {kind: 'flow'; flow: string; args: Record<string, Value>}
  | {kind: 'rule'; when: Rule; actions: ImportAction[]}
  | {kind: 'gap'; source: string}
);

export interface ImportedTest {
  name: string;
  tags: string[];
  actions: ImportAction[];
  /** Commands left out on purpose, such as window sizes and mouse moves. */
  ignored: number;
}

export type ImportRead =
  | {ok: true; format: ImportFormat; tests: ImportedTest[]; backup?: Project}
  | {ok: false; error: string};

// --- shared helpers --------------------------------------------------------------

function words(text: string): string {
  return text.replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').replace(/\s+/g, ' ').trim();
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** The path and query of an address, relative to a base address when it has no host. */
function pathOf(address: string, base?: string): string {
  try {
    const url = new URL(address, base && /^https?:/i.test(base) ? base : 'http://example.invalid');
    return normalizePath(url.pathname) + (url.search.length > 1 ? url.search : '');
  } catch {
    return normalizePath(address);
  }
}

/** A short human name for an element found by CSS or XPath. */
function nameFromLocator(value: string): string {
  const patterns = [
    /#([A-Za-z][\w-]*)(?![\s\S]*#[A-Za-z])/,
    /\[(?:name|aria-label|placeholder|data-testid|data-test|data-test-id|id)\s*=\s*["']?([^"'\]]+)/,
    /@(?:id|name|aria-label|placeholder)\s*=\s*["']([^"']+)/,
    /text\(\)\s*=\s*["']([^"']+)/,
    /\.([A-Za-z][\w-]*)(?![\s\S]*\.[A-Za-z])/,
  ];
  for (const pattern of patterns) {
    const found = pattern.exec(value)?.[1];
    if (found) return capitalize(words(found));
  }
  return 'Element';
}

function nameFromSelector(selector: Selector): string {
  return selector.by === 'css' || selector.by === 'xpath' ? nameFromLocator(selector.value) : selector.value;
}

/** A source text that never carries a typed secret: the value is dropped when anything in it looks like a password. */
function safeSource(text: string, value?: string): string {
  const line = text.replace(/\s+/g, ' ').trim();
  if (value === undefined || value === '') return line;
  return looksSecret(line) ? `${line} (value not kept)` : `${line} | ${value.replace(/\s+/g, ' ').trim()}`;
}

function gap(source: string): ImportAction {
  return {kind: 'gap', source: source.trim() || 'Unknown step'};
}

// --- Selenium IDE ----------------------------------------------------------------

interface SideCommand {
  command?: unknown;
  target?: unknown;
  targets?: unknown;
  value?: unknown;
  comment?: unknown;
}

/** Selenium commands that change nothing a test checks, left out and counted. */
/** Selenium commands whose value is typed text. */
const typingCommands = new Set(['type', 'sendKeys', 'typeKeys', 'editContent', 'answerOnNextPrompt']);

const ignoredCommands = new Set(['setWindowSize', 'mouseOver', 'mouseOut', 'mouseMove', 'mouseMoveAt', 'mouseDown', 'mouseDownAt', 'mouseUp', 'mouseUpAt', 'setSpeed']);

/** A Selenium locator as a library selector, or null when the library cannot describe it. */
export function seleniumSelector(locator: string): {selector: Selector; name: string; role: string | null} | null {
  const text = locator.trim();
  const at = text.indexOf('=');
  const kind = at > 0 ? text.slice(0, at) : '';
  const rest = at > 0 ? text.slice(at + 1) : text;
  if (text.startsWith('//') || text.startsWith('(')) return {selector: {by: 'xpath', value: text}, name: nameFromLocator(text), role: null};
  switch (kind) {
    case 'id':
      return rest ? {selector: {by: 'css', value: /^[A-Za-z][\w-]*$/.test(rest) ? `#${rest}` : `[id="${rest.replace(/"/g, '\\"')}"]`}, name: capitalize(words(rest)), role: null} : null;
    case 'name':
      return rest ? {selector: {by: 'css', value: `[name="${rest.replace(/"/g, '\\"')}"]`}, name: capitalize(words(rest)), role: null} : null;
    case 'css':
      return rest ? {selector: {by: 'css', value: rest}, name: nameFromLocator(rest), role: null} : null;
    case 'xpath':
      return rest ? {selector: {by: 'xpath', value: rest}, name: nameFromLocator(rest), role: null} : null;
    case 'linkText': case 'partialLinkText':
      return rest ? {selector: {by: 'role', role: 'link', value: rest}, name: rest, role: 'link'} : null;
    default:
      return null;
  }
}

function seleniumTarget(command: SideCommand, page: PageRef): ImportTarget | null {
  const primary = typeof command.target === 'string' ? seleniumSelector(command.target) : null;
  if (!primary) return null;
  const selectors: Selector[] = [primary.selector];
  const others = Array.isArray(command.targets) ? command.targets : [];
  for (const entry of others) {
    const locator: unknown = Array.isArray(entry) ? entry[0] : undefined;
    const backup = typeof locator === 'string' ? seleniumSelector(locator) : null;
    if (backup && JSON.stringify(backup.selector) !== JSON.stringify(primary.selector)) {
      selectors.push(backup.selector);
      break;
    }
  }
  return {selectors, name: primary.name, role: primary.role, page};
}

/** A Selenium value: ${name} is a stored variable, anything else is typed text. */
function seleniumValue(value: string): Value | null {
  const stored = /^\$\{(\w+)\}$/.exec(value)?.[1];
  if (stored) return {var: idFromName(stored)};
  return value.includes('${') ? null : {literal: value};
}

function readSelenium(text: string): ImportRead {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return {ok: false, error: 'This Selenium IDE file is not valid JSON, so nothing was imported.'};
  }
  const side = file as {url?: unknown; tests?: unknown};
  if (!side || typeof side !== 'object' || !Array.isArray(side.tests)) return {ok: false, error: 'This Selenium IDE file holds no tests, so nothing was imported.'};
  const base = typeof side.url === 'string' ? side.url : undefined;
  const tests: ImportedTest[] = [];
  for (const raw of side.tests as unknown[]) {
    const entry = raw as {name?: unknown; commands?: unknown};
    const commands = Array.isArray(entry.commands) ? entry.commands as SideCommand[] : [];
    let page: PageRef = {path: base ? pathOf(base) : '/'};
    const actions: ImportAction[] = [];
    let ignored = 0;
    for (const command of commands) {
      const name = typeof command.command === 'string' ? command.command.trim() : '';
      const target = typeof command.target === 'string' ? command.target : '';
      const value = typeof command.value === 'string' ? command.value : '';
      // Empty commands and commands switched off with // do not run in Selenium IDE either.
      if (!name || name.startsWith('//')) continue;
      if (ignoredCommands.has(name)) {
        ignored += 1;
        continue;
      }
      // Typed text in a command that is not converted is never kept: the field may hold a password.
      const keys = /^(\$\{KEY_\w+\})+$/.test(value);
      const source = name === 'store' ? `store | (value not kept) | ${value}`
        : typingCommands.has(name) && value && !keys ? `${name} | ${target} (value not kept)` : safeSource(`${name} | ${target}`, value);
      const element = seleniumTarget(command, page);
      switch (name) {
        case 'open': {
          page = {path: pathOf(target || '/', base)};
          actions.push({kind: 'open', page});
          break;
        }
        case 'click': case 'clickAt':
          actions.push(element ? {kind: 'click', target: element} : gap(source));
          break;
        case 'type': {
          const typed = seleniumValue(value);
          actions.push(element && typed ? {kind: 'fill', target: element, value: typed} : gap(source));
          break;
        }
        case 'assertText': case 'verifyText': case 'waitForText':
          actions.push(value && !value.includes('${')
            ? {kind: 'check_text', value: {literal: value}, note: `Imported from ${name}: checks the page shows this text, not only ${target}.`}
            : gap(source));
          break;
        case 'assertElementPresent': case 'verifyElementPresent': case 'waitForElementPresent': case 'waitForElementVisible':
        case 'assertVisible': case 'verifyVisible':
          actions.push(element ? {kind: 'check_element', target: element} : gap(source));
          break;
        default:
          actions.push(gap(source));
      }
    }
    tests.push({name: typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim() : `Imported test ${tests.length + 1}`, tags: [], actions, ignored});
  }
  return tests.length ? {ok: true, format: 'selenium', tests} : {ok: false, error: 'This Selenium IDE file holds no tests, so nothing was imported.'};
}

// --- Playwright recordings in Python ------------------------------------------------

/** One Python string literal at the start of text: its value and length, or null. */
function pythonString(text: string): {value: string; length: number} | null {
  const match = /^([rRbBuUfF]{0,2})(["'])/.exec(text);
  if (!match) return null;
  const prefix = match[1] ?? '';
  if (/[bBfF]/.test(prefix)) return null;
  const raw = /[rR]/.test(prefix);
  const quote = match[2] ?? '"';
  let index = match[0].length;
  let value = '';
  const escapes: Record<string, string> = {n: '\n', t: '\t', r: '\r', '\\': '\\', "'": "'", '"': '"', '0': '\0'};
  while (index < text.length) {
    const char = text[index] ?? '';
    if (char === quote) return {value, length: index + 1};
    if (char === '\\' && !raw) {
      const next = text[index + 1] ?? '';
      if (next === 'u' || next === 'x') {
        const size = next === 'u' ? 4 : 2;
        const code = text.slice(index + 2, index + 2 + size);
        if (!new RegExp(`^[0-9a-fA-F]{${size}}$`).test(code)) return null;
        value += String.fromCharCode(parseInt(code, 16));
        index += 2 + size;
        continue;
      }
      value += escapes[next] ?? `\\${next}`;
      index += 2;
      continue;
    }
    value += char;
    index += 1;
  }
  return null;
}

interface Call {
  name: string;
  args: string[];
  keywords: Record<string, string | boolean>;
  /** The text after the closing parenthesis. */
  rest: string;
}

/** A call with string or True/False arguments, such as get_by_role("button", name="Sign in"). */
function parseCall(text: string): Call | null {
  const head = /^\.?([A-Za-z_]\w*)\(/.exec(text);
  if (!head) return null;
  let index = head[0].length;
  const args: string[] = [];
  const keywords: Record<string, string | boolean> = {};
  const space = () => {
    while (/\s/.test(text[index] ?? '')) index += 1;
  };
  space();
  while (text[index] !== ')') {
    const keyword = /^([A-Za-z_]\w*)\s*=\s*/.exec(text.slice(index));
    if (keyword) index += keyword[0].length;
    const rest = text.slice(index);
    const literal = /^(True|False)\b/.exec(rest);
    let value: string | boolean;
    if (literal) {
      value = literal[1] === 'True';
      index += literal[0].length;
    } else {
      const string = pythonString(rest);
      if (!string) return null;
      value = string.value;
      index += string.length;
    }
    if (keyword?.[1]) keywords[keyword[1]] = value;
    else if (typeof value === 'string') args.push(value);
    else return null;
    space();
    if (text[index] === ',') {
      index += 1;
      space();
    } else if (text[index] !== ')') return null;
  }
  return {name: head[1] ?? '', args, keywords, rest: text.slice(index + 1)};
}

/** A locator built from page. with one call, as a library selector. Chained or filtered locators return null. */
function playwrightLocator(text: string): {selector: Selector; name: string; role: string | null; rest: string} | null {
  if (!text.startsWith('page.')) return null;
  const call = parseCall(text.slice(4));
  if (!call) return null;
  const [first] = call.args;
  const extra = Object.keys(call.keywords).filter((key) => key !== 'name' && key !== 'exact');
  if (extra.length || first === undefined) return null;
  switch (call.name) {
    case 'get_by_role': {
      const name = call.keywords.name;
      if (typeof name !== 'string' || !name || !/^[a-z]+$/.test(first)) return null;
      return {selector: {by: 'role', role: first, value: name}, name, role: first, rest: call.rest};
    }
    case 'get_by_label': case 'get_by_text': case 'get_by_placeholder': case 'get_by_test_id': {
      if (call.args.length !== 1 || 'name' in call.keywords) return null;
      const by = ({get_by_label: 'label', get_by_text: 'text', get_by_placeholder: 'placeholder', get_by_test_id: 'test_id'} as const)[call.name];
      return {selector: {by, value: first}, name: by === 'test_id' ? capitalize(words(first)) : first, role: null, rest: call.rest};
    }
    case 'locator': {
      if (call.args.length !== 1 || Object.keys(call.keywords).length) return null;
      if (/^xpath=/i.test(first) || first.startsWith('//')) {
        const value = first.replace(/^xpath=/i, '');
        return {selector: {by: 'xpath', value}, name: nameFromLocator(value), role: null, rest: call.rest};
      }
      if (/^[a-z-]+=/i.test(first) && !/^css=/i.test(first)) return null;
      const value = first.replace(/^css=/i, '');
      return {selector: {by: 'css', value}, name: nameFromLocator(value), role: null, rest: call.rest};
    }
    default:
      return null;
  }
}

function playwrightTarget(text: string, page: PageRef): {target: ImportTarget; rest: string} | null {
  const found = playwrightLocator(text);
  return found ? {target: {selectors: [found.selector], name: found.name, role: found.role, page}, rest: found.rest} : null;
}

/** Lines that set up or close the browser, which every recording has. */
const setupLine = /^(?:(?:browser|context)\s*=|page\s*=\s*context\.new_page\(\)$|(?:page|context|browser)\.close\(\)$|#|import |from |with sync_playwright|run\(playwright\)$|pass$|\)?$)/;

function playwrightAction(line: string, page: PageRef): {action: ImportAction; page: PageRef} {
  const keep = (action: ImportAction) => ({action, page});
  const goto = /^page\.goto\((.*)\)$/.exec(line);
  if (goto) {
    const address = pythonString(goto[1]?.trim() ?? '');
    if (!address) return keep(gap(line));
    const next = {path: pathOf(address.value)};
    return {action: {kind: 'open', page: next}, page: next};
  }
  const expectation = /^expect\((.*)\)\.(to_be_visible|to_contain_text|to_have_text|to_have_url)\((.*)\)$/.exec(line);
  if (expectation) {
    const [, subject = '', check = '', argument = ''] = expectation;
    if (check === 'to_have_url') {
      const address = subject === 'page' ? pythonString(argument.trim()) : null;
      return keep(address && address.length === argument.trim().length ? {kind: 'check_url', value: {literal: pathOf(address.value)}} : gap(line));
    }
    const target = playwrightTarget(subject, page);
    if (!target || target.rest) return keep(gap(line));
    if (check === 'to_be_visible') {
      if (argument.trim()) return keep(gap(line));
      const [selector] = target.target.selectors;
      return keep(selector?.by === 'text' ? {kind: 'check_text', value: {literal: selector.value}} : {kind: 'check_element', target: target.target});
    }
    const text = pythonString(argument.trim());
    return keep(text && text.length === argument.trim().length
      ? {kind: 'check_text', value: {literal: text.value}, note: `Imported from ${check}: checks the page shows this text, not only that element.`}
      : gap(line));
  }
  const target = playwrightTarget(line, page);
  if (!target) return keep(gap(withoutTypedText(line)));
  const call = parseCall(target.rest);
  if (call && !call.rest.trim() && call.name === 'click' && !call.args.length && !Object.keys(call.keywords).length) {
    return keep({kind: 'click', target: target.target});
  }
  if (call && !call.rest.trim() && call.name === 'fill' && call.args.length === 1 && !Object.keys(call.keywords).length) {
    return keep({kind: 'fill', target: target.target, value: {literal: call.args[0] ?? ''}});
  }
  return keep(gap(withoutTypedText(line)));
}

/** A line of code without the text it types, which may be a password. Other lines are kept as they are. */
function withoutTypedText(line: string): string {
  const typing = /\.(type|press_sequentially|insert_text|fill|set_input_files)\((?:[^()]|\([^()]*\))*\)/;
  if (typing.test(line)) return line.replace(typing, (_match, name: string) => `.${name}(\u2026)`) + ' (value not kept)';
  return looksSecret(line) ? `${line.replace(/(["'])(?:\\.|(?!\1).)*\1/g, '\u2026')} (value not kept)` : line;
}

function testName(identifier: string): string {
  return capitalize(words(identifier.replace(/^test_?/, '')) || 'Imported test');
}

function readPlaywright(text: string, fileName: string): ImportRead {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  const tests: ImportedTest[] = [];
  let current: ImportedTest | null = null;
  let page: PageRef = {path: '/'};
  for (const raw of lines) {
    const definition = /^def\s+([A-Za-z_]\w*)\s*\(/.exec(raw);
    if (definition) {
      const name = definition[1] ?? '';
      current = name === 'run' || name.startsWith('test')
        ? {name: name === 'run' ? testName(fileName.replace(/\.py$/i, '')) : testName(name), tags: [], actions: [], ignored: 0}
        : null;
      if (current) tests.push(current);
      page = {path: '/'};
      continue;
    }
    if (!/^\s/.test(raw)) {
      if (raw.trim() && !setupLine.test(raw.trim())) current = null;
      continue;
    }
    const line = raw.trim();
    if (!current || !line || setupLine.test(line)) continue;
    const found = playwrightAction(line, page);
    page = found.page;
    current.actions.push(found.action);
  }
  const withSteps = tests.filter((test) => test.actions.length);
  return withSteps.length
    ? {ok: true, format: 'playwright', tests: withSteps}
    : {ok: false, error: 'No Playwright test or run() function with steps was found in this file, so nothing was imported.'};
}

// --- JSON backups ------------------------------------------------------------------

function backupTarget(project: Project, ref: string): ImportTarget | null {
  const [pageId = '', elementId = ''] = ref.split('.');
  const page = project.pages.find((item) => item.id === pageId);
  const element = page?.elements.find((item) => item.id === elementId);
  if (!page || !element?.selectors.length) return null;
  const [first] = element.selectors;
  return {
    selectors: element.selectors.slice(0, 2), name: first ? nameFromSelector(first) : element.name,
    role: first?.by === 'role' ? first.role : null, page: {path: page.path, name: page.name}, elementName: element.name,
  };
}

function backupActions(project: Project, steps: readonly Step[]): ImportAction[] {
  return steps.map((step): ImportAction => {
    const note = step.note ? {note: step.note} : {};
    const source = () => gap(stepText(project, step));
    switch (step.action) {
      case 'open': {
        const page = project.pages.find((item) => item.id === step.page);
        return page ? {kind: 'open', page: {path: page.path, name: page.name}, ...(step.path ? {path: step.path} : {}), ...note} : source();
      }
      case 'click': case 'fill': {
        const target = backupTarget(project, step.element);
        if (!target) return source();
        return step.action === 'click' ? {kind: 'click', target, ...note} : {kind: 'fill', target, value: step.value, ...note};
      }
      case 'check':
        if (step.check === 'element_visible') {
          const target = backupTarget(project, step.element);
          return target ? {kind: 'check_element', target, ...note} : source();
        }
        return {kind: step.check === 'text_visible' ? 'check_text' : 'check_url', value: step.value, ...note};
      case 'flow':
        return {kind: 'flow', flow: step.flow, args: step.args, ...note};
      case 'rule':
        return {kind: 'rule', when: step.when, actions: backupActions(project, step.steps), ...note};
      case 'gap':
        return {kind: 'gap', source: step.source, ...note};
    }
  });
}

function readBackup(text: string): ImportRead {
  const parsed = parseProjectText(text);
  if (!parsed.ok) return {ok: false, error: `This backup cannot be read, so nothing was imported: ${parsed.errors.slice(0, 3).join('; ')}`};
  const project = parsed.project;
  const tests = project.tests.filter((test) => !test.archived)
    .map((test) => ({name: test.name, tags: test.tags, actions: backupActions(project, test.steps), ignored: 0}));
  return {ok: true, format: 'backup', tests, backup: project};
}

/** Read a file chosen for import. The format follows the file name, and a .json file may be either JSON format. */
export function readImport(fileName: string, text: string): ImportRead {
  if (/\.side$/i.test(fileName)) return readSelenium(text);
  if (/\.py$/i.test(fileName)) return readPlaywright(text, fileName);
  if (/\.json$/i.test(fileName)) {
    let decoded: unknown;
    try {
      decoded = JSON.parse(text);
    } catch {
      return {ok: false, error: `${fileName} is not valid JSON, so nothing was imported.`};
    }
    const value = decoded as {schemaVersion?: unknown; tests?: unknown; suites?: unknown};
    if (value && typeof value === 'object' && 'schemaVersion' in value) return readBackup(text);
    if (value && typeof value === 'object' && Array.isArray(value.tests) && 'suites' in value) return readSelenium(text);
    return {ok: false, error: `${fileName} is neither a backup from this tool nor a Selenium IDE file, so nothing was imported.`};
  }
  return {ok: false, error: `${fileName} cannot be imported. Choose a JSON backup, a Selenium IDE file (.side) or a Playwright recording in Python (.py).`};
}

// --- planning ----------------------------------------------------------------------

export interface PlannedPage {
  id: string;
  name: string;
  path: string | null;
  pattern: string;
}

export interface PlannedElement {
  page: string;
  id: string;
  name: string;
  selectors: Selector[];
}

export interface PlannedTest {
  name: string;
  tags: string[];
  steps: Step[];
  converted: number;
  unconverted: number;
  ignored: number;
  /** Things to check, such as a variable that has no environment variable yet. */
  flags: string[];
  /** An existing test with the same name. */
  existing?: string;
}

export interface ImportPlan {
  format: ImportFormat;
  pages: PlannedPage[];
  elements: PlannedElement[];
  /** New environment-variable references, with no environment variable named yet. */
  variables: string[];
  tests: PlannedTest[];
}

class Planner {
  readonly pages: PlannedPage[] = [];
  readonly elements: PlannedElement[] = [];
  readonly variables: string[] = [];

  constructor(private readonly project: Project) {}

  private pageIds(): string[] {
    return [...this.project.pages.map((page) => page.id), ...this.pages.map((page) => page.id)];
  }

  /** The page for a reference: a known page, one planned already, or a new one. */
  page(ref: PageRef): {id: string; many: boolean} {
    if (ref.path !== null) {
      const known = recognizePage(this.project.pages, ref.path);
      if (known) return {id: known.id, many: known.path === null};
      const pattern = pathPattern(ref.path);
      const planned = this.pages.find((page) => page.pattern === pattern);
      if (planned) return {id: planned.id, many: planned.path === null};
      const name = ref.name ?? pageName(ref.path);
      const many = pattern !== normalizePath(ref.path.split('?')[0] ?? '/');
      const page: PlannedPage = {id: idFromName(name, this.pageIds()), name, path: many ? null : normalizePath(ref.path.split('?')[0] ?? '/'), pattern};
      this.pages.push(page);
      return {id: page.id, many};
    }
    const name = ref.name ?? 'Imported page';
    const known = this.project.pages.find((page) => page.path === null && page.name === name);
    if (known) return {id: known.id, many: true};
    const planned = this.pages.find((page) => page.path === null && page.name === name);
    if (planned) return {id: planned.id, many: true};
    const page: PlannedPage = {id: idFromName(name, this.pageIds()), name, path: null, pattern: `name:${name}`};
    this.pages.push(page);
    return {id: page.id, many: true};
  }

  /** The element for a target: one on its page whose first selector is the same, or a new one. */
  element(target: ImportTarget): string {
    const page = this.page(target.page).id;
    const first = JSON.stringify(target.selectors[0]);
    const known = this.project.pages.find((item) => item.id === page)?.elements.find((item) => JSON.stringify(item.selectors[0]) === first);
    if (known) return `${page}.${known.id}`;
    const planned = this.elements.find((item) => item.page === page && JSON.stringify(item.selectors[0]) === first);
    if (planned) return `${page}.${planned.id}`;
    const name = target.elementName ?? elementName({name: target.name, role: target.role});
    const taken = [
      ...(this.project.pages.find((item) => item.id === page)?.elements.map((item) => item.id) ?? []),
      ...this.elements.filter((item) => item.page === page).map((item) => item.id),
    ];
    const element: PlannedElement = {page, id: idFromName(name, taken), name, selectors: target.selectors.slice(0, 2)};
    this.elements.push(element);
    return `${page}.${element.id}`;
  }

  /** An environment-variable reference by ID, planned when the project does not have it. Null when the ID is another kind. */
  variable(id: string, flags: string[]): string | null {
    const known = this.project.variables.find((variable) => variable.id === id);
    if (known) return known.kind === 'env' ? id : null;
    if (!this.variables.includes(id)) this.variables.push(id);
    const flag = `${id} has no environment variable yet. Name one in Test data before this test is exported.`;
    if (!flags.includes(flag)) flags.push(flag);
    return id;
  }

  /** A value the project can hold, or null. Values for flows and data tables are not imported. */
  value(value: Value, flags: string[]): Value | null {
    if ('literal' in value) return value;
    if ('var' in value) {
      const id = this.variable(value.var, flags);
      return id ? {var: id} : null;
    }
    if ('generated' in value) {
      const [name = ''] = value.generated.split('.');
      return this.project.variables.some((variable) => variable.id === name && variable.kind === 'generated') ? value : null;
    }
    return null;
  }

  /** A password field never keeps typed text: it reads an environment-variable reference instead. */
  secretValue(target: ImportTarget, flags: string[]): Value {
    const base = looksSecret(target.name) ? idFromName(target.name) : 'password';
    const clash = this.project.variables.some((variable) => variable.id === base && variable.kind !== 'env');
    const id = clash ? idFromName(base, this.project.variables.map((variable) => variable.id)) : base;
    return {var: this.variable(id, flags) ?? id};
  }

  steps(actions: readonly ImportAction[], flags: string[], source: (action: ImportAction) => string): Step[] {
    return actions.map((action): Step => {
      const note = action.note ? {note: action.note} : {};
      const fail = (): Step => ({action: 'gap', source: source(action), ...note});
      switch (action.kind) {
        case 'open': {
          const page = this.page(action.page);
          if (!page.many) return {action: 'open', page: page.id, ...note};
          const path = action.path ? this.value(action.path, flags) : action.page.path !== null ? {literal: action.page.path} : null;
          return path ? {action: 'open', page: page.id, path, ...note} : fail();
        }
        case 'click':
          return {action: 'click', element: this.element(action.target), ...note};
        case 'fill': {
          const secret = looksSecret(`${action.target.name} ${action.target.selectors.map((selector) => selector.value).join(' ')}`);
          const value = secret && 'literal' in action.value ? this.secretValue(action.target, flags) : this.value(action.value, flags);
          return value ? {action: 'fill', element: this.element(action.target), value, ...note} : fail();
        }
        case 'check_element':
          return {action: 'check', check: 'element_visible', element: this.element(action.target), ...note};
        case 'check_text': case 'check_url': {
          const value = this.value(action.value, flags);
          return value ? {action: 'check', check: action.kind === 'check_text' ? 'text_visible' : 'url_contains', value, ...note} : fail();
        }
        case 'flow': {
          const flow = this.project.flows.find((item) => item.id === action.flow);
          const args: Record<string, Value> = {};
          for (const [name, value] of Object.entries(action.args)) {
            const mapped = this.value(value, flags);
            if (!mapped) return fail();
            args[name] = mapped;
          }
          const known = new Set(flow?.inputs.map((input) => input.id));
          const needed = flow?.inputs.filter((input) => input.default === undefined).map((input) => input.id) ?? [];
          if (!flow || Object.keys(args).some((name) => !known.has(name)) || needed.some((name) => !(name in args))) return fail();
          return {action: 'flow', flow: flow.id, args, ...note};
        }
        case 'rule': {
          if (!this.project.environments.some((env) => env.id === action.when.value)) return fail();
          const steps = this.steps(action.actions, flags, source);
          return steps.length ? {action: 'rule', when: action.when, steps, ...note} : fail();
        }
        case 'gap':
          return {action: 'gap', source: action.source, ...note};
      }
    });
  }
}

function count(steps: readonly Step[]): {converted: number; unconverted: number} {
  let converted = 0;
  let unconverted = 0;
  for (const step of steps) {
    if (step.action === 'rule') {
      const inner = count(step.steps);
      converted += inner.converted;
      unconverted += inner.unconverted;
    } else if (step.action === 'gap') unconverted += 1;
    else converted += 1;
  }
  return {converted, unconverted};
}

/** How the actions of the tests found map onto this project: new pages, elements and variables, and each test's steps. */
export function planImport(project: Project, read: Extract<ImportRead, {ok: true}>): ImportPlan {
  const planner = new Planner(project);
  const describe = (action: ImportAction): string => {
    if (action.kind === 'gap') return action.source;
    if (action.kind === 'flow') return `Run the flow ${action.flow}, which this project does not have or takes other inputs`;
    if (action.kind === 'rule') return `Steps only for the environment ${action.when.value}, which this project does not have`;
    if (action.kind === 'open') return `Open ${action.page.name ?? action.page.path ?? 'a page'} at an address this project cannot hold`;
    return `${action.kind.replace('_', ' ')} with a value this project cannot hold, such as a data table column`;
  };
  const tests = read.tests.map((test): PlannedTest => {
    const flags: string[] = [];
    const steps = planner.steps(test.actions, flags, describe);
    const existing = project.tests.find((item) => !item.archived && item.name.trim().toLowerCase() === test.name.trim().toLowerCase());
    return {name: test.name, tags: test.tags.filter((tag) => /^[a-z][a-z0-9_]*$/.test(tag)), steps, ...count(steps), ignored: test.ignored, flags, ...(existing ? {existing: existing.id} : {})};
  });
  return {format: read.format, pages: planner.pages, elements: planner.elements, variables: planner.variables, tests};
}

// --- applying ----------------------------------------------------------------------

/** For a test whose name is taken: keep both, replace the existing test's steps, or skip it. */
export type ImportChoice = 'both' | 'replace' | 'skip';

export interface ImportOptions {
  /** The suite new tests go into (SPEC: every imported test asks for its one suite). */
  suite: string;
  /** Indexes into plan.tests of the tests to import. */
  selected: number[];
  /** Choices for tests whose name is taken, by index. Missing means keep both. */
  choices?: Record<number, ImportChoice>;
}

export interface ImportOutcome {
  /** IDs of the tests added or replaced, in order. */
  tests: string[];
}

function referencedBy(steps: readonly Step[], pages: Set<string>, elements: Set<string>): void {
  for (const step of steps) {
    if (step.action === 'open') pages.add(step.page);
    if ('element' in step) {
      elements.add(step.element);
      pages.add(step.element.split('.')[0] ?? '');
    }
    if (step.action === 'rule') referencedBy(step.steps, pages, elements);
  }
}

/**
 * Add the chosen tests as drafts in one change: the new pages, elements and variables they use, then
 * each test. A replaced test keeps its ID, suite, tags and history, and its new steps start a draft
 * version. IDs are made again here, unique against the project as it is now.
 */
export function applyImport(project: Project, plan: ImportPlan, options: ImportOptions, savedAt: string): EditResult & {outcome?: ImportOutcome} {
  if (!project.suites.some((suite) => suite.id === options.suite)) return {ok: false, code: 'missing', message: `Suite '${options.suite}' does not exist.`};
  const chosen = [...new Set(options.selected)].filter((index) => plan.tests[index] && (options.choices?.[index] ?? 'both') !== 'skip');
  if (!chosen.length) return {ok: false, code: 'invalid', message: 'Choose at least one test to import.'};
  const pages = new Set<string>();
  const elements = new Set<string>();
  for (const index of chosen) referencedBy(plan.tests[index]?.steps ?? [], pages, elements);

  let next = project;
  const pageIds = new Map<string, string>();
  const takenPages = new Set(project.pages.map((page) => page.id));
  for (const page of plan.pages.filter((item) => pages.has(item.id))) {
    const id = idFromName(page.name, takenPages);
    takenPages.add(id);
    pageIds.set(page.id, id);
    const added = addComponent(next, {kind: 'page', item: {id, name: page.name, path: page.path, version: 1, elements: []} satisfies Page});
    if (!added.ok) return added;
    next = added.project;
  }
  const rename = new Map<string, string>();
  const byPage = new Map<string, Element[]>();
  for (const element of plan.elements.filter((item) => elements.has(`${item.page}.${item.id}`))) {
    const pageId = pageIds.get(element.page) ?? element.page;
    const page = next.pages.find((item) => item.id === pageId);
    if (!page) return {ok: false, code: 'missing', message: `Page '${pageId}' is no longer in the project.`};
    const list = byPage.get(pageId) ?? [];
    const id = idFromName(element.name, [...page.elements.map((item) => item.id), ...list.map((item) => item.id)]);
    list.push({id, name: element.name, selectors: element.selectors});
    byPage.set(pageId, list);
    rename.set(`${element.page}.${element.id}`, `${pageId}.${id}`);
  }
  for (const [pageId, added] of byPage) {
    const isNew = [...pageIds.values()].includes(pageId);
    const edited = editPage(next, pageId, (page) => ({...page, elements: [...page.elements, ...added]}), {newVersion: !isNew, savedAt});
    if (!edited.ok) return edited;
    next = edited.project;
  }
  const used = new Set<string>();
  const collect = (steps: readonly Step[]) => {
    for (const step of steps) {
      for (const value of [...('value' in step ? [step.value] : []), ...(step.action === 'open' && step.path ? [step.path] : []), ...(step.action === 'flow' ? Object.values(step.args) : [])]) {
        if ('var' in value) used.add(value.var);
      }
      if (step.action === 'rule') collect(step.steps);
    }
  };
  for (const index of chosen) collect(plan.tests[index]?.steps ?? []);
  const variables = plan.variables.filter((id) => used.has(id) && !next.variables.some((variable) => variable.id === id));
  if (variables.length) {
    const env = project.project.defaultEnvironment;
    const added = editSettings(next, (settings) => ({...settings, variables: [...settings.variables, ...variables.map((id) => ({id, kind: 'env' as const, names: {[env]: null}}))]}));
    if (!added.ok) return added;
    next = added.project;
  }
  const remap = (step: Step): Step => {
    if (step.action === 'open') return {...step, page: pageIds.get(step.page) ?? step.page};
    if (step.action === 'rule') return {...step, steps: step.steps.map(remap)};
    if ('element' in step) return {...step, element: rename.get(step.element) ?? step.element};
    return step;
  };
  const ids: string[] = [];
  for (const index of chosen) {
    const test = plan.tests[index];
    if (!test) continue;
    const steps = test.steps.map(remap);
    const replace = test.existing && options.choices?.[index] === 'replace' ? next.tests.find((item) => item.id === test.existing) : undefined;
    if (replace) {
      const edited = editTest(next, replace.id, (content) => ({...content, steps}), savedAt);
      if (!edited.ok) return edited;
      // Imported steps are checked again before the test is exported, so a replaced test is a draft too.
      next = {...edited.project, tests: edited.project.tests.map((item) => (item.id === replace.id && item.status !== 'draft' ? {...item, status: 'draft'} : item))};
      ids.push(replace.id);
      continue;
    }
    const id = idFromName(test.name, next.tests.map((item) => item.id));
    const added = addTest(next, {id, name: test.name, suite: options.suite, tags: test.tags, steps});
    if (!added.ok) return added;
    next = added.project;
    ids.push(id);
  }
  return {ok: true, project: next, warnings: [], outcome: {tests: ids}};
}
