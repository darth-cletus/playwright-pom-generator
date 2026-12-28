// Starting a recording from the test library page. The site address opens the site in a new tab; it is
// kept for this browser session only, as a convenience, and never stored in the library.
import {useEffect, useState} from 'react';
import {sendRecording, webOrigin} from '../application/recording';
import {snapshotOf, type Project, type Recording} from '../core/library';
import type {Library} from './store';
import {act, Field} from './ui';

const siteKey = (projectKey: string) => `pom.app.site.${projectKey}`;

export function SiteAddress({projectKey, value, onChange}: {projectKey: string; value: string; onChange: (value: string) => void}) {
  useEffect(() => {
    void chrome.storage.session.get(siteKey(projectKey)).then((stored) => {
      const saved: unknown = stored[siteKey(projectKey)];
      if (typeof saved === 'string' && saved) onChange(saved);
    }, () => undefined);
    // Load once for the project; later typing belongs to the user.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- runs once per project
  }, [projectKey]);
  const invalid = !!value && !webOrigin(value);
  return <Field label="Site address" id="record-site" hint={invalid
    ? <span className="error">Use an address that starts with http:// or https://.</span>
    : 'Where to start, such as https://staging.shop.example.com/products/cup-planter. It is used to open the site and is not saved in the library.'}>
    {(id) => <input id={id} type="text" className="mono" value={value} aria-invalid={invalid} onChange={(event) => onChange(event.target.value.trim())} />}
  </Field>;
}

export function useWindowId(): number | undefined {
  const [windowId, setWindowId] = useState<number | undefined>(undefined);
  useEffect(() => {
    void chrome.windows.getCurrent().then((window) => setWindowId(window.id), () => undefined);
  }, []);
  return windowId;
}

/**
 * Open the side panel, ask for access to the site (R1), open it in a new tab and hand the recording to
 * the background worker. Call it straight from a click: the panel and the permission need one.
 */
export async function startRecording(library: Library, options: {
  projectKey: string; project: Project; target: Recording['target']; testName: string; address: string; windowId: number | undefined;
}): Promise<boolean> {
  const origin = webOrigin(options.address);
  if (!origin) {
    library.notify({tone: 'error', text: 'Use a site address that starts with http:// or https://.'});
    return false;
  }
  const panel = options.windowId === undefined ? Promise.reject(new Error('no window')) : chrome.sidePanel.open({windowId: options.windowId});
  const granted = await chrome.permissions.request({origins: [`${origin}/*`]}).catch(() => false);
  if (!granted) {
    library.notify({tone: 'error', text: `Recording needs access to ${origin}. Allow it when the browser asks.`});
    return false;
  }
  await chrome.storage.session.set({[siteKey(options.projectKey)]: options.address}).catch(() => undefined);
  const tab = await chrome.tabs.create({url: options.address, active: true, ...(options.windowId === undefined ? {} : {windowId: options.windowId})});
  if (tab.id === undefined) return false;
  const reply = await sendRecording({
    command: 'start', projectKey: options.projectKey, target: options.target, testName: options.testName, tabId: tab.id,
    windowId: tab.windowId, library: snapshotOf(options.project), origin,
  });
  if (!reply.ok) {
    library.notify({tone: 'error', text: reply.message});
    await chrome.tabs.remove(tab.id).catch(() => undefined);
    return false;
  }
  const opened = await panel.then(() => true, () => false);
  library.notify({tone: 'success', text: opened
    ? `Recording ${options.testName} in the new tab. The side panel shows the steps.`
    : `Recording ${options.testName} in the new tab. Open the side panel from the toolbar button to see the steps.`});
  return true;
}

/** "Record more" in the editor: record steps to add to the end of a test. */
export function RecordMore({library, project, testId, testName, onClose}: {library: Library; project: Project; testId: string; testName: string; onClose: () => void}) {
  const [address, setAddress] = useState('');
  const windowId = useWindowId();
  const key = library.open?.key ?? '';
  return <div className="stack" style={{marginTop: 12}}>
    <SiteAddress projectKey={key} value={address} onChange={setAddress} />
    <p className="muted">New steps are added after the last one, starting with opening this page.</p>
    <div className="row">
      <button disabled={!webOrigin(address)} onClick={act(async () => {
        if (await startRecording(library, {projectKey: key, project, target: {testId}, testName, address, windowId})) onClose();
      })}>Start recording</button>
      <button onClick={onClose}>Cancel</button>
    </div>
  </div>;
}
