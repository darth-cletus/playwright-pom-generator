import {sendToTab} from './send-to-tab';
import {useEffect, useRef, useState, type Dispatch, type SetStateAction} from 'react';
import type {ContextBoundary} from '../core/context';
import {useEmbeddedFrames} from './embedded-frames';
import {useInspector} from './inspector';
import {useLive} from './live';
import type {LocatorSettings} from '../core/locator';
import {mergePage, type PageModel} from '../core/model';
import {messageOf} from './messages';

// Scanning, picking and live discovery on the active tab, for adding elements to the test library.
type PageIntent = 'scan' | 'inspect' | 'live';
type SiteAccess = {site: string; intent: PageIntent; tab: number};

export function usePageAccess(model: PageModel | null, setModel: Dispatch<SetStateAction<PageModel | null>>,
  settings: LocatorSettings | null) {
  const [tab, setTab] = useState<number | null>(null);
  const [error, setError] = useState('');
  const [siteAccess, setSiteAccess] = useState<SiteAccess | null>(null);
  const [busy, setBusy] = useState(false);
  const running = useRef(false);
  const [pick, setPick] = useState<{id: string; duplicate: boolean}>();

  function begin() {
    if (running.current) return false;
    running.current = true;
    setBusy(true);
    return true;
  }

  function finish() {
    running.current = false;
    setBusy(false);
  }

  const frames = useEmbeddedFrames({model, setModel, tab, settings, begin, finish,
    invalidate: () => undefined, stop: () => inspector.stop()});
  const live = useLive(model, setModel, () => undefined);
  const inspector = useInspector(model, (incoming, sourceTab) => {
    incoming = frames.scopeSelection(incoming, sourceTab);
    const id = incoming.elements[0]?.id;
    if (!id) return;
    setTab(sourceTab);
    setPick({id, duplicate: model?.documentKey === incoming.documentKey &&
      Boolean(model?.elements.some(element => element.id === id))});
    setModel(current => mergePage(current, incoming));
  }, ids => setModel(current => current && ({
    ...current, elements: current.elements.map(element => element.referenceId && ids.includes(element.referenceId) ?
      {...element, stale: true} : element),
  })));

  useEffect(() => {
    function invalidate(tabId: number, change: chrome.tabs.OnUpdatedInfo) {
      if (tabId === tab && change.status === 'loading') setModel(current => current && ({
        ...current, elements: current.elements.map(element => ({...element, stale: true})),
        components: current.components?.map(definition => ({
          ...definition, instances: definition.instances.map(instance => ({...instance, root: {...instance.root, stale: true}})),
        })),
      }));
    }
    chrome.tabs.onUpdated?.addListener(invalidate);
    return () => chrome.tabs.onUpdated?.removeListener(invalidate);
  }, [tab, setModel]);

  async function openPage(intent: PageIntent, approved?: SiteAccess, path?: ContextBoundary[]) {
    if (!settings || !begin()) return;
    setError('');
    setSiteAccess(null);
    try {
      const [active] = await chrome.tabs.query({active: true, currentWindow: true});
      if (active?.id === undefined || !active.url) throw Error('No active page is available.');
      const url = new URL(active.url);
      const webPage = url.protocol === 'http:' || url.protocol === 'https:';
      if (!webPage && url.protocol !== 'file:') {
        throw Error('Open an HTTP or HTTPS page. Browser settings and internal pages are restricted.');
      }
      if (['chromewebstore.google.com', 'microsoftedge.microsoft.com'].includes(url.hostname)) {
        throw Error('Open a regular web page. Browser extension stores restrict page access.');
      }

      // Chrome match patterns cover a hostname across ports.
      const site = webPage ? url.protocol + '//' + url.hostname + '/*' : null;
      if (approved && (approved.site !== site || approved.tab !== active.id)) {
        throw Error('The active tab or site changed. Start the operation again on the intended page.');
      }

      let injected: chrome.scripting.InjectionResult[];
      try {
        injected = await chrome.scripting.executeScript({target: {tabId: active.id}, files: ['content.js']});
      } catch (cause) {
        if (!(cause instanceof Error) || !/cannot access|permission/i.test(cause.message)) throw cause;
        if (url.protocol === 'file:') {
          throw Error('Enable Allow access to file URLs in the extension details, then click the toolbar icon and scan again.');
        }
        if (site && !(await chrome.permissions.contains({origins: [site]}))) {
          setSiteAccess({site, intent, tab: active.id});
          setError('Allow access to this site to continue.');
          return;
        }
        throw cause;
      }

      const documentId = injected[0]?.documentId;
      if (tab !== active.id) frames.resetFrames();
      if (live.tab !== undefined && live.tab !== active.id) live.stop();
      if (intent === 'live') {
        if (tab !== null && tab !== active.id) setModel(null);
        setTab(active.id);
        live.start(active.id, settings, documentId);
        return;
      }
      if (intent === 'inspect') {
        frames.embeddedInspection.current = undefined;
        const [current] = await chrome.tabs.query({active: true, currentWindow: true});
        if (current?.id !== active.id || current.url !== active.url) throw Error('The active page changed. Start inspection again.');
        inspector.start(active.id, active.windowId, settings, documentId);
        return;
      }
      const {staleIds, ...result} = await sendToTab(active.id, {
        type: 'POM_SCAN', settings, path, tracked: model?.elements.flatMap(element => element.referenceId ? [element.referenceId] : []),
      }, documentId ? {documentId} : {frameId: 0});
      setTab(active.id);
      setModel(current => {
        const merged = mergePage(current, path ? {...result, contexts: current?.contexts} : result);
        const snapshot = merged;
        if (!staleIds?.length) return snapshot;
        return {...snapshot, elements: snapshot.elements.map(element =>
          element.referenceId && staleIds.includes(element.referenceId) ? {...element, stale: true} : element)};
      });
    } catch (cause) {
      setError(messageOf(cause));
    } finally {
      finish();
    }
  }

  async function grantSiteAccess(access: SiteAccess) {
    try {
      // Start the request directly from the button click.
      if (await chrome.permissions.request({origins: [access.site]})) {
        await openPage(access.intent, access);
      } else {
        setError('Site access was declined. Allow access to scan this page.');
      }
    } catch (cause) {
      setError(messageOf(cause));
    }
  }


  return {tab, busy, error, setError, siteAccess, grantSiteAccess, openPage, pick, inspector, live, frames};
}
