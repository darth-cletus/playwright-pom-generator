import {readFileSync} from 'node:fs';
import {crc32} from 'node:zlib';
import {describe, expect, it} from 'vitest';
import {
  envVar, exportProject, exportZip, idFromName, pageClass, parseCsv, selectorText, stepLines, tableFromCsv, usageText, usage,
  withDefaultEnvironment, type Project,
} from '../src/core/library';

const example = JSON.parse(readFileSync(new URL('../docs/redesign/contract/example-project.json', import.meta.url), 'utf8')) as Project;

describe('plain-language text', () => {
  it('describes selectors', () => {
    expect(selectorText({by: 'role', role: 'link', value: 'Sign in'})).toBe('Link named \u201cSign in\u201d');
    expect(selectorText({by: 'label', value: 'Email'})).toBe('Field labelled \u201cEmail\u201d');
    expect(selectorText({by: 'role', role: 'switch', value: 'Dark'})).toBe('Switch named \u201cDark\u201d');
    expect(selectorText({by: 'css', value: '[data-test=submit-order]'})).toBe('CSS [data-test=submit-order]');
  });

  it('reads steps as sentences, with rule steps nested', () => {
    const lines = (id: string) => stepLines(example, example.tests.find((test) => test.id === id)?.steps ?? []).map((line) => `${' '.repeat(line.depth * 2)}${line.text}`);
    expect(lines('guest_checkout')).toEqual([
      'Add item to cart',
      'Click Home page \u203a Cart link',
      'Type guest_email into Cart page \u203a Email',
      'Only when the environment is not Production',
      '  Click Cart page \u203a Place order button',
      '  Check address contains \u201c/thank-you\u201d',
    ]);
    expect(lines('sign_in')).toEqual(['Sign in with email customer_email, password customer_password']);
    expect(stepLines(example, example.flows[0]?.steps ?? []).map((line) => line.text).slice(-1)).toEqual(['Check page shows \u201cSigned in as {email}\u201d']);
  });

  it('summarizes usage', () => {
    expect(usageText(usage(example, 'home_page.sign_in_link'))).toBe('1 flow, 3 tests');
    expect(usageText(usage(example, 'cart_page.postcode'))).toBe('1 test');
    expect(usageText({flows: [], tests: []})).toBe('not used');
  });

  it('makes valid, unused Python names', () => {
    expect(idFromName('Sign-in page')).toBe('sign_in_page');
    expect(idFromName('Sign-in page', ['sign_in_page', 'sign_in_page_2'])).toBe('sign_in_page_3');
    expect(idFromName('Caf\u00e9 \u00fcber')).toBe('cafe_uber');
    expect(idFromName('3D view')).toBe('n_3d_view');
    expect(idFromName('class')).toBe('class_');
    expect(idFromName('!!!')).toBe('item');
    expect(pageClass('sign_in_page')).toBe('SignInPage');
  });
});

describe('CSV upload', () => {
  it('reads quoted fields, line breaks and a byte order mark', () => {
    expect(parseCsv('\ufeffa,b\r\n"x, y","say ""hi"""\n"two\nlines",\n')).toEqual([['a', 'b'], ['x, y', 'say "hi"'], ['two\nlines', '']]);
  });

  it('turns a file into a table with Python-name columns', () => {
    expect(tableFromCsv('Search terms.csv', 'Term,Expected product\nplanter,Cup planter\n', ['search_terms'])).toEqual({
      ok: true, table: {id: 'search_terms_2', columns: ['term', 'expected_product'], rows: [['planter', 'Cup planter']]},
    });
    expect(tableFromCsv('x.csv', 'a,b\n1\n', [])).toEqual({ok: false, message: 'Row 2 has 1 cells, but the header has 2.'});
    expect(tableFromCsv('x.csv', '', [])).toMatchObject({ok: false});
  });
});

describe('export ZIP', () => {
  function entries(zip: Uint8Array): {name: string; text: string; crc: number}[] {
    const view = new DataView(zip.buffer, zip.byteOffset, zip.byteLength);
    const out = [];
    let at = 0;
    while (view.getUint32(at, true) === 0x04034b50) {
      const crc = view.getUint32(at + 14, true);
      const size = view.getUint32(at + 18, true);
      const nameLength = view.getUint16(at + 26, true);
      const name = new TextDecoder().decode(zip.subarray(at + 30, at + 30 + nameLength));
      const body = zip.subarray(at + 30 + nameLength, at + 30 + nameLength + size);
      out.push({name, text: new TextDecoder().decode(body), crc});
      at += 30 + nameLength + size;
    }
    return out;
  }

  it('stores every exported file with a correct checksum, the same bytes each time', () => {
    const result = exportProject(example);
    if (!result.ok) throw new Error('export failed');
    const zip = exportZip(result.files, 'example_shop');
    const found = entries(zip);
    expect(found.map((entry) => entry.name)).toEqual(Object.keys(result.files).sort().map((path) => `example_shop/${path}`));
    for (const entry of found) {
      const path = entry.name.slice('example_shop/'.length);
      expect(entry.text).toBe(result.files[path]);
      expect(entry.crc).toBe(crc32(new TextEncoder().encode(result.files[path])));
    }
    expect(exportZip(result.files, 'example_shop')).toEqual(zip);
  });

  it('refuses unexpected paths', () => {
    expect(() => exportZip({'../evil.py': ''})).toThrow('Unexpected export path');
  });
});

describe('export with another default environment', () => {
  it('keeps the environment variable each environment reads', () => {
    const moved = withDefaultEnvironment(example, 'production');
    expect(moved.project.defaultEnvironment).toBe('production');
    for (const variable of example.variables) {
      if (variable.kind !== 'env') continue;
      const after = moved.variables.find((item) => item.id === variable.id);
      if (after?.kind !== 'env') throw new Error(variable.id);
      for (const env of example.environments) expect(envVar(after, env.id, 'production'), `${variable.id} on ${env.id}`).toBe(envVar(variable, env.id, 'staging'));
    }
    expect(withDefaultEnvironment(example, 'staging')).toBe(example);
    const result = exportProject(moved);
    expect(result.ok && JSON.parse(result.files['environments.json'] ?? '')).toMatchObject({production: {customer_email: 'SHOP_CUSTOMER_EMAIL'}});
  });
});
