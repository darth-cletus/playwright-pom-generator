import {sendToTab} from './send-to-tab';
import {RecorderGate} from '../recorder/panel';
import {readSettings} from '../core/inspector';
import {required} from '../core/required';
import {renamePage, selectElements, storeSettings, settingsKey} from './page-edits';
import {messageOf} from './messages';
import {Projects, ProjectSlot} from './projects';
import {useEffect, useMemo, useRef, useState} from 'react';
import {createRoot} from 'react-dom/client';
import {defaultSettings, selectedCandidate, type Locator, type LocatorSettings} from '../core/locator';
import type {ElementModel, PageModel} from '../core/model';
import {LocatorControls, Settings} from './locator-controls';
import {InspectorControls} from './inspector';
import {RuntimeControls} from './runtime';
import {ComponentsPanel} from './components';
import {contextLabel} from '../core/context';
import {Review} from './review';
import {GenerationControls, useGeneration} from './generation';
import {resolveGeneration} from '../core/generation-profile';
import {WorkflowControls, useWorkflow} from './workflow';
import {associateWorkflow, recordingRoute} from '../core/workflow';
import {PytestControls} from './pytest';
import {useCaptureCheckpoint} from './capture-checkpoint';
import {usePageAccess} from './page-access';
import {PreviewPanel} from './preview-panel';
import {download, save} from './downloads';

function App() {
  const [model, setModel] = useState<PageModel | null>(null);
  const [settings, setSettings] = useState<LocatorSettings | null>(null);
  const generation = useGeneration();
  const recorder = useWorkflow();
  const captureCheckpoint = useCaptureCheckpoint(recorder, recorder.testCapture);
  const recordingReview = useRef<HTMLDetailsElement>(null);
  const {tab, busy, error, setError, siteAccess, grantSiteAccess, openPage, pick, runtime, inspector, live, frames} =
    usePageAccess(model, setModel, settings, recorder);
  const {embedded, embeddedMessage, contextFilter, setContextFilter, embeddedInspection, allowEmbedded} = frames;
  const [autoValidate, setAutoValidate] = useState(false);
  const latestValidation = useRef({model, validate: runtime.validate, busy: runtime.busy});
  latestValidation.current = {model, validate: runtime.validate, busy: runtime.busy};
  const lastAutomatic = useRef(0);
  useEffect(() => {
    const update = live.update;
    if (!autoValidate || !runtime.status?.connected || live.phase !== 'live' || !update || update.full) return;
    const changed = new Set(update.upserts.map(row => row.referenceId));
    if (!changed.size) return;
    const timer = window.setTimeout(() => {
      const current = latestValidation.current;
      if (current.busy || current.model?.documentKey !== update.context.documentKey) return;
      const jobs = current.model.elements.flatMap(element => {
        if (element.stale || element.context?.external || !element.selected || !changed.has(element.referenceId)) return [];
        const candidate = selectedCandidate(element);
        return candidate ? [{element, candidates: [candidate]}] : [];
      }).slice(0, 5);
      if (!jobs.length) return;
      lastAutomatic.current = Date.now();
      void current.validate(jobs, 'none');
    }, Math.max(450, lastAutomatic.current + 2000 - Date.now()));
    return () => clearTimeout(timer);
  }, [autoValidate, live.phase, live.update, runtime.status?.connected]);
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
    runtime.invalidate();
    live.stop();
    setSettings(next);
  }

  const {frameworkOptions, optionsError} = useMemo(() => {
    try {
      return {frameworkOptions: resolveGeneration(generation.profile.options, model?.generation ?? {}), optionsError: ''};
    } catch (cause) {
      return {frameworkOptions: undefined, optionsError: messageOf(cause)};
    }
  }, [generation.profile, model?.generation]);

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

  async function observeLocators(locators: Locator[], highlight = false): Promise<(number | null)[]> {
    if (tab === null || !model?.documentKey) throw Error('Scan the target page first.');
    const [active] = await chrome.tabs.query({active: true, currentWindow: true});
    if (active?.id !== tab) throw Error('Switch to the scanned tab before checking locators.');
    return sendToTab(tab,
      {type: 'POM_IMPORTED_CHECK', documentKey: model.documentKey, locators, highlight}, {frameId: 0});
  }

  function reorder(id: string, offset: number) {
    setModel(current => {
      if (!current) return current;
      const elements = [...current.elements];
      const index = elements.findIndex(element => element.id === id);
      const destination = index + offset;
      if (index < 0 || destination < 0 || destination >= elements.length) return current;
      [elements[destination], elements[index]] = [required(elements[index]), required(elements[destination])];
      return {...current, elements};
    });
  }

  function remove(id?: string) {
    setModel(current => current && ({...current, elements: id ? current.elements.filter(element => element.id !== id) : []}));
  }

  const documentKey = model?.documentKey;
  return <Projects scan={model} observeLocators={observeLocators} workflow={recorder.workflow} download={download} recorder={recorder}
    recordingReady={!!settings && !busy} startRecording={project => void openPage('record', undefined, undefined, project)}
    startTestRecording={request => {void openPage('record', undefined, undefined, request.project, request);}}
    continueCapture={() => void openPage('append-record')}
    captureCheckpoint={captureCheckpoint}
    scanRecordingPage={async ({tab, document, route}) => {
      if (!document || !settings) throw Error('The recording document is unavailable.');
      const before = await chrome.tabs.get(tab);
      if (recordingRoute(before.url) !== route) throw Error('The recording page changed.');
      const model = await sendToTab(tab, {type: 'POM_SCAN', settings}, {documentId: document});
      const after = await chrome.tabs.get(tab);
      if (before.url !== after.url || recordingRoute(model.url) !== route) throw Error('The recording page changed during the scan.');
      return model;
    }}
    openReview={() => {
      if (!recordingReview.current) return;
      recordingReview.current.open = true;
      recordingReview.current.querySelector('summary')?.focus();
    }}>
    <ProjectSlot name="feedback">
      {siteAccess && <button onClick={() => void grantSiteAccess(siteAccess)}>Allow access to this site</button>}
      {error && <p className="error">{error}</p>}
    </ProjectSlot>
    <ProjectSlot name="tests">
      {!recorder.testCapture && <PytestControls workflow={recorder.workflow} profile={generation.profile} download={download}/>}
      {!recorder.testCapture && <WorkflowControls detailsRef={recordingReview} recorder={recorder} profile={generation.profile} ready={!!settings && !busy}
        open={append => void openPage(append ? 'append-record' : 'record')} save={save}
        validate={runtime.status?.connected && !runtime.busy && model?.documentKey ? runtime.validateImported : undefined}
        observationEpoch={runtime.observationEpoch}
        associate={model && documentKey && tab !== null ? async workflow => {
          const [active] = await chrome.tabs.query({active: true, currentWindow: true});
          if (active?.id !== tab) throw Error('Switch to the scanned tab before associating targets.');
          const result = await sendToTab(tab, {
            type: 'POM_WORKFLOW_MATCH', documentKey, steps: workflow.steps,
          }, {frameId: 0});
          if (!result) throw Error('The scanned document changed. Scan it again.');
          if (latestValidation.current.model !== model) throw Error('The page model changed. Review the workflow again.');
          const next = associateWorkflow(workflow, model, result, generation.profile.options.methods);
          setModel(current => current === model ? next : current);
        } : undefined}/>}
    </ProjectSlot>
    <ProjectSlot name="pages">
      <h3>Inspect the active page</h3>
      <RuntimeControls runtime={runtime} extensionId={chrome.runtime.id}/>
      <GenerationControls generation={generation} download={save} model={model}/>
      {settings && <Settings settings={settings} onSave={saveSettings}/>}
      <Review model={model} setModel={setModel} operation={runtime.sourceOperation} download={save}
        onProfileSuggestion={generation.setSuggestion}
        frameworkOptions={frameworkOptions}
        runtimeCheck={runtime.status?.connected ? runtime.validateImported : undefined} observationEpoch={runtime.observationEpoch}
        observe={observeLocators}/>
      <button disabled={!settings || busy || inspector.state === 'active' || inspector.state === 'starting'}
        onClick={() => void openPage('scan')}>Scan active page</button>
      <InspectorControls inspector={inspector} ready={!!settings && !busy} start={() => void openPage('inspect')}/>
      <section aria-label="Live discovery">
        {live.phase === 'off' || live.phase === 'disconnected'
          ? <button disabled={!settings || busy} onClick={() => void openPage('live')}>Enable live discovery</button>
          : <div className="actions">
            <button onClick={() => live.send(live.phase === 'paused' ? 'resume' : 'pause')}>
              {live.phase === 'paused' ? 'Resume live discovery' : 'Pause live discovery'}
            </button>
            <button disabled={live.phase !== 'live'} onClick={() => live.send('sync')}>Full rescan</button>
            <button disabled={live.phase !== 'live'} onClick={() => live.send('refresh')}>Refresh selected elements</button>
            <button onClick={() => live.stop()}>Disable live discovery</button>
          </div>}
        {live.phase !== 'off' && <p role="status">
          Live discovery {live.phase}{live.update && ` · ${live.update.context.route} · ${live.update.ready}`}
        </p>}
        {live.phase !== 'off' && runtime.status?.connected && <label>
          <input type="checkbox" checked={autoValidate} onChange={event => setAutoValidate(event.target.checked)}/>
          Automatically validate changed selected elements
        </label>}
        {live.update && <details>
          <summary>Live discovery details</summary>
          <p>{live.update.metrics.records} mutation records across {live.update.metrics.roots} roots.
            {' '}{live.update.metrics.durationMs} ms. {live.update.metrics.fullScans} full scans.</p>
          {live.update.collections.map(collection => <p key={collection.id}>
            {model?.components?.find(definition => definition.id === collection.id)?.title ?? collection.id}
            {' · '}{collection.rendered} rendered{collection.total && ` of ${collection.total}`}
            {collection.virtual && ' · Virtualized'}{collection.reordered && ' · Reordered'}
            {collection.duplicateKeys && ' · Duplicate keys'}
          </p>)}
        </details>}
      </section>
      {pick && model?.elements.some(element => element.id === pick.id) &&
        <small role="status">{pick.duplicate ? 'Element already in collection.' : 'Element added to collection.'}</small>}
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
          <small>Open shadow roots are discoverable. Closed or otherwise unobservable roots are unavailable.</small>
          <ul>{model.contexts.map((context, index) => <li key={`${contextLabel(context)}:${index}`}>{contextLabel(context)} · {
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
        {settings && tab !== null && <ComponentsPanel model={model} settings={settings} setModel={setModel}
          liveSuggestions={live.update?.proposals}
          tab={tab}
          highlight={element => void highlight(element)}
          versionWarning={runtime.status?.connected && !runtime.status.strategies?.includes('chain')}
          validate={runtime.status?.connected && runtime.status.strategies?.includes('chain') && !runtime.busy
            ? jobs => void runtime.validate(jobs) : undefined}/>}
        <label>Python class
          <input type="text" value={model.className} onChange={event => {
            setModel(renamePage(event.currentTarget.value));
          }}/>
        </label>
        {model.application && <label>Application state label
          <input maxLength={120} value={model.application.stateLabel ?? ''} onChange={event => {
            const stateLabel = event.target.value;
            setModel(current => current && {...current, application: {...current.application!, stateLabel}});
          }}/>
        </label>}
        <div className="actions">
          {[true, false].map(selected => <button key={String(selected)} onClick={() =>
            setModel(selectElements(selected))
          }>{selected ? 'Select all' : 'Clear all'}</button>)}
          <button onClick={() => remove()}>Remove all elements</button>
        </div>
        <p>{model.elements.filter(element => element.selected).length} selected / {model.elements.length} discovered</p>
        {runtime.status?.connected && <button disabled={runtime.busy} onClick={() => void runtime.validate(
          model.elements.flatMap(element => {
            const candidate = selectedCandidate(element) ?? element.candidates[0];
            return element.selected && candidate ? [{element, candidates: [candidate]}] : [];
          }))}>Validate selected elements</button>}
        {model.elements.map((element, index) => {
          if (contextFilter && (element.context ? contextLabel(element.context) : 'top') !== contextFilter) return null;
          return <article key={element.id} ref={pick?.id === element.id ? selectedRow : undefined}>
          <label>
            <input type="checkbox" checked={element.selected} onChange={event => update(element.id, {selected: event.target.checked})}/>
            {' '}{element.label}
          </label>
          <input aria-label="Python element name" type="text" value={element.name}
            onChange={event => update(element.id, {name: event.target.value})}/>
          {element.context && <small>{contextLabel(element.context)}</small>}
          <LocatorControls element={element} onChoice={choice => update(element.id, {choice})}
            onValidate={runtime.status?.connected && !runtime.busy ?
              candidates => void runtime.validate([{element, candidates}]) : undefined}/>
          {element.stale && <small className="error">{element.availability === 'unavailable'
            ? 'Unavailable in the current application state. Review any replacement before using it.'
            : 'Detached element. Inspect its replacement to add it.'}</small>}
          <div className="actions">
            <button disabled={element.stale} onClick={() => void highlight(element)}>Highlight</button>
            {inspector.state === 'active' && <button disabled={element.stale || Boolean(element.context?.external) !== Boolean(embeddedInspection.current)}
              onClick={() => inspector.send({type: 'inspect', id: element.referenceId ?? element.id})}>Inspect</button>}
            <button disabled={index === 0} onClick={() => reorder(element.id, -1)}>Move up</button>
            <button disabled={index === model.elements.length - 1} onClick={() => reorder(element.id, 1)}>Move down</button>
            <button onClick={() => remove(element.id)}>Remove</button>
          </div>
        </article>;
        })}
      </>}
      <PreviewPanel model={model} runtime={runtime} generation={generation} frameworkOptions={frameworkOptions}
        optionsError={optionsError} setError={setError}/>
    </ProjectSlot>
  </Projects>;
}

const extension = globalThis.chrome;
const ready = extension?.storage?.local && extension.runtime && extension.tabs && extension.scripting;

createRoot(document.getElementById('root')!).render(ready ? <RecorderGate><App/></RecorderGate> : <main>
  <h1>Page Object Generator</h1>
  <p role="alert">The browser extension APIs are unavailable.</p>
  <p>Load or reload the built dist folder as an unpacked extension at chrome://extensions or edge://extensions.
    Then open the side panel from the extension’s toolbar icon.</p>
</main>);
