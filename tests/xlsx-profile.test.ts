import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {readXlsxProfile, xlsxVariables} from '../src/core/xlsx-profile';

const profile = {
  schemaVersion: 1, worksheets: ['Plans'],
  fields: [{id: 'effective', type: 'date', sheet: 'Plans', cell: 'A1'}],
  tables: [{id: 'plans', sheet: 'Plans', range: 'A2:C12', key: ['plan', 'region'], columns: [
    {id: 'plan', header: 'Plan', type: 'string'}, {id: 'region', header: 'Region', type: 'string'},
    {id: 'premium', header: 'Premium', type: 'currency'},
  ]}],
  checks: [{target: {table: 'plans', column: 'premium', keyVariables: ['POM_PLAN', 'POM_REGION']},
    operator: 'equals', variable: 'POM_PREMIUM', tolerance: '0.01'}],
};

it('normalizes portable workbook profiles without reading expected values', () => {
  const actual = readXlsxProfile(profile);
  expect(readXlsxProfile(JSON.parse(JSON.stringify(actual)))).toEqual(actual);
  expect(xlsxVariables(actual)).toEqual(['POM_PLAN', 'POM_PREMIUM', 'POM_REGION']);
  expect(actual.formulas).toBe('reject');
});

it('rejects unbounded addressing, duplicate keys, and incomplete record assertions', () => {
  expect(() => readXlsxProfile({...profile, fields: [{...profile.fields[0], cell: 'ZZ2000'}]})).toThrow(/cell rule/);
  expect(() => readXlsxProfile({...profile, tables: [{...profile.tables[0], key: ['plan', 'plan']}]})).toThrow(/record keys/);
  expect(() => readXlsxProfile({...profile, checks: [{...profile.checks[0],
    target: {...required(profile.checks[0]).target, keyVariables: ['POM_PLAN']}}]})).toThrow(/each XLSX record key/);
});
