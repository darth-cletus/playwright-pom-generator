import {expect, expectTypeOf, it, vi} from 'vitest';
import {defaultSettings as settings, locatorKey} from '../src/core/locator';
import {isRuntimeChanged, readTabRequest, type ScanReply, type TabRequest, type TabReplies} from '../src/core/messages';
import {readTabReply} from '../src/core/message-replies';
import {sendToTab} from '../src/sidepanel/send-to-tab';

const documentKey = 'doc';
const referenceId = 'doc:1';
const locator = {strategy: 'css', selector: 'button'} as const;
const path = [{kind: 'frame', tag: 'iframe', owner: {strategy: 'css', selector: 'iframe'}}] as const;
const validation = {method: 'dom-css', status: 'unique-target', count: 1, matchesTarget: true} as const;
const candidate = {id: locatorKey(locator), locator, validation, basis: 'CSS', score: 80, warnings: [], explanations: []};
const row = {id: 'element-1', name: 'submit', referenceId, tag: 'button', label: 'Submit', action: 'click' as const,
  candidates: [candidate], selected: true, choice: null, scopeKey: 'scope'};
const page = {documentKey, url: 'https://example.test/', className: 'Login', elements: [row], staleIds: ['doc:2']};
const frame = {origin: 'https://example.test', nonce: crypto.randomUUID()};
const marker = {attribute: 'data-pom-validation-' + 'a'.repeat(32), nonce: 'b'.repeat(32), target: true, root: false,
  context: {documentKey, route: '/', navigation: 0, revision: 2}};
const definition = {id: 'component', title: 'Component', className: 'Component', confidence: 1, signature: [], reasons: [],
  instances: [{id: 'one', root: row, name: 'first'}], children: [], members: [
    {...row, optional: false, observations: [{instanceId: 'one', referenceId, checks: {[candidate.id]: validation}}]},
  ]};

const examples: {[K in keyof TabReplies]: [Extract<TabRequest, {type: K}>, TabReplies[K], unknown]} = {
  POM_SCAN: [{type: 'POM_SCAN', settings, tracked: page.staleIds}, page, {...page, documentKey: undefined}],
  POM_FRAME_WAIT: [{type: 'POM_FRAME_WAIT', ...frame, settings}, [...path], [{...path[0], kind: 'shadow'}]],
  POM_FRAME_ANNOUNCE: [{type: 'POM_FRAME_ANNOUNCE', ...frame}, true, 'true'],
  POM_HIGHLIGHT: [{type: 'POM_HIGHLIGHT', id: referenceId}, {ok: false}, {ok: 1}],
  POM_IMPORTED_CHECK: [{type: 'POM_IMPORTED_CHECK', documentKey, locators: [locator]}, [0], [-1]],
  POM_LIBRARY_SELECTORS: [{type: 'POM_LIBRARY_SELECTORS', id: referenceId}, [{by: 'role', role: 'button', value: 'Add to cart'}, {by: 'test_id', value: 'add'}],
    [{by: 'script', value: 'alert(1)'}]],
  POM_COMPONENT_DISCOVER: [{type: 'POM_COMPONENT_DISCOVER', documentKey, settings}, [definition], [{...definition, members: [{}]}]],
  POM_COMPONENT_DEFINE: [{type: 'POM_COMPONENT_DEFINE', documentKey, settings, references: [referenceId]}, definition,
    {...definition, instances: []}],
  POM_COMPONENT_HIGHLIGHT: [{type: 'POM_COMPONENT_HIGHLIGHT', documentKey, references: [referenceId]}, false, {}],
  POM_COMPONENT_PAGE_ELEMENT: [{type: 'POM_COMPONENT_PAGE_ELEMENT', documentKey, settings, referenceId}, row,
    {...row, referenceId: 'doc:3'}],
  POM_COMPONENT_LINK: [{type: 'POM_COMPONENT_LINK', documentKey, settings, parents: [referenceId], children: ['doc:2'], multiple: false},
    {locator, observations: [{parentReference: referenceId, childReferences: ['doc:2']}]},
    {locator, observations: [{parentReference: referenceId, childReferences: ['doc:3']}]}],
  POM_RUNTIME_MARK: [{type: 'POM_RUNTIME_MARK', documentKey, referenceId}, marker, {...marker, context: {...marker.context, documentKey: 'other'}}],
  POM_RUNTIME_RELEASE: [{type: 'POM_RUNTIME_RELEASE', attribute: marker.attribute}, false, 0],
};

for (const [name, [request, reply, malformed]] of Object.entries(examples)) {
  it('checks both directions of ' + name, () => {
    expect(readTabRequest(request)).toEqual(request);
    expect(readTabReply(request, reply)).toEqual(reply);
    expect(() => readTabReply(request, malformed)).toThrow(/Invalid response/);
    expect(() => readTabReply(request, undefined)).toThrow();
  });
}

it('rejects malformed requests before dispatch', () => {
  for (const input of [null, [], {type: 'POM_UNKNOWN'}, {type: 'POM_SCAN', settings: {}},
    {type: 'POM_SCAN', tracked: [1]}, {type: 'POM_SCAN', path: [{kind: 'frame'}]},
    {type: 'POM_COMPONENT_DEFINE', settings, documentKey, references: []},
    {type: 'POM_RUNTIME_MARK', documentKey, shared: {attribute: 'id'}},
    {type: 'POM_FRAME_ANNOUNCE', ...frame, origin: 'https://example.test/path'},
    {type: 'POM_WORKFLOW_MATCH', documentKey, steps: [{action: 'click'}]},
    {type: 'POM_LIBRARY_SELECTORS', id: 3},
    {type: 'POM_IMPORTED_CHECK', documentKey, locators: [{strategy: 'role', role: ['button'], name: 'Go'}]},
  ]) expect(readTabRequest(input)).toBeUndefined();
});

it('preserves live references and rejects unsafe scan data before merging', () => {
  const request = examples.POM_SCAN[0];
  const live = {...page, contexts: [{path, state: 'accessible'}]};
  expect(readTabReply(request, live)).toEqual(live);
  for (const patch of [{elements: [row, row]}, {elements: [{...row, value: 'unexpected'}]}, {elements: [{...row, referenceId: 'other:1'}]},
    {elements: [{...row, candidates: [{...candidate, runtime: {freshness: 'current'}}]}]},
    {elements: [{...row, candidates: [{...candidate, locator: {strategy: 'script'}}]}]},
    {generation: {}}, {application: {route: page.url, stateLabel: 'Login'}}, {contexts: [{path: [{}], state: 'accessible'}]}, {staleIds: [referenceId]}]) {
    expect(() => readTabReply(request, {...page, ...patch})).toThrow();
  }
});

it('binds marker identity and target flags to the request', () => {
  const request = examples.POM_RUNTIME_MARK[0];
  expect(readTabReply(request, null)).toBeNull();
  expect(() => readTabReply(request, {...marker, target: false})).toThrow();
  expect(() => readTabReply({...request, shared: marker}, {...marker, nonce: 'c'.repeat(32)})).toThrow();
});

it('keeps document targeting and refuses malformed transport replies', async () => {
  const sendMessage = vi.fn().mockResolvedValueOnce(page).mockResolvedValueOnce({elements: []});
  vi.stubGlobal('chrome', {tabs: {sendMessage}});
  try {
    const request = examples.POM_SCAN[0];
    const result = await sendToTab(7, request, {documentId: 'frame'});
    expectTypeOf(result).toEqualTypeOf<ScanReply>();
    expect(result).toEqual(page);
    expect(sendMessage).toHaveBeenCalledWith(7, request, {documentId: 'frame'});
    await expect(sendToTab(7, request, {frameId: 0})).rejects.toThrow();
  } finally {
    vi.unstubAllGlobals();
  }
});

it('accepts only runtime notifications for the stated document revision', () => {
  const event = {type: 'POM_RUNTIME_CHANGED', documentKey, context: marker.context};
  expect(isRuntimeChanged(event)).toBe(true);
  expect(isRuntimeChanged({...event, documentKey: 'other'})).toBe(false);
  expect(isRuntimeChanged({...event, context: {...marker.context, revision: -1}})).toBe(false);
  expect(readTabRequest(event)).toBeUndefined();
});
