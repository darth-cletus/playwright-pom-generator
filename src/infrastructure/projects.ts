import {projectApplication, type ProjectStore} from '../application/projects';
import {projectStorageKey} from '../core/project';

const store: ProjectStore = {
  async read() {
    return (await chrome.storage.local.get(projectStorageKey))[projectStorageKey] as unknown;
  },
  async write(record) {
    await chrome.storage.local.set({[projectStorageKey]: record});
  },
  async exclusive(work, signal) {
    const acquisition = new AbortController();
    const abort = () => acquisition.abort();
    if (signal?.aborted) abort();
    signal?.addEventListener('abort', abort, {once: true});
    const timeout = setTimeout(abort, 5000);
    try {
      return await navigator.locks.request(projectStorageKey, {signal: acquisition.signal}, async () => {
        clearTimeout(timeout);
        signal?.removeEventListener('abort', abort);
        return work();
      });
    } finally {
      clearTimeout(timeout);
      signal?.removeEventListener('abort', abort);
    }
  },
  subscribe(invalidate) {
    const changed = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && Object.hasOwn(changes, projectStorageKey)) invalidate();
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  },
};

export const projectsApplication = projectApplication(store);
