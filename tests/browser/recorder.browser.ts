import {cp, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer, type Server} from 'node:http';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {chromium, type BrowserContext, type Page} from 'playwright';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

let context: BrowserContext;
let server: Server;
let temp: string;
let site: string;
let otherSite: string;
let appUrl: string;
let extensionOrigin: string;

const pages: Record<string, string> = {
  '/': `<nav><a href="/cart">Cart</a> <a href="/sign-in">Sign in</a></nav><h1>Shop</h1>
    <p><a href="/products/123">Cup planter</a></p><p><a id="away" href="OTHER/help">Help centre</a></p>`,
  '/products/123': `<nav><a href="/cart">Cart</a></nav><h1>Cup planter</h1>
    <button data-testid="add-to-cart" onclick="document.querySelector('#added').hidden = false">Add to cart</button>
    <p id="added" hidden>Added to cart</p>`,
  '/sign-in': `<h1>Sign in</h1><label>Email <input name="email"></label> <label>Password <input name="password" type="password"></label>
    <button onclick="document.querySelector('#done').hidden = false">Sign in</button><p id="done" hidden>Signed in</p>`,
  '/help': '<h1>Help centre</h1><button>Chat with us</button>',
};

const project = {
  schemaVersion: 1,
  project: {name: 'Mini shop', defaultEnvironment: 'staging'},
  environments: [{id: 'staging', name: 'Staging'}],
  variables: [
    {id: 'base_url', kind: 'env', names: {staging: 'MINI_BASE_URL'}},
    {id: 'customer_password', kind: 'env', names: {staging: 'MINI_PASSWORD'}},
  ],
  dataTables: [],
  pages: [
    {id: 'home_page', name: 'Home page', path: '/', version: 1, elements: [{id: 'cart_link', name: 'Cart link', selectors: [{by: 'role', role: 'link', value: 'Cart'}]}]},
    {id: 'sign_in_page', name: 'Sign-in page', path: '/sign-in', version: 1, elements: [
      {id: 'email', name: 'Email', selectors: [{by: 'label', value: 'Email'}]},
      {id: 'password', name: 'Password', selectors: [{by: 'label', value: 'Password'}]},
      {id: 'sign_in_button', name: 'Sign in button', selectors: [{by: 'role', role: 'button', value: 'Sign in'}]},
    ]},
  ],
  flows: [],
  suites: [{id: 'shop', name: 'Shop'}],
  tests: [],
};

beforeAll(async () => {
  server = createServer((request, response) => {
    const path = (request.url ?? '/').split('?')[0] ?? '/';
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    response.end(`<!doctype html><title>Mini shop</title>${(pages[path] ?? '<h1>Not found</h1>').replace('OTHER', otherSite)}`);
  });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('The fixture did not bind to a port.');
  site = `http://127.0.0.1:${address.port}`;
  otherSite = `http://localhost:${address.port}`;
  temp = await mkdtemp(join(tmpdir(), 'pom-recorder-'));
  const extension = join(temp, 'extension');
  await cp(resolve(process.env.POM_EXTENSION_DIR ?? 'dist'), extension, {recursive: true});
  const manifestPath = join(extension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as Record<string, unknown>;
  // Pregrant only the loopback fixture hosts, because browser permission prompts are outside Playwright's page APIs.
  manifest.host_permissions = ['http://127.0.0.1/*', 'http://localhost/*'];
  await writeFile(manifestPath, JSON.stringify(manifest));
  context = await chromium.launchPersistentContext(join(temp, 'profile'), {channel: 'chromium', headless: true, viewport: {width: 1100, height: 800},
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]});
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  extensionOrigin = worker.url().replace(/\/background\.js$/, '');
  appUrl = `${extensionOrigin}/app.html`;
});

afterAll(async () => {
  await context?.close();
  await new Promise((done) => server?.close(done));
  await rm(temp, {recursive: true, force: true});
});

async function open(url: string): Promise<Page> {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  await page.goto(url);
  return page;
}

/** Open the side panel's page as a tab in the app's window, where the recording is. */
async function openPanel(app: Page): Promise<Page> {
  const opened = context.waitForEvent('page');
  await app.evaluate(async () => {
    const window = await chrome.windows.getCurrent();
    await chrome.tabs.create({url: chrome.runtime.getURL('sidepanel.html'), windowId: window.id, active: false});
  });
  const panel = await opened;
  panel.setDefaultTimeout(8000);
  await panel.waitForLoadState();
  return panel;
}

const stepTexts = async (panel: Page) => (await panel.getByRole('list', {name: 'Steps'}).locator('li > div > p:first-child').allInnerTexts()).map((text) => text.trim());
const badge = (app: Page) => app.evaluate(() => chrome.action.getBadgeText({}));
const stored = (app: Page) => app.evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)));

describe('recorder for the new library', {timeout: 120_000}, () => {
  let app: Page;

  it('records a new test with known and new elements, a check and a password reference, and saves it', async () => {
    app = await open(`${appUrl}#transfer`);
    await app.locator('#create-import').setInputFiles({name: 'mini.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(project))});
    await app.getByText(/^Imported Mini shop/).waitFor();
    await app.goto(`${appUrl}#tests`);
    // A project with no tests opens the New test form.
    await app.getByRole('heading', {name: 'New test', level: 1}).waitFor();
    await app.getByLabel('Name', {exact: true}).fill('Buy a planter');
    await app.getByLabel('Site address').fill(`${site}/`);
    const recordingTab = context.waitForEvent('page');
    await app.getByRole('button', {name: 'Start recording'}).click();
    const tab = await recordingTab;
    tab.setDefaultTimeout(8000);
    await tab.waitForLoadState();
    await app.getByText(/^Recording Buy a planter in the new tab/).waitFor();
    await expect.poll(() => badge(app)).toBe('REC');

    const panel = await openPanel(app);
    await panel.getByRole('heading', {name: 'Recording: Buy a planter'}).waitFor();
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page']);
    await panel.getByText('Recognized: Home page.').waitFor();

    await tab.getByRole('link', {name: 'Cup planter'}).click();
    await tab.waitForURL(`${site}/products/123`);
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page', 'Click Home page \u203a Cup planter link']);
    await panel.getByText('New page: Products page.').waitFor();
    await tab.getByRole('button', {name: 'Add to cart'}).click();

    await panel.getByRole('button', {name: 'Add a check'}).click();
    await expect.poll(() => tab.evaluate(() => document.querySelector('[data-pom-recorder]') !== null)).toBe(true);
    await tab.waitForTimeout(300);
    await tab.getByText('Added to cart', {exact: true}).click();
    // The card is in a closed shadow root: answer it with the keyboard. Its first choice is the text.
    await tab.keyboard.press('Tab');
    await tab.keyboard.press('Enter');
    await expect.poll(() => stepTexts(panel)).toEqual([
      'Open Home page', 'Click Home page \u203a Cup planter link', 'Click Products page \u203a Add to cart button', 'Check page shows \u201cAdded to cart\u201d',
    ]);
    expect(await tab.locator('#added').isVisible()).toBe(true);

    await panel.getByRole('button', {name: 'Record actions'}).click();
    await panel.close();
    // Closing the panel does not stop recording (R6).
    await tab.goto(`${site}/sign-in`);
    await tab.getByLabel('Email').fill('customer@example.com');
    await tab.getByLabel('Password').fill('typed-secret-never-kept');
    await tab.getByRole('button', {name: 'Sign in'}).click();
    await expect.poll(async () => (await stored(app)).includes('sign_in_page.sign_in_button')).toBe(true);
    expect(await stored(app)).not.toContain('typed-secret-never-kept');

    const again = await openPanel(app);
    await expect.poll(() => stepTexts(again)).toEqual([
      'Open Home page', 'Click Home page \u203a Cup planter link', 'Click Products page \u203a Add to cart button', 'Check page shows \u201cAdded to cart\u201d',
      'Type \u201ccustomer@example.com\u201d into Sign-in page \u203a Email', 'Type a password into Sign-in page \u203a Password', 'Click Sign-in page \u203a Sign in button',
    ]);
    await again.getByText('Which value is this?').waitFor();
    expect(await again.getByLabel('Value', {exact: true}).inputValue()).toBe('var:customer_password');
    await again.getByRole('button', {name: 'Use this value'}).click();
    await expect.poll(() => again.getByText('Which value is this?').count()).toBe(0);

    await again.getByRole('button', {name: 'Finish'}).click();
    await again.getByRole('heading', {name: 'Finish: Buy a planter'}).waitFor();
    expect(await again.getByText('This test checks nothing yet').count()).toBe(0);
    await again.getByLabel('Name for the page with many addresses').fill('Product page');
    await again.getByLabel(/On Product page: Button named/).fill('Add to cart button');
    const saved = context.waitForEvent('page');
    await again.getByRole('button', {name: 'Save test'}).click();
    const editor = await saved;
    editor.setDefaultTimeout(8000);
    await editor.getByRole('heading', {name: 'Buy a planter', level: 1}).waitFor();
    expect(await editor.locator('.page-head p').first().innerText()).toBe('Shop suite, version 1, draft');
    expect((await editor.locator('.step-list button').allInnerTexts()).map((text) => text.replace(/\s+/g, ' ').trim())).toEqual([
      '1 Open Home page', '2 Click Home page \u203a Cup planter link', '3 Click Product page \u203a Add to cart button', '4 Check page shows \u201cAdded to cart\u201d',
      '5 Type \u201ccustomer@example.com\u201d into Sign-in page \u203a Email', '6 Type customer_password into Sign-in page \u203a Password', '7 Click Sign-in page \u203a Sign in button',
    ]);
    await editor.locator('.step-list button', {hasText: 'Add to cart button'}).click();
    expect(await editor.locator('.selectors li').allInnerTexts()).toEqual(['Button named \u201cAdd to cart\u201d', 'Test ID \u201cadd-to-cart\u201d']);
    await expect.poll(() => badge(app)).toBe('');
    expect(await stored(app)).not.toContain('pom.recording.v1"');
    await editor.close();
    await tab.close();
  });

  it('pauses on a new site, suggests a check, and adds the steps to the test as a new version', async () => {
    await app.goto(`${appUrl}#tests/buy_a_planter`);
    await app.getByRole('button', {name: 'Mark as ready'}).click();
    await app.getByRole('button', {name: 'Record more'}).click();
    await app.getByLabel('Site address').fill(`${site}/`);
    const recordingTab = context.waitForEvent('page');
    await app.getByRole('button', {name: 'Start recording'}).click();
    const tab = await recordingTab;
    tab.setDefaultTimeout(8000);
    const panel = await openPanel(app);
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page']);
    await tab.getByRole('link', {name: 'Help centre'}).click();
    await tab.waitForURL(`${otherSite}/help`);
    await panel.getByText('Recording is paused').waitFor();
    expect(await panel.locator('code').innerText()).toBe(otherSite);
    await tab.getByRole('button', {name: 'Chat with us'}).click();
    expect(await stepTexts(panel)).toEqual(['Open Home page', 'Click Home page \u203a Help centre link']);
    await panel.getByRole('button', {name: 'Record on this site too'}).click();
    await expect.poll(() => panel.getByText('Recording is paused').count()).toBe(0);
    await tab.waitForTimeout(300);
    await tab.getByRole('button', {name: 'Chat with us'}).click();
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page', 'Click Home page \u203a Help centre link', 'Click Help page \u203a Chat with us button']);

    await panel.getByRole('button', {name: 'Undo last step'}).click();
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page', 'Click Home page \u203a Help centre link']);
    await panel.getByRole('button', {name: 'Finish'}).click();
    await panel.getByText('This test checks nothing yet').waitFor();
    const save = panel.getByRole('button', {name: 'Save test'});
    expect(await save.isDisabled()).toBe(true);
    await panel.getByRole('button', {name: 'Save as a draft anyway'}).click();
    const saved = context.waitForEvent('page');
    await save.click();
    const editor = await saved;
    editor.setDefaultTimeout(8000);
    await editor.getByRole('heading', {name: 'Buy a planter', level: 1}).waitFor();
    expect(await editor.locator('.page-head p').first().innerText()).toBe('Shop suite, version 2, draft');
    expect(await editor.locator('.step-list button').count()).toBe(9);
    await editor.close();
    await tab.close();
  });
  it('adds a found element to a shared page from the side panel and records a new test on the current tab', async () => {
    const tab = await open(`${site}/`);
    const panel = await openPanel(app);
    await tab.bringToFront();
    await panel.getByRole('heading', {name: 'Test library', level: 1}).waitFor();
    expect(await panel.getByLabel('Project').locator('option:checked').innerText()).toBe('Mini shop');
    const found = panel.getByRole('region', {name: 'Find elements'});
    await found.getByRole('button', {name: 'Scan active page'}).click();
    const row = (name: string) => found.locator('> article').filter({has: panel.locator(`strong:text-is("${name}")`)});
    await row('Sign in').waitFor();

    // A known element is offered instead of a copy (C1).
    await row('Cart').getByRole('button', {name: 'Add to library'}).click();
    await row('Cart').getByText('Already on Home page as Cart link.').waitFor();
    await row('Cart').getByRole('button', {name: 'Cancel'}).click();

    const signIn = row('Sign in');
    await signIn.getByRole('button', {name: 'Add to library'}).click();
    const form = signIn.getByRole('group', {name: 'Add Sign in to the library'});
    expect(await form.getByLabel('Page').locator('option:checked').innerText()).toBe('Home page');
    expect(await form.getByLabel('Element name').inputValue()).toBe('Sign in link');
    expect(await form.getByText(/^Found by /).innerText()).toBe('Found by Link named \u201cSign in\u201d, then Text \u201cSign in\u201d');
    await form.getByRole('button', {name: 'Add element'}).click();
    await expect.poll(async () => {
      const library = JSON.parse(await stored(app)) as Record<string, {project?: {pages: {id: string; elements: {id: string; selectors: unknown[]}[]}[]}}>;
      const project = Object.values(library).find((entry) => entry.project?.pages)?.project;
      return project?.pages.find((page) => page.id === 'home_page')?.elements.find((element) => element.id === 'sign_in_link')?.selectors;
    }).toEqual([{by: 'role', role: 'link', value: 'Sign in'}, {by: 'text', value: 'Sign in'}]);

    const record = panel.getByRole('region', {name: 'Record a test'});
    await record.getByLabel('Test name').fill('Browse the shop');
    expect(await record.getByLabel('Suite').locator('option:checked').innerText()).toBe('Shop');
    await record.getByRole('button', {name: 'Start recording'}).click();
    await panel.getByRole('heading', {name: 'Recording: Browse the shop'}).waitFor();
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page']);
    await expect.poll(() => badge(app)).toBe('REC');
    await tab.getByRole('link', {name: 'Sign in'}).click();
    await expect.poll(() => stepTexts(panel)).toEqual(['Open Home page', 'Click Home page \u203a Sign in link']);
    await panel.getByRole('button', {name: 'Discard', exact: true}).click();
    await panel.getByRole('button', {name: 'Discard 2 steps'}).click();
    await panel.getByRole('heading', {name: 'Test library', level: 1}).waitFor();
    await expect.poll(() => badge(app)).toBe('');
    await panel.close();
    await tab.close();
  });
});
