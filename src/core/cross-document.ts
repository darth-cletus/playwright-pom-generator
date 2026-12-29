import {readPdfProfile, type PdfProfile} from './pdf-profile';
import {readXlsxProfile, type XlsxProfile} from './xlsx-profile';
/** The steps a cross-document plan binds to. The download-check feature is hidden until the contract describes it. */
type Workflow = {steps: readonly ({action?: string; approved?: boolean} | undefined)[]};

export type DocumentProfile = {id: string; name: string; maxBytes: number} &
  ({format: 'pdf'; profile: PdfProfile} | {format: 'xlsx'; profile: XlsxProfile});
export type DocumentArtifact = DocumentProfile & {step: number};
export interface DocumentReference {artifact: string; extraction?: string}
export interface FieldMapping {left: string; right: string; caseInsensitive?: boolean}
export interface FieldComparison extends FieldMapping {operator: typeof operators[number]; tolerance?: string}
export interface DocumentAssertion {
  id: string;
  mode: typeof modes[number];
  left: DocumentReference;
  right: DocumentReference;
  keys: FieldMapping[];
  fields: FieldComparison[];
  expectedCount?: number;
}
export interface CrossDocumentPlan {schemaVersion: 1; artifacts: DocumentArtifact[]; assertions: DocumentAssertion[]}

const modes = ['scalar', 'exact', 'leftContained', 'rightContained'] as const;
const operators = ['equals', 'notEquals', 'greaterThan', 'atLeast', 'lessThan', 'atMost'] as const;
const numeric = new Set(['integer', 'decimal', 'currency', 'percentage']);
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(value);
function object(value: unknown, allowed: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw Error('Expected a cross-document configuration object.');
  if (Object.keys(value).some(key => !allowed.split(' ').includes(key))) {
    throw Error('Unsupported cross-document configuration property.');
  }
  return value as Record<string, unknown>;
}
function list(value: unknown, min: number, max: number): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max) {
    throw Error(`Expected ${min} to ${max} entries in the cross-document list.`);
  }
  return value;
}
function unique(entries: {id: string}[]) {
  if (new Set(entries.map(entry => entry.id)).size !== entries.length) throw Error('Use distinct artifact and assertion identifiers.');
}

export function readCrossDocumentConfiguration<Binding extends {step: number} | {source: string}>(
  value: unknown, field: 'step' | 'source', readBinding: (value: unknown) => Binding,
): {schemaVersion: 1; artifacts: (DocumentProfile & Binding)[]; assertions: DocumentAssertion[]} {
  const plan = object(value, 'schemaVersion artifacts assertions');
  if (plan.schemaVersion !== 1) throw Error('Unsupported cross-document plan version.');
  const artifacts = list(plan.artifacts, 2, 8).map((entry): DocumentProfile & Binding => {
    const artifact = object(entry, 'id name maxBytes format profile ' + field);
    const {id: key, name, maxBytes, format, profile} = artifact;
    if (!id(key) || typeof name !== 'string' || !name.trim() || name.length > 100 ||
      typeof maxBytes !== 'number' || !Number.isSafeInteger(maxBytes) || maxBytes < 1 || maxBytes > 10_485_760) {
      throw Error('Give each artifact an identifier, name and byte limit.');
    }
    const binding = readBinding(artifact[field]);
    const base = {id: key, name, maxBytes};
    if (format === 'pdf') return Object.assign({...base, format: 'pdf' as const, profile: readPdfProfile(profile)}, binding);
    if (format === 'xlsx') return Object.assign({...base, format: 'xlsx' as const, profile: readXlsxProfile(profile)}, binding);
    throw Error('Use a PDF or XLSX extraction profile.');
  });
  unique(artifacts);
  if (artifacts.some(artifact => artifact.profile.checks.some(check => check.variable !== undefined || !('field' in check.target)))) {
    throw Error('Cross-document profiles support extraction and presence checks. Put value comparisons in the assertion.');
  }
  return {schemaVersion: 1, artifacts, assertions: readDocumentAssertions(plan.assertions, id, artifacts)};
}

export function readDocumentAssertions(input: unknown, readId: (value: unknown) => value is string,
  profiles?: DocumentProfile[]): DocumentAssertion[] {
  const assertions = list(input, 1, 20).map((entry): DocumentAssertion => {
    const {id: key, mode, left, right, keys, fields, expectedCount} = object(entry, 'id mode left right keys fields expectedCount');
    if (!readId(key) || !modes.includes(mode as DocumentAssertion['mode'])) throw Error('Choose an assertion identifier and comparison mode.');
    const scalar = mode === 'scalar';
    function resolve(input: unknown) {
      const {artifact, extraction} = object(input, 'artifact extraction');
      if (!readId(artifact)) throw Error('Select an artifact by identifier.');
      const profile = profiles?.find(item => item.id === artifact)?.profile;
      if (profiles && !profile) throw Error(`Unknown artifact ${artifact}.`);
      if (!profile) {
        if (scalar ? extraction !== undefined : !id(extraction)) throw Error('Choose a valid extraction reference.');
        return {reference: {artifact, ...(typeof extraction === 'string' ? {extraction} : {})}, columns: undefined};
      }
      if (scalar && extraction === undefined) return {reference: {artifact}, columns: profile.fields};
      const table = profile.tables.find(item => item.id === extraction);
      if (scalar || !table) throw Error('Select an existing table extraction for a keyed comparison.');
      return {reference: {artifact, extraction: table.id}, columns: table.columns};
    }
    const a = resolve(left), b = resolve(right);
    if (a.reference.artifact === b.reference.artifact) throw Error('Choose two distinct artifacts.');
    function mapping(input: unknown, isKey: boolean): FieldMapping | FieldComparison {
      const {left, right, caseInsensitive, operator, tolerance} = object(input, 'left right caseInsensitive operator tolerance');
      const l = a.columns?.find(item => item.id === left), r = b.columns?.find(item => item.id === right);
      if (!id(left) || !id(right) || (profiles && (!l || !r || (l.type !== r.type && !(numeric.has(l.type) && numeric.has(r.type) &&
        ![l.type, r.type].includes('percentage')))))) throw Error('Map existing fields with compatible extraction types.');
      if (caseInsensitive !== undefined && (typeof caseInsensitive !== 'boolean' || (l && l.type !== 'string'))) {
        throw Error('Case folding applies only to string fields.');
      }
      const base = {left, right, ...(caseInsensitive ? {caseInsensitive} : {})};
      if (isKey) {
        if (operator !== undefined || tolerance !== undefined) throw Error('Key mappings do not take operators or tolerances.');
        return base;
      }
      const op = operator as FieldComparison['operator'];
      if (!operators.includes(op) || (l && !['equals', 'notEquals'].includes(op) &&
        !numeric.has(l.type) && !['date', 'datetime', 'time'].includes(l.type))) {
        throw Error('Choose an operator compatible with the mapped extraction types.');
      }
      if (tolerance !== undefined && (op !== 'equals' || (l && !numeric.has(l.type)) ||
        typeof tolerance !== 'string' || !/^\d{1,18}(?:\.\d{1,12})?$/.test(tolerance))) {
        throw Error('Use a nonnegative decimal tolerance for numeric equality.');
      }
      return {...base, operator: op, ...(typeof tolerance === 'string' ? {tolerance} : {})};
    }
    if (expectedCount !== undefined && (scalar || typeof expectedCount !== 'number' ||
      !Number.isSafeInteger(expectedCount) || expectedCount < 1 || expectedCount > 500)) {
      throw Error('Set an expected matched record count between 1 and 500.');
    }
    const keyMappings = list(keys, scalar ? 0 : 1, scalar ? 0 : 8).map(item => mapping(item, true));
    if (new Set(keyMappings.map(item => item.left)).size !== keyMappings.length ||
      new Set(keyMappings.map(item => item.right)).size !== keyMappings.length) throw Error('Map each key component once.');
    return {id: key, mode: mode as DocumentAssertion['mode'], left: a.reference, right: b.reference, keys: keyMappings,
      fields: list(fields, 1, scalar ? 1 : 20).map(item => mapping(item, false) as FieldComparison),
      ...(typeof expectedCount === 'number' ? {expectedCount} : {})};
  });
  unique(assertions);
  return assertions;
}

export function readCrossDocumentPlan(value: unknown, workflow: Workflow): CrossDocumentPlan {
  const plan = readCrossDocumentConfiguration(value, 'step', step => {
    if (typeof step !== 'number' || !Number.isSafeInteger(step) || step < 1) {
      throw Error('Choose a reviewed download step for each artifact.');
    }
    const target = workflow.steps[step - 1];
    if (target?.action !== 'download' || !target.approved) throw Error('Artifact steps must be reviewed download actions.');
    return {step};
  });
  plan.artifacts.sort((left, right) => left.step - right.step);
  if (plan.artifacts.some((artifact, index) => artifact.step !== workflow.steps.length - plan.artifacts.length + index + 1)) {
    throw Error('Bind each final reviewed download step to one distinct artifact.');
  }
  return plan;
}
