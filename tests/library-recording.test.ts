import {readFileSync} from 'node:fs';
import {describe, expect, it} from 'vitest';
import {
  addEvent, applyRecording, elementName, exportProject, hasCheck, isVariablePart, looksSecret, newRecording, pageName, recognizePage, recordingProject,
  setStepValue, snapshotOf, stepText, undoStep, type Project, type RecordedTarget, type Recording,
} from '../src/core/library';

const example = JSON.parse(readFileSync(new URL('../docs/redesign/contract/example-project.json', import.meta.url), 'utf8')) as Project;

function start(project = example, target: Recording['target'] = {newTest: {id: 'buy_a_planter', name: 'Buy a planter', suite: 'checkout', tags: ['critical']}}): Recording {
  return newRecording({id: 'r1', projectKey: 'k', target, testName: 'Buy a planter', tabId: 1, windowId: 1, library: snapshotOf(project)});
}

const target = (name: string, role: string | null, selectors: RecordedTarget['selectors'], matches: string[] = []): RecordedTarget => ({name, role, selectors, matches});

describe('recognizing pages', () => {
  it('matches the path, letting ID-like parts differ', () => {
    expect(recognizePage(example.pages, '/cart?x=1#top')?.id).toBe('cart_page');
    expect(recognizePage(example.pages, '/cart/')?.id).toBe('cart_page');
    expect(recognizePage(example.pages, '/')?.id).toBe('home_page');
    expect(recognizePage(example.pages, '/products/cup-planter')).toBeUndefined();
    const withId = [{...example.pages[0]!, id: 'order_page', path: '/orders/1001'}];
    expect(recognizePage(withId, '/orders/2002')?.id).toBe('order_page');
    expect(['123', '3f2a9c1e-1b2c-4d5e-8f90-112233445566', 'a1b2c3d4e5f6a7b8', 'AbC123xyz789'].map(isVariablePart)).toEqual([true, true, true, true]);
    expect(['cart', 'cup-planter', 'v2', 'sign-in'].map(isVariablePart)).toEqual([false, false, false, false]);
  });

  it('names new pages and elements', () => {
    expect(pageName('/')).toBe('Home page');
    expect(pageName('/sign-in')).toBe('Sign in page');
    expect(pageName('/orders/1001')).toBe('Orders page');
    expect(pageName('/help/contact_us.html')).toBe('Contact us page');
    expect(elementName({name: 'Sign in', role: 'link'})).toBe('Sign in link');
    expect(elementName({name: 'Email', role: 'textbox'})).toBe('Email');
    expect(elementName({name: 'Place order', role: 'button'})).toBe('Place order button');
    expect(elementName({name: 'Search', role: 'searchbox'})).toBe('Search search box');
    expect(elementName({name: 'Close button', role: 'button'})).toBe('Close button');
    expect(elementName({name: '', role: null})).toBe('Element');
  });
});

describe('recording events', () => {
  it('opens the first page, reuses known elements, and proposes new ones once', () => {
    let recording = start();
    recording = addEvent(recording, {kind: 'page', path: '/'});
    recording = addEvent(recording, {kind: 'click', path: '/', target: target('Cart', 'link', [{by: 'role', role: 'link', value: 'Cart'}], ['home_page.cart_link'])});
    recording = addEvent(recording, {kind: 'fill', path: '/cart', target: target('Email', 'textbox', [{by: 'label', value: 'Email'}], ['cart_page.email']), value: 'a@example.com'});
    recording = addEvent(recording, {kind: 'fill', path: '/cart', target: target('Email', 'textbox', [{by: 'label', value: 'Email'}], ['cart_page.email']), value: 'b@example.com'});
    const coupon = target('Coupon', 'textbox', [{by: 'placeholder', value: 'Coupon'}, {by: 'test_id', value: 'coupon'}]);
    recording = addEvent(recording, {kind: 'fill', path: '/cart', target: coupon, value: 'TEST10'});
    recording = addEvent(recording, {kind: 'click', path: '/cart', target: coupon});
    recording = addEvent(recording, {kind: 'check', path: '/cart', target: coupon, check: 'text_visible', text: 'Discount applied'});
    expect(recording.steps.map((entry) => entry.step)).toEqual([
      {action: 'open', page: 'home_page'},
      {action: 'click', element: 'home_page.cart_link'},
      {action: 'fill', element: 'cart_page.email', value: {literal: 'b@example.com'}},
      {action: 'fill', element: 'cart_page.coupon', value: {literal: 'TEST10'}},
      {action: 'click', element: 'cart_page.coupon'},
      {action: 'check', check: 'text_visible', value: {literal: 'Discount applied'}},
    ]);
    expect(recording.elements).toEqual([{page: 'cart_page', id: 'coupon', name: 'Coupon', selectors: coupon.selectors}]);
    expect(recording.pages).toEqual([]);
    expect(hasCheck(recording)).toBe(true);
    const project = recordingProject(recording);
    expect(recording.steps.map((entry) => stepText(project, entry.step))[3]).toBe('Type \u201cTEST10\u201d into Cart page \u203a Coupon');
  });

  it('proposes a page with many addresses, and flags several matches', () => {
    let recording = addEvent(start(), {kind: 'page', path: '/products/123?colour=red'});
    expect(recording.pages).toEqual([{id: 'products_page', name: 'Products page', path: null, pattern: '/products/*'}]);
    expect(recording.steps[0]!.step).toEqual({action: 'open', page: 'products_page', path: {literal: '/products/123?colour=red'}});
    recording = addEvent(recording, {kind: 'click', path: '/products/456', target: target('Cart', 'link', [{by: 'role', role: 'link', value: 'Cart'}], ['home_page.cart_link', 'cart_page.place_order_button'])});
    expect(recording.pages).toHaveLength(1);
    expect(recording.steps[1]).toMatchObject({step: {element: 'home_page.cart_link'}, flag: expect.stringContaining('Several shared elements match') as string});
    recording = addEvent(recording, {kind: 'click', path: '/products/456', target: {...target('Cart', 'link', [], ['home_page.cart_link']), split: ['home_page.cart_link']}});
    expect(recording.steps[2]?.flag).toBe('The selectors of home_page.cart_link find different elements on this page, and the export uses whichever comes first. Check them in Components.');
  });

  it('never keeps what was typed into a password field, and waits for a value', () => {
    let recording = addEvent(start(), {kind: 'page', path: '/sign-in'});
    recording = addEvent(recording, {kind: 'fill', path: '/sign-in', target: target('Password', 'textbox', [{by: 'label', value: 'Password'}], ['sign_in_page.password']), secret: true, value: 'should-not-be-kept'});
    expect(recording.steps[1]).toEqual({step: {action: 'fill', element: 'sign_in_page.password', value: {literal: ''}}, needsValue: true});
    expect(JSON.stringify(recording)).not.toContain('should-not-be-kept');
    expect(applyRecording(example, recording, {pages: {}, elements: {}}, '2026-12-28T10:00:00Z')).toMatchObject({ok: false, code: 'invalid'});
    recording = setStepValue(recording, 1, {var: 'customer_password'});
    expect(recording.steps[1]).toEqual({step: {action: 'fill', element: 'sign_in_page.password', value: {var: 'customer_password'}}});
  });

  it('drops typed text aimed at a field named like a secret, even when the page did not say so', () => {
    let recording = addEvent(start(), {kind: 'page', path: '/sign-in'});
    recording = addEvent(recording, {kind: 'fill', path: '/sign-in', target: target('Security PIN', 'textbox', [{by: 'label', value: 'Security PIN'}]), value: '4321'});
    expect(recording.steps[1]).toMatchObject({step: {value: {literal: ''}}, needsValue: true});
    expect(JSON.stringify(recording)).not.toContain('4321');
    expect(['Password', 'One-time code', 'api_secret', 'Passphrase', 'sign_in_page.pin', 'Pass', 'user_pwd'].every(looksSecret)).toBe(true);
    expect(['Email', 'Spinner', 'Shipping notes', 'Coupon', 'Passenger name', 'Compass'].some(looksSecret)).toBe(false);
  });

  it('ignores events while paused, and undoes steps with the proposals only they used', () => {
    let recording = addEvent(start(), {kind: 'page', path: '/cart'});
    recording = addEvent(recording, {kind: 'click', path: '/help', target: target('Chat', 'button', [{by: 'role', role: 'button', value: 'Chat'}])});
    expect(recording.pages.map((page) => page.id)).toEqual(['help_page']);
    expect(addEvent({...recording, state: 'site'}, {kind: 'click', path: '/', target: target('X', 'button', [{by: 'text', value: 'X'}])})).toEqual({...recording, state: 'site'});
    const undone = undoStep({...recording, page: {id: 'cart_page', path: '/cart'}});
    expect(undone.steps).toHaveLength(1);
    expect(undone.elements).toEqual([]);
    expect(undone.pages).toEqual([]);
    expect(addEvent(recording, {kind: 'unsupported', path: '/help', what: 'Choosing from a list'}).notice).toBe('Choosing from a list is not recorded. Add it in the editor after you finish.');
  });
});

describe('applying a recording', () => {
  it('adds new pages, elements and the test in one change, with the names chosen, and exports', () => {
    let recording = addEvent(start(), {kind: 'page', path: '/'});
    recording = addEvent(recording, {kind: 'click', path: '/', target: target('Sign in', 'link', [{by: 'role', role: 'link', value: 'Sign in'}], ['home_page.sign_in_link'])});
    recording = addEvent(recording, {kind: 'click', path: '/', target: target('Gift cards', 'link', [{by: 'role', role: 'link', value: 'Gift cards'}])});
    recording = addEvent(recording, {kind: 'click', path: '/gift-cards', target: target('Buy', 'button', [{by: 'role', role: 'button', value: 'Buy'}, {by: 'test_id', value: 'buy'}])});
    recording = addEvent(recording, {kind: 'check', path: '/gift-cards', target: target('Thanks', null, [{by: 'text', value: 'Thanks'}]), check: 'element_visible'});
    const names = {pages: {gift_cards_page: 'Gift card shop'}, elements: {'gift_cards_page.buy_button': 'Buy gift card button'}};
    const result = applyRecording(example, recording, names, '2026-12-28T10:00:00Z');
    if (!result.ok) throw new Error(result.message);
    const home = result.project.pages.find((page) => page.id === 'home_page')!;
    expect(home.version).toBe(2);
    expect(home.history?.[0]?.version).toBe(1);
    expect(home.elements.at(-1)).toEqual({id: 'gift_cards_link', name: 'Gift cards link', selectors: [{by: 'role', role: 'link', value: 'Gift cards'}]});
    const shop = result.project.pages.find((page) => page.id === 'gift_card_shop')!;
    expect(shop).toMatchObject({name: 'Gift card shop', path: '/gift-cards', version: 1});
    expect(shop.elements.map((element) => element.id)).toEqual(['buy_gift_card_button', 'thanks']);
    const test = result.project.tests.find((item) => item.id === 'buy_a_planter')!;
    expect(test).toMatchObject({status: 'draft', version: 1, suite: 'checkout', tags: ['critical']});
    expect(test.steps).toEqual([
      {action: 'open', page: 'home_page'},
      {action: 'click', element: 'home_page.sign_in_link'},
      {action: 'click', element: 'home_page.gift_cards_link'},
      {action: 'click', element: 'gift_card_shop.buy_gift_card_button'},
      {action: 'check', check: 'element_visible', element: 'gift_card_shop.thanks'},
    ]);
    const exported = exportProject(result.project, {readyOnly: false});
    expect(exported.ok && exported.files['tests/checkout/test_buy_a_planter.py']).toContain('gift_card_shop.buy_gift_card_button.click()');
  });

  it('adds steps to an existing ready test as a new draft version', () => {
    let recording = addEvent(start(example, {testId: 'guest_checkout'}), {kind: 'page', path: '/cart'});
    recording = addEvent(recording, {kind: 'check', path: '/cart', target: target('x', null, [{by: 'text', value: 'x'}]), check: 'text_visible', text: 'Total'});
    const result = applyRecording(example, recording, {pages: {}, elements: {}}, '2026-12-28T10:00:00Z');
    if (!result.ok) throw new Error(result.message);
    const test = result.project.tests.find((item) => item.id === 'guest_checkout')!;
    expect(test).toMatchObject({status: 'draft', version: 6});
    expect(test.steps.slice(-2)).toEqual([{action: 'open', page: 'cart_page'}, {action: 'check', check: 'text_visible', value: {literal: 'Total'}}]);
  });

  it('refuses a new test whose ID was taken while recording', () => {
    const recording = addEvent(start(example, {newTest: {id: 'guest_checkout', name: 'Guest checkout', suite: 'checkout', tags: []}}), {kind: 'page', path: '/'});
    expect(applyRecording(example, recording, {pages: {}, elements: {}}, '2026-12-28T10:00:00Z')).toMatchObject({ok: false, code: 'exists'});
  });
});
