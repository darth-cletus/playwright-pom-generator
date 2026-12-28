/* eslint-disable @typescript-eslint/no-explicit-any, @typescript-eslint/no-unsafe-member-access, @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-return -- The cases edit decoded JSON into shapes the types forbid, on purpose. */
import {readFileSync} from 'node:fs';
import {Ajv2020} from 'ajv/dist/2020.js';
import {describe, expect, it} from 'vitest';
import {
  envVar, exportVersion, flowLoop, flowUsage, pageUsage, parseProject, parseProjectText, usage, validate, variablesUsed,
  type Project, type Step, type Test, type Variable,
} from '../src/core/library';

const saved = '2026-12-28T10:15:00Z';
const contract = new URL('../docs/redesign/contract/', import.meta.url);
const exampleText = readFileSync(new URL('example-project.json', contract), 'utf8');
const schema = JSON.parse(readFileSync(new URL('project.schema.json', contract), 'utf8')) as object;
const matchesSchema = new Ajv2020({allErrors: true, strict: false}).compile(schema);

type Mutable = Record<string, any>;

function example(): Project {
  return JSON.parse(exampleText) as Project;
}

function raw(): Mutable {
  return JSON.parse(exampleText) as Mutable;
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

describe('parseProject', () => {
  it('accepts the example project, as the schema does', () => {
    const input = raw();
    expect(matchesSchema(input)).toBe(true);
    expect(parseProject(input)).toEqual({ok: true, project: input});
  });

  it('rejects an unknown status with its path', () => {
    const input = raw();
    input.tests[0].status = 'approved';
    expect(parseProject(input)).toEqual({ok: false, errors: ['tests[0].status: must be "draft" or "ready" or "needs_update"']});
  });

  it.each([
    [{id: 'base_url', kind: 'set', values: {staging: 'https://staging.shop.example.com'}}],
    [{id: 'base_url', kind: 'env', names: {staging: 'https://staging.shop.example.com'}}],
  ])('rejects stored values: %j', (variable) => {
    const input = raw();
    input.variables[0] = variable;
    expect(parseProject(input).ok).toBe(false);
    expect(matchesSchema(input)).toBe(false);
  });

  it('reports bad JSON text without throwing', () => {
    const result = parseProjectText('{"schemaVersion": 1,');
    expect(result.ok).toBe(false);
    expect(parseProjectText(exampleText).ok).toBe(true);
  });

  // Each change is checked against the contract schema itself, so the parser cannot drift from it.
  const changes: [string, (project: Mutable) => unknown][] = [
    ['not an object', () => []],
    ['schema version 2', (p) => (p.schemaVersion = 2)],
    ['missing tests', (p) => delete p.tests],
    ['unknown top-level field', (p) => (p.owner = 'me')],
    ['no environments', (p) => (p.environments = [])],
    ['environment without a name', (p) => delete p.environments[0].name],
    ['upper-case ID', (p) => (p.pages[0].id = 'HomePage')],
    ['ID starting with a digit', (p) => (p.flows[0].id = '1flow')],
    ['version 0', (p) => (p.pages[0].version = 0)],
    ['fractional version', (p) => (p.tests[0].version = 1.5)],
    ['version as text', (p) => (p.tests[0].version = '1')],
    ['page path as a number', (p) => (p.pages[0].path = 3)],
    ['page path null', (p) => (p.pages[0].path = null)],
    ['element without selectors', (p) => (p.pages[0].elements[0].selectors = [])],
    ['role selector without a role', (p) => delete p.pages[0].elements[0].selectors[0].role],
    ['label selector with a role', (p) => (p.pages[1].elements[0].selectors[0].role = 'textbox')],
    ['unknown selector kind', (p) => (p.pages[1].elements[0].selectors[0].by = 'id')],
    ['xpath selector', (p) => (p.pages[1].elements[0].selectors[0] = {by: 'xpath', value: '//input'})],
    ['flow without steps', (p) => (p.flows[0].steps = [])],
    ['flow input default as a number', (p) => (p.flows[2].inputs[0].default = 3)],
    ['flow input with extra field', (p) => (p.flows[0].inputs[0].label = 'Email')],
    ['unknown action', (p) => (p.flows[0].steps[0].action = 'hover')],
    ['click without element', (p) => delete p.flows[0].steps[1].element],
    ['element reference without page', (p) => (p.flows[0].steps[1].element = 'sign_in_link')],
    ['fill without value', (p) => delete p.flows[0].steps[2].value],
    ['value with two kinds', (p) => (p.flows[0].steps[2].value = {input: 'email', literal: 'x'})],
    ['value with no kind', (p) => (p.flows[0].steps[2].value = {})],
    ['literal value as a number', (p) => (p.flows[0].steps[2].value = {literal: 3})],
    ['generated value without field', (p) => (p.tests[2].steps[0].args.email = {generated: 'new_account'})],
    ['note on a step', (p) => (p.flows[0].steps[0].note = 'Start here')],
    ['note as a number', (p) => (p.flows[0].steps[0].note = 3)],
    ['element check with value', (p) => (p.flows[2].steps[2].value = {literal: 'x'})],
    ['text check with element', (p) => (p.flows[0].steps[5].element = 'home_page.cart_link')],
    ['unknown check', (p) => (p.flows[0].steps[5].check = 'title_is')],
    ['open with a path value', (p) => (p.tests[1].steps[1].path = {literal: '/'})],
    ['flow step without args', (p) => delete p.tests[0].steps[0].args],
    ['flow argument not a value', (p) => (p.tests[0].steps[0].args.email = 'customer@example.com')],
    ['rule without steps', (p) => (p.tests[3].steps[3].steps = [])],
    ['rule on another subject', (p) => (p.tests[3].steps[3].when.subject = 'browser')],
    ['rule with unknown comparison', (p) => (p.tests[3].steps[3].when.is = 'equals')],
    ['repeated tag', (p) => (p.tests[3].tags = ['critical', 'critical'])],
    ['tag with a space', (p) => (p.tests[3].tags = ['very critical'])],
    ['test without tags', (p) => delete p.tests[0].tags],
    ['test with no steps', (p) => (p.tests[5].steps = [])],
    ['data table with no columns', (p) => (p.dataTables[0].columns = [])],
    ['data table cell as a number', (p) => (p.dataTables[0].rows[0][0] = 44)],
    ['unknown variable kind', (p) => (p.variables[1].kind = 'secret')],
    ['env variable with a lower-case name', (p) => (p.variables[1].names.staging = 'shop_guest_email')],
    ['env variable name null', (p) => (p.variables[1].names.staging = null)],
    ['env variable environment key upper-case', (p) => (p.variables[1].names.Staging = 'SHOP_GUEST_EMAIL')],
    ['generated variable without a domain', (p) => delete p.variables[4].emailDomain],
    ['suite with extra field', (p) => (p.suites[0].colour = 'blue')],
    ['default environment not an ID', (p) => (p.project.defaultEnvironment = 'Staging')],
    ['archived test', (p) => (p.tests[0].archived = true)],
    ['archived as text', (p) => (p.tests[0].archived = 'yes')],
    ['archived page', (p) => (p.pages[0].archived = true)],
    ['test history', (p) => (p.tests[0].history = [{name: 'Sign in', status: 'ready', version: 1, steps: [], savedAt: saved}])],
    ['test history with a data table', (p) => (p.tests[4].history = [{name: 'x', status: 'draft', version: 1, dataTable: 'delivery_addresses', steps: [], savedAt: saved}])],
    ['test history with a suite', (p) => (p.tests[0].history = [{name: 'x', status: 'ready', version: 1, suite: 'accounts', steps: [], savedAt: saved}])],
    ['test history without savedAt', (p) => (p.tests[0].history = [{name: 'x', status: 'ready', version: 1, steps: []}])],
    ['test history with local time', (p) => (p.tests[0].history = [{name: 'x', status: 'ready', version: 1, steps: [], savedAt: '2026-12-28T10:15:00+01:00'}])],
    ['test history with milliseconds', (p) => (p.tests[0].history = [{name: 'x', status: 'ready', version: 1, steps: [], savedAt: '2026-12-28T10:15:00.123Z'}])],
    ['page history', (p) => (p.pages[0].history = [{name: 'Home', path: '/', version: 1, elements: [], savedAt: saved}])],
    ['page history with an ID', (p) => (p.pages[0].history = [{id: 'home_page', name: 'Home', path: '/', version: 1, elements: [], savedAt: saved}])],
    ['flow history', (p) => (p.flows[2].history = [{name: 'Add', module: 'cart', version: 1, inputs: [], steps: [{action: 'open', page: 'cart_page'}], savedAt: saved}])],
    ['flow history without steps', (p) => (p.flows[2].history = [{name: 'Add', module: 'cart', version: 1, inputs: [], steps: [], savedAt: saved}])],
  ];

  it.each(changes)('agrees with the schema: %s', (_, change) => {
    const input = raw();
    const replaced = change(input);
    const subject = Array.isArray(replaced) ? replaced : input;
    const result = parseProject(subject);
    expect(result.ok).toBe(matchesSchema(subject));
    if (!result.ok) expect(result.errors.length).toBeGreaterThan(0);
  });
});

describe('validate', () => {
  it('finds nothing wrong with the example project', () => {
    expect(validate(example())).toEqual({errors: [], warnings: []});
  });

  it('warns when a rule hides the only check', () => {
    const project = example();
    find(project.tests, 'guest_checkout').steps.shift();
    expect(validate(project).warnings).toContain('test guest_checkout: checks nothing on production');
  });

  it.each<[string, (project: Mutable) => unknown, string]>([
    ['flow loop', (p) => p.flows[0].steps.push({action: 'flow', flow: 'sign_in', args: {}}), 'flow sign_in: loop sign_in > sign_in'],
    ['missing element', (p) => p.pages[0].elements.shift(), "flow sign_in: element 'home_page.sign_in_link' does not exist"],
    ['keyword as ID', (p) => (p.pages[0].id = 'class'), "pages: 'class' is not a valid Python name"],
    ['duplicate test', (p) => p.tests.push(structuredClone(p.tests[0])), "tests in accounts: 'sign_in' is used twice"],
    ['missing flow input', (p) => delete p.tests[0].steps[0].args.password, "test sign_in: flow 'sign_in' needs input 'password'"],
    ['unknown flow input', (p) => (p.tests[0].steps[0].args.otp = {literal: '1'}), "test sign_in: flow 'sign_in' has no input 'otp'"],
    ['unknown environment in names', (p) => (p.variables[1].names.qa = 'SHOP_QA_EMAIL'), "variable guest_email: environment 'qa' does not exist"],
    ['base_url missing', (p) => p.variables.shift(), "variables: 'base_url' must be an environment variable reference"],
    ['unknown default environment', (p) => (p.project.defaultEnvironment = 'qa'), "project: default environment 'qa' does not exist"],
    ['unknown suite', (p) => (p.tests[0].suite = 'payments'), "test sign_in: suite 'payments' does not exist"],
    ['unknown rule environment', (p) => (p.tests[3].steps[3].when.value = 'qa'), "test guest_checkout: environment 'qa' does not exist"],
    ['short row', (p) => p.dataTables[0].rows[1].pop(), 'data table delivery_addresses: row 2 has 2 cells, not 3'],
    ['repeated column', (p) => p.dataTables[0].columns.push('country'), "data table delivery_addresses: column 'country' is used twice"],
    ['unknown page', (p) => (p.tests[1].steps[1].page = 'orders_page'), "test order_history: page 'orders_page' does not exist"],
    ['page without path', (p) => (p.tests[1].steps[1].page = 'product_page'), "test order_history: page 'product_page' needs a path to open"],
    ['unknown flow', (p) => (p.tests[0].steps[0].flow = 'log_in'), "test sign_in: flow 'log_in' does not exist"],
    ['unknown variable', (p) => (p.tests[3].steps[2].value = {var: 'shopper_email'}), "test guest_checkout: variable 'shopper_email' does not exist"],
    ['generated value as variable', (p) => (p.tests[3].steps[2].value = {var: 'new_account'}), "test guest_checkout: variable 'new_account' does not exist"],
    ['unknown generated field', (p) => (p.tests[2].steps[0].args.email = {generated: 'new_account.phone'}), "test create_account: generated value 'new_account.phone' does not exist"],
    ['input outside a flow', (p) => (p.tests[3].steps[2].value = {input: 'email'}), "test guest_checkout: input 'email' does not exist"],
    ['unknown column', (p) => (p.tests[4].steps[1].value = {column: 'zip'}), "test delivery_address_rules: column 'zip' does not exist"],
    ['unknown data table', (p) => (p.tests[4].dataTable = 'addresses'), "test delivery_address_rules: data table 'addresses' does not exist"],
    ['unknown template input', (p) => (p.flows[0].steps[5].value = {template: 'Hello {name}'}), "flow sign_in: template uses unknown input 'name'"],
  ])('reports %s', (_, change, message) => {
    const project = raw();
    change(project);
    expect(validate(project as Project).errors).toContain(message);
  });

  it('reports a loop through another flow, naming the path', () => {
    const project = example();
    find(project.flows, 'add_item_to_cart').steps.push({action: 'flow', flow: 'sign_in', args: {email: {literal: 'a'}, password: {literal: 'b'}}});
    find(project.flows, 'sign_in').steps.push({action: 'flow', flow: 'add_item_to_cart', args: {}});
    expect(flowLoop(project, 'sign_in')).toEqual(['sign_in', 'add_item_to_cart', 'sign_in']);
    expect(validate(project).errors).toContain('flow sign_in: loop sign_in > add_item_to_cart > sign_in');
    expect(usage(project, 'home_page.cart_link').tests).toContain('guest_checkout');
  });

  it('sorts missing and extra inputs by code point, as Python does', () => {
    const project = example();
    find(project.tests, 'sign_in').steps[0] = {action: 'flow', flow: 'sign_in', args: {zeta: {literal: '1'}, Alpha: {literal: '2'}}};
    expect(validate(project).errors).toEqual([
      "test sign_in: flow 'sign_in' needs input 'email'",
      "test sign_in: flow 'sign_in' needs input 'password'",
      "test sign_in: flow 'sign_in' has no input 'Alpha'",
      "test sign_in: flow 'sign_in' has no input 'zeta'",
    ]);
  });
});

/** Edit a ready test the way the product does (SPEC E3): the ready state moves into history. */
function startDraft(test: Test, steps: Step[]): void {
  test.history = [...(test.history ?? []), {name: test.name, status: test.status, version: test.version, steps: test.steps, savedAt: saved}];
  Object.assign(test, {status: 'draft', version: test.version + 1, steps});
}

describe('versions and archive', () => {
  it('exports a draft as its last ready version, under its current suite and tags', () => {
    const project = example();
    const test = find(project.tests, 'guest_checkout');
    const ready = test.steps;
    startDraft(test, [{action: 'open', page: 'home_page'}]);
    test.tags = ['critical', 'smoke'];
    expect(exportVersion(test)).toEqual({
      id: 'guest_checkout', name: 'Guest checkout', suite: 'checkout', status: 'ready', version: 5,
      tags: ['critical', 'smoke'], steps: ready,
    });
    expect(validate(project).errors).toEqual([]);
  });

  it('exports nothing for archived tests, drafts with no ready version and needs_update', () => {
    const project = example();
    const archived = find(project.tests, 'sign_in');
    archived.archived = true;
    expect(exportVersion(archived)).toBeNull();
    expect(exportVersion(find(project.tests, 'gift_card_payment'))).toBeNull();
    const flagged = find(project.tests, 'order_history');
    startDraft(flagged, flagged.steps);
    flagged.status = 'needs_update';
    expect(exportVersion(flagged)).toBeNull();
    expect(exportVersion(find(project.tests, 'create_account'))).toBe(find(project.tests, 'create_account'));
  });

  it('checks the history version that a draft exports', () => {
    const project = example();
    const test = find(project.tests, 'order_history');
    startDraft(test, [{action: 'open', page: 'home_page'}]);
    test.history?.[0]?.steps.push({action: 'click', element: 'home_page.wish_list_link'});
    expect(validate(project).errors).toEqual(["test order_history version 1: element 'home_page.wish_list_link' does not exist"]);
  });

  it('counts the exported history version as a use', () => {
    const project = example();
    startDraft(find(project.tests, 'sign_in'), [{action: 'open', page: 'home_page'}]);
    expect(usage(project, 'sign_in_page.email').tests).toContain('sign_in');
  });

  it.each([[[1, 1]], [[2, 1]], [[3]]])('requires increasing history versions below the current one: %j', (versions) => {
    const project = example();
    const flow = find(project.flows, 'sign_in');
    flow.history = versions.map((version) => ({name: flow.name, module: flow.module, inputs: flow.inputs, steps: flow.steps, version, savedAt: saved}));
    flow.version = 2;
    expect(validate(project).errors).toEqual(['flow sign_in: history versions must increase and stay below 2']);
  });
});

describe('usage', () => {
  it('follows flows', () => {
    expect(usage(example(), 'home_page.sign_in_link')).toEqual({
      flows: ['sign_in'],
      tests: ['sign_in', 'order_history', 'create_account'],
    });
  });

  it('finds the callers of a flow and the users of a page', () => {
    expect(flowUsage(example(), 'add_item_to_cart')).toEqual({flows: [], tests: ['guest_checkout']});
    expect(pageUsage(example(), 'cart_page')).toEqual({
      flows: [],
      tests: ['guest_checkout', 'delivery_address_rules', 'gift_card_payment'],
    });
  });
});

describe('environment references', () => {
  it('treats no entry as the default and null as missing', () => {
    const project = example();
    expect(envVar(envVariable(project, 'guest_email'), 'production', 'staging')).toBe('SHOP_GUEST_EMAIL');
    expect(envVar(envVariable(project, 'customer_password'), 'production', 'staging')).toBeNull();
    expect(envVar(envVariable(project, 'customer_password'), 'staging', 'staging')).toBe('SHOP_STAGING_PASSWORD');
  });

  it('lists the variables a test reads through flows', () => {
    const project = example();
    const flows = new Map(project.flows.map((flow) => [flow.id, flow]));
    expect([...variablesUsed(find(project.tests, 'order_history').steps, flows)]).toEqual(['customer_email', 'customer_password']);
    expect([...variablesUsed(find(project.tests, 'guest_checkout').steps, flows)]).toEqual(['guest_email']);
  });
});
