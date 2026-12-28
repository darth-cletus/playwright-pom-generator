import {readContextPath, type BrowsingContext} from './context';
import {locatorKey, type Candidate, type Validation} from './locator';
import {frameOrigin, isRevision, readSharedMarker, record, strings, validLocator,
  type ScanReply, type TabReplies, type TabRequest} from './messages';
import type {ElementModel} from './model';
import type {ComponentDefinition} from './components';
import type {Selector} from './library/types';

const selectorKinds = new Set(['role', 'label', 'text', 'placeholder', 'test_id', 'css', 'xpath']);

function selector(value: unknown): value is Selector {
  if (!record(value) || typeof value.by !== 'string' || !selectorKinds.has(value.by) ||
    typeof value.value !== 'string' || !value.value || value.value.length > 4096) return false;
  return value.by === 'role' ? typeof value.role === 'string' && /^[a-z]+$/.test(value.role) : value.role === undefined;
}

function invalid(): never {
  throw Error('Invalid response from the active document. Scan the page again.');
}

function only(value: Record<string, unknown>, fields: readonly string[]) {
  return Object.keys(value).every(key => fields.includes(key));
}

function count(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
}

function reference(value: unknown, documentKey: string): value is string {
  return typeof value === 'string' && value.startsWith(documentKey + ':') &&
    /^[1-9][0-9]*$/.test(value.slice(documentKey.length + 1));
}

function validation(value: unknown): value is Validation {
  return record(value) && only(value, ['method', 'status', 'count', 'matchesTarget']) && typeof value.method === 'string' && typeof value.status === 'string' &&
    ['dom-css', 'semantic-approximation', 'none'].includes(value.method) &&
    ['unique-target', 'ambiguous', 'no-match', 'wrong-target', 'unvalidated', 'error'].includes(value.status) &&
    (value.count === undefined || count(value.count)) &&
    (value.matchesTarget === undefined || typeof value.matchesTarget === 'boolean');
}

function candidate(value: unknown): value is Candidate {
  return record(value) && only(value, ['id', 'locator', 'basis', 'score', 'warnings', 'explanations', 'validation', 'priorCount']) &&
    validLocator(value.locator) && value.id === locatorKey(value.locator) &&
    typeof value.basis === 'string' && Number.isFinite(value.score) && strings(value.warnings) &&
    strings(value.explanations) && validation(value.validation) &&
    (value.priorCount === undefined || count(value.priorCount));
}

function context(value: unknown): value is BrowsingContext {
  if (!record(value) || !only(value, ['path', 'state', 'origin']) || !Array.isArray(value.path) || value.path.length > 4 ||
    (value.state !== 'accessible' && value.state !== 'ambiguous' && value.state !== 'unavailable') ||
    (value.origin !== undefined && !frameOrigin(value.origin))) return false;
  // An unavailable or ambiguous boundary can legitimately lack a unique owner.
  return value.path.every((step: unknown) => record(step) && (step.kind === 'frame' || step.kind === 'shadow') &&
    typeof step.tag === 'string' && /^[a-z][a-z0-9-]{0,70}$/.test(step.tag) &&
    (step.owner === undefined ? value.state !== 'accessible' : validLocator(step.owner) && step.owner.strategy === 'css'));
}

const rowFields = ['id', 'referenceId', 'name', 'label', 'tag', 'action', 'selected', 'choice', 'scopeKey', 'context', 'candidates'];
const memberFields = [...rowFields, 'optional', 'observations'];

function element(value: unknown, key: string, fields = rowFields): value is ElementModel {
  return record(value) && only(value, fields) && typeof value.id === 'string' && !!value.id && reference(value.referenceId, key) &&
    typeof value.name === 'string' && typeof value.label === 'string' && typeof value.tag === 'string' &&
    typeof value.action === 'string' &&
    ['click', 'dblclick', 'fill', 'clear', 'press', 'check', 'uncheck', 'select', 'upload', 'read', 'assert'].includes(value.action) &&
    typeof value.selected === 'boolean' && value.choice === null &&
    (value.scopeKey === undefined || typeof value.scopeKey === 'string') &&
    (value.context === undefined || context(value.context)) &&
    Array.isArray(value.candidates) && value.candidates.length <= 100 && value.candidates.every(candidate);
}

// Import readers remove document-scoped identities. Scans need those identities for later picks and validation.
function scan(value: unknown, request: Extract<TabRequest, {type: 'POM_SCAN'}>): ScanReply {
  if (!record(value) || typeof value.documentKey !== 'string' || !value.documentKey ||
    value.components !== undefined || value.generation !== undefined || value.schemaVersion !== undefined ||
    typeof value.url !== 'string' || typeof value.className !== 'string' || !Array.isArray(value.elements)) invalid();
  const {documentKey, url, className, elements, contexts, staleIds, application} = value;
  if ((request.embedded && elements.length > 500) ||
    !elements.every((row: unknown): row is ElementModel => element(row, documentKey)) ||
    new Set(elements.map(row => row.id)).size !== elements.length ||
    new Set(elements.map(row => row.referenceId)).size !== elements.length) invalid();
  const page: ScanReply = {documentKey, url, className, elements};
  if (contexts !== undefined) {
    if (!Array.isArray(contexts) || contexts.length > 64 || !contexts.every(context)) invalid();
    page.contexts = contexts;
  }
  if (staleIds !== undefined) {
    const tracked = new Set(request.tracked);
    if (!strings(staleIds) || !staleIds.every(id => reference(id, documentKey) && tracked.has(id))) invalid();
    page.staleIds = staleIds;
  }
  // Scans no longer carry an application state label; refuse one rather than pass it on unchecked.
  if (application !== undefined) invalid();
  return page;
}

function component(value: unknown, key: string): value is ComponentDefinition {
  if (!record(value) || !only(value, ['id', 'title', 'className', 'signature', 'confidence', 'reasons', 'members', 'instances', 'collection', 'children']) ||
    typeof value.id !== 'string' || typeof value.title !== 'string' ||
    typeof value.className !== 'string' || !strings(value.signature) || !strings(value.reasons) ||
    !Number.isFinite(value.confidence) || !Array.isArray(value.instances) || !value.instances.length ||
    value.instances.length > 30 || !Array.isArray(value.members) || value.members.length > 60 ||
    !Array.isArray(value.children) || value.children.length) return false;
  const ids = new Set<string>();
  const roots = new Set<string>();
  for (const item of value.instances as unknown[]) {
    if (!record(item) || typeof item.id !== 'string' || ids.has(item.id) || !element(item.root, key) ||
      typeof item.name !== 'string' || (item.key !== undefined && typeof item.key !== 'string')) return false;
    if (!item.root.referenceId || roots.has(item.root.referenceId)) return false;
    roots.add(item.root.referenceId);
    ids.add(item.id);
  }
  const group = value.collection;
  if (group !== undefined && (!record(group) || !validLocator(group.locator) || !count(group.count) ||
    (group.parameter !== undefined && (!record(group.parameter) || typeof group.parameter.name !== 'string' ||
      group.parameter.role !== 'heading')))) return false;
  return value.members.every((member: unknown) => {
    if (!record(member) || !element(member, key, memberFields) || typeof member.optional !== 'boolean' ||
      !Array.isArray(member.observations) || member.observations.length !== ids.size) return false;
    const remaining = new Set(ids);
    return member.observations.every((item: unknown) => {
      if (!record(item) || typeof item.instanceId !== 'string' || !remaining.delete(item.instanceId) ||
        (item.referenceId !== undefined && !reference(item.referenceId, key))) return false;
      const checks = item.checks;
      return record(checks) && Object.values(checks).every(validation) &&
        member.candidates.every(candidate => Object.hasOwn(checks, candidate.id));
    });
  });
}

export function readTabReply<R extends TabRequest>(request: R, value: unknown): TabReplies[R['type']];
export function readTabReply(request: TabRequest, value: unknown): TabReplies[keyof TabReplies] {
  switch (request.type) {
    case 'POM_SCAN': return scan(value, request);
    case 'POM_HIGHLIGHT':
      if (!record(value) || typeof value.ok !== 'boolean') invalid();
      return {ok: value.ok};
    case 'POM_LIBRARY_SELECTORS':
      if (!Array.isArray(value) || value.length > 10 || !value.every(selector)) invalid();
      return value;
    case 'POM_FRAME_ANNOUNCE':
    case 'POM_COMPONENT_HIGHLIGHT':
    case 'POM_RUNTIME_RELEASE':
      return typeof value === 'boolean' ? value : invalid();
    case 'POM_FRAME_WAIT': {
      if (value === null) return null;
      const path = readContextPath(value);
      return path?.at(-1)?.kind === 'frame' ? path : invalid();
    }
    case 'POM_IMPORTED_CHECK':
      if (!Array.isArray(value) || value.length !== request.locators.length ||
        !value.every((n: unknown): n is number | null => n === null || count(n))) invalid();
      return value;
    case 'POM_COMPONENT_PAGE_ELEMENT':
      if (value === null) return null;
      return element(value, request.documentKey) && value.referenceId === request.referenceId ? value : invalid();
    case 'POM_COMPONENT_DEFINE':
      if (value === null) return null;
      return component(value, request.documentKey) && value.instances.length === new Set(request.references).size &&
        value.instances.every(item => item.root.referenceId && request.references.includes(item.root.referenceId)) ? value : invalid();
    case 'POM_COMPONENT_DISCOVER':
      if (!Array.isArray(value) || value.length > 12 ||
        !value.every((item: unknown): item is ComponentDefinition => component(item, request.documentKey))) invalid();
      return value;
    case 'POM_COMPONENT_LINK': {
      if (value === null) return null;
      const parents = new Set(request.parents);
      if (!record(value) || !validLocator(value.locator) || !Array.isArray(value.observations) ||
        value.observations.length !== parents.size) invalid();
      const observations = value.observations.map((item: unknown) => {
        if (!record(item) || typeof item.parentReference !== 'string' || !parents.delete(item.parentReference) ||
          !strings(item.childReferences) || !item.childReferences.length ||
          (!request.multiple && item.childReferences.length !== 1) ||
          !item.childReferences.every(id => request.children.includes(id))) invalid();
        return {parentReference: item.parentReference, childReferences: item.childReferences};
      });
      return {locator: value.locator, observations};
    }
    case 'POM_RUNTIME_MARK': {
      if (value === null) return null;
      const marker = readSharedMarker(value);
      if (!marker || !record(value) || value.target !== !!request.referenceId || value.root !== !!request.scopeId ||
        (request.shared && (marker.attribute !== request.shared.attribute || marker.nonce !== request.shared.nonce))) invalid();
      const ctx = value.context;
      if (!isRevision(ctx, request.documentKey)) invalid();
      return {...marker, target: !!request.referenceId, root: !!request.scopeId,
        context: {documentKey: request.documentKey, route: ctx.route, navigation: ctx.navigation, revision: ctx.revision}};
    }
  }
}
