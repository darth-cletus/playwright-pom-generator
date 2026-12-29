// Structural checks equal to docs/redesign/contract/project.schema.json.
// Reference checks that a schema cannot express are in validate.ts.
import type {Project} from './types';

type Check = (value: unknown, path: string, errors: string[]) => void;

export type ParseResult = {ok: true; project: Project} | {ok: false; errors: string[]};

const errorLimit = 100;
const idPattern = /^[a-z][a-z0-9_]*$/;
const refPattern = /^[a-z][a-z0-9_]*\.[a-z][a-z0-9_]*$/;
const envNamePattern = /^[A-Z_][A-Z0-9_]*$/;
const savedAtPattern = /^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{2}:[0-9]{2}:[0-9]{2}(\.[0-9]+)?Z$/;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

const at = (path: string): string => path || 'project file';
const join = (path: string, name: string): string => (path ? `${path}.${name}` : name);

function describe(value: unknown): string {
  return JSON.stringify(value) ?? String(value);
}

const string = (pattern?: RegExp, what = 'text'): Check => (value, path, errors) => {
  if (typeof value !== 'string') errors.push(`${at(path)}: must be ${what}`);
  else if (pattern && !pattern.test(value)) errors.push(`${at(path)}: ${describe(value)} is not a valid ${what}`);
};

const id = string(idPattern, 'ID');
const elementRef = string(refPattern, 'page.element reference');
const envName = string(envNamePattern, 'environment variable name');
const savedAt = string(savedAtPattern, 'UTC time such as 2026-12-28T10:15:00Z');

const choice = (...options: string[]): Check => (value, path, errors) => {
  if (typeof value !== 'string' || !options.includes(value)) {
    errors.push(`${at(path)}: must be ${options.map((option) => describe(option)).join(' or ')}`);
  }
};

const version: Check = (value, path, errors) => {
  if (typeof value !== 'number' || !Number.isInteger(value) || value < 1) {
    errors.push(`${at(path)}: must be a whole number from 1`);
  }
};

const boolean: Check = (value, path, errors) => {
  if (typeof value !== 'boolean') errors.push(`${at(path)}: must be true or false`);
};

const nullable = (check: Check): Check => (value, path, errors) => {
  if (value !== null) check(value, path, errors);
};

const array = (item: Check, options: {min?: number; unique?: boolean} = {}): Check => (value, path, errors) => {
  if (!Array.isArray(value)) {
    errors.push(`${at(path)}: must be a list`);
    return;
  }
  if (options.min && value.length < options.min) errors.push(`${at(path)}: needs at least ${options.min}`);
  if (options.unique && new Set(value.map((entry) => describe(entry))).size !== value.length) {
    errors.push(`${at(path)}: has repeated entries`);
  }
  value.forEach((entry, index) => item(entry, `${path}[${index}]`, errors));
};

const record = (key: Check, item: Check): Check => (value, path, errors) => {
  if (!isObject(value)) {
    errors.push(`${at(path)}: must be an object`);
    return;
  }
  for (const [name, entry] of Object.entries(value)) {
    key(name, `${at(path)} key`, errors);
    item(entry, `${join(path, name)}`, errors);
  }
};

function object(shape: Record<string, Check>, optional: string[] = []): Check {
  return (value, path, errors) => {
    if (!isObject(value)) {
      errors.push(`${at(path)}: must be an object`);
      return;
    }
    for (const name of Object.keys(shape)) {
      if (!(name in value) && !optional.includes(name)) errors.push(`${at(path)}: needs ${describe(name)}`);
    }
    for (const [name, entry] of Object.entries(value)) {
      const check = shape[name];
      if (check) check(entry, `${join(path, name)}`, errors);
      else errors.push(`${at(path)}: unknown field ${describe(name)}`);
    }
  };
}

/** One shape per value of a discriminating field, as the schema's oneOf branches are. */
function variants(field: string, shapes: Record<string, Check>): Check {
  return (value, path, errors) => {
    if (!isObject(value)) {
      errors.push(`${at(path)}: must be an object`);
      return;
    }
    const kind = value[field];
    const shape = typeof kind === 'string' ? shapes[kind] : undefined;
    if (shape) shape(value, path, errors);
    else choice(...Object.keys(shapes))(kind, `${join(path, field)}`, errors);
  };
}

const value: Check = (input, path, errors) => {
  const shapes: Record<string, Check> = {
    literal: string(), var: id, generated: elementRef, input: id, column: id, template: string(),
  };
  const keys = isObject(input) ? Object.keys(input) : [];
  const key = keys[0];
  const check = keys.length === 1 && key !== undefined ? shapes[key] : undefined;
  if (!isObject(input) || !check || key === undefined) {
    errors.push(`${at(path)}: must have exactly one of ${Object.keys(shapes).join(', ')}`);
    return;
  }
  check(input[key], `${join(path, key)}`, errors);
};

const note = string();

const step: Check = (input, path, errors) => {
  const shapes: Record<string, Check> = {
    open: object({action: string(), page: id, path: value, note}, ['path', 'note']),
    click: object({action: string(), element: elementRef, note}, ['note']),
    fill: object({action: string(), element: elementRef, value, note}, ['note']),
    flow: object({action: string(), flow: id, args: record(string(), value), note}, ['note']),
    check: variants('check', {
      element_visible: object({action: string(), check: string(), element: elementRef, note}, ['note']),
      text_visible: object({action: string(), check: string(), value, note}, ['note']),
      url_contains: object({action: string(), check: string(), value, note}, ['note']),
    }),
    rule: object({
      action: string(),
      when: object({subject: choice('environment'), is: choice('equal', 'not'), value: id}),
      steps: array(step, {min: 1}),
      note,
    }, ['note']),
    gap: object({action: string(), source: string(/\S/, 'description of the original step'), note}, ['note']),
  };
  variants('action', shapes)(input, path, errors);
};

const named = object({id, name: string()});

const selector = variants('by', {
  role: object({by: string(), role: string(), value: string()}),
  ...Object.fromEntries(['label', 'text', 'placeholder', 'test_id', 'css', 'xpath'].map((by) => [
    by, object({by: string(), value: string()}),
  ])),
});

const pageContent = {
  name: string(), path: nullable(string()), version,
  elements: array(object({id, name: string(), selectors: array(selector, {min: 1})})),
};
const page = object({id, ...pageContent, history: array(object({...pageContent, savedAt}))}, ['history']);

const flowContent = {
  name: string(), module: id, version,
  inputs: array(object({id, default: string()}, ['default'])),
  steps: array(step, {min: 1}),
};
const flow = object({id, ...flowContent, history: array(object({...flowContent, savedAt}))}, ['history']);

const testContent = {
  name: string(), status: choice('draft', 'ready', 'needs_update'), version, dataTable: id, steps: array(step),
};
const test = object({
  id, suite: id, tags: array(id, {unique: true}), ...testContent, archived: boolean,
  history: array(object({...testContent, savedAt}, ['dataTable'])),
}, ['dataTable', 'archived', 'history']);

const variable = variants('kind', {
  env: object({id, kind: string(), names: record(id, nullable(envName))}),
  generated: object({id, kind: string(), emailPrefix: string(), emailDomain: string(), passwordPrefix: string()}),
});

const dataTable = object({id, columns: array(id, {min: 1}), rows: array(array(string()))});

const projectShape = object({
  schemaVersion: (input, path, errors) => {
    if (input !== 1) errors.push(`${at(path)}: must be 1`);
  },
  project: object({name: string(), defaultEnvironment: id}),
  environments: array(named, {min: 1}),
  variables: array(variable),
  dataTables: array(dataTable),
  pages: array(page),
  flows: array(flow),
  suites: array(named),
  tests: array(test),
});

/** Check a decoded project file against the schema. Errors name the path, such as tests[0].status. */
export function parseProject(input: unknown): ParseResult {
  const errors: string[] = [];
  projectShape(input, '', errors);
  if (errors.length) return {ok: false, errors: errors.slice(0, errorLimit)};
  return {ok: true, project: input as Project};
}

/** Decode and check the text of a project file. */
export function parseProjectText(text: string): ParseResult {
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch (error) {
    return {ok: false, errors: [`project file: not valid JSON (${error instanceof Error ? error.message : String(error)})`]};
  }
  return parseProject(input);
}
