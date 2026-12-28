import {useState} from 'react';
import {locatorIsValid, locatorKey, selectedCandidate, type Locator} from '../core/locator';
import type {Action, ElementModel} from '../core/model';
import {newArtifactId} from '../core/project';

export type ObserveLocators = (locators: Locator[], highlight?: boolean) => Promise<(number | null)[]>;
const actions: Action[] = ['click', 'dblclick', 'fill', 'clear', 'press', 'check', 'uncheck', 'select', 'upload', 'read', 'assert'];

export function ElementMaintenance({element, save, observe, documentKey}: {
  element?: ElementModel; save: (element: ElementModel) => Promise<boolean>; observe: ObserveLocators; documentKey?: string;
}) {
  const [name, setName] = useState(element?.name ?? '');
  const [label, setLabel] = useState(element?.label ?? '');
  const [action, setAction] = useState<Action>(element?.action ?? 'click');
  const [text, setText] = useState(JSON.stringify(selectedCandidate(element ?? {choice: null, candidates: []})?.locator ??
    {strategy: 'css', selector: ''}, null, 2));
  const [result, setResult] = useState<{text: string; documentKey?: string; count?: number; feedback: string}>();
  const [busy, setBusy] = useState(false);
  const current = result?.text === text && result.documentKey === documentKey ? result : undefined;
  let locator: Locator | undefined;
  if (text.length <= 8_192) {
    try {
      const parsed = JSON.parse(text) as Locator;
      if (locatorIsValid(parsed)) locator = parsed;
    } catch { /* The editor displays invalid structure below. */ }
  }
  const candidate = locator && element?.candidates.find(item => item.id === locatorKey(locator));
  async function check(highlight: boolean) {
    if (!locator) return;
    setBusy(true);
    try {
      const [count] = await observe([locator], highlight);
      setResult({text, documentKey, count: count ?? undefined,
        feedback: count === null ? 'Live locator evaluation unavailable.' : count === 1 ? '1 live match' : count + ' live matches'});
    } catch (error) {
      setResult({text, documentKey, feedback: error instanceof Error ? error.message : 'Live locator evaluation unavailable.'});
    } finally {
      setBusy(false);
    }
  }

  async function submit() {
    if (!locator || !name.trim()) return;
    const id = locatorKey(locator);
    const checked = current?.count;
    const primary = candidate && checked === undefined ? candidate : {
      id, locator, score: 50, basis: 'Manually selected locator', explanations: [], warnings: [],
      validation: {method: checked === undefined ? 'none' as const : 'dom-css' as const,
        status: checked === undefined ? 'unvalidated' as const : checked === 1 ? 'unique-target' as const :
          checked === 0 ? 'no-match' as const : 'ambiguous' as const, count: checked},
    };
    setBusy(true);
    try {
      await save({...element, id: element?.id ?? newArtifactId(), name, label: label || name,
        tag: element?.tag ?? 'element', action, selected: true, choice: id,
        candidates: [primary, ...(element?.candidates ?? []).filter(item => item.id !== id)]});
    } finally {
      setBusy(false);
    }
  }
  return <fieldset disabled={busy}>
    <legend>{element ? 'Element definition' : 'New element definition'}</legend>
    <label>Element name <input value={name} maxLength={100} onChange={event => setName(event.target.value)}/></label>
    <label>Element label <input value={label} maxLength={200} onChange={event => setLabel(event.target.value)}/></label>
    <label>Default element action <select value={action} onChange={event => setAction(event.target.value as Action)}>
      {actions.map(action => <option key={action}>{action}</option>)}
    </select></label>
    {!!element?.candidates.length && <label>Locator candidates <select value={candidate?.id ?? ''} onChange={event => {
      const selected = element.candidates.find(item => item.id === event.target.value);
      if (selected) setText(JSON.stringify(selected.locator, null, 2));
    }}>
      <option value="">Edited locator</option>
      {element.candidates.map(item => <option key={item.id} value={item.id}>
        {item.locator.strategy} · {item.validation.status} · score {item.score}
      </option>)}
    </select></label>}
    <label>Primary locator JSON <textarea value={text} maxLength={8192} onChange={event => setText(event.target.value)}/></label>
    <small>{locator ? 'Supported locator structure' : 'Enter a valid structured locator.'}</small>
    <div className="shell-actions">
      <button disabled={!locator || !documentKey} onClick={() => void check(false)}>Check live matches</button>
      <button disabled={!locator || !documentKey} onClick={() => void check(true)}>Highlight live matches</button>
      <button disabled={!locator || !name.trim()} onClick={() => void submit()}>Save element definition</button>
    </div>
    <p role="status">{current?.feedback ?? 'Locator has no live check in this editor.'}</p>
  </fieldset>;
}
