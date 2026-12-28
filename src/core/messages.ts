import type {ComponentDefinition, ComponentLink} from './components';
import {readContextPath, type ContextBoundary} from './context';
import type {ApplicationRevision} from './lifecycle';
import {readSettings} from './inspector';
import {locatorIsValid, type Locator, type LocatorSettings} from './locator';
import type {ElementModel, PageModel} from './model';
import type {Correlation} from './runtime';
import {readRecordedStep, workflowLimit, type RecordedStep} from './workflow';

type DocumentRequest = {documentKey: string};
type Configured = DocumentRequest & {settings: LocatorSettings};
type FrameSignal = {nonce: string; origin: string};
export type SharedMarker = Pick<Correlation, 'attribute' | 'nonce'>;
export type ScanReply = PageModel & {documentKey: string; staleIds?: string[]};
export type LinkReply = Required<Pick<ComponentLink, 'locator' | 'observations'>>;

export type TabRequest =
  | ({type: 'POM_FRAME_WAIT'; settings: LocatorSettings} & FrameSignal)
  | ({type: 'POM_FRAME_ANNOUNCE'} & FrameSignal)
  | {type: 'POM_SCAN'; settings?: LocatorSettings; embedded?: boolean; path?: ContextBoundary[]; tracked?: string[]}
  | ({type: 'POM_WORKFLOW_MATCH'; steps: RecordedStep[]} & DocumentRequest)
  | ({type: 'POM_IMPORTED_CHECK'; locators: Locator[]; highlight?: boolean} & DocumentRequest)
  | ({type: 'POM_COMPONENT_DISCOVER'} & Configured)
  | ({type: 'POM_COMPONENT_DEFINE'; references: string[]} & Configured)
  | ({type: 'POM_COMPONENT_PAGE_ELEMENT'; referenceId: string} & Configured)
  | ({type: 'POM_COMPONENT_HIGHLIGHT'; references: string[]} & DocumentRequest)
  | ({type: 'POM_COMPONENT_LINK'; parents: string[]; children: string[]; multiple: boolean} & Configured)
  | ({type: 'POM_RUNTIME_MARK'; referenceId?: string; scopeId?: string; shared?: SharedMarker} & DocumentRequest)
  | {type: 'POM_RUNTIME_RELEASE'; attribute: string}
  | {type: 'POM_HIGHLIGHT'; id: string};

export interface TabReplies {
  POM_FRAME_WAIT: ContextBoundary[] | null;
  POM_FRAME_ANNOUNCE: boolean;
  POM_SCAN: ScanReply;
  POM_WORKFLOW_MATCH: (string | null)[] | null;
  POM_IMPORTED_CHECK: (number | null)[];
  POM_COMPONENT_DISCOVER: ComponentDefinition[];
  POM_COMPONENT_DEFINE: ComponentDefinition | null;
  POM_COMPONENT_PAGE_ELEMENT: ElementModel | null;
  POM_COMPONENT_HIGHLIGHT: boolean;
  POM_COMPONENT_LINK: LinkReply | null;
  POM_RUNTIME_MARK: Correlation | null;
  POM_RUNTIME_RELEASE: boolean;
  POM_HIGHLIGHT: {ok: boolean};
}

export function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

export function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item: unknown) => typeof item === 'string');
}

function references(value: unknown): value is string[] {
  return strings(value) && value.length > 0 && value.length <= 30;
}

export function validLocator(value: unknown): value is Locator {
  return record(value) && locatorIsValid(value as Locator);
}

export function readTabRequest(input: unknown): TabRequest | undefined {
  if (!record(input)) return;
  const {type, nonce, origin, documentKey, referenceId, scopeId, embedded, tracked, highlight} = input;
  switch (type) {
    case 'POM_FRAME_WAIT':
    case 'POM_FRAME_ANNOUNCE': {
      if (!frameNonce(nonce) || !frameOrigin(origin)) return;
      if (type === 'POM_FRAME_ANNOUNCE') return {type, nonce, origin};
      const settings = readSettings(input.settings);
      return settings && {type, nonce, origin, settings};
    }
    case 'POM_SCAN': {
      const settings = readSettings(input.settings);
      const path = readContextPath(input.path);
      if ((input.settings !== undefined && !settings) || (input.path !== undefined && !path) ||
        (tracked !== undefined && !strings(tracked)) || (embedded !== undefined && typeof embedded !== 'boolean')) return;
      return {type, settings, path, tracked, embedded};
    }
    case 'POM_HIGHLIGHT':
      if (typeof input.id === 'string') return {type, id: input.id};
      return;
    case 'POM_RUNTIME_RELEASE':
      if (typeof input.attribute === 'string' && /^data-pom-validation-[a-f0-9]{32}$/.test(input.attribute)) {
        return {type, attribute: input.attribute};
      }
      return;
  }
  if (typeof documentKey !== 'string' || !documentKey) return;
  switch (type) {
    case 'POM_RUNTIME_MARK': {
      const shared = readSharedMarker(input.shared);
      if ((input.shared !== undefined && !shared) || (referenceId !== undefined && typeof referenceId !== 'string') ||
        (scopeId !== undefined && typeof scopeId !== 'string')) return;
      return {type, documentKey, referenceId, scopeId, shared};
    }
    case 'POM_IMPORTED_CHECK':
      if (Array.isArray(input.locators) && input.locators.length <= 100 && input.locators.every(validLocator) &&
        (highlight === undefined || typeof highlight === 'boolean')) return {type, documentKey, locators: input.locators, highlight};
      return;
    case 'POM_WORKFLOW_MATCH':
      if (!Array.isArray(input.steps) || input.steps.length > workflowLimit) return;
      try {return {type, documentKey, steps: input.steps.map((step: unknown) => readRecordedStep(step))};}
      catch {return;}
    case 'POM_COMPONENT_HIGHLIGHT':
      if (references(input.references)) return {type, documentKey, references: input.references};
      return;
  }
  const settings = readSettings(input.settings);
  if (!settings) return;
  switch (type) {
    case 'POM_COMPONENT_DISCOVER': return {type, documentKey, settings};
    case 'POM_COMPONENT_DEFINE':
      if (references(input.references)) return {type, documentKey, settings, references: input.references};
      return;
    case 'POM_COMPONENT_PAGE_ELEMENT':
      if (typeof referenceId === 'string') return {type, documentKey, settings, referenceId};
      return;
    case 'POM_COMPONENT_LINK':
      if (references(input.parents) && references(input.children) && typeof input.multiple === 'boolean') {
        return {type, documentKey, settings, parents: input.parents, children: input.children, multiple: input.multiple};
      }
  }
}

export const frameNonce = (value: unknown): value is string => typeof value === 'string' && /^[a-f0-9-]{36}$/i.test(value);

export function frameOrigin(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 320) return false;
  try {
    const url = new URL(value);
    return /^https?:$/.test(url.protocol) && url.origin === value;
  } catch {
    return false;
  }
}

export function readSharedMarker(value: unknown): SharedMarker | undefined {
  const marker = value as Partial<SharedMarker> | null;
  if (typeof marker?.attribute !== 'string' || !/^data-pom-validation-[a-f0-9]{32}$/.test(marker.attribute) ||
    typeof marker.nonce !== 'string' || !/^[a-f0-9]{32}$/.test(marker.nonce)) return;
  return {attribute: marker.attribute, nonce: marker.nonce};
}

export interface RuntimeChanged {
  type: 'POM_RUNTIME_CHANGED';
  documentKey: string;
  context: ApplicationRevision;
}

export function isRevision(value: unknown, documentKey: string): value is ApplicationRevision {
  return record(value) && value.documentKey === documentKey && typeof value.route === 'string' &&
    value.route.length <= 1024 && typeof value.navigation === 'number' && Number.isSafeInteger(value.navigation) &&
    value.navigation >= 0 && typeof value.revision === 'number' && Number.isSafeInteger(value.revision) && value.revision >= 0;
}

export function isRuntimeChanged(value: unknown): value is RuntimeChanged {
  return record(value) && value.type === 'POM_RUNTIME_CHANGED' && typeof value.documentKey === 'string' &&
    !!value.documentKey && isRevision(value.context, value.documentKey);
}
