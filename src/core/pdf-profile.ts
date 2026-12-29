export const pdfDependency = 'pypdf==7.2.0';

export type PdfValueType = 'string' | 'integer' | 'decimal' | 'currency' | 'percentage' | 'date' | 'boolean';
interface PdfFieldBase {
  id: string;
  type: PdfValueType;
  required: boolean;
}
export type PdfField = PdfFieldBase & ({strategy: 'region'; page: number; box: [number, number, number, number]} |
  {strategy: 'label' | 'regex' | 'form'; match: string; nextLine?: boolean;
  page?: number;
});
export interface PdfTable {
  id: string;
  columns: {id: string; header: string; type: PdfValueType}[];
  key: string;
  rowCount?: number;
}
type PdfTarget = {field: string} | {table: string; keyVariable: string; column: string};
export interface PdfCheck {
  target: PdfTarget;
  operator: 'present' | 'equals' | 'notEquals' | 'contains' | 'matches' | 'atLeast' | 'atMost';
  variable?: string;
  tolerance?: string;
}
export interface PdfProfile {
  schemaVersion: 1;
  pages?: number[];
  pageCount?: number;
  requiredText: string[];
  prohibitedText?: string[];
  fields: PdfField[];
  tables: PdfTable[];
  checks: PdfCheck[];
}

const kinds = new Set<PdfValueType>(['string', 'integer', 'decimal', 'currency', 'percentage', 'date', 'boolean']);
const orderedKinds = new Set<PdfValueType>(['integer', 'decimal', 'currency', 'percentage', 'date']);
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const symbol = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(value);
const environment = (value: unknown): value is string => typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(value);
const page = (value: unknown): value is number => typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= 50;
const text = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 160;
const type = (value: unknown): value is PdfValueType => kinds.has(value as PdfValueType);

function items(value: unknown, count: number, name: string): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > count) throw Error(`Use at most ${count} PDF ${name}.`);
  return value;
}

export function readPdfProfile(value: unknown): PdfProfile {
  if (!object(value) || value.schemaVersion !== 1) throw Error('Use PDF profile schema version 1.');
  const pages = value.pages === undefined ? undefined : items(value.pages, 50, 'selected pages');
  if (pages && (!pages.length || !pages.every(page) || new Set(pages).size !== pages.length)) {
    throw Error('PDF page selection must contain distinct one-based page numbers from 1 to 50.');
  }
  if (value.pageCount !== undefined && !page(value.pageCount)) throw Error('PDF page count must be from 1 to 50.');
  const requiredText = items(value.requiredText, 12, 'text requirements');
  const prohibitedText = items(value.prohibitedText, 12, 'prohibited phrases');
  if (!requiredText.every(text) || !prohibitedText.every(text)) throw Error('PDF text rules must be nonempty and at most 160 characters.');
  const fields = items(value.fields, 24, 'fields').map((field): PdfField => {
    if (!object(field) || !symbol(field.id) || !type(field.type) ||
        (field.required !== undefined && typeof field.required !== 'boolean')) throw Error('Invalid PDF field rule.');
    const base = {id: field.id, type: field.type, required: field.required !== false};
    if (field.strategy === 'region') {
      const box = field.box;
      if (!page(field.page) || (pages && !pages.includes(field.page)) || !Array.isArray(box) || box.length !== 4 ||
          !box.every((value: unknown) => typeof value === 'number' && Number.isFinite(value) && value >= 0 && value <= 20000) ||
          box[0] >= box[2] || box[1] >= box[3]) throw Error('A PDF region needs a selected page and a valid bounding box.');
      return {...base, strategy: 'region', page: field.page, box: box as [number, number, number, number]};
    }
    if (!text(field.match) || (field.nextLine !== undefined && (field.strategy !== 'label' || typeof field.nextLine !== 'boolean')) ||
        (field.strategy !== 'label' && field.strategy !== 'regex' && field.strategy !== 'form') ||
        (field.page !== undefined && (!page(field.page) || field.strategy === 'form' || (pages && !pages.includes(field.page))))) {
      throw Error('Invalid PDF field rule.');
    }
    return {...base, strategy: field.strategy, match: field.match,
      ...(typeof field.page === 'number' ? {page: field.page} : {}), ...(field.nextLine ? {nextLine: true} : {})};
  });
  if (new Set(fields.map(field => field.id)).size !== fields.length) throw Error('Use unique PDF field IDs.');
  const tables = items(value.tables, 4, 'tables').map((table): PdfTable => {
    if (!object(table) || !symbol(table.id) || !symbol(table.key) ||
        (table.rowCount !== undefined && (typeof table.rowCount !== 'number' || !Number.isInteger(table.rowCount) ||
          table.rowCount < 1 || table.rowCount > 250))) throw Error('Invalid PDF table, row count, or record key.');
    const columns = items(table.columns, 12, 'columns').map(column => {
      if (!object(column) || !symbol(column.id) || !text(column.header) || column.header.includes('|') || !type(column.type)) {
        throw Error('Invalid PDF table column.');
      }
      return {id: column.id, header: column.header.trim(), type: column.type};
    });
    if (columns.length < 2 || new Set(columns.map(column => column.id)).size !== columns.length ||
        new Set(columns.map(column => column.header)).size !== columns.length || !columns.some(column => column.id === table.key)) {
      throw Error('PDF tables need distinct columns and a declared record key.');
    }
    return {id: table.id, key: table.key, columns, ...(typeof table.rowCount === 'number' ? {rowCount: table.rowCount} : {})};
  });
  if (new Set(tables.map(table => table.id)).size !== tables.length) throw Error('Use unique PDF table IDs.');
  const checks = items(value.checks, 32, 'checks').map((check): PdfCheck => {
    if (!object(check) || !object(check.target)) throw Error('Invalid PDF check.');
    const {field, table, column, keyVariable} = check.target;
    let target: PdfTarget;
    let kind: PdfValueType | undefined;
    if (symbol(field)) {
      target = {field};
      kind = fields.find(item => item.id === field)?.type;
    } else if (symbol(table) && symbol(column) && environment(keyVariable)) {
      target = {table, column, keyVariable};
      kind = tables.find(item => item.id === table)?.columns.find(item => item.id === column)?.type;
    } else throw Error('Invalid PDF check target.');
    const {operator, variable, tolerance} = check;
    if (!kind || (operator !== 'present' && operator !== 'equals' && operator !== 'notEquals' && operator !== 'contains' &&
        operator !== 'matches' && operator !== 'atLeast' && operator !== 'atMost') ||
        (operator === 'present' ? variable !== undefined : !environment(variable)) ||
        ((operator === 'contains' || operator === 'matches') && kind !== 'string') ||
        ((operator === 'atLeast' || operator === 'atMost') && !orderedKinds.has(kind)) ||
        (tolerance !== undefined && (operator !== 'equals' || kind === 'date' || !orderedKinds.has(kind) ||
          typeof tolerance !== 'string' || !/^\d{1,12}(?:\.\d{1,12})?$/.test(tolerance)))) {
      throw Error('Invalid PDF check operator, environment reference, or tolerance.');
    }
    return {target, operator, ...(typeof variable === 'string' ? {variable} : {}),
      ...(typeof tolerance === 'string' ? {tolerance} : {})};
  });
  if (!requiredText.length && !prohibitedText.length && value.pageCount === undefined && !fields.length && !tables.length) {
    throw Error('Configure at least one PDF text, page, field, or table requirement.');
  }
  return {schemaVersion: 1, ...(pages ? {pages: pages} : {}),
    ...(typeof value.pageCount === 'number' ? {pageCount: value.pageCount} : {}), requiredText,
    ...(prohibitedText.length ? {prohibitedText} : {}), fields, tables, checks};
}

export function pdfVariables(profile: PdfProfile): string[] {
  return [...new Set(profile.checks.flatMap(check => [
    ...('keyVariable' in check.target ? [check.target.keyVariable] : []),
    ...(check.variable ? [check.variable] : []),
  ]))].sort();
}
