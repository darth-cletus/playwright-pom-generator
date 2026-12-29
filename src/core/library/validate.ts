// Reference checks ported from validate() in docs/redesign/contract/reference_exporter.py.
// Messages and their order match the reference exactly.
import type {Flow, Project, Rule, Step, Test, Value, Variable} from './types';

export interface Validation {
  /** Errors stop the export. */
  errors: string[];
  warnings: string[];
}

// Python's keyword.kwlist: these IDs would not compile as Python names.
const pythonKeywords = new Set(
  ('False None True and as assert async await break class continue def del elif else except finally for '
    + 'from global if import in is lambda nonlocal not or pass raise return try while with yield').split(' '),
);
const namePattern = /^[a-z][a-z0-9_]*$/;
const envNamePattern = /^[A-Z_][A-Z0-9_]*$/;
// Python's {(\w+)} with Unicode word characters.
const placeholder = /\{([\p{L}\p{N}_]+)\}/gu;

/** Python's sorted() order for strings: by code point. */
export function byCodePoint(a: string, b: string): number {
  const left = [...a].map((char) => char.codePointAt(0) ?? 0);
  const right = [...b].map((char) => char.codePointAt(0) ?? 0);
  for (let index = 0; index < Math.min(left.length, right.length); index += 1) {
    const difference = (left[index] ?? 0) - (right[index] ?? 0);
    if (difference) return difference;
  }
  return left.length - right.length;
}

/** Every step, including those inside rules, depth first. */
export function* walk(steps: readonly Step[]): Generator<Step> {
  for (const step of steps) {
    yield step;
    if (step.action === 'rule') yield* walk(step.steps);
  }
}

/** True when a sequence holds a step that was not converted on import (SPEC X7). */
export function hasGap(steps: readonly Step[]): boolean {
  return [...walk(steps)].some((step) => step.action === 'gap');
}

/** The values a step uses, in the reference's order: value, path, then flow arguments. */
export function* valuesIn(step: Step): Generator<Value> {
  if ('value' in step) yield step.value;
  if (step.action === 'open' && step.path) yield step.path;
  if (step.action === 'flow') yield* Object.values(step.args);
}

/**
 * The version of a test that the export uses, or null. A ready test exports itself. A draft exports its
 * latest ready version from history, under its current ID, suite and tags. Archived tests, and tests with
 * no ready version, export nothing.
 */
export function exportVersion(test: Test): Test | null {
  if (test.archived) return null;
  if (test.status === 'ready') return test;
  const ready = (test.history ?? []).filter((version) => version.status === 'ready').at(-1);
  if (test.status !== 'draft' || !ready) return null;
  const {dataTable: _table, history: _history, ...kept} = test;
  const {savedAt: _saved, ...content} = ready;
  return {...kept, ...content};
}

export function ruleApplies(when: Rule, env: string): boolean {
  return (env === when.value) === (when.is === 'equal');
}

/** The environment variable that holds a value on env. No entry: the default's. null or undefined: missing. */
export function envVar(variable: Extract<Variable, {kind: 'env'}>, env: string, defaultEnv: string): string | null {
  const names = variable.names;
  if (Object.hasOwn(names, env)) return names[env] ?? null;
  return names[defaultEnv] ?? null;
}

/** Variables a sequence reads, directly or through flows. Unknown flows are skipped. */
export function* variablesUsed(steps: readonly Step[], flows: ReadonlyMap<string, Flow>, trail: string[] = []): Generator<string> {
  for (const step of walk(steps)) {
    for (const value of valuesIn(step)) if ('var' in value) yield value.var;
    if (step.action === 'flow' && !trail.includes(step.flow)) {
      const flow = flows.get(step.flow);
      if (flow) yield* variablesUsed(flow.steps, flows, [...trail, step.flow]);
    }
  }
}

/** The first loop that starts at flowId, such as [a, b, a], or null. */
export function flowLoop(project: Project, flowId: string): string[] | null {
  const flows = new Map(project.flows.map((flow) => [flow.id, flow]));
  const reaches = (name: string, trail: string[]): string[] | null => {
    for (const step of walk(flows.get(name)?.steps ?? [])) {
      if (step.action === 'flow' && flows.has(step.flow)) {
        if (trail.includes(step.flow)) return [...trail, step.flow];
        const found = reaches(step.flow, [...trail, step.flow]);
        if (found) return found;
      }
    }
    return null;
  };
  return flows.has(flowId) ? reaches(flowId, [flowId]) : null;
}

export function validate(project: Project): Validation {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pages = new Map(project.pages.map((page) => [page.id, new Set(page.elements.map((element) => element.id))]));
  const paths = new Map(project.pages.map((page) => [page.id, page.path]));
  const flows = new Map(project.flows.map((flow) => [flow.id, flow]));
  const variables = new Map(project.variables.map((variable) => [variable.id, variable]));
  const tables = new Map(project.dataTables.map((table) => [table.id, table.columns]));

  const groups: [string, {id: string}[]][] = [
    ['pages', project.pages], ['flows', project.flows], ['variables', project.variables],
    ['dataTables', project.dataTables], ['suites', project.suites],
  ];
  for (const suite of project.suites) {
    groups.push([`tests in ${suite.id}`, project.tests.filter((test) => test.suite === suite.id)]);
  }
  for (const page of project.pages) groups.push([`elements in ${page.id}`, page.elements]);
  for (const [kind, items] of groups) {
    const seen = new Set<string>();
    for (const {id} of items) {
      if (!namePattern.test(id) || pythonKeywords.has(id)) errors.push(`${kind}: '${id}' is not a valid Python name`);
      if (seen.has(id)) errors.push(`${kind}: '${id}' is used twice`);
      seen.add(id);
    }
  }

  const environments = new Set(project.environments.map((env) => env.id));
  const suites = new Set(project.suites.map((suite) => suite.id));
  const defaultEnv = project.project.defaultEnvironment;
  if (!environments.has(defaultEnv)) errors.push(`project: default environment '${defaultEnv}' does not exist`);
  for (const table of project.dataTables) {
    const seen = new Set<string>();
    for (const column of table.columns) {
      if (seen.has(column)) errors.push(`data table ${table.id}: column '${column}' is used twice`);
      seen.add(column);
    }
    table.rows.forEach((row, index) => {
      if (row.length !== table.columns.length) {
        errors.push(`data table ${table.id}: row ${index + 1} has ${row.length} cells, not ${table.columns.length}`);
      }
    });
  }
  const versioned: [string, {id: string; version: number; history?: {version: number}[]}[]][] = [
    ['page', project.pages], ['flow', project.flows], ['test', project.tests],
  ];
  for (const [kind, items] of versioned) {
    for (const item of items) {
      const numbers = [...(item.history ?? []).map((version) => version.version), item.version];
      if (numbers.some((number, index) => index > 0 && (numbers[index - 1] ?? 0) >= number)) {
        errors.push(`${kind} ${item.id}: history versions must increase and stay below ${item.version}`);
      }
    }
  }
  if (variables.get('base_url')?.kind !== 'env') {
    errors.push("variables: 'base_url' must be an environment variable reference");
  }
  for (const variable of project.variables) {
    if (variable.kind !== 'env') continue;
    for (const [env, name] of Object.entries(variable.names)) {
      if (!environments.has(env)) errors.push(`variable ${variable.id}: environment '${env}' does not exist`);
      if (name !== null && !envNamePattern.test(name)) {
        errors.push(`variable ${variable.id}: '${name}' is not a valid environment variable name`);
      }
    }
  }

  const check = (owner: string, steps: readonly Step[], inputs: ReadonlySet<string>, columns: ReadonlySet<string>) => {
    for (const step of walk(steps)) {
      if ('element' in step) {
        const [page = '', element = ''] = splitOnce(step.element);
        if (!pages.get(page)?.has(element)) errors.push(`${owner}: element '${step.element}' does not exist`);
      }
      if (step.action === 'open') {
        if (!pages.has(step.page)) errors.push(`${owner}: page '${step.page}' does not exist`);
        else if (paths.get(step.page) === null && !step.path) errors.push(`${owner}: page '${step.page}' needs a path to open`);
      }
      if (step.action === 'rule' && !environments.has(step.when.value)) {
        errors.push(`${owner}: environment '${step.when.value}' does not exist`);
      }
      if (step.action === 'flow') {
        const flow = flows.get(step.flow);
        if (!flow) errors.push(`${owner}: flow '${step.flow}' does not exist`);
        else {
          const known = new Set(flow.inputs.map((input) => input.id));
          const given = Object.keys(step.args);
          const needed = flow.inputs.filter((input) => input.default === undefined).map((input) => input.id);
          for (const missing of needed.filter((name) => !given.includes(name)).sort(byCodePoint)) {
            errors.push(`${owner}: flow '${step.flow}' needs input '${missing}'`);
          }
          for (const extra of given.filter((name) => !known.has(name)).sort(byCodePoint)) {
            errors.push(`${owner}: flow '${step.flow}' has no input '${extra}'`);
          }
        }
      }
      for (const value of valuesIn(step)) {
        if ('var' in value && variables.get(value.var)?.kind !== 'env') {
          errors.push(`${owner}: variable '${value.var}' does not exist`);
        }
        if ('generated' in value) {
          const [name = '', field = ''] = splitOnce(value.generated);
          if (variables.get(name)?.kind !== 'generated' || !['email', 'password'].includes(field)) {
            errors.push(`${owner}: generated value '${value.generated}' does not exist`);
          }
        }
        if ('input' in value && !inputs.has(value.input)) errors.push(`${owner}: input '${value.input}' does not exist`);
        if ('column' in value && !columns.has(value.column)) errors.push(`${owner}: column '${value.column}' does not exist`);
        if ('template' in value) {
          for (const [, name = ''] of value.template.matchAll(placeholder)) {
            if (!inputs.has(name)) errors.push(`${owner}: template uses unknown input '${name}'`);
          }
        }
      }
    }
  };

  for (const flow of project.flows) {
    check(`flow ${flow.id}`, flow.steps, new Set(flow.inputs.map((input) => input.id)), new Set());
    if ([...walk(flow.steps)].some((step) => step.action === 'gap')) errors.push(`flow ${flow.id}: has a step that was not converted`);
    const loop = flowLoop(project, flow.id);
    if (loop) errors.push(`flow ${flow.id}: loop ${loop.join(' > ')}`);
  }

  const hasCheck = (steps: readonly Step[], env: string): boolean => steps.some((step) => {
    if (step.action === 'check') return true;
    if (step.action === 'flow') {
      const flow = flows.get(step.flow);
      return flow !== undefined && hasCheck(flow.steps, env);
    }
    return step.action === 'rule' && ruleApplies(step.when, env) && hasCheck(step.steps, env);
  });

  for (const test of project.tests) {
    const columns = new Set(test.dataTable === undefined ? [] : tables.get(test.dataTable) ?? []);
    check(`test ${test.id}`, test.steps, new Set(), columns);
    if (!suites.has(test.suite)) errors.push(`test ${test.id}: suite '${test.suite}' does not exist`);
    if (test.dataTable !== undefined && !tables.has(test.dataTable)) {
      errors.push(`test ${test.id}: data table '${test.dataTable}' does not exist`);
    }
    const exported = exportVersion(test);
    if (exported && exported !== test) {
      const owner = `test ${test.id} version ${exported.version}`;
      check(owner, exported.steps, new Set(), new Set(exported.dataTable === undefined ? [] : tables.get(exported.dataTable) ?? []));
      if (exported.dataTable !== undefined && !tables.has(exported.dataTable)) {
        errors.push(`${owner}: data table '${exported.dataTable}' does not exist`);
      }
    }
    if (errors.length) continue;
    for (const env of project.environments) {
      if (test.status === 'ready' && !hasCheck(test.steps, env.id)) warnings.push(`test ${test.id}: checks nothing on ${env.id}`);
    }
  }
  return {errors, warnings};
}

/** Python's str.partition('.'): the part before the first dot and the rest. */
function splitOnce(ref: string): [string, string] {
  const index = ref.indexOf('.');
  return index < 0 ? [ref, ''] : [ref.slice(0, index), ref.slice(index + 1)];
}
