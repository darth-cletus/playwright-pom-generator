import {frameNonce, readTabRequest, type TabReplies, type TabRequest} from '../core/messages';
import {required} from '../core/required';
import {inspectorPort, readSettings, type InspectorEvent} from '../core/inspector';
import {defaultSettings} from '../core/locator';
import {ElementCollection} from './elements';
import {Highlights} from './highlight';
import {Inspector} from './inspector';
import {RuntimeCorrelation} from './runtime-correlation';
import {describeComponent, discoverComponents, relativeComponentRoot} from './components';
import {lifecyclePort, lifecycleVersion, type LiveCommand} from '../core/lifecycle';
import {ApplicationLifecycle} from './lifecycle';
import {LiveDiscovery} from './live-discovery';
import {announceFrame, correlateFrame} from './frame-bridge';
import {createDomMatcher} from './validation';
import {Recorder} from './recorder';
import {recordingPort, recordingRoute, recordingToken, type RecordingCommand} from '../core/workflow';

function install() {
  const collection = new ElementCollection();
  const highlights = new Highlights();
  const lifecycle = new ApplicationLifecycle(collection.documentKey);
  const runtime = new RuntimeCorrelation(collection, lifecycle);
  let recording: {port: chrome.runtime.Port; recorder: Recorder; dispose: () => void} | undefined;
  window.addEventListener('pagehide', event => {
    recording?.recorder.finish();
    recording?.dispose();
    runtime.close();
    if (!event.persisted) lifecycle.close();
  });
  let active: {port: chrome.runtime.Port; inspector: Inspector} | undefined;
  lifecycle.onNavigation(() => {
    active?.inspector.stop('The application navigated. Start inspection again.');
    recording?.recorder.navigation();
  });
  let live: {port: chrome.runtime.Port; discovery: LiveDiscovery} | undefined;
  function references(values: string[]): Element[] | undefined {
    const nodes = [...new Set(values)].map(id => collection.get(id));
    return nodes.every((node): node is Element => !!node) ? nodes : undefined;
  }

  chrome.runtime.onMessage.addListener((input: unknown, sender, respond) => {
    if (sender.id && sender.id !== chrome.runtime.id) return;
    const message = readTabRequest(input);
    if (!message || ('documentKey' in message && message.documentKey !== collection.documentKey)) return;
    function reply<R extends TabRequest>(_request: R, result: TabReplies[R['type']]) {
      respond(result);
    }
    switch (message.type) {
      case 'POM_FRAME_WAIT':
        if (sender.id !== chrome.runtime.id) return;
        correlateFrame(message.nonce, message.origin, message.settings.playwrightTestAttribute, result => reply(message, result));
        return true;
      case 'POM_FRAME_ANNOUNCE':
        if (sender.id === chrome.runtime.id) reply(message, announceFrame(message.nonce, message.origin));
        break;
      case 'POM_SCAN': {
        const page = collection.scan(message.settings ?? defaultSettings, message.embedded ? 500 : undefined, message.path);
        const staleIds = message.tracked?.filter(id => id.startsWith(collection.documentKey + ':') && !collection.get(id)) ?? [];
        const route = recordingRoute(page.url);
        const stateLabel = recordingToken(document.documentElement.getAttribute('data-pom-page'));
        reply(message, {...page, documentKey: collection.documentKey, staleIds, ...(route && stateLabel ? {application: {route, stateLabel}} : {})});
        break;
      }
      case 'POM_WORKFLOW_MATCH': {
        if (sender.id !== chrome.runtime.id) return;
        try {
          const match = createDomMatcher(document);
          reply(message, message.steps.map(({locator}) => {
            if (!locator) return null;
            const nodes = match(locator);
            return nodes.length === 1 ? collection.id(required(nodes[0])) : null;
          }));
        } catch {reply(message, null);}
        break;
      }
      case 'POM_IMPORTED_CHECK': {
        if (sender.id !== chrome.runtime.id) return;
        const match = createDomMatcher(document);
        reply(message, message.locators.map(locator => {
          try {
            const nodes = match(locator);
            if (message.highlight && message.locators.length === 1 && nodes.length) highlights.flashComponents(nodes.slice(0, 30));
            return nodes.length;
          } catch {return null;}
        }));
        break;
      }
      case 'POM_COMPONENT_DISCOVER':
        reply(message, discoverComponents(collection, message.settings));
        break;
      case 'POM_COMPONENT_DEFINE': {
        const roots = references(message.references);
        reply(message, roots && !roots.some(root => roots.some(other => root !== other && root.contains(other)))
          ? describeComponent(roots, collection, message.settings, 1) : null);
        break;
      }
      case 'POM_COMPONENT_PAGE_ELEMENT': {
        const element = collection.get(message.referenceId);
        reply(message, element ? collection.builderFor(element, message.settings)(element, true).row : null);
        break;
      }
      case 'POM_COMPONENT_HIGHLIGHT': {
        const roots = references(message.references);
        if (roots) highlights.flashComponents(roots);
        reply(message, Boolean(roots));
        break;
      }
      case 'POM_COMPONENT_LINK': {
        const parents = references(message.parents);
        const children = references(message.children);
        reply(message, parents && children
          ? relativeComponentRoot(parents, children, collection, message.settings, message.multiple) ?? null : null);
        break;
      }
      case 'POM_RUNTIME_MARK':
        if (message.shared && (sender.id !== chrome.runtime.id || window === window.top)) return;
        reply(message, runtime.begin(message.documentKey, message.referenceId, message.scopeId, message.shared) ?? null);
        break;
      case 'POM_RUNTIME_RELEASE':
        reply(message, runtime.release(message.attribute));
        break;
      case 'POM_HIGHLIGHT': {
        const target = collection.get(message.id);
        if (target) highlights.flash(target);
        reply(message, {ok: Boolean(target)});
        break;
      }
    }
  });

  chrome.runtime.onConnect.addListener(port => {
    if (port.sender?.id && port.sender.id !== chrome.runtime.id) return;
    if (port.name === recordingPort) {
      let session = '';
      port.onMessage.addListener((command: RecordingCommand) => {
        if (command?.version !== 1 || !frameNonce(command.session)) return;
        if (command.type === 'start' && !session) {
          recording?.recorder.stop();
          recording?.dispose();
          active?.inspector.stop('Inspection stopped while recording.');
          session = command.session;
          const recorder = new Recorder(event => {
            try {port.postMessage({...event, version: 1, session});}
            catch {recorder.stop();}
          }, command.discovery === true);
          const unsubscribe = lifecycle.subscribe(batch => recorder.changed(!!batch.contextsChanged));
          recording = {port, recorder, dispose: () => {
            unsubscribe();
            if (recording?.port === port) recording = undefined;
          }};
          recorder.start(command.paused === true);
        } else if (recording?.port === port && session === command.session) {
          const {recorder, dispose} = recording;
          if (command.type === 'pause') recorder.pause();
          if (command.type === 'resume') recorder.resume();
          if (command.type === 'assert') recorder.assertion();
          if (command.type === 'stop') {recorder.finish(); dispose();}
        }
      });
      port.onDisconnect.addListener(() => {
        if (recording?.port === port) {
          const {recorder, dispose} = recording;
          dispose();
          recorder.stop();
        }
      });
      return;
    }
    if (port.name === lifecyclePort) {
      let session: string | undefined;
      port.onMessage.addListener((message: LiveCommand) => {
        if (message?.version !== lifecycleVersion || typeof message.session !== 'string' ||
          !/^[a-f0-9-]{36}$/i.test(message.session)) return;
        if (message.type === 'start' && !session) {
          const settings = readSettings(message.settings);
          if (!settings) return;
          live?.discovery.close();
          live?.port.disconnect();
          session = message.session;
          const discovery = new LiveDiscovery(lifecycle, collection, settings, session, update => {
            try {port.postMessage(update);} catch {discovery.close();}
          });
          live = {port, discovery};
          discovery.sync();
        } else if (message.session === session && live?.port === port) {
          if (message.type === 'track') live.discovery.track(message.ids, message.collections);
          if (message.type === 'pause') live.discovery.pause();
          if (message.type === 'resume') live.discovery.resume();
          if (message.type === 'sync') live.discovery.sync();
          if (message.type === 'refresh') live.discovery.refresh();
        }
      });
      port.onDisconnect.addListener(() => {
        if (live?.port !== port) return;
        live.discovery.close();
        live = undefined;
      });
      return;
    }
    if (port.name !== inspectorPort) return;
    if (recording) {port.disconnect(); return;}
    if (active) {
      active.inspector.stop('Inspection moved to another panel.');
      active.port.disconnect();
    }
    const emit = (event: InspectorEvent) => {
      try {
        port.postMessage(event);
      } catch {
        inspector.stop();
      }
    };
    const inspector = new Inspector(collection, highlights, emit);
    active = {port, inspector};
    const receive = (value: unknown) => {
      try {
        inspector.receive(value);
      } catch {
        inspector.stop();
        emit({type: 'error', message: 'The inspector could not process this target. Start inspection again.'});
      }
    };
    port.onMessage.addListener(receive);
    port.onDisconnect.addListener(() => {
      port.onMessage.removeListener(receive);
      inspector.stop();
      if (active?.port === port) active = undefined;
    });
  });
}

const state = globalThis as typeof globalThis & {__pomInstalled?: boolean};
if (!state.__pomInstalled) {
  state.__pomInstalled = true;
  install();
}
