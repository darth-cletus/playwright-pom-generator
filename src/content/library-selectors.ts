// Selectors for the new recorder, matched the way the exported Playwright locators match them:
// get_by_role(name=), get_by_label, get_by_placeholder and get_by_text find a case-insensitive
// substring, get_by_test_id reads data-testid. The order of preference is in docs/redesign/RECORDER.md.
import {looksSecret} from '../core/library/recording';
import type {Selector} from '../core/library/types';
import {accessibleName, accessibleRole, associatedLabels, isInaccessible, normalize, pageText} from './accessibility';

const skipped = 'script,style,noscript,template,head,meta,link,[data-pom-recorder]';

function all(root: Document): Element[] {
  return [...root.querySelectorAll('body *')].filter((element) => !element.closest(skipped));
}

function contains(haystack: string, needle: string): boolean {
  return normalize(haystack).toLowerCase().includes(normalize(needle).toLowerCase());
}

function shown(element: Element): boolean {
  return !isInaccessible(element);
}

function textOf(element: Element, cache: WeakMap<Element, string>): string {
  return normalize(pageText(element, cache));
}

/** The elements a selector finds, in document order. */
export function resolve(selector: Selector, root: Document = document): Element[] {
  const text = new WeakMap<Element, string>();
  switch (selector.by) {
    case 'role':
      return all(root).filter((element) => shown(element) && accessibleRole(element) === selector.role && contains(accessibleName(element), selector.value));
    case 'label':
      return all(root).filter((element) => shown(element) && associatedLabels(element, text).some((label) => contains(label, selector.value)));
    case 'placeholder':
      return all(root).filter((element) => contains(element.getAttribute('placeholder') ?? '\u0000', selector.value));
    case 'test_id':
      return all(root).filter((element) => element.getAttribute('data-testid') === selector.value);
    case 'text': {
      const found = all(root).filter((element) => shown(element) && contains(textOf(element, text), selector.value));
      // The innermost elements with the text, as Playwright returns them.
      return found.filter((element) => !found.some((other) => other !== element && element.contains(other)));
    }
    case 'css':
      try {
        return [...root.querySelectorAll(selector.value)].filter((element) => !element.closest(skipped));
      } catch {
        return [];
      }
    case 'xpath': {
      const result = root.evaluate(selector.value, root, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null);
      const out: Element[] = [];
      for (let index = 0; index < result.snapshotLength; index += 1) {
        const node = result.snapshotItem(index);
        if (node instanceof Element) out.push(node);
      }
      return out;
    }
  }
}

/** The element an element's selectors find in the export: the first match of any of them, as or_() with .first does. */
export function firstMatch(selectors: readonly Selector[], root: Document = document): Element | undefined {
  const found = new Set(selectors.flatMap((selector) => resolve(selector, root)));
  return [...found].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))[0];
}

/** IDs and class names that a build tool or framework made up, which change between releases. */
export function looksGenerated(value: string): boolean {
  return /\d{3,}|[0-9a-f]{6,}|^(css|sc|jsx|emotion|svelte|ng|ember)-|__[a-z0-9]{4,}|^[a-z]{1,3}[A-Z0-9][A-Za-z0-9]{4,}$/.test(value)
    || (/[0-9]/.test(value) && /[A-Z]/.test(value) && /[a-z]/.test(value));
}

function cssCandidates(element: Element): Selector[] {
  const tag = element.localName;
  const out: string[] = [];
  if (element.id && !looksGenerated(element.id)) out.push(`#${CSS.escape(element.id)}`);
  for (const attribute of ['data-test', 'data-qa', 'data-cy', 'name']) {
    const value = element.getAttribute(attribute);
    if (value && !looksGenerated(value)) out.push(`${tag}[${attribute}="${CSS.escape(value)}"]`);
  }
  const classes = [...element.classList].filter((name) => !looksGenerated(name)).slice(0, 2);
  if (classes.length) out.push(`${tag}.${classes.map((name) => CSS.escape(name)).join('.')}`);
  // A short path from the nearest ancestor with a usable ID, as a last resort.
  const parts: string[] = [];
  for (let current: Element | null = element; current && current.localName !== 'body' && parts.length < 4; current = current.parentElement) {
    if (current !== element && current.id && !looksGenerated(current.id)) {
      parts.unshift(`#${CSS.escape(current.id)}`);
      break;
    }
    const siblings = current.parentElement ? [...current.parentElement.children].filter((item) => item.localName === current.localName) : [];
    parts.unshift(siblings.length > 1 ? `${current.localName}:nth-of-type(${siblings.indexOf(current) + 1})` : current.localName);
  }
  out.push(parts.join(' > '));
  return out.map((value) => ({by: 'css', value}));
}

function unique(selector: Selector, element: Element, root: Document): boolean {
  const found = resolve(selector, root);
  return found.length === 1 && found[0] === element;
}

/**
 * Selectors for an element, in RECORDER.md order: role and name, label, placeholder, test ID, visible
 * text, short CSS. Returns the first that finds exactly this element, then the best other unique one as
 * the backup, preferring the test ID because it survives a change of wording.
 */
export function selectorsFor(element: Element, root: Document = document): Selector[] {
  const text = new WeakMap<Element, string>();
  const role = accessibleRole(element);
  const name = accessibleName(element);
  const candidates: Selector[] = [];
  if (role && name && name.length <= 80) candidates.push({by: 'role', role, value: name});
  const label = associatedLabels(element, text)[0];
  if (label) candidates.push({by: 'label', value: label});
  const placeholder = element.getAttribute('placeholder')?.trim();
  if (placeholder) candidates.push({by: 'placeholder', value: placeholder});
  const testId = element.getAttribute('data-testid');
  if (testId) candidates.push({by: 'test_id', value: testId});
  const visible = textOf(element, text);
  if (visible && visible.length <= 60 && !element.matches('input,textarea,select')) candidates.push({by: 'text', value: visible});
  candidates.push(...cssCandidates(element));

  const found = candidates.filter((selector) => unique(selector, element, root));
  const [first, ...rest] = found;
  if (!first) return [{by: 'css', value: cssCandidates(element).at(-1)?.value ?? element.localName}];
  const backup = rest.find((selector) => selector.by === 'test_id') ?? rest[0];
  return backup ? [first, backup] : [first];
}

/** What names the element best, for suggesting its name. */
export function nameFor(element: Element): string {
  const text = new WeakMap<Element, string>();
  return accessibleName(element) || associatedLabels(element, text)[0] || element.getAttribute('placeholder') || textOf(element, text).slice(0, 40)
    || element.getAttribute('name') || element.localName;
}

/** The visible text of an element, for a "shows the text" check. Empty when it is too long to be a useful check. */
export function checkText(element: Element): string {
  const value = textOf(element, new WeakMap());
  return value.length <= 200 ? value : '';
}

/** Fields that have been password fields at any time, so a "show password" toggle does not reveal them. */
const wasPassword = new WeakSet<Element>();

/** Remember password fields as soon as they appear or receive focus. */
export function notePassword(element: Element): void {
  if (element instanceof HTMLInputElement && element.type === 'password') wasPassword.add(element);
}

/**
 * Whether typed text in this field must stay on the page (R5): a password field, one that was a password
 * field earlier, one whose autocomplete hint names a password or one-time code, or one whose name, ID,
 * label or placeholder suggests a secret. When unsure, the panel asks instead of storing the text.
 */
export function isSecretField(field: HTMLInputElement | HTMLTextAreaElement): boolean {
  notePassword(field);
  if (wasPassword.has(field)) return true;
  if (/password|one-time-code/i.test(field.getAttribute('autocomplete') ?? '')) return true;
  const labels = associatedLabels(field, new WeakMap()).join(' ');
  return looksSecret([field.name, field.id, field.placeholder, field.getAttribute('aria-label') ?? '', labels, accessibleName(field)].join(' '));
}
