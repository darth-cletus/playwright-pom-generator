import type {LocatorSettings} from '../core/locator';
import type {PageModel} from '../core/model';
import {messageOf} from './messages';

export function renamePage(className: string) {
  return (current: PageModel | null) => current && {...current, className};
}

export function selectElements(selected: boolean) {
  return (current: PageModel | null) => current && {
    ...current, elements: current.elements.map(element => ({...element, selected})),
  };
}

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
