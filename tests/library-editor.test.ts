import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  compareVersions, flattenSteps, insertStep, moveStep, removeStep, replaceStep, stepAt, stepPreview, stepsBefore, testPreview, unwrapRule,
  versionSummary, wrapInRule, type Project, type Step,
} from '../src/core/library';

const example = JSON.parse(readFileSync(new URL('../docs/redesign/contract/example-project.json', import.meta.url), 'utf8')) as Project;
const golden = (path: string) => readFileSync(new URL(`../docs/redesign/contract/expected-export/${path}`, import.meta.url), 'utf8');
const guest = example.tests.find((test) => test.id === 'guest_checkout')!;
const steps = guest.steps;
const click = (element: string): Step => ({action: 'click', element});

describe('step paths', () => {
  it('lists rules followed by the steps they hold', () => {
    expect(flattenSteps(steps).map((entry) => [entry.path.join('.'), entry.depth, entry.step.action])).toEqual([
      ['0', 0, 'flow'], ['1', 0, 'click'], ['2', 0, 'fill'], ['3', 0, 'rule'], ['3.0', 1, 'click'], ['3.1', 1, 'check'],
    ]);
    expect(stepAt(steps, [3, 1])).toMatchObject({check: 'url_contains'});
    expect(stepAt(steps, [1, 0])).toBeUndefined();
  });

  it('inserts, replaces, moves and removes inside rules without touching the original', () => {
    const inserted = insertStep(steps, [3, 0], click('home_page.cart_link'));
    expect(inserted.path).toEqual([3, 1]);
    expect(stepAt(inserted.steps, [3, 1])).toEqual(click('home_page.cart_link'));
    expect(insertStep(steps, [], click('x.y')).path).toEqual([4]);
    expect(stepAt(replaceStep(steps, [3, 0], click('x.y')), [3, 0])).toEqual(click('x.y'));
    const moved = moveStep(steps, [3, 1], -1)!;
    expect(moved.path).toEqual([3, 0]);
    expect(stepAt(moved.steps, [3, 0])).toMatchObject({check: 'url_contains'});
    expect(moveStep(steps, [3, 1], 1)).toBeNull();
    expect(moveStep(steps, [0], -1)).toBeNull();
    expect((removeStep(steps, [3, 0])[3] as Extract<Step, {action: 'rule'}>).steps).toHaveLength(1);
    expect(removeStep(removeStep(steps, [3, 0]), [3, 0])).toHaveLength(3);
    expect(steps).toHaveLength(4);
    expect((steps[3] as Extract<Step, {action: 'rule'}>).steps).toHaveLength(2);
  });

  it('wraps a step in a rule and unwraps it again', () => {
    const wrapped = wrapInRule(steps, [1], {subject: 'environment', is: 'equal', value: 'staging'});
    expect(stepAt(wrapped, [1])).toMatchObject({action: 'rule', steps: [click('home_page.cart_link')]});
    expect(unwrapRule(wrapped, [1])).toEqual(steps);
    expect(unwrapRule(steps, [3]).map((step) => step.action)).toEqual(['flow', 'click', 'fill', 'click', 'check']);
  });

  it('cuts the steps before a step, keeping the rules on the way', () => {
    expect(stepsBefore(steps, [2], false)).toHaveLength(2);
    expect(stepsBefore(steps, [2], true)).toHaveLength(3);
    expect(stepsBefore(steps, [3, 1], false)[3]).toMatchObject({action: 'rule', steps: [click('cart_page.place_order_button')]});
  });
});

describe('Python preview', () => {
  it('gives the whole file exactly as the export does', () => {
    expect(testPreview(example, 'guest_checkout')).toEqual({ok: true, path: 'tests/checkout/test_guest_checkout.py', text: golden('tests/checkout/test_guest_checkout.py')});
  });

  it('gives the lines of one step in context, page objects included where first used', () => {
    const lines = (path: number[]) => {
      const preview = stepPreview(example, 'guest_checkout', path);
      return preview.ok ? preview.lines : preview.errors;
    };
    expect(lines([0])).toEqual(['    add_item_to_cart(page)']);
    expect(lines([1])).toEqual(['    home_page = HomePage(page)', '    home_page.cart_link.click()']);
    expect(lines([2])).toEqual(['    cart_page = CartPage(page)', '    cart_page.email.fill(env["guest_email"])']);
    expect(lines([3])).toEqual([
      '    # Submits a test order, so never use on Production',
      '    if env_name != "production":',
      '        cart_page.place_order_button.click()',
      '        expect(page).to_have_url(re.compile(re.escape("/thank-you")))',
    ]);
    expect(lines([3, 0])).toEqual(['        cart_page.place_order_button.click()']);
    expect(lines([3, 1])).toEqual(['        expect(page).to_have_url(re.compile(re.escape("/thank-you")))']);
  });

  it('previews drafts, and reports what stops an export', () => {
    expect(stepPreview(example, 'gift_card_payment', [0])).toEqual({ok: true, path: 'tests/checkout/test_gift_card_payment.py', lines: ['    cart_page = CartPage(page)', '    cart_page.open()']});
    const broken = {...example, tests: example.tests.map((test) => test.id === 'guest_checkout' ? {...test, steps: [click('cart_page.nothing')]} : test)};
    expect(stepPreview(broken, 'guest_checkout', [0])).toEqual({ok: false, errors: ["test guest_checkout: element 'cart_page.nothing' does not exist"]});
  });
});

describe('version comparison', () => {
  const v4 = {name: 'Guest checkout', version: 4, steps: [
    {action: 'open', page: 'product_page'} as Step, click('product_page.add_to_cart_button'), {action: 'check', check: 'text_visible', value: {literal: 'Added to cart'}} as Step,
    click('cart_page.place_order_button'),
  ]};
  const v5 = {name: 'Guest checkout', version: 5, steps: [
    {action: 'flow', flow: 'add_item_to_cart', args: {}} as Step, {...click('cart_page.place_order_button'), note: 'Submits a test order, so never use on Production'},
  ]};

  it('names each run of changed steps, as wireframe 09 does', () => {
    const changes = compareVersions(example, v4, v5);
    expect(changes.map((change) => change.title)).toEqual(['Steps 1 to 3 replaced with a flow', 'Step 2: note added']);
    expect(changes[0]!.before).toEqual(['1. Open Product page', '2. Click Product page \u203a Add to cart button', '3. Check page shows \u201cAdded to cart\u201d']);
    expect(changes[0]!.after).toEqual(['1. Flow: Add item to cart (3 steps)']);
    expect(changes[1]!.after).toEqual(['2. Click Cart page \u203a Place order button', 'Note: Submits a test order, so never use on Production']);
  });

  it('finds added, removed and renamed, and summarizes a version', () => {
    expect(compareVersions(example, v5, {...v5, steps: [...v5.steps, click('home_page.cart_link')]}).map((change) => change.title)).toEqual(['Step 3 added']);
    expect(compareVersions(example, v5, {...v5, steps: v5.steps.slice(1)}).map((change) => change.title)).toEqual(['Step 1 removed']);
    expect(compareVersions(example, v5, {...v5, steps: [v5.steps[0]!, click('home_page.cart_link')]}).map((change) => change.title)).toEqual(['Step 2 changed']);
    expect(versionSummary(example, v5, {...v5, name: 'Checkout as a guest'})).toBe('Renamed the test');
    expect(versionSummary(example, v4, v5)).toBe('2 changes');
    expect(versionSummary(example, v5, v5)).toBe('Status changed');
    expect(versionSummary(example, undefined, v5)).toBe('Earliest saved version');
  });
});
