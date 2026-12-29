import {mkdtemp, readdir, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join, relative, resolve} from 'node:path';
import {chromium, type BrowserContext, type Page} from 'playwright';
import {afterAll, beforeAll, describe, expect, it} from 'vitest';

const golden = resolve('docs/redesign/contract/expected-export');
const example = resolve('docs/redesign/contract/example-project.json');
let context: BrowserContext;
let profile: string;
let appUrl: string;
let panelUrl: string;

beforeAll(async () => {
  profile = await mkdtemp(join(tmpdir(), 'pom-app-'));
  const extension = resolve(process.env.POM_EXTENSION_DIR ?? 'dist');
  context = await chromium.launchPersistentContext(profile, {channel: 'chromium', headless: true, viewport: {width: 1280, height: 900},
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`]});
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  appUrl = worker.url().replace(/\/background\.js$/, '/app.html');
  panelUrl = worker.url().replace(/\/background\.js$/, '/sidepanel.html');
});

afterAll(async () => {
  await context?.close();
  await rm(profile, {recursive: true, force: true});
});

async function open(url = appUrl): Promise<Page> {
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  await page.goto(url);
  return page;
}

/** Files of a stored (uncompressed) ZIP, as the export writes it. */
function unzip(zip: Buffer): Record<string, Buffer> {
  const files: Record<string, Buffer> = {};
  let at = 0;
  while (zip.readUInt32LE(at) === 0x04034b50) {
    const size = zip.readUInt32LE(at + 18);
    const nameLength = zip.readUInt16LE(at + 26);
    const extra = zip.readUInt16LE(at + 28);
    const name = zip.subarray(at + 30, at + 30 + nameLength).toString('utf8');
    const start = at + 30 + nameLength + extra;
    files[name] = zip.subarray(start, start + size);
    at = start + size;
  }
  return files;
}

async function goldenFiles(dir = golden): Promise<Record<string, Buffer>> {
  const out: Record<string, Buffer> = {};
  for (const entry of await readdir(dir, {withFileTypes: true, recursive: true})) {
    if (!entry.isFile()) continue;
    const path = join(entry.parentPath, entry.name);
    out[relative(golden, path).replaceAll('\\', '/')] = await readFile(path);
  }
  return out;
}

describe('test library page', {timeout: 90_000}, () => {
  it('starts a project and builds a first test, asking for a suite', async () => {
    const page = await open();
    await expect.poll(() => page.getByRole('heading', {name: 'Start a test library'}).isVisible()).toBe(true);
    await page.getByLabel('Project name').fill('Demo shop');
    expect(await page.getByLabel('Environment variable that holds its site address').inputValue()).toBe('DEMO_SHOP_STAGING_BASE_URL');
    await page.getByRole('button', {name: 'Create project'}).click();
    await page.getByRole('heading', {name: 'New test'}).waitFor();
    await page.getByLabel('Name', {exact: true}).fill('Search for a planter');
    const build = page.getByRole('button', {name: 'Build empty draft'});
    expect(await build.isDisabled()).toBe(true);
    await page.getByLabel('Suite').fill('Search and browse');
    await page.getByLabel('Tags').fill('smoke, Search');
    await build.click();
    await page.getByRole('heading', {name: 'Search for a planter', level: 1}).waitFor();
    await page.getByText('Created Search for a planter as a draft.').waitFor();
    expect(await page.getByText('No steps yet. Add the first one.').count()).toBe(1);
    await page.getByRole('link', {name: 'Search and browse suite'}).click();
    const row = page.getByRole('row', {name: /Search for a planter/});
    expect((await row.innerText()).replace(/\s+/g, ' ')).toMatch(/Search for a planter \u2013\s?Draft 0 smoke, search Today/);
    await page.getByRole('navigation', {name: 'Suites'}).getByRole('button', {name: /Search and browse\s*1/}).waitFor();
    await page.close();
  });

  it('imports the contract example and downloads the golden export byte for byte', async () => {
    const page = await open(`${appUrl}#transfer`);
    await page.getByLabel('Project:').waitFor();
    await page.locator('#import-file').setInputFiles(example);
    await page.getByRole('heading', {name: 'example-project.json: JSON backup with 6 tests'}).waitFor();
    await page.getByRole('button', {name: 'Import as a new project'}).click();
    await page.getByText(/^Imported Example Shop/).waitFor();
    expect(await page.getByLabel('Project:').locator('option:checked').innerText()).toBe('Example Shop');
    const download = page.waitForEvent('download');
    await page.getByRole('button', {name: 'Download project'}).click();
    const file = await (await download).path();
    const zipped = unzip(await readFile(file));
    const expected = await goldenFiles();
    expect(Object.keys(zipped).sort()).toEqual(Object.keys(expected).map((path) => `example_shop/${path}`).sort());
    for (const [path, bytes] of Object.entries(expected)) expect(zipped[`example_shop/${path}`]?.equals(bytes), path).toBe(true);

    await page.getByRole('button', {name: 'Preview the code'}).click();
    await page.getByRole('button', {name: 'conftest.py'}).click();
    expect(await page.getByLabel('Contents of conftest.py').textContent()).toBe(await readFile(join(golden, 'conftest.py'), 'utf8'));
    await page.close();
  });

  it('shows what an element change reaches, and keeps the old version', async () => {
    const page = await open(`${appUrl}#components`);
    await page.getByRole('button', {name: /^Home page/}).click();
    await page.getByRole('button', {name: 'Change Sign in link'}).click();
    await page.getByText('This updates 1 flow and 3 tests.').waitFor();
    await page.getByLabel('Name on the page').fill('Log in');
    await page.getByRole('button', {name: 'Update everywhere'}).click();
    await page.getByText('Updated Sign in link everywhere.').waitFor();
    expect(await page.getByRole('row', {name: /Sign in link/}).innerText()).toContain('Link named \u201cLog in\u201d');
    await page.getByRole('button', {name: 'Restore version 1'}).waitFor();
    await page.close();
  });

  it('names environment variables and marks missing ones', async () => {
    const page = await open(`${appUrl}#data`);
    const row = page.getByRole('row', {name: /customer_password/});
    expect((await row.innerText()).replace(/\s+/g, ' ')).toContain('SHOP_STAGING_PASSWORD \u2715 Missing');
    expect(await page.getByRole('row', {name: /guest_email/}).innerText()).toContain('Same as Staging');
    expect(await page.getByText('example-only').count()).toBe(0);
    await page.close();
  });

  it('shows a change saved in another tab', async () => {
    const a = await open(`${appUrl}#transfer`);
    const b = await open(`${appUrl}#tests`);
    await a.getByLabel('Project name').fill('Example Shop 2');
    await a.getByRole('button', {name: 'Rename'}).click();
    await expect.poll(() => b.getByLabel('Project:').locator('option:checked').innerText()).toBe('Example Shop 2');
    await a.close();
    await b.close();
  });

  it('finds tests by name or tag, filters by status, and acts on several at once (L1, L2)', async () => {
    const page = await open(`${appUrl}#tests`);
    const suites = page.getByRole('navigation', {name: 'Suites'});
    const names = () => page.locator('table tbody tr td:nth-child(2)').allInnerTexts();
    await suites.getByRole('button', {name: /^Checkout/}).click();
    await expect.poll(names).toEqual(['Guest checkout', 'Delivery address rules', 'Gift card payment']);

    const find = page.getByLabel('Find a test');
    await find.fill('critical');
    await expect.poll(names).toEqual(['Guest checkout']);
    await find.fill('payment');
    await expect.poll(names).toEqual(['Gift card payment']);
    await find.fill('');
    await page.getByLabel('Status').selectOption('draft');
    await expect.poll(names).toEqual(['Gift card payment']);
    await page.getByLabel('Status').selectOption('');

    const select = (name: string) => page.getByLabel(`Select ${name}`, {exact: true}).check();
    const bulk = page.getByLabel('Selected tests');
    await select('Guest checkout');
    await select('Delivery address rules');
    await bulk.getByText('2 selected').waitFor();
    await bulk.getByPlaceholder('Tag').fill('smoke');
    await bulk.getByRole('button', {name: 'Add tag'}).click();
    await page.getByText('Tagged 2 tests smoke.').waitFor();
    expect(await page.getByRole('row', {name: /Guest checkout/}).innerText()).toContain('critical, smoke');

    await select('Guest checkout');
    await select('Delivery address rules');
    const download = page.waitForEvent('download');
    await bulk.getByRole('button', {name: 'Export'}).click();
    const zipped = unzip(await readFile(await (await download).path()));
    expect(Object.keys(zipped).filter((path) => path.includes('/tests/')).sort()).toEqual([
      'example_shop_2/tests/checkout/test_delivery_address_rules.py', 'example_shop_2/tests/checkout/test_guest_checkout.py',
    ]);

    await select('Guest checkout');
    await select('Delivery address rules');
    await bulk.getByRole('button', {name: 'Duplicate'}).click();
    await page.getByText('Duplicated 2 tests as drafts.').waitFor();
    await expect.poll(names).toContain('Guest checkout copy');
    await select('Guest checkout copy');
    await select('Delivery address rules copy');
    await bulk.getByLabel('Move to suite').selectOption('accounts');
    await bulk.getByRole('button', {name: 'Move'}).click();
    await page.getByText('Moved 2 tests.').waitFor();
    await expect.poll(names).toEqual(['Guest checkout', 'Delivery address rules', 'Gift card payment']);

    await suites.getByRole('button', {name: /^Accounts/}).click();
    await expect.poll(names).toContain('Guest checkout copy');
    await select('Guest checkout copy');
    await select('Delivery address rules copy');
    await bulk.getByRole('button', {name: 'Archive'}).click();
    await page.getByText('Archived 2 tests. Find them under Archived.').waitFor();
    await suites.getByRole('button', {name: /^Archived/}).click();
    await expect.poll(names).toEqual(['Guest checkout copy', 'Delivery address rules copy']);
    await page.close();
  });

  it('works at 390 pixels wide', async () => {
    const page = await open(`${appUrl}#tests`);
    await page.setViewportSize({width: 390, height: 800});
    for (const view of ['tests', 'components', 'data', 'transfer']) {
      await page.goto(`${appUrl}#${view}`);
      await page.locator('main h1').first().waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), view).toBeLessThanOrEqual(390);
    }
    await page.close();
  });

  it('opens from the side panel', async () => {
    const panel = await open(panelUrl);
    const opened = context.waitForEvent('page');
    await panel.getByRole('button', {name: 'Open the test library'}).click();
    const page = await opened;
    await page.waitForLoadState();
    // The panel opens the project chosen in it, which is the most recently changed one.
    expect(page.url().startsWith(`${appUrl}?project=`)).toBe(true);
    await page.getByRole('navigation').first().waitFor();
    await page.close();
    await panel.close();
  });
});

describe('test editor and version history', {timeout: 90_000}, () => {
  const crumb = (page: Page) => page.locator('.page-head p').first().innerText();
  const python = (page: Page, step: number) => page.locator(`pre[aria-label="Python for step ${step}"]`).innerText();

  it('edits a ready test as a new draft, saving as it goes, with the Python of each step', async () => {
    const page = await open(`${appUrl}#tests/guest_checkout`);
    await page.getByRole('heading', {name: 'Guest checkout', level: 1}).waitFor();
    expect(await crumb(page)).toBe('Checkout suite, version 5, ready');
    expect(await page.locator('.step-list button').count()).toBe(6);
    await page.locator('.step-list button', {hasText: 'Place order button'}).click();
    expect(await python(page, 4)).toBe('cart_page.place_order_button.click()');
    await page.locator('.step-list button', {hasText: 'Cart link'}).click();
    expect(await python(page, 2)).toBe('home_page = HomePage(page)\nhome_page.cart_link.click()');
    await page.getByLabel('Note', {exact: true}).fill('Opens the cart');
    await page.getByLabel('Note', {exact: true}).press('Tab');
    await page.getByText(/^Version 6 is a draft\. Version 5 stays ready and is exported until you mark this one ready\.$/).waitFor();
    await expect.poll(() => crumb(page)).toBe('Checkout suite, version 6, draft');
    expect(await page.getByRole('status').filter({hasText: /^Saved$/}).count()).toBe(1);
    expect(await python(page, 2)).toBe('# Opens the cart\nhome_page = HomePage(page)\nhome_page.cart_link.click()');
    await page.getByRole('button', {name: 'See the whole file'}).click();
    expect(await page.locator('pre[aria-label="Python for the whole test"]').innerText()).toContain('def test_guest_checkout(');
    await page.getByRole('button', {name: 'Mark as ready'}).click();
    await page.getByText('Guest checkout is ready and will be exported.').waitFor();
    await expect.poll(() => crumb(page)).toBe('Checkout suite, version 6, ready');
    await page.goto(`${appUrl}#tests/gift_card_payment`);
    await page.getByRole('button', {name: 'Mark as ready'}).click();
    await page.getByText(/test gift_card_payment: checks nothing on/).first().waitFor();
    expect(await crumb(page)).toBe('Checkout suite, version 1, ready');
    await page.close();
  });

  it('compares versions by changed steps and restores one as a new draft', async () => {
    const page = await open(`${appUrl}#tests/guest_checkout/history`);
    await page.getByRole('heading', {name: '1 change since version 5'}).waitFor();
    expect(await page.getByText('Comparing version 6 (current), ready, with version 5, ready.').count()).toBe(1);
    await page.getByRole('heading', {name: 'Step 2: note added'}).waitFor();
    expect(await page.locator('.compare .after').innerText()).toContain('Note: Opens the cart');
    // E5: an older version runs with today's components, and the page says so.
    expect(await page.getByText('Every version uses the current pages and flows', {exact: false}).count()).toBe(1);
    await page.getByRole('button', {name: 'Go back to version 5'}).click();
    await page.getByRole('heading', {name: 'Guest checkout', level: 1}).waitFor();
    await expect.poll(() => crumb(page)).toBe('Checkout suite, version 7, draft');
    await page.locator('.step-list button', {hasText: 'Cart link'}).click();
    expect(await python(page, 2)).toBe('home_page = HomePage(page)\nhome_page.cart_link.click()');
    await page.goto(`${appUrl}#tests/guest_checkout/history`);
    await page.getByRole('heading', {name: 'Version 7 (current)'}).waitFor();
    expect(await page.locator('.versions li').count()).toBe(3);
    await page.close();
  });

  it('adds a step, changes what it does, keeps passwords out of text, and removes it', async () => {
    const page = await open(`${appUrl}#tests/guest_checkout`);
    await page.locator('.step-list button', {hasText: 'Cart link'}).click();
    await page.getByRole('button', {name: 'Add step'}).click();
    await expect.poll(() => page.locator('.step-list button').count()).toBe(7);
    await page.getByLabel('Action', {exact: true}).selectOption('fill');
    await page.getByLabel('Where value comes from').selectOption('var');
    await page.locator('select#step-value-value').selectOption('guest_email');
    await expect.poll(() => python(page, 3)).toBe('home_page.sign_in_link.fill(env["guest_email"])');
    await page.getByLabel('Where value comes from').selectOption('literal');
    await page.locator('input#step-value-value').waitFor();
    await page.getByLabel('Page', {exact: true}).selectOption('sign_in_page');
    await page.getByLabel('Element', {exact: true}).selectOption('password');
    await expect.poll(() => page.locator('#step-value-kind').inputValue()).toBe('var');
    expect(await page.locator('select#step-value-value').inputValue()).toBe('customer_password');
    expect(await page.locator('#step-value-kind option[value=literal]').isDisabled()).toBe(true);
    await page.getByText('the library never stores typed passwords').waitFor();
    await page.getByRole('button', {name: 'Delete step'}).click();
    await expect.poll(() => page.locator('.step-list button').count()).toBe(6);
    await page.close();
  });

  it('lets one test stop sharing a flow', async () => {
    const page = await open(`${appUrl}#tests/sign_in`);
    await page.getByText('Shared by 3 tests. Changing it updates all of them.').waitFor();
    await page.getByRole('button', {name: 'Stop sharing'}).click();
    await page.getByText('This step now uses its own copy, Sign in (own copy for Sign in).', {exact: false}).waitFor();
    await page.locator('.step-list button', {hasText: 'Sign in (own copy for Sign in)'}).waitFor();
    await page.getByText('Only this test uses it.').waitFor();
    await page.close();
  });

  it('works at 390 pixels wide', async () => {
    const page = await open(`${appUrl}#tests/guest_checkout`);
    await page.setViewportSize({width: 390, height: 800});
    for (const route of ['tests/guest_checkout', 'tests/guest_checkout/history']) {
      await page.goto(`${appUrl}#${route}`);
      await page.locator('main h1').first().waitFor();
      expect(await page.evaluate(() => document.documentElement.scrollWidth), route).toBeLessThanOrEqual(390);
    }
    await page.close();
  });
});

describe('importing tests (X7)', () => {
  const side = {
    id: 'side', version: '2.0', name: 'Shop', url: 'http://127.0.0.1:8123', suites: [],
    tests: [{id: 't1', name: 'Sign in from home', commands: [
      {command: 'open', target: '/', targets: [], value: ''},
      {command: 'click', target: 'linkText=Cart', targets: [], value: ''},
      {command: 'open', target: '/sign-in', targets: [], value: ''},
      {command: 'type', target: 'id=password', targets: [], value: 'typed-secret-import'},
      {command: 'assertTitle', target: 'Shop', targets: [], value: ''},
    ]}],
  };

  it('imports a Selenium IDE file as a draft with a gap, which blocks Mark as ready until it is replaced', async () => {
    const page = await open(`${appUrl}#transfer`);
    await page.locator('#import-file').setInputFiles({name: 'shop.side', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(side))});
    const found = page.getByRole('group', {name: 'Tests in shop.side'});
    await found.getByRole('heading', {name: 'shop.side: Selenium IDE file with 1 test'}).waitFor();
    await found.getByText('4 steps convert, 1 cannot be converted').waitFor();
    await found.getByText('password has no environment variable yet', {exact: false}).waitFor();
    await found.getByText('Adds 1 element to Components', {exact: false}).waitFor();
    await page.getByLabel('Suite', {exact: true}).selectOption({label: 'New suite'});
    await page.getByLabel('Name of the new suite').fill('Imported');
    await page.getByRole('button', {name: 'Import 1 test'}).click();
    await page.getByText('Imported 1 test as drafts. 1 step was not converted: replace it in the editor.').waitFor();
    const stored = await page.evaluate(async () => JSON.stringify(await chrome.storage.local.get(null)));
    expect(stored).not.toContain('typed-secret-import');

    await page.goto(`${appUrl}#tests/sign_in_from_home`);
    await page.getByRole('heading', {name: 'Sign in from home', level: 1}).waitFor();
    expect(await page.locator('.step-list .gap').innerText()).toContain('assertTitle | Shop');
    expect(await page.getByRole('button', {name: 'Mark as ready'}).isDisabled()).toBe(true);
    await page.getByText('1 imported step was not converted.', {exact: false}).waitFor();
    await page.locator('.step-list .gap').click();
    await page.getByRole('heading', {name: 'Step 5: not converted'}).waitFor();
    expect(await page.getByLabel('Original text of the step').innerText()).toBe('assertTitle | Shop');
    await page.getByLabel('Replace it with').selectOption('text_visible');
    await expect.poll(() => page.locator('.step-list .gap').count()).toBe(0);
    expect(await page.getByRole('button', {name: 'Mark as ready'}).isDisabled()).toBe(false);
    await page.close();
  });

  it('imports a Playwright recording and asks what to do with a test whose name is taken', async () => {
    const page = await open(`${appUrl}#transfer`);
    const code = 'from playwright.sync_api import Page, expect\n\n\ndef test_guest_checkout(page: Page) -> None:\n    page.goto("/")\n'
      + '    page.get_by_role("link", name="Cart").click()\n    expect(page.get_by_text("Your cart")).to_be_visible()\n';
    await page.locator('#import-file').setInputFiles({name: 'test_cart.py', mimeType: 'text/x-python', buffer: Buffer.from(code)});
    await page.getByRole('heading', {name: 'test_cart.py: Playwright recording with 1 test'}).waitFor();
    await page.getByText('3 steps convert').waitFor();
    const choice = page.getByLabel('A test named Guest checkout exists');
    await choice.selectOption('skip');
    expect(await page.getByRole('button', {name: 'Import 0 tests'}).isDisabled()).toBe(true);
    await choice.selectOption('both');
    await page.getByRole('button', {name: 'Import 1 test'}).click();
    await page.getByText('Imported 1 test as drafts.').waitFor();
    await page.goto(`${appUrl}#tests/guest_checkout_2`);
    await page.getByRole('heading', {name: 'Guest checkout', level: 1}).waitFor();
    expect(await page.locator('.step-list button').allInnerTexts()).toEqual([
      expect.stringContaining('Open Home page'), expect.stringContaining('Click Home page \u203a Cart link'), expect.stringContaining('Check page shows'),
    ]);
    await page.close();
  });
});
