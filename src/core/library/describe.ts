// Plain-language text for selectors, values and steps (SPEC E1), and Python names for new objects (C8).
import type {Project, Selector, Step, Value} from './types';
import type {Usage} from './usage';

const quote = (value: string): string => `\u201c${value}\u201d`;

const roleWords: Record<string, string> = {
  link: 'Link', button: 'Button', textbox: 'Field', searchbox: 'Search box', checkbox: 'Checkbox', radio: 'Option',
  combobox: 'List', heading: 'Heading', img: 'Image', tab: 'Tab', menuitem: 'Menu item', option: 'Option',
};

/** How an element is found, such as: Link named "Sign in". */
export function selectorText(selector: Selector): string {
  switch (selector.by) {
    case 'role': return `${roleWords[selector.role] ?? selector.role.charAt(0).toUpperCase() + selector.role.slice(1)} named ${quote(selector.value)}`;
    case 'label': return `Field labelled ${quote(selector.value)}`;
    case 'text': return `Text ${quote(selector.value)}`;
    case 'placeholder': return `Field showing ${quote(selector.value)}`;
    case 'test_id': return `Test ID ${quote(selector.value)}`;
    case 'css': return `CSS ${selector.value}`;
    case 'xpath': return `XPath ${selector.value}`;
  }
}

export function valueText(value: Value): string {
  if ('literal' in value) return quote(value.literal);
  if ('var' in value) return value.var;
  if ('generated' in value) return value.generated.replace('.', ' ');
  if ('input' in value) return `input ${value.input}`;
  if ('column' in value) return `column ${value.column}`;
  return quote(value.template);
}

function nameOf(items: readonly {id: string; name: string}[], id: string): string {
  return items.find((item) => item.id === id)?.name ?? id;
}

/** An element reference as people read it: Home page \u203a Sign in link. */
export function elementText(project: Project, ref: string): string {
  const [pageId = '', elementId = ''] = ref.split('.');
  const page = project.pages.find((item) => item.id === pageId);
  return `${page?.name ?? pageId} \u203a ${page ? nameOf(page.elements, elementId) : elementId}`;
}

/** One step as a sentence. Rule steps describe the condition; their steps follow separately. */
export function stepText(project: Project, step: Step): string {
  switch (step.action) {
    case 'open': return `Open ${nameOf(project.pages, step.page)}${step.path ? ` at ${valueText(step.path)}` : ''}`;
    case 'click': return `Click ${elementText(project, step.element)}`;
    case 'fill': return `Type ${valueText(step.value)} into ${elementText(project, step.element)}`;
    case 'flow': {
      const args = Object.entries(step.args).map(([name, value]) => `${name} ${valueText(value)}`);
      return `${nameOf(project.flows, step.flow)}${args.length ? ` with ${args.join(', ')}` : ''}`;
    }
    case 'check':
      if (step.check === 'element_visible') return `Check ${elementText(project, step.element)} is visible`;
      return step.check === 'text_visible' ? `Check page shows ${valueText(step.value)}` : `Check address contains ${valueText(step.value)}`;
    case 'rule': return `Only when the environment ${step.when.is === 'equal' ? 'is' : 'is not'} ${nameOf(project.environments, step.when.value)}`;
    case 'gap': return `Not converted: ${step.source}`;
  }
}

/** Steps with their nesting depth, for lists. */
export function stepLines(project: Project, steps: readonly Step[], depth = 0): {text: string; depth: number; step: Step}[] {
  return steps.flatMap((step) => [
    {text: stepText(project, step), depth, step},
    ...(step.action === 'rule' ? stepLines(project, step.steps, depth + 1) : []),
  ]);
}

export function countText(count: number, one: string, many = `${one}s`): string {
  return `${count} ${count === 1 ? one : many}`;
}

/** Such as: 1 flow, 6 tests. */
export function usageText(usage: Usage): string {
  const parts = [
    ...(usage.flows.length ? [countText(usage.flows.length, 'flow')] : []),
    ...(usage.tests.length ? [countText(usage.tests.length, 'test')] : []),
  ];
  return parts.length ? parts.join(', ') : 'not used';
}

// Python's keyword.kwlist.
const keywords = new Set(('False None True and as assert async await break class continue def del elif else except finally for '
  + 'from global if import in is lambda nonlocal not or pass raise return try while with yield').split(' '));

/** A valid, unused Python name for a display name: "Sign-in page" becomes sign_in_page, then sign_in_page_2. */
export function idFromName(name: string, taken: Iterable<string> = []): string {
  const used = new Set(taken);
  let base = name.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  if (!base) base = 'item';
  if (/^[0-9]/.test(base)) base = `n_${base}`;
  if (keywords.has(base)) base = `${base}_`;
  if (!used.has(base)) return base;
  let number = 2;
  while (used.has(`${base}_${number}`)) number += 1;
  return `${base}_${number}`;
}

/** Class name the exporter gives a page: home_page becomes HomePage. */
export function pageClass(pageId: string): string {
  return pageId.split('_').map((part) => part.charAt(0).toUpperCase() + part.slice(1)).join('');
}
