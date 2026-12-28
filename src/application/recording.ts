// Messages between the extension pages (test library, side panel) and the background worker that owns
// a recording. The recording itself is in chrome.storage.local under recordingKey (R3), so it survives
// the worker stopping and the panel closing (R6). Allowed sites are kept only for the browser session.
import type {LibrarySnapshot, Recording} from '../core/library/recording';
import type {Value, Variable} from '../core/library/types';

export const recordingKey = 'pom.recording.v1';
export const recordingSitesKey = 'pom.recording.v1.sites';
export const recordingPendingSiteKey = 'pom.recording.v1.pending';

export type RecordingCommand =
  | {command: 'start'; projectKey: string; target: Recording['target']; testName: string; tabId: number; windowId: number; library: LibrarySnapshot; origin: string}
  | {command: 'mode'; mode: Recording['mode']}
  | {command: 'allow-site'; origin: string}
  | {command: 'undo'}
  | {command: 'set-value'; index: number; value: Value}
  | {command: 'add-variable'; variable: Variable}
  | {command: 'review'}
  | {command: 'resume'}
  | {command: 'discard'}
  | {command: 'finished'};

export type RecordingReply = {ok: true} | {ok: false; message: string};

export async function sendRecording(command: RecordingCommand): Promise<RecordingReply> {
  try {
    const reply = await chrome.runtime.sendMessage<{type: 'library-recording'} & RecordingCommand, RecordingReply | undefined>({type: 'library-recording', ...command});
    return reply ?? {ok: false, message: 'The recorder did not answer. Reload the extension and try again.'};
  } catch (cause) {
    return {ok: false, message: cause instanceof Error ? cause.message : 'The recorder did not answer.'};
  }
}

/** The origin of an address, such as https://shop.example.com, or null when it is not a web page. */
export function webOrigin(address: string): string | null {
  try {
    const url = new URL(address);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.origin : null;
  } catch {
    return null;
  }
}
