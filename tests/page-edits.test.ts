import {required} from '../src/core/required';
import {handleAsync} from '../src/sidepanel/handle-async';
import {expect, it, vi} from 'vitest';
import {defaultSettings} from '../src/core/locator';
import {messageOf} from '../src/sidepanel/messages';
import {storeSettings} from '../src/sidepanel/page-edits';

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
