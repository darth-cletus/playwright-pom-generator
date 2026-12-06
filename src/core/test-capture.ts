import {id, type SavedTarget} from './project';
import {readRecordedStep, readRecordingIdentity, recordingRoute, workflowLimit, type RecordedStep} from './workflow';

export type CaptureInsertion = {kind: 'append'} | {kind: 'before' | 'after'; anchor: string};
export type CaptureChoice = {index: number} & (
  | {kind: 'omit'}
  | {kind: 'navigation'; mode: 'observed' | 'wait' | 'goto'}
  | {kind: 'target'; target: SavedTarget; parameter?: string; automatic?: true}
  | {kind: 'stage'; target: SavedTarget; newPage: boolean; parameter?: string; automatic?: true}
);
export interface DraftCapture {
  id: string;
  insertion: CaptureInsertion;
  status: 'open' | 'review';
  steps: RecordedStep[];
  choices: CaptureChoice[];
}
export interface CaptureStart {
  project: string;
  draft: string;
  test: string;
  version: number;
  insertion: CaptureInsertion;
}
export interface CaptureOwner {id: string; project: string; test: string; draft: string; version: number}

function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Invalid capture record.');
  return value as Record<string, unknown>;
}

function captureStep(input: unknown): RecordedStep {
  const authored = record(input);
  const safe = readRecordedStep({...authored, parameter: undefined});
  const {action, locator, tag, key} = safe;
  // The structural reader copies locator fields. Portable reading then validates replay metadata.
  const step = readRecordedStep({action, locator, tag, key,
    route: recordingRoute(authored.route), popup: authored.popup,
    navigation: authored.navigation, path: authored.path}, true);
  const identity = action !== 'navigation' && readRecordingIdentity(authored.identity);
  return identity ? {...step, identity} : step;
}

export function readCaptureInsertion(input: unknown): CaptureInsertion {
  const insertion = record(input);
  if (insertion.kind === 'append') return {kind: insertion.kind};
  if (insertion.kind === 'before' || insertion.kind === 'after') return {kind: insertion.kind, anchor: id(insertion.anchor)};
  throw Error('Choose a supported recording insertion.');
}

function captureChoice(input: unknown, length: number): CaptureChoice {
  const value = record(input);
  const {kind, index} = value;
  if (typeof index !== 'number' || !Number.isSafeInteger(index) || index < 0 || index >= length) throw Error('Invalid capture position.');
  if (kind === 'omit') return {kind, index};
  if (kind === 'navigation') {
    if (value.mode !== 'observed' && value.mode !== 'wait' && value.mode !== 'goto') throw Error('Invalid navigation choice.');
    return {kind, index, mode: value.mode};
  }
  if (kind !== 'target' && kind !== 'stage') throw Error('Choose a reviewed target.');
  const target = record(value.target);
  const parameter = value.parameter;
  if (parameter !== undefined && (typeof parameter !== 'string' || !/^[a-z][a-z0-9_]{0,47}$/.test(parameter))) {
    throw Error('Use a supported input parameter name.');
  }
  const choice = {index, target: {page: id(target.page), element: id(target.element)}, ...(parameter === undefined ? {} : {parameter}),
    ...(value.automatic === true && {automatic: true as const})};
  return kind === 'target' ? {...choice, kind} : {...choice, kind, newPage: value.newPage === true};
}

export function readDraftCapture(input: unknown): DraftCapture {
  const value = record(input);
  if (value.status !== 'open' && value.status !== 'review') throw Error('Invalid capture state.');
  if (!Array.isArray(value.steps) || value.steps.length > workflowLimit || !Array.isArray(value.choices) || value.choices.length > value.steps.length) {
    throw Error('Capture exceeded its supported bounds.');
  }
  const steps = value.steps.map(captureStep);
  const choices = value.choices.map(item => captureChoice(item, steps.length));
  if (new Set(choices.map(item => item.index)).size !== choices.length) throw Error('Capture has competing review choices.');
  return {id: id(value.id), insertion: readCaptureInsertion(value.insertion), status: value.status, steps, choices};
}

export function captureEntryId(capture: string, index: number): string {
  return capture.slice(0, 24) + index.toString(16).padStart(12, '0');
}
