import {required} from '../src/core/required';
import {handleAsync} from '../src/sidepanel/handle-async';
import {expect, it, vi} from 'vitest';
import {defaultSettings} from '../src/core/locator';
import type {PageModel} from '../src/core/model';
import {messageOf} from '../src/sidepanel/messages';
import {renamePage, selectElements, storeSettings} from '../src/sidepanel/page-edits';

it('applies queued edits to the latest discovery and preserves a cleared page', () => {
  const rename = renamePage('Login');
  const select = selectElements(true);
  const latest: PageModel = {url: '/', className: 'Page', elements: [
    {id: 'new', name: 'submit', label: 'Submit', tag: 'button', action: 'click',
      candidates: [], selected: false, choice: null},
  ]};
  const edited = select(rename(latest));
  expect(edited).toEqual({...latest, className: 'Login', elements: [{...latest.elements[0], selected: true}]});
  expect(selectElements(false)(edited)).toEqual({...latest, className: 'Login'});
  expect(rename(null)).toBeNull();
  expect(select(null)).toBeNull();
});

it('formats errors and non-error rejections consistently', () => {
  expect(messageOf(new Error('Denied'))).toBe('Denied');
  expect(messageOf(403)).toBe('403');
});

it('reports storage failure and rejects the save so the form cannot show success', async () => {
  const setError = vi.fn();
  const set = vi.fn().mockRejectedValue(new Error('Quota exceeded'));
  vi.stubGlobal('chrome', {storage: {local: {set}}});
  try {
    await expect(storeSettings(defaultSettings, setError)).rejects.toThrow('Quota exceeded');
    expect(setError).toHaveBeenCalledWith('Quota exceeded');
    expect(set).toHaveBeenCalledWith({locatorSettings: defaultSettings});
  } finally {
    vi.unstubAllGlobals();
  }
});

it('rejects missing entries without rejecting valid falsy values', () => {
  expect(required(0)).toBe(0);
  expect(required(false)).toBe(false);
  expect(() => required(undefined)).toThrow('Missing required entry');
});

it('reports rejected event handlers while returning synchronously', async () => {
  const report = vi.fn();
  const failure = Error('Could not save');
  vi.stubGlobal('reportError', report);
  try {
    const handler = handleAsync(() => Promise.reject(failure));
    expect(handler()).toBeUndefined();
    await Promise.resolve();
    expect(report).toHaveBeenCalledWith(failure);
  } finally {
    vi.unstubAllGlobals();
  }
});
