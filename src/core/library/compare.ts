// Comparing two versions of a test by changed steps (E4), in the words the editor uses.
import {stepText} from './describe';
import type {Project, Step, TestVersion} from './types';

type Content = Pick<TestVersion, 'name' | 'dataTable' | 'steps' | 'version'>;

export interface Change {
  title: string;
  before: string[];
  after: string[];
}

function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(',')}]`;
  if (value && typeof value === 'object') {
    return `{${Object.keys(value).sort().map((key) => `${JSON.stringify(key)}:${canonical((value as Record<string, unknown>)[key])}`).join(',')}}`;
  }
  return JSON.stringify(value);
}

function withoutNote(step: Step): string {
  const {note: _note, ...rest} = step;
  return canonical(rest);
}

/** A step and, for rules, the steps it holds, as lines of text. */
function lines(project: Project, step: Step, number: number): string[] {
  const steps = step.action === 'flow' ? project.flows.find((flow) => flow.id === step.flow)?.steps.length : undefined;
  const own = [`${number}. ${steps === undefined ? stepText(project, step) : `Flow: ${stepText(project, step)} (${steps === 1 ? '1 step' : `${steps} steps`})`}`];
  if (step.note) own.push(`Note: ${step.note}`);
  if (step.action === 'rule') own.push(...step.steps.map((inner) => `   ${stepText(project, inner)}`));
  return own;
}

function span(start: number, count: number): string {
  return count === 1 ? `Step ${start + 1}` : `Steps ${start + 1} to ${start + count}`;
}

/** Longest common subsequence of two key lists, as pairs of matching indexes. */
function matches(a: string[], b: string[]): [number, number][] {
  const table = Array.from({length: a.length + 1}, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      table[i]![j] = a[i] === b[j] ? table[i + 1]![j + 1]! + 1 : Math.max(table[i + 1]![j]!, table[i]![j + 1]!);
    }
  }
  const pairs: [number, number][] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      pairs.push([i, j]);
      i += 1;
      j += 1;
    } else if (table[i + 1]![j]! >= table[i]![j + 1]!) i += 1;
    else j += 1;
  }
  return pairs;
}

function stepChange(project: Project, older: Step[], newer: Step[], from: number, to: number): Change {
  const before = older.flatMap((step, index) => lines(project, step, from + index + 1));
  const after = newer.flatMap((step, index) => lines(project, step, to + index + 1));
  if (!older.length) return {title: `${span(to, newer.length)} added`, before, after};
  if (!newer.length) return {title: `${span(from, older.length)} removed`, before, after};
  if (older.length === 1 && newer.length === 1 && withoutNote(older[0]!) === withoutNote(newer[0]!)) {
    const note = !older[0]!.note ? 'note added' : !newer[0]!.note ? 'note removed' : 'note changed';
    return {title: `Step ${to + 1}: ${note}`, before, after};
  }
  if (older.length === 1 && newer.length === 1) return {title: `Step ${to + 1} changed`, before, after};
  const flow = newer.length === 1 && newer[0]!.action === 'flow' ? ' with a flow' : '';
  return {title: `${span(from, older.length)} replaced${flow}`, before, after};
}

/** What changed from older to newer: the name, the data table, then each run of changed steps. */
export function compareVersions(project: Project, older: Content, newer: Content): Change[] {
  const changes: Change[] = [];
  if (older.name !== newer.name) changes.push({title: 'Renamed the test', before: [older.name], after: [newer.name]});
  if (older.dataTable !== newer.dataTable) {
    changes.push({title: 'Data table changed', before: [older.dataTable ?? 'No data table'], after: [newer.dataTable ?? 'No data table']});
  }
  // Steps match when they differ at most in their note, so a note change shows on its own.
  const pairs = [...matches(older.steps.map(withoutNote), newer.steps.map(withoutNote)), [older.steps.length, newer.steps.length] as [number, number]];
  let i = 0;
  let j = 0;
  for (const [a, b] of pairs) {
    if (a > i || b > j) changes.push(stepChange(project, older.steps.slice(i, a), newer.steps.slice(j, b), i, j));
    const before = older.steps[a];
    const after = newer.steps[b];
    if (before && after && canonical(before) !== canonical(after)) changes.push(stepChange(project, [before], [after], a, b));
    i = a + 1;
    j = b + 1;
  }
  return changes;
}

/** One line for a version in the history list, such as "Renamed the test" or "2 changes". */
export function versionSummary(project: Project, older: Content | undefined, newer: Content): string {
  if (!older) return 'Earliest saved version';
  const changes = compareVersions(project, older, newer);
  if (!changes.length) return 'Status changed';
  return changes.length === 1 ? changes[0]!.title : `${changes.length} changes`;
}
