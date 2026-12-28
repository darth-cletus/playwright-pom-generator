import {handleAsync} from './handle-async';
import {required} from '../core/required';
import {messageOf} from './messages';
import {useEffect, useRef, useState} from 'react';
import {recordingPort, recordingRoute, readRecordedStep, readRecordingIdentity, readWorkflow, workflowLimit, workflowModel,
  type RecordingCommand, type RecordingEvent, type Workflow} from '../core/workflow';
import {generate, pythonLocator} from '../core/python';
import type {GenerationProfile} from '../core/generation-profile';
import type {RuntimeResult} from '../core/runtime';
import type {Locator} from '../core/locator';
import type {CaptureOwner} from '../core/test-capture';

type Phase = 'idle' | 'connecting' | 'recording' | 'paused' | 'stopped' | 'interrupted';
const draftKey = 'workflowDraft';
const checkpointKey = 'pom.projectRecording.v1';
const empty = (): Workflow => ({schemaVersion: 1, name: 'recorded_flow', steps: []});

export function useWorkflow() {
  const [workflow, setWorkflow] = useState<Workflow>(empty);
  const [phase, setPhase] = useState<Phase>('idle');
  const [message, setMessage] = useState('');
  const [skipped, setSkipped] = useState(0);
  const [owner, setOwner] = useState<string>();
  const [testCapture, setTestCapture] = useState<CaptureOwner>();
  const journey = useRef<{owner: string; tab: number; origin: string; running: boolean; paused: boolean; continuing: boolean; navigating: boolean; window: number;
    popupTab?: number; popupStep?: number; candidates: Set<number>; document?: string; capture?: CaptureOwner} | undefined>(undefined);
  const continuation = useRef<(tab: number, url: string) => Promise<void>>(async () => {});
  const [advancing, setAdvancing] = useState(false);
  const [popupAttached, setPopupAttached] = useState(false);
  const [recordingDocument, setRecordingDocument] = useState<{tab: number; document?: string; route: string}>();
  const releaseLease = useRef<(() => void) | undefined>(undefined);
  const popupReturn = useRef<() => Promise<void>>(async () => {});
  const active = useRef<{port: chrome.runtime.Port; session: string; tab: number; sequence: number; stopping: boolean} | undefined>(undefined);
  const scope = useRef<{tab: number; origin: string} | undefined>(undefined);
  const current = useRef(workflow);
  const undo = useRef<Workflow[]>([]);
  const redo = useRef<Workflow[]>([]);

  function lease(window: number) {
    return new Promise<void>((resolve, reject) => {
      void navigator.locks.request(`${checkpointKey}.${window}`, {ifAvailable: true}, lock => {
        if (!lock) {
          reject(Error('A project recording is open in another panel in this window.'));
          return;
        }
        return new Promise<void>(release => {
          releaseLease.current = release;
          resolve();
        });
      }).catch(reject);
    });
  }

  function unlock() {
    releaseLease.current?.();
    releaseLease.current = undefined;
  }

  async function startProject(tab: number, origin: string, document: string | undefined, project: string, window: number, capture?: CaptureOwner,
    route?: string) {
    await lease(window);
    try {start(tab, origin, document, false, project, route, window, capture);}
    catch (error) {
      if (capture && journey.current?.capture === capture) clear();
      else unlock();
      throw error;
    }
  }

  function checkpoint(value: Workflow) {
    const integrated = journey.current;
    const storage = chrome.storage.session;
    if (!integrated || integrated.capture || !storage) return;
    let safe: Workflow;
    try {safe = readWorkflow(value);} catch {return;}
    void storage.set({[`${checkpointKey}.${integrated.window}`]: {owner: integrated.owner,
      tab: integrated.tab, origin: integrated.origin, workflow: safe}}).catch(() => {
      if (journey.current === integrated) setMessage('Could not checkpoint the recording. Keep this panel open until saving.');
    });
  }

  function replace(next: Workflow, remember = false) {
    if (remember) {
      undo.current = [...undo.current.slice(-29), current.current];
      redo.current = [];
    }
    current.current = next;
    setWorkflow(next);
    checkpoint(next);
  }

  function moveHistory(back: boolean) {
    const source = back ? undo : redo;
    const destination = back ? redo : undo;
    const next = source.current.pop();
    if (!next) return;
    destination.current.push(current.current);
    replace(next);
  }

  function clear() {
    undo.current = [];
    redo.current = [];
    scope.current = undefined;
    const integrated = journey.current;
    journey.current = undefined;
    if (integrated && !integrated.capture && chrome.storage.session) {
      void chrome.storage.session.remove(`${checkpointKey}.${integrated.window}`).catch(() => {
        setMessage('Could not remove the recovery checkpoint.');
      }).finally(unlock);
    } else unlock();
    if (integrated?.capture) disconnect('idle');
    setOwner(undefined);
    setTestCapture(undefined);
    setRecordingDocument(undefined);
    setPopupAttached(false);
    setSkipped(0);
    replace(empty());
  }

  function disconnect(next: Phase) {
    const bound = active.current;
    active.current = undefined;
    bound?.port.disconnect();
    setPhase(next);
  }

  function requireScope(tab: number, origin: string) {
    if (!scope.current || scope.current.tab !== tab || scope.current.origin !== origin) {
      throw Error('Continue in the original tab and origin, or start a new recording.');
    }
  }

  function start(tab: number, origin: string, documentId?: string, append = false, project?: string, route?: string, window = -1, capture?: CaptureOwner) {
    if (!append) {
      journey.current = project ? {owner: project, tab, origin, window, running: true, paused: false, continuing: false, navigating: false, candidates: new Set(), capture} : undefined;
      setOwner(project);
      setTestCapture(capture);
      setPopupAttached(false);
    }
    const integrated = journey.current;
    if (integrated?.capture && route) setRecordingDocument({tab, document: documentId, route});
    if (append) {
      requireScope(tab, origin);
      if (integrated) integrated.running = true;
    }
    disconnect('connecting');
    if (!append) replace({...empty(), schemaVersion: integrated ? 2 : 1}, true);
    if (!append) setSkipped(0);
    scope.current = {tab, origin};
    if (append && current.current.steps.length < workflowLimit) {
      replace({...current.current, steps: [...current.current.steps, {action: 'navigation', ...(integrated && route ? {route} : {})}]});
    }
    if (integrated) integrated.document = documentId;
    const port = chrome.tabs.connect(tab, {name: recordingPort, ...(documentId ? {documentId} : {frameId: 0})});
    const session = crypto.randomUUID();
    const bound = {port, session, tab, sequence: 0, stopping: false};
    active.current = bound;
    port.onMessage.addListener((event: RecordingEvent) => {
      if (active.current !== bound || event?.version !== 1 || event.session !== session) return;
      if (event.type === 'diagnostic' && event.reason === 'target-unavailable') setSkipped(previous => previous + 1);
      if (event.type === 'state') {
        if (event.state === 'recording' || event.state === 'paused') {
          if (integrated) integrated.paused = event.state === 'paused';
          setPhase(event.state);
        } else if (event.state === 'stopped' || event.state === 'limit') {
          if (integrated && (bound.stopping || event.state === 'limit')) integrated.running = false;
          disconnect(event.state === 'limit' || bound.stopping ? 'stopped' : 'interrupted');
          setMessage(event.state === 'limit' ? 'Recording limit reached.' :
            bound.stopping ? '' : 'Recording ended. Review or continue in the original tab.');
        }
      }
      if (event.type !== 'step' || !Number.isSafeInteger(event.sequence) || event.sequence <= bound.sequence) return;
      try {
        if (event.sequence !== bound.sequence + 1) throw Error('Recording sequence gap.');
        const step = readRecordedStep(event.step);
        const observed = integrated ? recordingRoute(event.step?.route) : undefined;
        if (observed && new URL(observed).origin === integrated?.origin) {
          step.route = observed;
          if (integrated.capture) setRecordingDocument(previous => previous?.route === observed && previous.tab === tab &&
            previous.document === documentId ? previous : {tab, document: documentId, route: observed});
          const identity = integrated.capture && readRecordingIdentity(event.step?.identity);
          if (identity) step.identity = identity;
        }
        delete step.approved;
        delete step.parameter;
        bound.sequence = event.sequence;
        if (current.current.steps.length >= workflowLimit) {
          if (integrated) integrated.running = false;
          disconnect('stopped');
          setMessage('Recording limit reached.');
          return;
        }
        replace({...current.current, steps: [...current.current.steps, step]});
      } catch {
        if (integrated) integrated.running = false;
        disconnect('interrupted');
        setMessage('Recording stopped after receiving an invalid step.');
      }
    });
    port.onDisconnect.addListener(() => {
      void chrome.runtime.lastError;
      if (active.current === bound) {
        disconnect('interrupted');
        if (integrated && !integrated.navigating) setMessage('The document disconnected. Review or continue on the original site.');
      }
    });
    setMessage('');
    send('start');
  }

  continuation.current = async (tab, url) => {
    const integrated = journey.current;
    const route = recordingRoute(url);
    if (!integrated?.running || (integrated.popupTab ?? integrated.tab) !== tab || integrated.continuing || !route) return;
    if (new URL(route).origin !== integrated.origin) {
      integrated.running = false;
      setAdvancing(false);
      disconnect('interrupted');
      setMessage('Recording stopped at a different origin.');
      return;
    }
    integrated.navigating = false;
    integrated.continuing = true;
    setAdvancing(true);
    try {
      const [injected] = await chrome.scripting.executeScript({target: {tabId: tab}, files: ['content.js']});
      const destination = await chrome.tabs.get(tab);
      if (journey.current !== integrated || !integrated.running) return;
      if (!injected?.documentId || destination.status !== 'complete' || recordingRoute(destination.url) !== route) {
        throw Error('The destination changed before recording could resume.');
      }
      if (integrated.document === injected.documentId && active.current?.tab === tab) return;
      start(tab, integrated.origin, injected.documentId, true, undefined, route);
    } catch {
      if (journey.current === integrated) {
        integrated.running = false;
        disconnect('interrupted');
        setMessage('Could not resume on the destination. Review the captured steps or continue on the original site.');
      }
    } finally {
      integrated.continuing = false;
      setAdvancing(false);
    }
  };

  async function attachPopup() {
    const integrated = journey.current, opener = active.current;
    if (!integrated?.running || integrated.paused || integrated.popupTab !== undefined || !opener) return;
    setAdvancing(true);
    try {
      const children = (await chrome.tabs.query({})).filter(tab => tab.id !== undefined &&
        integrated.candidates.has(tab.id) && tab.openerTabId === integrated.tab &&
        tab.status === 'complete' && recordingRoute(tab.url) && new URL(tab.url!).origin === integrated.origin);
      const last = current.current.steps.at(-1);
      if (children.length !== 1 || last?.action !== 'click' || last.popup || active.current !== opener) {
        throw Error('Attach one newly opened same-origin popup after its opener click has appeared in the recording.');
      }
      const child = required(children[0]);
      const [injected] = await chrome.scripting.executeScript({target: {tabId: child.id!}, files: ['content.js']});
      const fresh = await chrome.tabs.get(child.id!);
      if (!injected?.documentId || journey.current !== integrated || active.current !== opener || !integrated.running ||
        fresh.openerTabId !== integrated.tab || fresh.url !== child.url || current.current.steps.at(-1) !== last) {
        throw Error('The popup or opener changed before it could be attached.');
      }
      integrated.popupTab = child.id;
      integrated.popupStep = current.current.steps.length - 1;
      integrated.candidates.delete(child.id!);
      replace({...current.current, steps: [...current.current.steps.slice(0, -1), {...last, popup: 'open'}]});
      scope.current = {tab: child.id!, origin: integrated.origin};
      start(child.id!, integrated.origin, injected.documentId, true, undefined, recordingRoute(fresh.url));
      setPopupAttached(true);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not attach the popup.');
    } finally {setAdvancing(false);}
  }

  popupReturn.current = async () => {
    const integrated = journey.current;
    if (!integrated?.running || integrated.popupTab === undefined) return;
    const steps = [...current.current.steps];
    let last = steps.length - 1;
    while (steps[last]?.action === 'navigation') last--;
    if (last <= (integrated.popupStep ?? last) || required(steps[last]).action === 'download') {
      integrated.running = false;
      disconnect('interrupted');
      setPopupAttached(false);
      setMessage('The popup closed without a supported recorded interaction. Review or discard the recording.');
      return;
    }
    steps[last] = {...required(steps[last]), popup: 'close'};
    replace({...current.current, steps});
    integrated.popupTab = undefined;
    integrated.popupStep = undefined;
    integrated.paused = false;
    setPopupAttached(false);
    scope.current = {tab: integrated.tab, origin: integrated.origin};
    try {
      const tab = await chrome.tabs.get(integrated.tab);
      if (tab.url) await continuation.current(integrated.tab, tab.url);
      else throw Error('The opener is unavailable.');
    } catch {
      integrated.running = false;
      disconnect('interrupted');
      setMessage('The opener is unavailable. Review the partial recording.');
    }
  };

  async function closePopup() {
    const integrated = journey.current;
    const bound = active.current;
    if (!bound || !integrated?.running || integrated.popupTab === undefined) return;
    const tab = integrated.popupTab;
    const {port, session} = bound;
    setAdvancing(true);
    try {
      if (!integrated.paused) await new Promise<void>((resolve, reject) => {
        const timer = setTimeout(() => {port.onMessage.removeListener(receive); reject(Error('The popup did not finish capture.'));}, 2000);
        function receive(event: RecordingEvent) {
          if (event.session !== session || event.type !== 'state' || event.state !== 'paused') return;
          clearTimeout(timer);
          port.onMessage.removeListener(receive);
          resolve();
        }
        port.onMessage.addListener(receive);
        send('pause');
      });
      if (journey.current !== integrated || integrated.popupTab !== tab || !integrated.running) return;
      await chrome.tabs.remove(tab);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Could not close the popup.');
    } finally {setAdvancing(false);}
  }

  function send(type: RecordingCommand['type']) {
    const bound = active.current;
    if (type === 'stop' && journey.current) {
      journey.current.running = false;
      setAdvancing(false);
    }
    if (!bound) {
      if (type === 'stop') disconnect('stopped');
      return;
    }
    try {
      if (type === 'stop') bound.stopping = true;
      bound.port.postMessage({version: 1, session: bound.session, type,
        ...(type === 'start' && journey.current?.capture ? {discovery: true as const} : {}),
        ...(type === 'start' && journey.current?.paused ? {paused: true as const} : {})} satisfies RecordingCommand);
    } catch {
      disconnect('interrupted');
    }
  }

  useEffect(() => {
    let disposed = false;
    const storage = chrome.storage.session;
    if (storage && chrome.windows?.getCurrent) {
      void chrome.windows.getCurrent().then(async window => {
        const key = `${checkpointKey}.${window.id}`;
        const saved = (await storage.get(key))[key] as Record<string, unknown> | undefined;
        if (disposed || journey.current || active.current || undo.current.length || !saved ||
          typeof saved.owner !== 'string' || !/^[a-f0-9-]{36}$/.test(saved.owner) ||
          typeof saved.tab !== 'number' || !Number.isInteger(saved.tab) || !Number.isInteger(window.id) || typeof saved.origin !== 'string' ||
          recordingRoute(saved.origin) !== saved.origin + '/') return;
        const recovered = readWorkflow(saved.workflow);
        if (recovered.schemaVersion !== 2 || !recovered.steps.length) return;
        await lease(window.id!);
        if (disposed || journey.current || active.current) {unlock(); return;}
        const {owner, tab, origin} = saved;
        journey.current = {owner, tab, origin, window: window.id!, running: false, paused: false,
          continuing: false, navigating: false, candidates: new Set()};
        scope.current = {tab, origin};
        setOwner(owner);
        replace(recovered);
        setPhase('interrupted');
        setMessage('Recovered a project recording checkpoint. Review or continue in the original tab.');
      }).catch(() => {
        if (!disposed && !journey.current) setMessage('Could not recover the project recording checkpoint.');
      });
    }
    const changed = ({tabId}: chrome.tabs.TabActiveInfo) => {
      if (!journey.current?.running && active.current && active.current.tab !== tabId) disconnect('interrupted');
    };
    const updated = (tabId: number, change: chrome.tabs.TabChangeInfo, tab: chrome.tabs.Tab) => {
      const integrated = journey.current;
      if (!integrated?.running || (integrated.popupTab ?? integrated.tab) !== tabId) return;
      if (change.status === 'loading') {
        integrated.navigating = true;
        setAdvancing(true);
      }
      if (integrated.navigating && change.status === 'complete') {
        if (tab.url && recordingRoute(tab.url)) void continuation.current(tabId, tab.url);
        else {
          integrated.running = false;
          setAdvancing(false);
          disconnect('interrupted');
          setMessage('The destination cannot be recorded.');
        }
      }
    };
    const created = (tab: chrome.tabs.Tab) => {
      const integrated = journey.current;
      if (integrated?.running && tab.openerTabId === integrated.tab && tab.id !== undefined && integrated.candidates.size < 16)
        integrated.candidates.add(tab.id);
    };
    const removed = (tabId: number) => {
      const integrated = journey.current;
      if (!integrated?.running) return;
      integrated.candidates.delete(tabId);
      if (integrated.popupTab === tabId) {void popupReturn.current(); return;}
      if (integrated.tab !== tabId) return;
      integrated.running = false;
      setAdvancing(false);
      disconnect('interrupted');
      setMessage('The recording tab closed. Review the captured steps.');
    };
    chrome.tabs.onActivated?.addListener(changed);
    chrome.tabs.onUpdated?.addListener(updated);
    chrome.tabs.onRemoved?.addListener(removed);
    chrome.tabs.onCreated?.addListener(created);
    return () => {
      disposed = true;
      unlock();
      chrome.tabs.onActivated?.removeListener(changed);
      chrome.tabs.onUpdated?.removeListener(updated);
      chrome.tabs.onRemoved?.removeListener(removed);
      chrome.tabs.onCreated?.removeListener(created);
      active.current?.port.disconnect();
      active.current = undefined;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps -- Restore the session once and disconnect the current recording port only on unmount.
  }, []);

  return {workflow, phase, owner, testCapture, recordingDocument, advancing, popupAttached, attachPopup, closePopup, message, skipped, setMessage, start, startProject, requireScope, send, replace, clear, moveHistory, canUndo: undo.current.length > 0,
    canRedo: redo.current.length > 0};
}

export function WorkflowControls({recorder, profile, open, ready, save, associate, validate, observationEpoch, detailsRef}: {
  detailsRef?: React.Ref<HTMLDetailsElement>;
  recorder: ReturnType<typeof useWorkflow>;
  profile: GenerationProfile;
  open: (append: boolean) => void;
  ready: boolean;
  save: (name: string, data: string) => void;
  associate?: (workflow: Workflow) => Promise<void>;
  validate?: (locators: Locator[]) => Promise<RuntimeResult[]>;
  observationEpoch: number;
}) {
  const {workflow, phase, message, setMessage, send, replace} = recorder;
  const [preview, setPreview] = useState<{source: string; workflow: Workflow; profile: GenerationProfile}>();
  const [replacement, setReplacement] = useState<number>();
  const [checked, setChecked] = useState<{workflow: Workflow; epoch: number; results: Map<number, RuntimeResult>}>();
  const active = ['connecting', 'recording', 'paused'].includes(phase);
  const validPreview = preview?.workflow === workflow && preview.profile === profile ? preview.source : '';
  const change = (steps: Workflow['steps']) => replace({...workflow, steps}, true);
  const publish = (operation: () => void) => {
    try {operation(); setMessage('');}
    catch (error) {setMessage(messageOf(error));}
  };

  return <details ref={detailsRef}>
    <summary>Record workflow</summary>
    {recorder.owner && <p>This recording belongs to the project that started it.</p>}
    <p>Recording uses the active tab and accessible same-origin frames. Input and selection values are parameters.</p>
    <p role="status">Workflow {phase}{message && ' · ' + message}</p>
    <div className="actions">
      {!active && <button disabled={!ready || !!recorder.owner} onClick={() => open(false)}>Start recording</button>}
      {phase === 'interrupted' && <button disabled={!ready || recorder.advancing} onClick={() => open(true)}>Continue original recording</button>}
      {phase === 'recording' && <button onClick={() => send('pause')}>Pause recording</button>}
      {phase === 'paused' && <button onClick={() => send('resume')}>Resume recording</button>}
      {(active || recorder.owner && phase === 'interrupted') && <button onClick={() => send('stop')}>Stop recording</button>}
      {phase === 'recording' && <button onClick={() => send('assert')}>Assert last target is visible</button>}
    </div>
    <p>{workflow.steps.length} steps</p>
    <p>Review layout-dependent targets before generating Python.</p>
    {recorder.skipped > 0 && <p>{recorder.skipped} actions had unresolved targets.</p>}
    {workflow.steps.some(step => step.action === 'navigation') &&
      <p>Review navigation markers. Keep application-driven transitions as observed, or select a replay action.</p>}
    <fieldset disabled={active || recorder.advancing}>
      <legend>Workflow review</legend>
      <label>Workflow name <input value={workflow.name} onChange={event => replace({...workflow, name: event.target.value}, true)}/></label>
      <label>Workflow description <input maxLength={300} value={workflow.description ?? ''}
        onChange={event => replace({...workflow, description: event.target.value || undefined}, true)}/></label>
      <button disabled={!recorder.canUndo} onClick={() => recorder.moveHistory(true)}>Undo workflow edit</button>
      <button disabled={!recorder.canRedo} onClick={() => recorder.moveHistory(false)}>Redo workflow edit</button>
      <ol>{workflow.steps.map((step, index) => <li key={index}>
        <strong>{step.action}{step.tag && ' · ' + step.tag}{step.key && ' · ' + step.key}</strong>
        {step.action === 'navigation' && step.route && !workflow.steps.some(item => item.popup) && <label>
          Navigation replay for step {index + 1}
          <select value={step.navigation ?? ''} onChange={event => {
            const mode = event.target.value as 'goto' | 'wait' | '';
            change(workflow.steps.map((item, position) => position === index
              ? {...item, navigation: mode || undefined, path: mode ? new URL(step.route!).pathname : undefined}
              : item));
          }}>
            <option value="">Observed transition</option>
            <option value="wait">Wait for destination path</option>
            <option value="goto">Navigate directly to path</option>
          </select>
        </label>}
        {step.popup && <small>{step.popup === 'open' ? 'Opens recorded popup' : 'Closes recorded popup'}</small>}
        {step.route && <small>{new URL(step.route).pathname}</small>}
        {step.locator && <details><summary>Target selector</summary><code>{pythonLocator(step.locator)}</code></details>}
        {step.locator && checked?.workflow === workflow && checked.epoch === observationEpoch && checked.results.has(index) &&
          <p>Playwright {checked.results.get(index)!.status} · Target identity unconfirmed</p>}
        {step.locator && <label><input type="checkbox" checked={!!step.approved}
          onChange={event => change(workflow.steps.map((item, position) => position === index ?
            {...item, approved: event.target.checked} : item))}/> Approve recorded target for step {index + 1}</label>}
        {['fill', 'select', 'upload'].includes(step.action) && <label>Parameter for step {index + 1}
          <input placeholder={'value_' + (index + 1)} value={step.parameter ?? ''} onChange={event =>
            change(workflow.steps.map((item, position) => position === index ?
              {...item, parameter: event.target.value || undefined} : item))}/></label>}
        <button disabled={index === 0} onClick={() => {
          const steps = [...workflow.steps];
          [steps[index - 1], steps[index]] = [required(steps[index]), required(steps[index - 1])];
          change(steps);
        }}>Move step {index + 1} up</button>
        <button disabled={workflow.steps.length >= workflowLimit} onClick={() =>
          change([...workflow.steps.slice(0, index + 1), {...step, approved: false}, ...workflow.steps.slice(index + 1)])
        }>Duplicate step {index + 1}</button>
        {step.locator && <button disabled={workflow.steps.length >= workflowLimit} onClick={() =>
          change([...workflow.steps.slice(0, index + 1), {action: 'assert', locator: step.locator, tag: step.tag, route: step.route},
            ...workflow.steps.slice(index + 1)])
        }>Insert visibility assertion after step {index + 1}</button>}
        <button onClick={() => change(workflow.steps.filter((_, position) => position !== index))}>Remove step {index + 1}</button>
        {step.action === 'fill' && <button onClick={() => change(workflow.steps.map((item, position) => position === index ?
          {...item, action: 'clear', parameter: undefined, approved: false} : item))}>Change step {index + 1} to clear</button>}
        {step.locator && <button onClick={() => setReplacement(replacement === index ? undefined : index)}>
          {replacement === index ? 'Cancel target replacement' : `Replace target for step ${index + 1}`}
        </button>}
        {step.locator && replacement === index && <label>Recorded replacement target
          <select value="" onChange={event => {
            if (!event.target.value) return;
            const target = workflow.steps[Number(event.target.value)];
            if (target?.locator) change(workflow.steps.map((item, position) => position === index ?
              {...item, locator: target.locator, tag: target.tag, route: target.route, approved: false} : item));
            setReplacement(undefined);
          }}>
            <option value="">Choose a recorded step</option>
            {workflow.steps.map((target, position) => target.locator && index !== position &&
              <option key={position} value={position}>Step {position + 1} · {target.tag}</option>)}
          </select>
        </label>}
      </li>)}</ol>
      <button disabled={!workflow.steps.length} onClick={() => publish(() =>
        setPreview({workflow, profile, source: generate(workflowModel(workflow), 'browser', profile)}))}>Preview workflow Python</button>
      {associate && <button disabled={!workflow.steps.length} onClick={handleAsync(async () => {
        try {await associate(workflow); setMessage('Workflow method added to the scanned page object.');}
        catch (error) {setMessage(messageOf(error));}
      })}>Add workflow method to scanned page</button>}
      {validate && <button disabled={!workflow.steps.length} onClick={handleAsync(async () => {
        try {
          const targets = readWorkflow(workflow).steps.flatMap((step, index) => step.locator ? [{index, locator: step.locator}] : []);
          if (!targets.length || targets.length > 40) throw Error('Check a workflow with 1 to 40 targets against the scanned page.');
          const results = await validate(targets.map(target => target.locator));
          setChecked({workflow, epoch: observationEpoch, results: new Map(targets.map((target, index) => [target.index, required(results[index])]))});
          setMessage('Playwright checked the workflow against the current page.');
        } catch (error) {setMessage(messageOf(error));}
      })}>Validate workflow with Playwright</button>}
      {validPreview && <>
        <textarea aria-label="Workflow Python preview" value={validPreview} readOnly/>
        <button onClick={() => save('recorded_workflow.py', validPreview)}>Export workflow Python</button>
      </>}
      <button onClick={() => publish(() => save('workflow.json', JSON.stringify(readWorkflow(workflow), null, 2)))}>Export workflow JSON</button>
      <label>Import workflow JSON <input type="file" accept=".json" onChange={handleAsync(async event => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        try {
          if (file.size > 512000) throw Error('Use a workflow file under 512 KB.');
          const imported = readWorkflow(JSON.parse(await file.text()));
          replace({...imported, steps: imported.steps.map(step => ({...step, approved: false}))}, true);
          setMessage('Workflow imported. Review targets before generating.');
        } catch (error) {setMessage(messageOf(error));}
      })}/></label>
      <button onClick={() => publish(() => {
        void chrome.storage.local.set({[draftKey]: readWorkflow(workflow)})
          .then(() => setMessage('Workflow draft saved locally.')).catch(() => setMessage('Draft could not be saved.'));
      })}>Save workflow draft</button>
      <button onClick={handleAsync(async () => {
        try {
          const result = await chrome.storage.local.get(draftKey);
          if (!result[draftKey]) throw Error('There is no saved workflow draft.');
          const saved = readWorkflow(result[draftKey]);
          replace({...saved, steps: saved.steps.map(step => ({...step, approved: false}))}, true);
          setMessage('Saved workflow recovered.');
        } catch (error) {setMessage(messageOf(error));}
      })}>Recover workflow draft</button>
      <button onClick={handleAsync(async () => {
        try {
          await chrome.storage.local.remove(draftKey);
          recorder.clear();
          setMessage('Workflow and saved draft cleared.');
        } catch {setMessage('Saved draft could not be cleared.');}
      })}>Clear workflow and draft</button>
    </fieldset>
  </details>;
}
