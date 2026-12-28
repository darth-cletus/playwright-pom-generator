// The side panel. While a recording runs in this window it is the recorder (wireframe 07). Otherwise it
// opens the test library, starts a recording on the current tab, and finds elements on the page.
import {useEffect, useId, useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {OpenProject, ProjectSummary} from '../application/library';
import {sendRecording, webOrigin} from '../application/recording';
import {idFromName, snapshotOf} from '../core/library';
import {libraryApplication} from '../infrastructure/library';
import {RecorderGate, Shell} from '../recorder/panel';
import {messageOf} from './messages';
import {Scanner} from './scanner';

const chosenKey = 'pom.panel.project';

function useProjects() {
  const [projects, setProjects] = useState<ProjectSummary[] | null>(null);
  const [key, setKey] = useState('');
  const [open, setOpen] = useState<OpenProject | null>(null);
  const [error, setError] = useState('');
  const [revision, setRevision] = useState(0);

  useEffect(() => libraryApplication.subscribe(() => setRevision(value => value + 1)), []);
  useEffect(() => {
    let live = true;
    void (async () => {
      const listed = await libraryApplication.listProjects();
      if (!live) return;
      if (!listed.ok) {
        setError(listed.error.message);
        return;
      }
      const sorted = [...listed.value].sort((left, right) => right.updatedAt.localeCompare(left.updatedAt));
      setProjects(sorted);
      const remembered = sorted.length ? await rememberedProject() : undefined;
      setKey(current => [current, remembered].find((candidate): candidate is string =>
        typeof candidate === 'string' && sorted.some(item => item.key === candidate)) ?? sorted[0]?.key ?? '');
    })();
    return () => {
      live = false;
    };
  }, [revision]);
  useEffect(() => {
    let live = true;
    if (!key) {
      setOpen(null);
      return;
    }
    void libraryApplication.openProject(key).then(result => {
      if (!live) return;
      if (result.ok) setOpen(result.value);
      else setError(result.error.message);
    });
    return () => {
      live = false;
    };
  }, [key, revision]);

  const choose = (next: string) => {
    setKey(next);
    void chrome.storage.session.set({[chosenKey]: next}).catch(() => undefined);
  };
  return {projects, key, open, error, choose};
}

/** The project last chosen in this browser session, if any. */
async function rememberedProject(): Promise<unknown> {
  try {
    const stored: Record<string, unknown> = await chrome.storage.session.get(chosenKey);
    return stored[chosenKey];
  } catch {
    return undefined;
  }
}

function openLibrary(key: string) {
  const query = key ? `?project=${encodeURIComponent(key)}` : '';
  void chrome.tabs.create({url: chrome.runtime.getURL(`app.html${query}`)});
}

function PanelHome() {
  const {projects, key, open, error, choose} = useProjects();
  const id = useId();
  return <Shell label="Test library panel">
    <h1>Test library</h1>
    {error && <p className="error" role="alert">{error}</p>}
    {projects === null ? <p className="muted">{'Loading\u2026'}</p> : projects.length === 0
      ? <div className="box">
        <p>No project yet. Create one in the test library, then record tests here.</p>
        <button className="primary" onClick={() => openLibrary('')}>Open the test library</button>
      </div>
      : <>
        <div className="row">
          <div style={{flex: 1, minWidth: 160}}>
            <label htmlFor={`${id}-project`}>Project</label>
            <select id={`${id}-project`} value={key} onChange={event => choose(event.target.value)}>
              {projects.map(item => <option key={item.key} value={item.key}>{item.name}</option>)}
            </select>
          </div>
          <button onClick={() => openLibrary(key)}>Open the test library</button>
        </div>
        {open && <RecordHere open={open}/>}
      </>}
    <Scanner open={open}/>
  </Shell>;
}

/** Record a new test on the current tab. The test library's New test opens the site in a new tab instead. */
function RecordHere({open}: {open: OpenProject}) {
  const id = useId();
  const {project} = open;
  const [name, setName] = useState('');
  const [suite, setSuite] = useState(project.suites[0]?.id ?? '');
  const [suiteName, setSuiteName] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!project.suites.some(item => item.id === suite)) setSuite(project.suites[0]?.id ?? '');
  }, [project.suites, suite]);
  const trimmed = name.trim();
  const needsSuite = project.suites.length === 0;
  const ready = !!trimmed && (needsSuite ? !!suiteName.trim() : !!suite);

  async function start() {
    if (!ready || busy) return;
    setBusy(true);
    setMessage('');
    try {
      const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
      const origin = tab?.url ? webOrigin(tab.url) : null;
      if (tab?.id === undefined || !origin) throw Error('Open the site to record in this tab first. Recording works on http and https pages.');
      // R1: ask for the site from this click, before anything else is awaited for long.
      if (!await chrome.permissions.request({origins: [`${origin}/*`]})) throw Error(`Recording needs access to ${origin}. Allow it when the browser asks.`);
      let suiteId = suite;
      if (needsSuite) {
        suiteId = idFromName(suiteName.trim());
        const added = await libraryApplication.edit(open.key, {type: 'settings', change: settings => ({...settings, suites: [...settings.suites, {id: suiteId, name: suiteName.trim()}]})});
        if (!added.ok) throw Error(added.error.message);
      }
      const testId = idFromName(trimmed, project.tests.map(test => test.id));
      const reply = await sendRecording({
        command: 'start', projectKey: open.key, testName: trimmed, tabId: tab.id, windowId: tab.windowId, origin,
        target: {newTest: {id: testId, name: trimmed, suite: suiteId, tags: []}}, library: snapshotOf(project),
      });
      if (!reply.ok) throw Error(reply.message);
    } catch (cause) {
      setMessage(messageOf(cause));
    } finally {
      setBusy(false);
    }
  }

  return <section aria-label="Record a test" className="box">
    <h2>Record a new test on this tab</h2>
    <div>
      <label htmlFor={`${id}-name`}>Test name</label>
      <input id={`${id}-name`} type="text" value={name} onChange={event => setName(event.target.value)}/>
    </div>
    {needsSuite
      ? <div>
        <label htmlFor={`${id}-suite-name`}>New suite</label>
        <input id={`${id}-suite-name`} type="text" value={suiteName} placeholder="Such as Checkout" onChange={event => setSuiteName(event.target.value)}/>
      </div>
      : <div>
        <label htmlFor={`${id}-suite`}>Suite</label>
        <select id={`${id}-suite`} value={suite} onChange={event => setSuite(event.target.value)}>
          {project.suites.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </div>}
    {message && <p className="error" role="alert">{message}</p>}
    <button className="primary" disabled={!ready || busy} onClick={() => void start()}>Start recording</button>
  </section>;
}

const extension = globalThis.chrome;
const ready = extension?.storage?.local && extension.runtime && extension.tabs && extension.scripting;

createRoot(document.getElementById('root')!).render(ready ? <RecorderGate><PanelHome/></RecorderGate> : <main>
  <h1>Test library</h1>
  <p role="alert">The browser extension APIs are unavailable.</p>
  <p>Load or reload the built dist folder as an unpacked extension at chrome://extensions or edge://extensions.
    Then open the side panel from the extension{'\u2019'}s toolbar icon.</p>
</main>);
