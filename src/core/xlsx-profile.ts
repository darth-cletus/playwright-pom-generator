import {required} from './required';
import type {PdfValueType} from './pdf-profile';

export const xlsxDependencies = ['openpyxl==3.1.5', 'defusedxml==0.7.1', 'et-xmlfile==2.0.0'];
type Kind = PdfValueType | 'datetime' | 'time';
export interface XlsxColumn {id: string; header: string; type: Kind}
export interface XlsxProfile {
  schemaVersion: 1;
  worksheets: string[];
  formulas: 'reject' | 'cached' | 'text';
  fields: {id: string; sheet: string; cell: string; type: Kind; required: boolean}[];
  tables: {id: string; sheet: string; range: string; key: string[]; columns: XlsxColumn[]; rowCount?: number}[];
  checks: {target: {field: string} | {table: string; column: string; keyVariables: string[]};
    operator: 'present' | 'equals' | 'contains' | 'atLeast' | 'atMost'; variable?: string; tolerance?: string}[];
}

const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const id = (value: unknown): value is string => typeof value === 'string' && /^[a-z][a-z0-9_]{0,47}$/.test(value);
const variable = (value: unknown): value is string => typeof value === 'string' && /^[A-Z][A-Z0-9_]{0,63}$/.test(value);
const title = (value: unknown): value is string => typeof value === 'string' && value.trim().length > 0 && value.length <= 31 &&
  !/[\[\]:*?/\\\x00-\x1f]/.test(value);
const kinds = new Set<Kind>(['string', 'integer', 'decimal', 'currency', 'percentage', 'date', 'boolean', 'datetime', 'time']);
const kind = (value: unknown): value is Kind => kinds.has(value as Kind);

function elements(value: unknown, limit: number): unknown[] {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > limit) throw Error(`The XLSX profile accepts up to ${limit} entries in this list.`);
  return value;
}

function address(value: unknown) {
  if (typeof value !== 'string') return false;
  const match = /^([A-Z]{1,2})([1-9][0-9]{0,3})$/.exec(value);
  if (!match) return false;
  const row = Number(match[2]);
  const column = [...required(match[1])].reduce((index, letter) => index * 26 + letter.charCodeAt(0) - 64, 0);
  return row <= 1000 && column <= 64 ? {row, column} : false;
}

function coordinate(value: unknown): value is string {
  return !!address(value);
}

function range(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const [first, last, extra] = value.split(':');
  const start = address(first), end = address(last);
  return !extra && value.split(':').length === 2 && !!start && !!end &&
    start.row <= end.row && end.row - start.row <= 500 && start.column <= end.column;
}

export function readXlsxProfile(value: unknown): XlsxProfile {
  if (!object(value) || value.schemaVersion !== 1) throw Error('Use XLSX profile schema version 1.');
  const formulas = value.formulas ?? 'reject';
  if (formulas !== 'reject' && formulas !== 'cached' && formulas !== 'text') throw Error('Invalid XLSX formula policy.');
  const worksheets = elements(value.worksheets, 16);
  if (!worksheets.every(title) || new Set(worksheets).size !== worksheets.length) throw Error('Use distinct worksheet names.');
  const fields = elements(value.fields, 32).map(field => {
    if (!object(field) || !id(field.id) || !title(field.sheet) || !coordinate(field.cell) || !kind(field.type) ||
        (field.required !== undefined && typeof field.required !== 'boolean')) throw Error('Invalid XLSX cell rule.');
    return {id: field.id, sheet: field.sheet, cell: field.cell, type: field.type, required: field.required !== false};
  });
  const tables = elements(value.tables, 6).map(table => {
    if (!object(table) || !id(table.id) || !title(table.sheet) ||
        !range(table.range)) {
      throw Error('Use a bounded A1 range for the XLSX table.');
    }
    const columns = elements(table.columns, 24).map(column => {
      if (!object(column) || !id(column.id) || typeof column.header !== 'string' || !column.header.trim() ||
          column.header.length > 160 || !kind(column.type)) throw Error('Invalid XLSX column rule.');
      return {id: column.id, header: column.header.trim(), type: column.type};
    });
    const key = elements(table.key, 4);
    if (!columns.length || new Set(columns.map(column => column.id)).size !== columns.length ||
        new Set(columns.map(column => column.header)).size !== columns.length || !key.length ||
        !key.every(id) || new Set(key).size !== key.length || key.some(name => !columns.some(column => column.id === name))) {
      throw Error('XLSX tables require distinct mapped columns and declared record keys.');
    }
    const {rowCount} = table;
    if (rowCount !== undefined && (typeof rowCount !== 'number' || !Number.isInteger(rowCount) || rowCount < 0 || rowCount > 500)) {
      throw Error('XLSX row count must be between 0 and 500.');
    }
    return {id: table.id, sheet: table.sheet, range: table.range, columns, key,
      ...(typeof rowCount === 'number' ? {rowCount} : {})};
  });
  if (new Set(fields.map(field => field.id)).size !== fields.length || new Set(tables.map(table => table.id)).size !== tables.length) {
    throw Error('Use distinct IDs for XLSX fields and tables.');
  }
  const checks = elements(value.checks, 40).map((check): XlsxProfile['checks'][number] => {
    if (!object(check) || !object(check.target)) throw Error('Invalid XLSX check.');
    const {field, table, column, keyVariables} = check.target;
    let target: XlsxProfile['checks'][number]['target'];
    let valueKind: Kind | undefined;
    if (id(field)) {
      target = {field};
      valueKind = fields.find(item => item.id === field)?.type;
    } else if (id(table) && id(column)) {
      const definition = tables.find(item => item.id === table);
      if (!definition || !Array.isArray(keyVariables) || keyVariables.length !== definition.key.length ||
          !keyVariables.every(variable)) throw Error('Specify a variable for each XLSX record key component.');
      target = {table, column, keyVariables};
      valueKind = definition.columns.find(item => item.id === column)?.type;
    } else throw Error('Invalid XLSX assertion target.');
    const {operator, tolerance} = check;
    const numeric = ['integer', 'decimal', 'currency', 'percentage'].includes(valueKind ?? '');
    if (!valueKind || (operator !== 'present' && operator !== 'equals' && operator !== 'contains' &&
        operator !== 'atLeast' && operator !== 'atMost') || (operator === 'present' ? check.variable !== undefined : !variable(check.variable)) ||
        (operator === 'contains' && valueKind !== 'string') ||
        ((operator === 'atLeast' || operator === 'atMost') && !numeric && !['date', 'time', 'datetime'].includes(valueKind)) ||
        (tolerance !== undefined && (!numeric || operator !== 'equals' || typeof tolerance !== 'string' ||
          !/^\d{1,12}(?:\.\d{1,12})?$/.test(tolerance)))) throw Error('Invalid XLSX check operator or expectation.');
    return {target, operator, ...(variable(check.variable) ? {variable: check.variable} : {}),
      ...(typeof tolerance === 'string' ? {tolerance} : {})};
  });
  if (!worksheets.length && !fields.length && !tables.length) throw Error('Add at least one XLSX validation rule.');
  return {schemaVersion: 1, formulas, worksheets, fields, tables, checks};
}

export function xlsxVariables(profile: XlsxProfile): string[] {
  return [...new Set(profile.checks.flatMap(check => [
    ...('keyVariables' in check.target ? check.target.keyVariables : []), ...(check.variable ? [check.variable] : []),
  ]))].sort();
}
