// The background worker owns a recording for the new library (docs/redesign/RECORDER.md). Every step is
// saved to storage as it arrives (R3); the worker can stop at any time and starts again from storage.
// Closing the side panel does not stop recording (R6). A page on a site that was not allowed pauses the
// recording until the user allows it from the panel (R2). The toolbar button shows REC meanwhile.
import {
  recordingKey, recordingPendingSiteKey, recordingSitesKey, webOrigin, type RecordingCommand, type RecordingReply,
} from '../application/recording';
import {addEvent, isRecording, newRecording, setStepValue, undoStep, type Recording, type RecorderEvent} from '../core/library/recording';

let queue: Promise<unknown> = Promise.resolve();

/** Run storage work one at a time, so two events never overwrite each other. */
function serial<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next.catch(() => undefined);
  return next;
}

async function read(): Promise<Recording | null> {
  const stored: unknown = (await chrome.storage.local.get(recordingKey))[recordingKey];
  return isRecording(stored) ? stored : null;
}

async function sites(): Promise<string[]> {
  const stored: unknown = (await chrome.storage.session.get(recordingSitesKey))[recordingSitesKey];
  return Array.isArray(stored) ? stored.filter((item): item is string => typeof item === 'string') : [];
}

async function badge(recording: Recording | null): Promise<void> {
  await chrome.action.setBadgeText({text: recording ? 'REC' : ''});
  if (recording) await chrome.action.setBadgeBackgroundColor({color: '#A6300F'});
  await chrome.action.setTitle({title: recording ? `Recording: ${recording.testName}` : 'Open the test library panel'});
}

/** Tell the recorder in the tab whether to record, and what to record. */
async function tell(recording: Recording | null, tabId = recording?.tabId): Promise<void> {
  if (tabId === undefined) return;
  const message = recording
    ? {type: 'library-recorder-state', active: recording.state === 'recording', mode: recording.mode, pages: recording.library.pages}
    : {type: 'library-recorder-state', active: false};
  await chrome.tabs.sendMessage(tabId, message, {frameId: 0}).catch(() => undefined);
}

async function save(recording: Recording | null): Promise<void> {
  if (recording) await chrome.storage.local.set({[recordingKey]: recording});
  else {
    const previous = await read();
    await chrome.storage.local.remove(recordingKey);
    await chrome.storage.session.remove([recordingSitesKey, recordingPendingSiteKey]);
    await tell(null, previous?.tabId);
  }
  await badge(recording);
  if (recording) await tell(recording);
}

async function pause(recording: Recording, origin: string | null): Promise<Recording> {
  await chrome.storage.session.set({[recordingPendingSiteKey]: origin ?? ''});
  return {...recording, state: 'site'};
}

/** Put the recorder into the tab's page, if the page is on an allowed site. */
async function inject(recording: Recording, address: string | undefined): Promise<Recording> {
  const origin = address ? webOrigin(address) : null;
  if (!origin || !(await sites()).includes(origin)) return pause(recording, origin);
  try {
    await chrome.scripting.executeScript({target: {tabId: recording.tabId, frameIds: [0]}, files: ['recorder.js']});
    return recording.state === 'site' ? {...recording, state: 'recording'} : recording;
  } catch {
    return pause(recording, origin);
  }
}

chrome.tabs.onUpdated.addListener((tabId, info, tab) => {
  if (info.status !== 'complete') return;
  void serial(async () => {
    const recording = await read();
    if (!recording || recording.tabId !== tabId || recording.state === 'review') return;
    await save(await inject(recording, tab.url));
  });
});

chrome.tabs.onRemoved.addListener((tabId) => {
  void serial(async () => {
    const recording = await read();
    if (recording?.tabId === tabId) await save({...recording, tabClosed: true, state: 'review'});
  });
});

chrome.runtime.onStartup.addListener(() => {
  void serial(async () => {
    const recording = await read();
    // After a browser restart the tab is gone, but the steps are kept for finishing.
    await save(recording ? {...recording, tabClosed: true, state: 'review'} : null);
  });
});

function isObject(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object';
}

function isEvent(value: unknown): value is RecorderEvent {
  return isObject(value) && typeof value.kind === 'string' && typeof value.path === 'string';
}

/** Events from the recorder count only from the recording tab's top frame, on an allowed site. */
async function fromRecorder(sender: chrome.runtime.MessageSender): Promise<Recording | null> {
  const recording = await read();
  if (!recording || sender.id !== chrome.runtime.id || sender.tab?.id !== recording.tabId || sender.frameId !== 0) return null;
  const origin = sender.url ? webOrigin(sender.url) : null;
  return origin && (await sites()).includes(origin) ? recording : null;
}

async function command(message: RecordingCommand): Promise<RecordingReply> {
  const recording = await read();
  if (message.command === 'start') {
    if (recording) return {ok: false, message: `A recording is already in progress: ${recording.testName}. Finish or discard it first.`};
    const {projectKey, target, testName, tabId, windowId, library, origin} = message;
    await chrome.storage.session.set({[recordingSitesKey]: [origin], [recordingPendingSiteKey]: ''});
    let started = newRecording({id: crypto.randomUUID(), projectKey, target, testName, tabId, windowId, library});
    const tab = await chrome.tabs.get(tabId).catch(() => undefined);
    if (tab?.status === 'complete' && tab.url && tab.url !== 'about:blank') started = await inject(started, tab.url);
    await save(started);
    return {ok: true};
  }
  if (!recording) return {ok: false, message: 'No recording is in progress.'};
  switch (message.command) {
    case 'mode': await save({...recording, mode: message.mode}); break;
    case 'allow-site': {
      await chrome.storage.session.set({[recordingSitesKey]: [...new Set([...(await sites()), message.origin])], [recordingPendingSiteKey]: ''});
      const tab = await chrome.tabs.get(recording.tabId).catch(() => undefined);
      await save(await inject({...recording, state: 'recording'}, tab?.url));
      break;
    }
    case 'undo': await save(undoStep(recording)); break;
    case 'set-value': await save(setStepValue(recording, message.index, message.value)); break;
    case 'add-variable': await save({...recording, variables: [...recording.variables.filter((item) => item.id !== message.variable.id), message.variable]}); break;
    case 'review': await save({...recording, state: 'review'}); break;
    case 'resume': {
      if (recording.tabClosed) return {ok: false, message: 'The recording tab was closed. Finish or discard the recording.'};
      const tab = await chrome.tabs.get(recording.tabId).catch(() => undefined);
      await save(await inject({...recording, state: 'recording'}, tab?.url));
      break;
    }
    case 'discard': case 'finished': await save(null); break;
  }
  return {ok: true};
}

chrome.runtime.onMessage.addListener((message: unknown, sender, reply: (response: unknown) => void) => {
  if (!isObject(message)) return false;
  if (message.type === 'library-recorder-hello') {
    void serial(async () => {
      const recording = await fromRecorder(sender);
      if (!recording) return {active: false};
      const next = typeof message.path === 'string' ? addEvent(recording, {kind: 'page', path: message.path}) : recording;
      if (next !== recording) await chrome.storage.local.set({[recordingKey]: next});
      return {active: next.state === 'recording', mode: next.mode, pages: next.library.pages};
    }).then(reply, () => reply({active: false}));
    return true;
  }
  if (message.type === 'library-recorder') {
    void serial(async () => {
      const recording = await fromRecorder(sender);
      if (recording && isEvent(message.event)) await chrome.storage.local.set({[recordingKey]: addEvent(recording, message.event)});
      return {ok: true};
    }).then(reply, () => reply({ok: false}));
    return true;
  }
  if (message.type === 'library-recording') {
    // Commands come only from the extension's own pages.
    if (sender.id !== chrome.runtime.id || !sender.url?.startsWith(chrome.runtime.getURL(''))) return false;
    void serial(() => command(message as unknown as RecordingCommand))
      .then(reply, (cause: unknown) => reply({ok: false, message: cause instanceof Error ? cause.message : 'The recording could not be changed.'}));
    return true;
  }
  return false;
});

void serial(async () => badge(await read()));
