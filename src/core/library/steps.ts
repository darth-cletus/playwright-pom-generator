// Editing a list of steps by position. A path is the index at each level: [3] is the fourth step,
// [3, 0] the first step inside it when the fourth step is a rule.
import type {Rule, Step, Value} from './types';

export type StepPath = readonly number[];

export interface StepEntry {
  path: number[];
  step: Step;
  depth: number;
}

/** Every step in reading order, rule steps followed by the steps they hold. */
export function flattenSteps(steps: readonly Step[], prefix: number[] = []): StepEntry[] {
  return steps.flatMap((step, index) => {
    const path = [...prefix, index];
    const entry = {path, step, depth: prefix.length};
    return step.action === 'rule' ? [entry, ...flattenSteps(step.steps, path)] : [entry];
  });
}

export function samePath(a: StepPath, b: StepPath): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

export function stepAt(steps: readonly Step[], path: StepPath): Step | undefined {
  const [index, ...rest] = path;
  if (index === undefined) return undefined;
  const step = steps[index];
  if (!rest.length || !step) return step;
  return step.action === 'rule' ? stepAt(step.steps, rest) : undefined;
}

/** Change the list that holds the step at path. */
function inParent(steps: readonly Step[], path: StepPath, change: (list: Step[], index: number) => Step[]): Step[] {
  const [index, ...rest] = path;
  if (index === undefined) return [...steps];
  if (!rest.length) return change([...steps], index);
  return steps.map((step, at) => at === index && step.action === 'rule' ? {...step, steps: inParent(step.steps, rest, change)} : step);
}

export function replaceStep(steps: readonly Step[], path: StepPath, step: Step): Step[] {
  return inParent(steps, path, (list, index) => list.map((item, at) => at === index ? step : item));
}

export function removeStep(steps: readonly Step[], path: StepPath): Step[] {
  const parent = path.slice(0, -1);
  const removed = inParent(steps, path, (list, index) => list.filter((_, at) => at !== index));
  // A rule needs at least one step, so removing its last step removes the rule.
  const holder = parent.length ? stepAt(removed, parent) : undefined;
  return holder?.action === 'rule' && holder.steps.length === 0 ? removeStep(removed, parent) : removed;
}

/** Insert after the step at path, or at the end when path is empty. Returns the steps and the new step's path. */
export function insertStep(steps: readonly Step[], path: StepPath, step: Step): {steps: Step[]; path: number[]} {
  if (!path.length) return {steps: [...steps, step], path: [steps.length]};
  const next = [...path.slice(0, -1), (path.at(-1) ?? 0) + 1];
  return {steps: inParent(steps, path, (list, index) => [...list.slice(0, index + 1), step, ...list.slice(index + 1)]), path: next};
}

/** Move a step up (-1) or down (1) within the list that holds it. Returns null when it cannot move. */
export function moveStep(steps: readonly Step[], path: StepPath, by: -1 | 1): {steps: Step[]; path: number[]} | null {
  const index = path.at(-1);
  if (index === undefined) return null;
  const parent = path.slice(0, -1);
  const list = parent.length ? (stepAt(steps, parent) as Extract<Step, {action: 'rule'}> | undefined)?.steps : steps;
  const target = index + by;
  if (!list || target < 0 || target >= list.length) return null;
  const moved = inParent(steps, path, (items) => {
    const copy = [...items];
    const [item] = copy.splice(index, 1);
    if (item) copy.splice(target, 0, item);
    return copy;
  });
  return {steps: moved, path: [...parent, target]};
}

/** Put the step at path inside a new rule, so it runs only when the rule applies. */
export function wrapInRule(steps: readonly Step[], path: StepPath, when: Rule): Step[] {
  const step = stepAt(steps, path);
  return step ? replaceStep(steps, path, {action: 'rule', when, steps: [step]}) : [...steps];
}

/** Replace a rule with the steps it holds, so they always run. */
export function unwrapRule(steps: readonly Step[], path: StepPath): Step[] {
  const rule = stepAt(steps, path);
  if (rule?.action !== 'rule') return [...steps];
  return inParent(steps, path, (list, index) => [...list.slice(0, index), ...rule.steps, ...list.slice(index + 1)]);
}

/** Steps up to the one at path: with it when include is true, else just before it. Rules on the way keep their earlier steps. */
export function stepsBefore(steps: readonly Step[], path: StepPath, include: boolean): Step[] {
  const [index, ...rest] = path;
  if (index === undefined) return [];
  const step = steps[index];
  if (!rest.length || step?.action !== 'rule') return steps.slice(0, include ? index + 1 : index);
  return [...steps.slice(0, index), {...step, steps: stepsBefore(step.steps, rest, include)}];
}

export function valuesOf(step: Step): Value[] {
  switch (step.action) {
    case 'open': return step.path ? [step.path] : [];
    case 'fill': return [step.value];
    case 'flow': return Object.values(step.args);
    case 'check': return step.check === 'element_visible' ? [] : [step.value];
    case 'rule': return step.steps.flatMap(valuesOf);
    default: return [];
  }
}

/** Element and flow references in a step and the steps it holds. */
export function referencesOf(step: Step): {elements: string[]; flows: string[]} {
  if (step.action === 'rule') {
    const inner = step.steps.map(referencesOf);
    return {elements: inner.flatMap((item) => item.elements), flows: inner.flatMap((item) => item.flows)};
  }
  if (step.action === 'flow') return {elements: [], flows: [step.flow]};
  return 'element' in step ? {elements: [step.element], flows: []} : {elements: [], flows: []};
}
