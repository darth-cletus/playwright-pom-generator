import {expect, it} from 'vitest';
import {pdfVariables, readPdfProfile} from '../src/core/pdf-profile';
import {pytestPackageZip} from '../src/core/python-package';

const profile = {
  schemaVersion: 1, pageCount: 2, pages: [2],
  fields: [{id: 'premium', strategy: 'label', match: 'Premium', type: 'currency', page: 2}],
  tables: [{id: 'plans', key: 'plan_id', columns: [
    {id: 'plan_id', header: 'Plan', type: 'string'}, {id: 'value', header: 'Value', type: 'decimal'},
  ]}],
  checks: [
    {target: {field: 'premium'}, operator: 'equals', variable: 'POM_PREMIUM', tolerance: '0.01'},
    {target: {table: 'plans', keyVariable: 'POM_PLAN', column: 'value'}, operator: 'atLeast', variable: 'POM_VALUE'},
  ],
};

it('round-trips document profiles and enumerates only expected environment names', () => {
  const normalized = readPdfProfile(profile);
  expect(readPdfProfile(JSON.parse(JSON.stringify(normalized)))).toEqual(normalized);
  expect(pdfVariables(normalized)).toEqual(['POM_PLAN', 'POM_PREMIUM', 'POM_VALUE']);
});

it('rejects duplicate IDs, invalid page references and invalid tolerance settings', () => {
  expect(() => readPdfProfile({...profile, pages: [1]})).toThrow(/field rule/);
  expect(() => readPdfProfile({...profile, fields: [...profile.fields, ...profile.fields]})).toThrow(/unique/);
  expect(() => readPdfProfile({...profile, checks: [{...profile.checks[0], tolerance: '-0.1'}]})).toThrow(/tolerance/);
  expect(() => readPdfProfile({...profile, checks: [{...profile.checks[0], variable: 'a private value'}]})).toThrow(/environment/);
});

it('allows only the named PDF support files in pytest packages', () => {
  expect(pytestPackageZip({'pom_support/pdf_validation.py': 'source', 'requirements-pdf.txt': 'pypdf==7.2.0'}).size)
    .toBeGreaterThan(50);
  expect(() => pytestPackageZip({'pom_support/../fixture.pdf': 'private contents'})).toThrow(/package path/);
});
