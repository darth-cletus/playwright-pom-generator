import {readdirSync, readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {join, relative, sep} from 'node:path';
import {describe, expect, it} from 'vitest';
import {
  backupText, exportProject, restoreBackup, type ExportResult, type Project, type Step, type Test, type Variable,
} from '../src/core/library';

const contract = new URL('../docs/redesign/contract/', import.meta.url);
const golden = fileURLToPath(new URL('expected-export/', contract));
const exampleText = readFileSync(new URL('example-project.json', contract), 'utf8');
const saved = '2026-12-28T10:15:00Z';

function example(): Project {
  return JSON.parse(exampleText) as Project;
}

function find<T extends {id: string}>(items: T[], id: string): T {
  const item = items.find((entry) => entry.id === id);
  if (!item) throw new Error(`No ${id}`);
  return item;
}

function envVariable(project: Project, id: string): Extract<Variable, {kind: 'env'}> {
  const variable = find(project.variables, id);
  if (variable.kind !== 'env') throw new Error(`${id} is not an env variable`);
  return variable;
}

function exported(project: Project, options?: {readyOnly?: boolean}): Extract<ExportResult, {ok: true}> {
  const result = exportProject(project, options);
  if (!result.ok) throw new Error(result.errors.join('\n'));
  return result;
}

function startDraft(test: Test, steps: Step[]): void {
  test.history = [...(test.history ?? []), {name: test.name, status: test.status, version: test.version, steps: test.steps, savedAt: saved}];
  Object.assign(test, {status: 'draft', version: test.version + 1, steps});
}

function goldenFiles(): Record<string, string> {
  const files: Record<string, string> = {};
  const visit = (folder: string) => {
    for (const entry of readdirSync(folder, {withFileTypes: true})) {
      const path = join(folder, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__pycache__' && entry.name !== '.pytest_cache') visit(path);
      } else {
        files[relative(golden, path).split(sep).join('/')] = readFileSync(path, 'utf8');
      }
    }
  };
  visit(golden);
  return files;
}

describe('exportProject', () => {
  it('matches the golden export byte for byte (X1)', () => {
    const expected = goldenFiles();
    const {files} = exported(example());
    expect(Object.keys(files)).toEqual(Object.keys(expected).sort());
    for (const [path, contents] of Object.entries(expected)) expect(files[path], path).toBe(contents);
  });

  it('is repeatable (X2)', () => {
    expect(exportProject(example())).toEqual(exportProject(example()));
    expect(JSON.stringify(exportProject(example()))).toBe(JSON.stringify(exportProject(structuredClone(example()))));
  });

  it('leaves drafts out with a reason (X3)', () => {
    expect(exported(example()).report).toEqual({
      included: ['sign_in', 'order_history', 'create_account', 'guest_checkout', 'delivery_address_rules'],
      leftOut: [{test: 'gift_card_payment', reason: 'status is draft'}],
      warnings: [
        'test sign_in: no environment variable for customer_password on production',
        'test order_history: no environment variable for customer_password on production',
      ],
    });
  });

  it('includes drafts when asked, but never archived tests', () => {
    const project = example();
    find(project.tests, 'sign_in').archived = true;
    const {files, report} = exported(project, {readyOnly: false});
    expect(files['tests/checkout/test_gift_card_payment.py']).toContain('def test_gift_card_payment(page: Page) -> None:');
    expect(report.leftOut).toEqual([{test: 'sign_in', reason: 'archived'}]);
  });

  it('stops on reference errors (X4)', () => {
    const project = example();
    find(project.flows, 'sign_in').steps.push({action: 'flow', flow: 'sign_in', args: {}});
    const result = exportProject(project);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors).toContain('flow sign_in: loop sign_in > sign_in');
  });

  it('changes only the page file when a shared element changes (C2)', () => {
    const before = exported(example()).files;
    const project = example();
    const link = find(find(project.pages, 'home_page').elements, 'sign_in_link');
    link.selectors[0] = {by: 'role', role: 'link', value: 'Log in'};
    const after = exported(project).files;
    expect(Object.keys(after).filter((path) => after[path] !== before[path])).toEqual(['pages/home_page.py']);
  });

  it('leaves a test out when the default environment has no variable for it (D2)', () => {
    const project = example();
    envVariable(project, 'guest_email').names.staging = null;
    expect(exported(project).report.leftOut).toContainEqual({test: 'guest_checkout', reason: 'no environment variable for guest_email'});
  });

  it('writes environment variable names only, with no entry meaning the default', () => {
    const environments = JSON.parse(exported(example()).files['environments.json'] ?? '{}') as Record<string, Record<string, string>>;
    expect(environments.production?.guest_email).toBe('SHOP_GUEST_EMAIL');
    expect(environments.production).not.toHaveProperty('customer_password');
    for (const names of Object.values(environments)) {
      for (const name of Object.values(names)) expect(name).toMatch(/^[A-Z_][A-Z0-9_]*$/);
    }
  });

  it('quotes data-table cells as Python csv does', () => {
    const project = example();
    project.dataTables[0] = {
      id: 'delivery_addresses', columns: ['country', 'postcode', 'expected_message'],
      rows: [['a b', 'x,y', 'q"q'], ['n\nl', 'r\rr', ' lead'], ['', '', '']],
    };
    expect(exported(project).files['data/delivery_addresses.csv']).toBe(
      'country,postcode,expected_message\na b,"x,y","q""q"\n"n\nl","r\rr", lead\n,,\n',
    );
  });

  it('writes step notes on one line, splitting on the whitespace Python splits on', () => {
    const project = example();
    const rule = find(project.tests, 'guest_checkout').steps[3];
    if (rule) rule.note = `Never\ton\x1cProduction\x85or\u00a0live\n  sites\ufeff`;
    expect(exported(project).files['tests/checkout/test_guest_checkout.py']).toContain(`    # Never on Production or live sites\ufeff\n`);
  });
});

describe('versions in the export', () => {
  it('exports the last ready version of a draft and says so', () => {
    const before = exported(example()).files;
    const project = example();
    startDraft(find(project.tests, 'sign_in'), [{action: 'open', page: 'home_page'}]);
    const {files, report} = exported(project);
    expect(files).toEqual(before);
    expect(report.warnings).toContain('test sign_in: exports ready version 1, not draft version 2');
  });

  it('leaves out needs_update and archived tests, and their data', () => {
    const project = example();
    const flagged = find(project.tests, 'sign_in');
    startDraft(flagged, flagged.steps);
    flagged.status = 'needs_update';
    find(project.tests, 'delivery_address_rules').archived = true;
    const {files, report} = exported(project);
    expect(report.leftOut).toEqual([
      {test: 'sign_in', reason: 'status is needs_update'},
      {test: 'delivery_address_rules', reason: 'archived'},
      {test: 'gift_card_payment', reason: 'status is draft'},
    ]);
    expect(files).not.toHaveProperty('tests/accounts/test_sign_in.py');
    expect(files).not.toHaveProperty('data/delivery_addresses.csv');
  });
});

describe('backup', () => {
  it('restores everything, including history and archived tests (X6)', () => {
    const project = example();
    startDraft(find(project.tests, 'guest_checkout'), [{action: 'open', page: 'home_page'}]);
    find(project.tests, 'order_history').archived = true;
    const page = find(project.pages, 'cart_page');
    page.history = [{name: page.name, path: page.path, version: 1, elements: page.elements.slice(0, 2), savedAt: saved}];
    page.version = 2;
    const restored = restoreBackup(backupText(project));
    expect(restored).toEqual({ok: true, project, problems: [], warnings: []});
    expect(backupText(restored.ok ? restored.project : example())).toBe(backupText(project));
  });

  it('restores a project with reference problems and lists them', () => {
    const project = example();
    find(project.tests, 'sign_in').suite = 'payments';
    const restored = restoreBackup(backupText(project));
    expect(restored.ok && restored.problems).toEqual(["test sign_in: suite 'payments' does not exist"]);
  });

  it('refuses a file that is not a project', () => {
    expect(restoreBackup('{"schemaVersion": 2}').ok).toBe(false);
    expect(restoreBackup('not json').ok).toBe(false);
  });
});
