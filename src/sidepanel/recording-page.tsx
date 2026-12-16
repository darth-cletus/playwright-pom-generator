import {useRef, useState} from 'react';
import {boundRecordingPage, liveCaptureChoices, recordingPageBoundaries, resolvePageAssociation} from '../core/capture-discovery';
import {locatorKey, selectedCandidate} from '../core/locator';
import type {PageModel} from '../core/model';
import {newArtifactId, type Project} from '../core/project';
import type {CapturePage, CaptureScanTarget, DraftCapture} from '../core/test-capture';
import {projectCapturePages, type TestAuthoringDraft} from '../core/test-draft';
import {workflowLimit} from '../core/workflow';
import type {useCaptureCheckpoint} from './capture-checkpoint';
import type {useWorkflow} from './workflow';

type Recorder = ReturnType<typeof useWorkflow>;
type RecordingDocument = NonNullable<Recorder['recordingDocument']>;
export type RecordingPageScan = (document: RecordingDocument) => Promise<PageModel>;

export function RecordingPage({recorder, capture, project, draft, scan}: {
  recorder: Recorder; capture: ReturnType<typeof useCaptureCheckpoint>; project: Project;
  draft?: TestAuthoringDraft; scan: RecordingPageScan;
}) {
  const document = recorder.recordingDocument!;
  const {steps} = recorder.workflow;
  const from = recordingPageBoundaries(steps).at(-1)!;
  const pages = capture.progress?.pages ?? draft?.capture?.pages ?? [];
  const liveCapture: DraftCapture = {id: recorder.testCapture!.id, status: 'open', insertion: {kind: 'append'}, steps, choices: [], pages};
  const selected = boundRecordingPage(liveCapture, steps.length);
  const [choice, setChoice] = useState('');
  const [name, setName] = useState('');
  const [scanning, setScanning] = useState(false);
  const [error, setError] = useState('');
  const [scanResult, setScanResult] = useState<{context: string; targets: CaptureScanTarget[]; selected: string[]}>();
  const context = JSON.stringify([document, from, selected?.page]);
  const currentContext = useRef(context);
  currentContext.current = context;
  const currentScan = scanResult?.context === context ? scanResult : undefined;
  const projected = draft && projectCapturePages(project, draft, liveCapture);
  const available = projected?.ok ? projected.value.project : project;
  const selectedPage = available.pages.find(page => page.id === selected?.page);
  const candidates = resolvePageAssociation(available.pages, document.route, steps.at(-1)?.identity?.state);
  const suggested = candidates?.length === 1 ? candidates[0] : undefined;
  const pending = recorder.advancing || !!capture.progress?.error || !draft;
  const liveChoices = liveCaptureChoices(available, liveCapture);
  const unresolved = steps.filter(step => step.action !== 'navigation').length - liveChoices.length;

  function select(page: string, title?: string) {
    if (selected?.page === page) return;
    const start = selected ? steps.length : from;
    const binding: CapturePage = {from: start, page, route: document.route, ...(title && {name: title})};
    capture.setPages(items => [...items.filter(item => item.from !== start), binding].sort((a, b) => a.from - b.from));
    setName('');
    setChoice('');
    setError('');
  }

  async function scanPage() {
    if (!selectedPage || scanning) return;
    setScanning(true);
    setError('');
    setScanResult(undefined);
    try {
      const model = await scan(document);
      if (context !== currentContext.current) return;
      const seen = new Set(selectedPage.model.elements.flatMap(element => element.candidates.map(item => locatorKey(item.locator))));
      const targets = model.elements.flatMap(element => {
        const candidate = selectedCandidate(element);
        if (element.stale || candidate?.validation.status !== 'unique-target' || element.action === 'press' || element.action === 'read') return [];
        const key = locatorKey(candidate.locator);
        if (seen.has(key)) return [];
        seen.add(key);
        const structural = element.candidates.find(item => item.basis === 'Structural fallback' && item.locator.strategy === 'css' &&
          item.validation.status === 'unique-target')?.locator;
        return [{id: newArtifactId(), name: element.name.slice(0, 100),
          step: {action: element.action, tag: element.tag, locator: candidate.locator}, structural}];
      }).slice(0, workflowLimit - (selected?.elements?.length ?? 0));
      setScanResult({context, targets, selected: []});
    } catch (cause) {
      if (context === currentContext.current) setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setScanning(false);
    }
  }

  return <section className="shell-card" aria-label="Recording page">
    <h3>Recording page</h3>
    <p>{selectedPage?.name ?? 'Choose a page for this part of the recording'} · {new URL(document.route).pathname}</p>
    {steps.some(step => step.action !== 'navigation') &&
      <p role="status">{liveChoices.length} targets matched or staged · {unresolved} need review</p>}
    <fieldset disabled={pending} className="shell-form">
      <label>Saved page for recording <select value={choice || ''} onChange={event => setChoice(event.target.value)}>
        <option value="">Choose a page</option>
        {available.pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
      </select></label>
      <button disabled={!choice || choice === selectedPage?.id} onClick={() => select(choice)}>Use saved page</button>
      {suggested && suggested.id !== selected?.page && <button onClick={() => select(suggested.id)}>Use suggested page: {suggested.name}</button>}
      <form className="shell-form" onSubmit={event => {event.preventDefault(); if (name.trim()) select(newArtifactId(), name.trim());}}>
        <label>New recording page name <input required value={name} maxLength={100} onChange={event => setName(event.target.value)}/></label>
        <button type="submit" disabled={!name.trim()}>Create recording page</button>
      </form>
      {selectedPage && <button disabled={scanning} onClick={() => void scanPage()}>{scanning ? 'Scanning…' : 'Scan this recording page'}</button>}
      {currentScan && (currentScan.targets.length ? <>
        {currentScan.targets.map(target => <label key={target.id}>
          <input type="checkbox" checked={currentScan.selected.includes(target.id)} onChange={event => setScanResult({...currentScan,
            selected: event.target.checked ? [...currentScan.selected, target.id] : currentScan.selected.filter(id => id !== target.id)})}/>
          {target.name}
        </label>)}
        <button disabled={!currentScan.selected.length} onClick={() => {
          const elements = currentScan.targets.filter(target => currentScan.selected.includes(target.id));
          capture.setPages(items => items.map(item => item.from === selected?.from && item.page === selected?.page
            ? {...item, elements: [...(item.elements ?? []), ...elements]} : item));
          setScanResult(undefined);
        }}>Stage selected scan elements</button>
      </> : <p>No new unique targets found in this scan.</p>)}
    </fieldset>
    {error && <p role="alert">{error}</p>}
  </section>;
}
