// The new recorder's content script (recorder.js). The background worker injects it into the recording
// tab after every page load. It sends what the user does; it never sends what is typed into a password
// field (R5) and never records clicks on its own overlay (R4). The overlay is only the highlight and
// the "What should be true?" card, in a closed shadow root.
import type {RecordedTarget, RecorderEvent} from '../core/library/recording';
import type {Page} from '../core/library/types';
import {accessibleRole} from './accessibility';
import {checkText, firstMatch, isSecretField, nameFor, notePassword, resolve, selectorsFor} from './library-selectors';

interface RecorderState {
  active: boolean;
  mode: 'actions' | 'checks';
  pages: Page[];
}

declare global {
  interface Window {
    pomLibraryRecorder?: boolean;
  }
}

const interactive = 'a[href],button,input,select,textarea,summary,option,[role=button],[role=link],[role=checkbox],[role=radio],[role=tab],[role=menuitem],[role=switch],[role=option],[role=combobox],[onclick],[tabindex]:not([tabindex="-1"])';
const typing = 'input:not([type=button i],[type=submit i],[type=reset i],[type=image i],[type=checkbox i],[type=radio i],[type=file i],[type=hidden i],[type=range i],[type=color i]),textarea';

const styles = `
:host { all: initial; }
.box { position: fixed; border: 3px solid #1b57b0; border-radius: 6px; pointer-events: none; display: none; box-sizing: border-box; }
.card { position: fixed; width: 360px; max-width: calc(100vw - 24px); box-sizing: border-box; background: #fff; color: #17212b; border: 1px solid #d5dce3;
  border-radius: 8px; padding: 18px 20px; box-shadow: 0 8px 28px rgba(23,33,43,.22); pointer-events: auto; font: 15px/1.45 system-ui, "Segoe UI", sans-serif; }
.card h2 { font-size: 18px; margin: 0 0 6px; }
.card p { margin: 0 0 8px; color: #536170; font-size: 14px; }
.card label { display: flex; gap: 10px; align-items: flex-start; min-height: 32px; padding: 4px 0; cursor: pointer; }
.card input { width: 18px; height: 18px; margin: 2px 0 0; accent-color: #1b57b0; }
.card .row { display: flex; gap: 12px; margin-top: 12px; }
.card button { font: inherit; min-height: 44px; padding: 0 18px; border-radius: 6px; border: 1px solid #8795a3; background: #fff; color: #17212b; cursor: pointer; }
.card button.primary { background: #1b57b0; border-color: #1b57b0; color: #fff; }
.card :focus-visible { outline: 3px solid #1b57b0; outline-offset: 2px; }
`;

function start(): void {
  let state: RecorderState = {active: false, mode: 'actions', pages: []};
  let lastPath = location.pathname + location.search;
  let labelled: {control: Element; at: number} | undefined;

  const host = document.createElement('div');
  host.setAttribute('data-pom-recorder', '');
  host.style.cssText = 'all: initial; position: fixed; inset: 0; pointer-events: none; z-index: 2147483647;';
  const shadow = host.attachShadow({mode: 'closed'});
  const style = document.createElement('style');
  style.textContent = styles;
  const box = document.createElement('div');
  box.className = 'box';
  shadow.append(style, box);
  let card: HTMLElement | undefined;

  const mount = () => {
    if (!host.isConnected) document.documentElement.append(host);
  };
  const ours = (event: Event) => event.composedPath().includes(host);
  const path = () => location.pathname + location.search;

  function send(event: RecorderEvent): void {
    void chrome.runtime.sendMessage({type: 'library-recorder', event}).catch(() => undefined);
  }

  function describe(element: Element): RecordedTarget {
    const matches: string[] = [];
    const split: string[] = [];
    for (const page of state.pages) {
      for (const known of page.elements) {
        if (firstMatch(known.selectors) !== element) continue;
        const ref = `${page.id}.${known.id}`;
        matches.push(ref);
        const firsts = new Set(known.selectors.map((selector) => resolve(selector)[0]).filter((found) => found !== undefined));
        if (firsts.size > 1) split.push(ref);
      }
    }
    return {selectors: selectorsFor(element), role: accessibleRole(element), name: nameFor(element), matches, ...(split.length ? {split} : {})};
  }

  function targetOf(event: Event): Element | undefined {
    const first = event.composedPath()[0];
    const element = first instanceof Element ? first : first instanceof Node ? first.parentElement : null;
    return element ?? undefined;
  }

  function highlight(element: Element | undefined): void {
    if (!element) {
      box.style.display = 'none';
      return;
    }
    const rect = element.getBoundingClientRect();
    Object.assign(box.style, {display: 'block', left: `${rect.left - 4}px`, top: `${rect.top - 4}px`, width: `${rect.width + 8}px`, height: `${rect.height + 8}px`});
  }

  function closeCard(): void {
    card?.remove();
    card = undefined;
    highlight(undefined);
  }

  function showCard(element: Element): void {
    closeCard();
    highlight(element);
    const text = checkText(element);
    card = document.createElement('section');
    card.className = 'card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-label', 'Add a check');
    const title = document.createElement('h2');
    title.textContent = text ? `Check \u201c${text.length > 40 ? `${text.slice(0, 40)}\u2026` : text}\u201d` : 'Check this element';
    const question = document.createElement('p');
    question.textContent = 'What should be true?';
    card.append(title, question);
    const options: {value: 'text_visible' | 'element_visible'; label: string}[] = [
      ...(text ? [{value: 'text_visible' as const, label: `It shows the text \u201c${text}\u201d`}] : []),
      {value: 'element_visible', label: 'It is visible, whatever it says'},
    ];
    const radios = options.map((option, index) => {
      const label = document.createElement('label');
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'check';
      input.value = option.value;
      input.checked = index === 0;
      label.append(input, document.createTextNode(option.label));
      card!.append(label);
      return input;
    });
    const row = document.createElement('div');
    row.className = 'row';
    const add = document.createElement('button');
    add.className = 'primary';
    add.textContent = 'Add check';
    const cancel = document.createElement('button');
    cancel.textContent = 'Cancel';
    row.append(add, cancel);
    card.append(row);
    add.addEventListener('click', () => {
      const check = radios.find((radio) => radio.checked)?.value === 'text_visible' ? 'text_visible' : 'element_visible';
      send({kind: 'check', path: path(), target: describe(element), check, ...(check === 'text_visible' ? {text} : {})});
      closeCard();
    });
    cancel.addEventListener('click', closeCard);
    card.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') closeCard();
    });
    shadow.append(card);
    const rect = element.getBoundingClientRect();
    const height = card.offsetHeight;
    const top = rect.bottom + 12 + height < innerHeight ? rect.bottom + 12 : Math.max(12, rect.top - 12 - height);
    card.style.top = `${top}px`;
    card.style.left = `${Math.max(12, Math.min(rect.left, innerWidth - card.offsetWidth - 12))}px`;
    radios[0]?.focus();
  }

  function apply(next: Partial<RecorderState>): void {
    state = {...state, ...next};
    if (state.active) mount();
    if (!state.active || state.mode !== 'checks') closeCard();
  }

  // Checks: point at anything and click it. The page does not react to that click.
  const swallow = (event: Event) => {
    if (!state.active || state.mode !== 'checks' || ours(event) || !event.isTrusted) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };
  for (const type of ['pointerdown', 'mousedown', 'pointerup', 'mouseup', 'submit']) addEventListener(type, swallow, true);

  addEventListener('pointermove', (event) => {
    if (!state.active || state.mode !== 'checks' || card || ours(event)) return;
    highlight(targetOf(event));
  }, true);

  addEventListener('click', (event) => {
    if (!state.active || !event.isTrusted || ours(event)) return;
    const raw = targetOf(event);
    if (!raw) return;
    if (state.mode === 'checks') {
      event.preventDefault();
      event.stopImmediatePropagation();
      showCard(raw);
      return;
    }
    let target = raw.closest(interactive) ?? raw;
    // A click on a label clicks its control too. Record the control once.
    if (target instanceof HTMLLabelElement && target.control) {
      target = target.control;
      labelled = {control: target, at: Date.now()};
    } else if (labelled && labelled.control === target && Date.now() - labelled.at < 500) {
      return;
    }
    if (target.matches(`${typing},select,[contenteditable]:not([contenteditable=false])`)) return;
    send({kind: 'click', path: path(), target: describe(target)});
  }, true);

  // A field typed into as a password stays secret if a "show password" button later makes it plain text.
  for (const type of ['focusin', 'input'] as const) {
    addEventListener(type, (event) => {
      if (event.target instanceof Element) notePassword(event.target);
    }, true);
  }
  for (const field of document.querySelectorAll('input[type=password]')) notePassword(field);

  addEventListener('change', (event) => {
    if (!state.active || state.mode !== 'actions' || !event.isTrusted || ours(event)) return;
    const target = targetOf(event);
    if (!target) return;
    if (target instanceof HTMLSelectElement) {
      send({kind: 'unsupported', path: path(), what: 'Choosing from a list'});
      return;
    }
    if (target instanceof HTMLInputElement && target.type === 'file') {
      send({kind: 'unsupported', path: path(), what: 'Uploading a file'});
      return;
    }
    if (!target.matches(typing)) return;
    const field = target as HTMLInputElement | HTMLTextAreaElement;
    // A password never leaves the page. The panel asks which variable or generated value it stands for.
    if (isSecretField(field)) send({kind: 'fill', path: path(), target: describe(field), secret: true});
    else send({kind: 'fill', path: path(), target: describe(field), value: field.value});
  }, true);

  // Pages that change their address without loading a new document.
  setInterval(() => {
    if (!state.active || path() === lastPath) return;
    lastPath = path();
    send({kind: 'page', path: lastPath});
  }, 600);

  chrome.runtime.onMessage.addListener((message: unknown) => {
    if (message && typeof message === 'object' && (message as {type?: unknown}).type === 'library-recorder-state') {
      const {active, mode, pages} = message as Partial<RecorderState>;
      apply({...(active === undefined ? {} : {active}), ...(mode ? {mode} : {}), ...(pages ? {pages} : {})});
    }
  });

  void chrome.runtime.sendMessage({type: 'library-recorder-hello', path: path()}).then((reply: unknown) => {
    if (reply && typeof reply === 'object') apply(reply);
  }, () => undefined);
}

if (!window.pomLibraryRecorder) {
  window.pomLibraryRecorder = true;
  start();
}
