import type {LocatorSettings} from '../core/locator';
import {messageOf} from './messages';

export const settingsKey = 'locatorSettings';

export async function storeSettings(next: LocatorSettings, setError: (message: string) => void) {
  try {
    await chrome.storage.local.set({[settingsKey]: next});
  } catch (cause) {
    setError(messageOf(cause));
    // Keep the form from reporting success or applying settings that were never saved.
    throw cause;
  }
}
