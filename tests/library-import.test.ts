import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  applyImport, exportProject, parseProject, planImport, readImport, seleniumSelector, setTestStatus, validate, type ImportRead, type Project, type Step,
} from '../src/core/library';

const example = JSON.parse(readFileSync(new URL('../docs/redesign/contract/example-project.json', import.meta.url), 'utf8')) as Project;
const savedAt = '2026-12-28T12:00:00Z';

function read(name: string, text: string): Extract<ImportRead, {ok: true}> {
  const result = readImport(name, text);
  if (!result.ok) throw new Error(result.error);
  return result;
}

const side = JSON.stringify({
  id: 'side', version: '2.0', name: 'Shop', url: 'https://shop.example.test', suites: [],
  tests: [{
    id: 't1', name: 'Sign in from home',
    commands: [
      {command: 'open', target: '/', targets: [], value: ''},
      {command: 'setWindowSize', target: '1280x800', targets: [], value: ''},
      {command: 'click', target: 'linkText=Sign in', targets: [['linkText=Sign in', 'linkText'], ['css=a.sign-in', 'css:finder']], value: ''},
      {command: 'open', target: 'https://shop.example.test/sign-in', targets: [], value: ''},
      {command: 'type', target: 'id=email', targets: [['id=email', 'id'], ['name=email', 'name']], value: 'maya@example.test'},
      {command: 'type', target: 'id=password', targets: [], value: 'hunter2-secret'},
      {command: 'sendKeys', target: 'css=#f3', targets: [], value: 'typed-into-sendkeys'},
      {command: 'store', target: 'stored-secret-text', targets: [], value: 'password'},
      {command: '//click', target: 'id=disabled', targets: [], value: ''},
      {command: 'assertText', target: 'css=.welcome', targets: [], value: 'Welcome back'},
      {command: 'assertTitle', target: 'Shop', targets: [], value: ''},
      {command: 'assertElementPresent', target: 'xpath=//button[@id="sign-out"]', targets: [], value: ''},
    ],
  }],
});

const codegen = `import re
from playwright.sync_api import Playwright, sync_playwright, expect


def run(playwright: Playwright) -> None:
    browser = playwright.chromium.launch(headless=False)
    context = browser.new_context()
    page = context.new_page()
    page.goto("https://shop.example.test/")
    page.get_by_role("link", name="Cart").click()
    page.goto("https://shop.example.test/sign-in")
    page.get_by_label("Email").fill("maya@example.test")
    page.get_by_label("Password").fill("hunter2-secret")
    page.keyboard.type("typed-on-the-keyboard")
    page.get_by_role("button", name="Sign in").first.click()
    page.locator("#remember").check()
    expect(page.get_by_text("Signed in")).to_be_visible()
    expect(page.get_by_role("button", name="Sign out")).to_be_visible()
    expect(page.get_by_test_id("banner")).to_contain_text("Welcome back")
    expect(page).to_have_url("https://shop.example.test/account?tab=orders")
    page.close()

    # ---------------------
    context.close()
    browser.close()


with sync_playwright() as playwright:
    run(playwright)
`;

describe('reading files to import', () => {
  it('turns Selenium locators into library selectors', () => {
    expect(seleniumSelector('id=email')?.selector).toEqual({by: 'css', value: '#email'});
    expect(seleniumSelector('id=a.b')?.selector).toEqual({by: 'css', value: '[id="a.b"]'});
    expect(seleniumSelector('name=q')?.selector).toEqual({by: 'css', value: '[name="q"]'});
    expect(seleniumSelector('linkText=Sign in')).toMatchObject({selector: {by: 'role', role: 'link', value: 'Sign in'}, role: 'link'});
    expect(seleniumSelector('//div[@id="x"]')).toMatchObject({selector: {by: 'xpath', value: '//div[@id="x"]'}, name: 'X'});
    expect(seleniumSelector('css=button.primary')).toMatchObject({selector: {by: 'css', value: 'button.primary'}, name: 'Primary'});
    expect(seleniumSelector('dom=document.forms[0]')).toBeNull();
  });

  it('reads a Selenium IDE file: steps it can convert, gaps with their original text, and commands it leaves out', () => {
    const result = read('shop.side', side);
    expect(result.format).toBe('selenium');
    const [test] = result.tests;
    expect(test?.name).toBe('Sign in from home');
    expect(test?.ignored).toBe(1);
    expect(test?.actions.map((action) => action.kind)).toEqual([
      'open', 'click', 'open', 'fill', 'fill', 'gap', 'gap', 'check_text', 'gap', 'check_element',
    ]);
    expect(test?.actions[1]).toMatchObject({target: {selectors: [{by: 'role', role: 'link', value: 'Sign in'}, {by: 'css', value: 'a.sign-in'}], page: {path: '/'}}});
    expect(test?.actions[3]).toMatchObject({target: {selectors: [{by: 'css', value: '#email'}, {by: 'css', value: '[name="email"]'}], page: {path: '/sign-in'}}});
    expect(test?.actions[8]).toEqual({kind: 'gap', source: 'assertTitle | Shop'});
    // Typed text in commands that are not converted is never kept.
    const text = JSON.stringify(test);
    expect(text).not.toContain('typed-into-sendkeys');
    expect(text).not.toContain('stored-secret-text');
  });

  it('reads a Playwright recording in Python, run() or pytest style', () => {
    const result = read('checkout_recording.py', codegen);
    expect(result.format).toBe('playwright');
    const [test] = result.tests;
    expect(test?.name).toBe('Checkout recording');
    expect(test?.actions.map((action) => action.kind)).toEqual([
      'open', 'click', 'open', 'fill', 'fill', 'gap', 'gap', 'gap', 'check_text', 'check_element', 'check_text', 'check_url',
    ]);
    expect(test?.actions[11]).toEqual({kind: 'check_url', value: {literal: '/account?tab=orders'}});
    expect(test?.actions[6]).toEqual({kind: 'gap', source: 'page.get_by_role("button", name="Sign in").first.click()'});
    expect(JSON.stringify(test)).not.toContain('typed-on-the-keyboard');

    const pytest = read('test_cart.py', 'from playwright.sync_api import Page, expect\n\n\ndef test_open_cart(page: Page) -> None:\n    page.goto("/")\n    page.get_by_role(\'link\', name=\'Cart \\u2192\').click()\n\n\ndef test_empty(page: Page) -> None:\n    pass\n');
    expect(pytest.tests).toHaveLength(1);
    expect(pytest.tests[0]).toMatchObject({name: 'Open cart', actions: [{kind: 'open'}, {kind: 'click', target: {selectors: [{by: 'role', role: 'link', value: 'Cart \u2192'}]}}]});
  });

  it('names what cannot be read and imports nothing', () => {
    expect(readImport('notes.txt', 'hello')).toMatchObject({ok: false});
    const error = (name: string, text: string): string => {
      const result = readImport(name, text);
      return result.ok ? '' : result.error;
    };
    expect(error('broken.side', '{')).toContain('not valid JSON');
    expect(error('other.json', '{"a": 1}')).toContain('neither');
    expect(error('script.py', 'print("hi")\n')).toContain('No Playwright test');
    expect(error('backup.json', JSON.stringify({...example, schemaVersion: 2}))).toContain('cannot be read');
  });
});

describe('planning and applying an import', () => {
  it('reuses shared elements whose first selector matches, adds new ones, and never keeps a typed password', () => {
    const plan = planImport(example, read('checkout_recording.py', codegen));
    const [test] = plan.tests;
    expect(test?.converted).toBe(9);
    expect(test?.unconverted).toBe(3);
    const steps = test?.steps ?? [];
    expect(steps[0]).toEqual({action: 'open', page: 'home_page'});
    expect(steps[1]).toEqual({action: 'click', element: 'home_page.cart_link'});
    expect(steps[3]).toEqual({action: 'fill', element: 'sign_in_page.email', value: {literal: 'maya@example.test'}});
    expect(steps[4]).toEqual({action: 'fill', element: 'sign_in_page.password', value: {var: 'password'}});
    expect(plan.variables).toEqual(['password']);
    expect(test?.flags).toEqual(['password has no environment variable yet. Name one in Test data before this test is exported.']);
    // Elements belong to the page opened last, and an address check adds no page.
    expect(plan.pages).toEqual([]);
    expect(plan.elements.map((element) => `${element.page}.${element.id}`)).toEqual(['sign_in_page.sign_out_button']);
    expect(steps[8]).toEqual({action: 'check', check: 'text_visible', value: {literal: 'Signed in'}});
    expect(JSON.stringify(plan)).not.toContain('hunter2-secret');
  });

  it('adds the chosen tests as drafts in one suite, with the pages, elements and variables they use', () => {
    const plan = planImport(example, read('shop.side', side));
    const result = applyImport(example, plan, {suite: 'accounts', selected: [0]}, savedAt);
    if (!result.ok) throw new Error(result.message);
    const project = result.project;
    const added = project.tests.find((test) => test.name === 'Sign in from home');
    expect(result.outcome?.tests).toEqual(['sign_in_from_home']);
    expect(added).toMatchObject({id: 'sign_in_from_home', suite: 'accounts', status: 'draft', version: 1});
    expect(added?.steps.filter((step) => step.action === 'gap')).toHaveLength(3);
    expect(project.variables.find((variable) => variable.id === 'password')).toEqual({id: 'password', kind: 'env', names: {staging: null}});
    const signIn = project.pages.find((page) => page.id === 'sign_in_page');
    expect(signIn?.version).toBe(2);
    expect(signIn?.elements.map((element) => element.id)).toEqual(['email', 'password', 'sign_in_button', 'email_2', 'password_2', 'sign_out']);
    expect(validate(project).errors).toEqual([]);
    expect(parseProject(JSON.parse(JSON.stringify(project))).ok).toBe(true);
    expect(JSON.stringify(project)).not.toContain('hunter2-secret');

    const exported = exportProject(project);
    expect(exported.ok && exported.report.leftOut).toContainEqual({test: 'sign_in_from_home', reason: 'status is draft'});
    expect(exportProject(project, {readyOnly: false})).toMatchObject({report: {leftOut: [{test: 'sign_in_from_home', reason: 'no environment variable for password'}]}});
    const named = {...project, variables: project.variables.map((variable) => variable.id === 'password' ? {...variable, names: {staging: 'SHOP_PASSWORD'}} : variable)};
    const preview = exportProject(named, {readyOnly: false});
    expect(preview.ok && preview.files['tests/accounts/test_sign_in_from_home.py']).toContain('    # Not converted: assertTitle | Shop\n    pytest.fail("Step not converted: assertTitle | Shop")\n');
  });

  it('asks about tests whose name is taken: keep both, replace its steps as a new draft version, or skip', () => {
    const backup = structuredClone(example);
    const guest = backup.tests.find((test) => test.id === 'guest_checkout')!;
    guest.steps = [{action: 'open', page: 'home_page'}, {action: 'click', element: 'home_page.cart_link'}];
    const plan = planImport(example, read('backup.json', JSON.stringify(backup)));
    const index = plan.tests.findIndex((test) => test.name === 'Guest checkout');
    expect(plan.tests[index]).toMatchObject({existing: 'guest_checkout', unconverted: 0, steps: guest.steps});

    const both = applyImport(example, plan, {suite: 'checkout', selected: [index]}, savedAt);
    expect(both.ok && both.outcome?.tests).toEqual(['guest_checkout_2']);

    const replaced = applyImport(example, plan, {suite: 'accounts', selected: [index], choices: {[index]: 'replace'}}, savedAt);
    if (!replaced.ok) throw new Error(replaced.message);
    const test = replaced.project.tests.find((item) => item.id === 'guest_checkout');
    expect(test).toMatchObject({suite: 'checkout', status: 'draft', version: 6, steps: guest.steps});
    expect(test?.history?.at(-1)).toMatchObject({version: 5, status: 'ready'});
    expect(replaced.project.tests).toHaveLength(example.tests.length);

    expect(applyImport(example, plan, {suite: 'checkout', selected: [index], choices: {[index]: 'skip'}}, savedAt)).toMatchObject({ok: false, code: 'invalid'});
    expect(applyImport(example, plan, {suite: 'nowhere', selected: [index]}, savedAt)).toMatchObject({ok: false, code: 'missing'});
  });

  it('keeps flows and rules from a backup when this project has them, and leaves the rest as gaps', () => {
    const backup = structuredClone(example);
    backup.flows.push({id: 'only_there', name: 'Only there', module: 'common', version: 1, inputs: [], steps: [{action: 'open', page: 'home_page'}]});
    backup.environments.push({id: 'qa', name: 'QA'});
    const steps: Step[] = [
      {action: 'flow', flow: 'sign_in', args: {email: {var: 'customer_email'}, password: {var: 'customer_password'}}},
      {action: 'flow', flow: 'only_there', args: {}},
      {action: 'rule', when: {subject: 'environment', is: 'equal', value: 'qa'}, steps: [{action: 'click', element: 'home_page.cart_link'}]},
      {action: 'open', page: 'product_page', path: {literal: '/products/7'}},
    ];
    backup.tests = [{id: 'mixed', name: 'Mixed', suite: 'accounts', status: 'ready', version: 1, tags: ['smoke'], steps}];
    const plan = planImport(example, read('backup.json', JSON.stringify(backup)));
    expect(plan.tests[0]?.steps).toEqual([
      steps[0],
      {action: 'gap', source: 'Run the flow only_there, which this project does not have or takes other inputs'},
      {action: 'gap', source: 'Steps only for the environment qa, which this project does not have'},
      steps[3],
    ]);
    expect(plan.tests[0]?.tags).toEqual(['smoke']);
  });
});

describe('gaps in the project', () => {
  const withGap = (): Project => {
    const project = structuredClone(example);
    project.tests.find((test) => test.id === 'gift_card_payment')!.steps.push({action: 'gap', source: 'assertTitle | Shop'});
    return project;
  };

  it('are part of the format, with their original text', () => {
    expect(parseProject(withGap()).ok).toBe(true);
    const empty = withGap();
    empty.tests.find((test) => test.id === 'gift_card_payment')!.steps.push({action: 'gap', source: '  '});
    expect(parseProject(empty)).toMatchObject({ok: false});
  });

  it('keep a test from being marked ready, and stop the export inside a flow', () => {
    expect(setTestStatus(withGap(), 'gift_card_payment', 'ready')).toMatchObject({ok: false, code: 'invalid'});
    const flow = structuredClone(example);
    flow.flows[0]!.steps.push({action: 'gap', source: 'x'});
    expect(validate(flow).errors).toContain('flow sign_in: has a step that was not converted');
  });

  it('leave a ready test out of the export with a reason', () => {
    const project = structuredClone(example);
    project.tests.find((test) => test.id === 'sign_in')!.steps.push({action: 'gap', source: 'x'});
    const result = exportProject(project);
    expect(result.ok && result.report.leftOut).toContainEqual({test: 'sign_in', reason: 'has steps that were not converted'});
  });
});
