// The side panel while a recording for the new library is in progress (wireframe 07): the steps so far,
// recording actions or adding checks, undo, finish and discard. Finishing lists the new pages and
// elements to name (RECORDER.md), suggests a check when there is none (R7) and saves in one change.
import {useEffect, useMemo, useState, type ReactNode} from 'react';
import {recordingKey, recordingPendingSiteKey, sendRecording, type RecordingCommand} from '../application/recording';
import {
  countText, hasCheck, idFromName, isRecording, recordingProject, recordingTestId, selectorText, stepText, type Recording, type Value,
} from '../core/library';
import {libraryApplication} from '../infrastructure/library';

const css = `
.recorder { font: 15px/1.45 "IBM Plex Sans", system-ui, "Segoe UI", sans-serif; color: #17212b; background: #fff; min-height: 100vh; box-sizing: border-box; padding: 20px; display: flex; flex-direction: column; gap: 16px; }
.recorder * { box-sizing: border-box; }
.recorder h1 { font-size: 20px; line-height: 1.25; margin: 0; }
.recorder h2 { font-size: 16px; margin: 0 0 8px; }
.recorder p { margin: 0; }
.recorder .muted { color: #536170; font-size: 14px; }
.recorder .success { color: #0b6650; font-weight: 600; }
.recorder .warning { color: #7a5200; }
.recorder .error { color: #a6300f; }
.recorder button { font: inherit; min-height: 44px; padding: 0 16px; border-radius: 6px; border: 1px solid #8795a3; background: #fff; color: #17212b; cursor: pointer; }
.recorder button:disabled { opacity: .55; cursor: not-allowed; }
.recorder button.primary { background: #1b57b0; border-color: #1b57b0; color: #fff; }
.recorder button.danger { color: #a6300f; border-color: #a6300f; }
.recorder button[aria-pressed="true"] { background: #dce8f7; border-color: #1b57b0; font-weight: 700; }
.recorder :focus-visible { outline: 3px solid #1b57b0; outline-offset: 2px; }
.recorder .modes { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.recorder .row { display: flex; flex-wrap: wrap; gap: 8px; align-items: flex-end; }
.recorder ol.steps { list-style: none; margin: 0; padding: 0; }
.recorder ol.steps > li { display: flex; gap: 12px; padding: 10px 0; border-bottom: 1px solid #d5dce3; }
.recorder ol.steps .number { color: #536170; min-width: 1.4em; }
.recorder .box { border: 1px solid #d5dce3; border-radius: 8px; padding: 14px; display: flex; flex-direction: column; gap: 10px; }
.recorder .box.attention { border-color: #7a5200; }
.recorder label { display: block; font-size: 14px; margin-bottom: 4px; }
.recorder input[type=text], .recorder select { font: inherit; width: 100%; min-height: 44px; padding: 8px 10px; border: 1px solid #8795a3; border-radius: 6px; background: #fff; color: #17212b; }
.recorder code { font: 13px "IBM Plex Mono", ui-monospace, Consolas, monospace; }
.recorder .footer { margin-top: auto; display: flex; gap: 8px; }
.recorder .footer .primary { flex: 1; }
.recorder details > summary { cursor: pointer; font-weight: 600; min-height: 32px; }
.recorder article { border: 1px solid #d5dce3; border-radius: 8px; padding: 12px; margin: 8px 0; display: flex; flex-direction: column; gap: 6px; }
.recorder small { display: block; overflow-wrap: anywhere; color: #536170; }
.recorder .actions { display: flex; flex-wrap: wrap; gap: 8px; }
`;

/** The side panel's frame and styles, shared by the recorder and the panel's home. */
export function Shell({children, label = 'Recorder'}: {children: ReactNode; label?: string}) {
  return <main className="recorder" aria-label={label}><style>{css}</style>{children}</main>;
}

/** Shows the recorder in place of the side panel while this window has a recording. */
export function RecorderGate({children}: {children: ReactNode}) {
  const [recording, setRecording] = useState<Recording | null | undefined>(undefined);
  const [windowId, setWindowId] = useState<number | undefined>(undefined);
  useEffect(() => {
    let live = true;
    // A failed lookup must never hide the panel underneath, so both reads start inside a promise chain.
    void Promise.resolve().then(() => chrome.windows.getCurrent()).then((window) => live && setWindowId(window.id), () => undefined);
    void Promise.resolve().then(() => chrome.storage.local.get(recordingKey)).then((stored) => {
      if (live) setRecording(isRecording(stored[recordingKey]) ? stored[recordingKey] : null);
    }, () => live && setRecording(null));
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area !== 'local' || !(recordingKey in changes)) return;
      const value: unknown = changes[recordingKey]?.newValue;
      setRecording(isRecording(value) ? value : null);
    };
    chrome.storage.onChanged.addListener(changed);
    return () => {
      live = false;
      chrome.storage.onChanged.removeListener(changed);
    };
  }, []);
  if (recording === undefined) return null;
  if (recording && (windowId === undefined || recording.windowId === windowId)) return <RecorderPanel recording={recording} />;
  return <>{children}</>;
}

function useCommand(): {run: (command: RecordingCommand) => Promise<boolean>; error: string; setError: (error: string) => void} {
  const [error, setError] = useState('');
  const run = async (command: RecordingCommand) => {
    const reply = await sendRecording(command);
    setError(reply.ok ? '' : reply.message);
    return reply.ok;
  };
  return {run, error, setError};
}

export function RecorderPanel({recording}: {recording: Recording}) {
  const {run, error, setError} = useCommand();
  const [pendingSite, setPendingSite] = useState('');
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const project = useMemo(() => recordingProject(recording), [recording]);

  useEffect(() => {
    if (recording.state !== 'site') return;
    void chrome.storage.session.get(recordingPendingSiteKey).then((stored) => {
      const value: unknown = stored[recordingPendingSiteKey];
      setPendingSite(typeof value === 'string' ? value : '');
    });
  }, [recording.state]);

  if (recording.state === 'review') return <Review recording={recording} />;

  const page = recording.page ? project.pages.find((item) => item.id === recording.page?.id) : undefined;
  const known = page && recording.library.pages.some((item) => item.id === page.id);
  const allowSite = async () => {
    // Ask for the new site from this click, as an optional host permission (R1, R2).
    const granted = await chrome.permissions.request({origins: [`${pendingSite}/*`]});
    if (granted) await run({command: 'allow-site', origin: pendingSite});
    else setError(`Recording on ${pendingSite} needs access to it. Go back to the earlier site to continue.`);
  };

  return <Shell>
    <header>
      <h1>Recording: {recording.testName}</h1>
      <p className="muted">{recording.mode === 'checks'
        ? 'Point at anything on the page and click to check it.'
        : 'Use the page as a customer would. Each click and entry becomes a step.'}</p>
    </header>
    <div className="modes" role="group" aria-label="What clicks do">
      <button aria-pressed={recording.mode === 'actions'} onClick={() => void run({command: 'mode', mode: 'actions'})}>Record actions</button>
      <button aria-pressed={recording.mode === 'checks'} onClick={() => void run({command: 'mode', mode: 'checks'})}>Add a check</button>
    </div>
    {recording.state === 'site' && <div className="box attention" role="alert">
      <strong className="warning">Recording is paused</strong>
      {pendingSite
        ? <>
          <p>The tab is now on <code>{pendingSite}</code>, which this recording has not used yet.</p>
          <button onClick={() => void allowSite()}>Record on this site too</button>
          <p className="muted">Or go back to the earlier site in the tab, and recording continues.</p>
        </>
        : <p>The tab shows a page the recorder cannot use. Go back to the site to continue.</p>}
    </div>}
    <Steps recording={recording} />
    <div aria-live="polite">
      {page && (known
        ? <p className="muted"><span className="success">{'\u2713'} Recognized: {page.name}.</span> Steps will use its shared elements. New elements are added when you finish.</p>
        : <p className="muted"><strong>New page: {page.name}.</strong> It joins the shared pages when you finish, under a name you choose.</p>)}
      {recording.notice && <p className="warning">{recording.notice}</p>}
      {error && <p className="error" role="alert">{error}</p>}
    </div>
    <div><button onClick={() => void run({command: 'undo'})} disabled={!recording.steps.length}>Undo last step</button></div>
    <div className="footer">
      {confirmDiscard
        ? <>
          <button className="danger" onClick={() => void run({command: 'discard'})}>Discard {countText(recording.steps.length, 'step')}</button>
          <button onClick={() => setConfirmDiscard(false)}>Keep recording</button>
        </>
        : <>
          <button className="primary" onClick={() => void run({command: 'review'})} disabled={!recording.steps.length}>Finish</button>
          <button onClick={() => setConfirmDiscard(true)}>Discard</button>
        </>}
    </div>
  </Shell>;
}

function Steps({recording}: {recording: Recording}) {
  const project = useMemo(() => recordingProject(recording), [recording]);
  if (!recording.steps.length) return <p className="muted">No steps yet. The first page you use becomes step 1.</p>;
  return <ol className="steps" aria-label="Steps">
    {recording.steps.map((entry, index) => <li key={index}>
      <span className="number" aria-hidden="true">{index + 1}</span>
      <div style={{flex: 1, minWidth: 0}}>
        <p>{entry.needsValue ? stepText(project, {...entry.step, value: {literal: '\u2022\u2022\u2022'}} as typeof entry.step).replace('\u201c\u2022\u2022\u2022\u201d', 'a password') : stepText(project, entry.step)}</p>
        {entry.flag && <p className="warning">{entry.flag}</p>}
        {entry.needsValue && <ValuePrompt recording={recording} index={index} />}
      </div>
    </li>)}
  </ol>;
}

/** "Which value is this?" for a password field (R5): a variable, a generated password, or a new variable. */
function ValuePrompt({recording, index}: {recording: Recording; index: number}) {
  const {run, error} = useCommand();
  const variables = [...recording.library.variables, ...recording.variables];
  const options: {key: string; label: string; value: Value}[] = [
    ...variables.filter((variable) => variable.kind === 'env' && variable.id !== 'base_url').map((variable) => ({key: `var:${variable.id}`, label: variable.id, value: {var: variable.id}})),
    ...variables.filter((variable) => variable.kind === 'generated').map((variable) => ({key: `gen:${variable.id}`, label: `${variable.id} password (generated)`, value: {generated: `${variable.id}.password`}})),
  ];
  const preferred = options.find((option) => /pass/i.test(option.key)) ?? options[0];
  const [choice, setChoice] = useState(preferred?.key ?? 'new');
  const [name, setName] = useState('');
  const [envName, setEnvName] = useState('');
  const id = `value-${index}`;
  const valid = choice !== 'new' || (!!name.trim() && /^[A-Z_][A-Z0-9_]*$/.test(envName));

  const use = async () => {
    if (choice !== 'new') {
      const option = options.find((item) => item.key === choice);
      if (option) await run({command: 'set-value', index, value: option.value});
      return;
    }
    const variableId = idFromName(name, variables.map((variable) => variable.id));
    if (await run({command: 'add-variable', variable: {id: variableId, kind: 'env', names: {[recording.library.defaultEnvironment]: envName}}})) {
      await run({command: 'set-value', index, value: {var: variableId}});
    }
  };

  return <div className="box attention" style={{marginTop: 8}}>
    <strong>Which value is this?</strong>
    <p className="muted">You typed into a password field. The library never stores typed passwords: choose what the test should type.</p>
    <div>
      <label htmlFor={id}>Value</label>
      <select id={id} value={choice} onChange={(event) => setChoice(event.target.value)}>
        {options.map((option) => <option key={option.key} value={option.key}>{option.label}</option>)}
        <option value="new">A new variable{'\u2026'}</option>
      </select>
    </div>
    {choice === 'new' && <>
      <div><label htmlFor={`${id}-name`}>Variable name</label><input id={`${id}-name`} type="text" value={name} placeholder="customer password"
        onChange={(event) => {
          setName(event.target.value);
          setEnvName(idFromName(event.target.value).replace(/_$/, '').toUpperCase());
        }} /></div>
      <div><label htmlFor={`${id}-env`}>Environment variable that holds it</label><input id={`${id}-env`} type="text" value={envName}
        onChange={(event) => setEnvName(event.target.value.toUpperCase())} /></div>
    </>}
    <div><button onClick={() => void use()} disabled={!valid}>Use this value</button></div>
    {error && <p className="error" role="alert">{error}</p>}
  </div>;
}

function Review({recording}: {recording: Recording}) {
  const {run, error, setError} = useCommand();
  const [pageNames, setPageNames] = useState<Record<string, string>>(() => Object.fromEntries(recording.pages.map((page) => [page.id, page.name])));
  const [elementNames, setElementNames] = useState<Record<string, string>>(() => Object.fromEntries(recording.elements.map((element) => [`${element.page}.${element.id}`, element.name])));
  const [noCheck, setNoCheck] = useState(false);
  const [saving, setSaving] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const project = useMemo(() => recordingProject(recording), [recording]);
  const checked = hasCheck(recording);
  const pending = recording.steps.filter((entry) => entry.needsValue).length;
  const pageName = (id: string) => pageNames[id] ?? project.pages.find((page) => page.id === id)?.name ?? id;
  const canSave = !pending && (checked || noCheck) && !saving;

  const save = async () => {
    setSaving(true);
    const result = await libraryApplication.edit(recording.projectKey, {type: 'apply-recording', recording, names: {pages: pageNames, elements: elementNames}});
    setSaving(false);
    if (!result.ok) {
      setError(result.error.message);
      setProblems(result.error.problems ?? []);
      return;
    }
    const testId = recordingTestId(recording);
    await run({command: 'finished'});
    await chrome.tabs.create({url: chrome.runtime.getURL(`app.html?project=${encodeURIComponent(recording.projectKey)}#tests/${encodeURIComponent(testId)}`)});
  };

  const addCheck = async () => {
    if (await run({command: 'resume'})) await run({command: 'mode', mode: 'checks'});
  };

  return <Shell>
    <header>
      <h1>Finish: {recording.testName}</h1>
      <p className="muted">{countText(recording.steps.length, 'step')}. The test is saved as a draft, so you can check each step in the editor.</p>
    </header>
    {recording.tabClosed && <p className="warning">The recording tab was closed, so recording cannot continue. You can still save these steps.</p>}
    {!checked && <div className="box attention" role="alert">
      <strong>This test checks nothing yet</strong>
      <p>Without a check, the test passes even when the page is wrong. Add one, such as a message that should appear.</p>
      <div className="row">
        <button onClick={() => void addCheck()} disabled={recording.tabClosed}>Add a check</button>
        <button aria-pressed={noCheck} onClick={() => setNoCheck(!noCheck)}>Save as a draft anyway</button>
      </div>
    </div>}
    {pending > 0 && <p className="warning">Say which value each password field stands for before saving.</p>}
    <Steps recording={recording} />
    {recording.pages.length > 0 && <section className="box" aria-labelledby="new-pages">
      <h2 id="new-pages">New pages</h2>
      <p className="muted">They join the shared pages under these names.</p>
      {recording.pages.map((page) => <div key={page.id}>
        <label htmlFor={`page-${page.id}`}>Name for {page.path ?? 'the page with many addresses'}</label>
        <input id={`page-${page.id}`} type="text" value={pageNames[page.id] ?? ''} onChange={(event) => setPageNames({...pageNames, [page.id]: event.target.value})} />
      </div>)}
    </section>}
    {recording.elements.length > 0 && <section className="box" aria-labelledby="new-elements">
      <h2 id="new-elements">New elements</h2>
      <p className="muted">Tests point at them by name. You can change how each is found later.</p>
      {recording.elements.map((element) => {
        const key = `${element.page}.${element.id}`;
        return <div key={key}>
          <label htmlFor={`element-${key}`}>On {pageName(element.page)}: {element.selectors[0] ? selectorText(element.selectors[0]) : ''}</label>
          <input id={`element-${key}`} type="text" value={elementNames[key] ?? ''} onChange={(event) => setElementNames({...elementNames, [key]: event.target.value})} />
        </div>;
      })}
    </section>}
    {(error || problems.length > 0) && <div className="error" role="alert"><p>{error}</p>{problems.length > 0 && <ul>{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>}</div>}
    <div className="footer">
      <button className="primary" onClick={() => void save()} disabled={!canSave}>{saving ? 'Saving\u2026' : 'Save test'}</button>
      <button onClick={() => void run({command: 'resume'})} disabled={recording.tabClosed}>Keep recording</button>
      <button className="danger" onClick={() => void run({command: 'discard'})}>Discard</button>
    </div>
  </Shell>;
}
