import {useEffect, useEffectEvent, useRef, useState, type Dispatch, type SetStateAction} from 'react';
import {scanAuthorizedFrames, scopeEmbeddedRow, type FrameScan} from './frames';
import type {LocatorSettings} from '../core/locator';
import {mergePage, type PageModel} from '../core/model';
import {messageOf} from './messages';

export function useEmbeddedFrames({model, setModel, tab, settings, begin, finish, invalidate, stop}: {
  model: PageModel | null;
  setModel: Dispatch<SetStateAction<PageModel | null>>;
  tab: number | null;
  settings: LocatorSettings | null;
  begin: () => boolean;
  finish: () => void;
  invalidate: () => void;
  stop: () => void;
}) {
  const [embedded, setEmbedded] = useState<FrameScan[]>([]);
  const [embeddedMessage, setEmbeddedMessage] = useState('');
  const [contextFilter, setContextFilter] = useState('');
  const embeddedInspection = useRef<FrameScan | undefined>(undefined);

  const invalidateRuntime = useEffectEvent(invalidate);
  const stopInspection = useEffectEvent(stop);

  useEffect(() => {
    const navigation = chrome.webNavigation?.onCommitted;
    if (!embedded.length || !navigation) return;
    const changed = (event: chrome.webNavigation.WebNavigationTransitionCallbackDetails) => {
      if (event.tabId !== tab) return;
      const replaced = embedded.filter(frame => event.frameId === 0 ||
        (event.frameId === frame.frameId && event.documentId !== frame.documentId));
      if (!replaced.length) return;
      invalidateRuntime();
      const old = new Set(replaced.flatMap(frame => frame.rows.map(row => row.id)));
      setEmbedded(items => items.filter(frame => !replaced.includes(frame)));
      setModel(current => current && {...current, elements: current.elements.map(row =>
        old.has(row.id) ? {...row, stale: true} : row)});
    };
    const revoked = (permissions: chrome.permissions.Permissions) => {
      if (!permissions.origins?.length && !permissions.permissions?.includes('webNavigation')) return;
      stopInspection();
      invalidateRuntime();
      setEmbedded([]);
      setModel(current => current && {...current, elements: current.elements.map(row =>
        row.context?.external ? {...row, stale: true} : row)});
    };
    navigation.addListener(changed);
    chrome.permissions.onRemoved.addListener(revoked);
    return () => {
      navigation.removeListener(changed);
      chrome.permissions.onRemoved.removeListener(revoked);
    };
  }, [embedded, tab, setModel]);

  function resetFrames() {
    setEmbedded([]);
    setEmbeddedMessage('');
    setContextFilter('');
  }

  function scopeSelection(incoming: PageModel, sourceTab: number) {
    const frame = embeddedInspection.current;
    if (frame && model && sourceTab === tab) {
      const rows = incoming.elements.map(row => ({...scopeEmbeddedRow(row, frame.context), selected: true}));
      setEmbedded(items => items.map(item => item.documentId === frame.documentId ?
        {...item, rows: [...new Map([...item.rows, ...rows].map(row => [row.id, row])).values()]} : item));
      incoming = {...incoming, elements: rows, documentKey: model.documentKey, url: model.url};
    }
    return incoming;
  }

  async function allowEmbedded(origin: string) {
    const documentKey = model?.documentKey;
    if (tab === null || !settings || !documentKey || !begin()) return;
    setEmbeddedMessage('');
    try {
      const address = new URL(origin);
      const granted = await chrome.permissions.request({permissions: ['webNavigation'],
        origins: [address.protocol + '//' + address.hostname + '/*']});
      if (!granted) {
        setEmbeddedMessage('Access was declined. The rest of the page can still be scanned.');
        return;
      }
      const [active] = await chrome.tabs.query({active: true, currentWindow: true});
      if (active?.id !== tab) throw Error('Switch to the tab with the embedded frame and try again.');
      const frames = await scanAuthorizedFrames(tab, origin, settings);
      if (!frames.length) {
        setEmbeddedMessage('The frame is unavailable or its owner could not be verified.');
        return;
      }
      const [current] = await chrome.tabs.query({active: true, currentWindow: true});
      if (current?.id !== tab || current.url !== active.url) throw Error('The active document changed. Scan again.');
      setEmbedded(items => [...items.filter(frame => frame.context.origin !== origin), ...frames]);
      const rows = frames.flatMap(frame => frame.rows);
      setModel(page => {
        if (page?.documentKey !== documentKey) return page;
        const available = new Set(rows.map(row => row.id));
        const preserved = page.elements.map(row => row.context?.external && row.context.origin === origin && !available.has(row.id) ?
          {...row, stale: true} : row);
        return mergePage({...page, elements: preserved}, {...page, elements: rows});
      });
      setEmbeddedMessage(`${frames.length} embedded frame(s) accessible.`);
    } catch (cause) {
      setEmbeddedMessage(messageOf(cause));
    } finally {
      finish();
    }
  }

  return {embedded, embeddedMessage, contextFilter, setContextFilter, embeddedInspection,
    resetFrames, scopeSelection, allowEmbedded};
}
