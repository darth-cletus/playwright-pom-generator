import {afterEach, describe, expect, it, vi} from 'vitest';
import {sendRecording} from '../src/application/recording';

const missing = () => new Error('Could not establish connection. Receiving end does not exist.');

function stubSend(...results: unknown[]) {
  const sendMessage = vi.fn(() => {
    const next = results.shift();
    return next instanceof Error ? Promise.reject(next) : Promise.resolve(next);
  });
  vi.stubGlobal('chrome', {runtime: {sendMessage}});
  return sendMessage;
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('commands to the background worker', () => {
  it('tries once more when the worker is not listening yet', async () => {
    const send = stubSend(missing(), {ok: true});
    expect(await sendRecording({command: 'discard'}, 0)).toEqual({ok: true});
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('says how to recover when the worker still does not answer', async () => {
    stubSend(missing(), missing());
    const reply = await sendRecording({command: 'discard'}, 0);
    expect(reply).toMatchObject({ok: false, message: expect.stringContaining('chrome://extensions') as string});
  });

  it('passes other failures on without trying again', async () => {
    const send = stubSend(new Error('Something else'));
    expect(await sendRecording({command: 'discard'}, 0)).toEqual({ok: false, message: 'Something else'});
    expect(send).toHaveBeenCalledTimes(1);
  });
});
