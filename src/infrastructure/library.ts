// chrome.storage.local adapter for the project library. Kept apart from the schema 3 adapter in
// projects.ts: different keys, a different lock name, and no shared imports.
import {libraryKey, projectLibrary, type LibraryStore} from '../application/library';

export const chromeLibraryStore: LibraryStore = {
  async read(keys) {
    return chrome.storage.local.get(keys);
  },
  async write(entries, remove = []) {
    await chrome.storage.local.set(entries);
    if (remove.length) await chrome.storage.local.remove(remove);
  },
  async exclusive(work, signal) {
    const acquisition = new AbortController();
    const abort = () => acquisition.abort();
    if (signal?.aborted) abort();
    signal?.addEventListener('abort', abort, {once: true});
    const timeout = setTimeout(abort, 5000);
    try {
      return await navigator.locks.request(libraryKey, {signal: acquisition.signal}, async () => {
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
      if (area === 'local') invalidate(Object.keys(changes));
    };
    chrome.storage.onChanged.addListener(changed);
    return () => chrome.storage.onChanged.removeListener(changed);
  },
};

export const libraryApplication = projectLibrary(chromeLibraryStore);
