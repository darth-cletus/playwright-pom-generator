// Finding elements on the active page: scan, pick with the inspector, live discovery and embedded frames.
// A found element joins a shared page in the test library with the same selectors the recorder would
// store (RECORDER.md order), computed in the page. Scanning exports nothing by itself.
import {useEffect, useId, useRef, useState} from 'react';
import {contextLabel} from '../core/context';
import {readSettings} from '../core/inspector';
import {
  elementName, idFromName, pageName, recognizePage, selectorText, type Page, type Project, type Selector,
} from '../core/library';
import {defaultSettings, type LocatorSettings} from '../core/locator';
import type {ElementModel, PageModel} from '../core/model';
import type {OpenProject} from '../application/library';
import {libraryApplication} from '../infrastructure/library';
import {InspectorControls} from './inspector';
import {Settings} from './locator-controls';
import {messageOf} from './messages';
import {settingsKey, storeSettings} from './page-edits';
import {usePageAccess} from './page-access';
import {sendToTab} from './send-to-tab';

export function Scanner({open}: {open: OpenProject | null}) {
  const [model, setModel] = useState<PageModel | null>(null);
  const [settings, setSettings] = useState<LocatorSettings | null>(null);
  const {tab, busy, error, setError, siteAccess, grantSiteAccess, openPage, pick, inspector, live, frames} =
    usePageAccess(model, setModel, settings);
  const {embedded, embeddedMessage, contextFilter, setContextFilter, embeddedInspection, allowEmbedded} = frames;
  const selectedRow = useRef<HTMLElement>(null);
  useEffect(() => {
    selectedRow.current?.scrollIntoView({block: 'nearest'});
  }, [pick]);

  useEffect(() => {
    chrome.storage.local.get(settingsKey).then(stored => {
      const data: unknown = stored[settingsKey];
      const loaded = data ? readSettings(data) : defaultSettings;
      if (!loaded) throw Error('Invalid saved settings.');
      setSettings(loaded);
    }).catch(() => {
      setSettings(defaultSettings);
      setError('Saved locator settings could not be loaded.');
    });
  }, [setError]);

  async function saveSettings(next: LocatorSettings) {
    await storeSettings(next, setError);
    live.stop();
    setSettings(next);
  }

  const contextOptions = [...new Map((model?.elements ?? []).flatMap(row => row.context
    ? [[contextLabel(row.context), row.context] as const] : [])).entries()];
  const filteredContext = contextOptions.find(([label]) => label === contextFilter)?.[1];

  function update(id: string, patch: Partial<ElementModel>) {
    setModel(current => current && {
      ...current,
      elements: current.elements.map(element => element.id === id ? {...element, ...patch} : element),
    });
  }

  async function highlight(element: ElementModel) {
    if (tab === null) return;
    try {
      const frame = embedded.find(item => item.rows.some(row => row.id === element.id));
      if (element.context?.external && !frame) throw Error('Scan the embedded frame again before highlighting.');
      const result = await sendToTab(tab, {type: 'POM_HIGHLIGHT', id: element.referenceId ?? element.id},
        frame ? {documentId: frame.documentId} : {frameId: 0});
      if (!result.ok) {
        update(element.id, {stale: true});
        throw Error('Element no longer available. Inspect the replacement to add it.');
      }
    } catch (cause) {
      setError(messageOf(cause));
    }
  }

  function remove(id?: string) {
    setModel(current => current && ({...current, elements: id ? current.elements.filter(element => element.id !== id) : []}));
  }

  return <section aria-label="Find elements" className="box">
    <h2>Find elements on this page</h2>
    <p className="muted">Scan the page or pick elements, then add them to a shared page in the library.</p>
    {siteAccess && <button onClick={() => void grantSiteAccess(siteAccess)}>Allow access to this site</button>}
    {error && <p className="error" role="alert">{error}</p>}
    <div className="actions">
      <button disabled={!settings || busy || inspector.state === 'active' || inspector.state === 'starting'}
        onClick={() => void openPage('scan')}>Scan active page</button>
    </div>
    <InspectorControls inspector={inspector} ready={!!settings && !busy} start={() => void openPage('inspect')}/>
    {settings && <Settings settings={settings} onSave={saveSettings}/>}
    <section aria-label="Live discovery">
        {live.phase === 'off' || live.phase === 'disconnected'
          ? <button disabled={!settings || busy} onClick={() => void openPage('live')}>Enable live discovery</button>
          : <div className="actions">
            <button onClick={() => live.send(live.phase === 'paused' ? 'resume' : 'pause')}>
              {live.phase === 'paused' ? 'Resume live discovery' : 'Pause live discovery'}
            </button>
            <button disabled={live.phase !== 'live'} onClick={() => live.send('sync')}>Full rescan</button>
            <button disabled={live.phase !== 'live'} onClick={() => live.send('refresh')}>Refresh found elements</button>
            <button onClick={() => live.stop()}>Disable live discovery</button>
          </div>}
        {live.phase !== 'off' && <p role="status">
          Live discovery {live.phase}{live.update && ` \u00b7 ${live.update.context.route} \u00b7 ${live.update.ready}`}
        </p>}
        {live.update && <details>
          <summary>Live discovery details</summary>
          <p>{live.update.metrics.records} mutation records across {live.update.metrics.roots} roots.
            {' '}{live.update.metrics.durationMs} ms. {live.update.metrics.fullScans} full scans.</p>
        </details>}
    </section>
    {pick && model?.elements.some(element => element.id === pick.id) &&
      <small role="status">{pick.duplicate ? 'Element already in the list.' : 'Element added to the list.'}</small>}
    {model && <>
      <small>{model.url}</small>
      {!!model.contexts?.length && <details>
        <summary>Browsing contexts ({model.contexts.length})</summary>
        <label>Filter by browsing context
          <select value={contextFilter} onChange={event => setContextFilter(event.target.value)}>
            <option value="">All contexts</option>
            <option value="top">Top document</option>
            {contextOptions.map(([label]) => <option key={label} value={label}>{label}</option>)}
          </select>
        </label>
        <button disabled={busy || !contextFilter || Boolean(filteredContext?.external) ||
          (contextFilter !== 'top' && !filteredContext)} onClick={() => void openPage('scan', undefined, filteredContext?.path ?? [])}>
          Scan selected context
        </button>
        <small>Elements inside frames and shadow roots can be found, but the library cannot describe them yet.</small>
        <ul>{model.contexts.map((context, index) => <li key={`${contextLabel(context)}:${index}`}>{contextLabel(context)}{' \u00b7 '}{
          embedded.some(frame => contextLabel(frame.context) === contextLabel(context)) ? 'accessible' : context.state}</li>)}</ul>
        {[...new Set(model.contexts.flatMap(context => context.origin ? [context.origin] : []))].map(origin =>
          <button key={origin} disabled={busy} onClick={() => void allowEmbedded(origin)}>Scan embedded frames from {origin}</button>)}
        {embedded.map(frame => <button key={frame.documentId} disabled={!settings || busy} onClick={() => {
          if (tab === null || !settings) return;
          embeddedInspection.current = frame;
          inspector.start(tab, undefined, settings, frame.documentId);
        }}>Inspect {contextLabel(frame.context)}</button>)}
        {embeddedMessage && <p role="status">{embeddedMessage}</p>}
      </details>}
      <div className="actions">
        <p className="muted" style={{flex: 1}}>{model.elements.length} found</p>
        <button onClick={() => remove()}>Clear the list</button>
      </div>
      {model.elements.map(element => {
        if (contextFilter && (element.context ? contextLabel(element.context) : 'top') !== contextFilter) return null;
        return <article key={element.id} ref={pick?.id === element.id ? selectedRow : undefined} aria-label={element.label}>
          <strong>{element.label}</strong>
          {element.context && <small>{contextLabel(element.context)}</small>}
          {element.stale && <small className="error">{element.availability === 'unavailable'
            ? 'Unavailable in the current application state.'
            : 'Detached element. Pick its replacement to add it.'}</small>}
          <div className="actions">
            <button disabled={element.stale} onClick={() => void highlight(element)}>Highlight</button>
            {inspector.state === 'active' && <button disabled={element.stale || Boolean(element.context?.external) !== Boolean(embeddedInspection.current)}
              onClick={() => inspector.send({type: 'inspect', id: element.referenceId ?? element.id})}>Inspect</button>}
            <button onClick={() => remove(element.id)}>Remove</button>
          </div>
          {open && tab !== null && <AddToLibrary open={open} element={element} tab={tab} url={model.url}/>}
        </article>;
      })}
    </>}
  </section>;
}

const newPage = '';

/**
 * Add a found element to a shared page. The page is chosen by its address, like the recorder does (R3),
 * and an element already on that page is offered instead of a copy (C1).
 */
function AddToLibrary({open, element, tab, url}: {open: OpenProject; element: ElementModel; tab: number; url: string}) {
  const id = useId();
  const project: Project = open.project;
  const path = pathOf(url);
  const [selectors, setSelectors] = useState<Selector[] | null>(null);
  const [message, setMessage] = useState('');
  const [pageId, setPageId] = useState('');
  const [newPageName, setNewPageName] = useState('');
  const [many, setMany] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);

  if (element.context) return <small>Inside {contextLabel(element.context)}: the library cannot describe this element yet.</small>;

  async function begin() {
    setMessage('');
    try {
      const found = await sendToTab(tab, {type: 'POM_LIBRARY_SELECTORS', id: element.referenceId ?? element.id}, {frameId: 0});
      if (!found.length) {
        setMessage('No selector finds only this element. Pick a more specific element.');
        return;
      }
      const recognized = recognizePage(project.pages, path);
      const role = found[0]?.by === 'role' ? found[0].role : null;
      setSelectors(found);
      setPageId(recognized?.id ?? newPage);
      setNewPageName(pageName(path));
      setName(elementName({name: element.label, role}));
    } catch (cause) {
      setMessage(messageOf(cause));
    }
  }

  if (!selectors) return <div>
    <button onClick={() => void begin()}>Add to library</button>
    {message && <small className="error" role="alert">{message}</small>}
  </div>;

  const page: Page | undefined = project.pages.find(item => item.id === pageId);
  const first = selectors[0];
  const existing = page?.elements.find(item => first && item.selectors.some(known => JSON.stringify(known) === JSON.stringify(first)));
  const trimmed = name.trim();

  async function add() {
    if (!trimmed || saving) return;
    setSaving(true);
    const result = page
      ? await libraryApplication.edit(open.key, {type: 'edit-page', id: page.id, change: current => ({
        ...current, elements: [...current.elements, {id: idFromName(trimmed, current.elements.map(item => item.id)), name: trimmed, selectors: selectors ?? []}],
      })})
      : await libraryApplication.edit(open.key, {type: 'add-page', page: {
        id: idFromName(newPageName.trim() || pageName(path), project.pages.map(item => item.id)), name: newPageName.trim() || pageName(path),
        path: many ? null : path, version: 1,
        elements: [{id: idFromName(trimmed), name: trimmed, selectors: selectors ?? []}],
      }});
    setSaving(false);
    if (result.ok) {
      setSelectors(null);
      setMessage('');
      setName('');
    } else setMessage(result.error.message);
  }

  return <div className="box" role="group" aria-label={`Add ${element.label} to the library`}>
    <div>
      <label htmlFor={`${id}-page`}>Page</label>
      <select id={`${id}-page`} value={pageId} onChange={event => setPageId(event.target.value)}>
        {project.pages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        <option value={newPage}>New page</option>
      </select>
    </div>
    {!page && <>
      <div>
        <label htmlFor={`${id}-new-page`}>Name for the new page</label>
        <input id={`${id}-new-page`} type="text" value={newPageName} onChange={event => setNewPageName(event.target.value)}/>
      </div>
      <label><input type="checkbox" checked={many} onChange={event => setMany(event.target.checked)}/> This page has many addresses, such as one per product</label>
    </>}
    {existing
      ? <p className="muted">Already on {page?.name} as {existing.name}. Tests can use it from there.</p>
      : <>
        <div>
          <label htmlFor={`${id}-name`}>Element name</label>
          <input id={`${id}-name`} type="text" value={name} onChange={event => setName(event.target.value)}/>
        </div>
        <small>Found by {selectors.map(selectorText).join(', then ')}</small>
      </>}
    {message && <small className="error" role="alert">{message}</small>}
    <div className="actions">
      {!existing && <button className="primary" disabled={!trimmed || saving} onClick={() => void add()}>Add element</button>}
      <button onClick={() => setSelectors(null)}>Cancel</button>
    </div>
  </div>;
}

function pathOf(url: string): string {
  try {
    return new URL(url).pathname || '/';
  } catch {
    return '/';
  }
}
