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
    await page.getByRole('heading', {name: 'Search for a planter'}).waitFor();
    await page.getByText('Created Search for a planter as a draft.').waitFor();
    await page.getByRole('button', {name: 'Back to the list'}).click();
    const row = page.getByRole('row', {name: /Search for a planter/});
    expect((await row.innerText()).replace(/\s+/g, ' ')).toMatch(/Search for a planter \u2013\s?Draft 0 smoke, search Today/);
    await page.getByRole('navigation', {name: 'Suites'}).getByRole('button', {name: /Search and browse\s*1/}).waitFor();
    await page.close();
  });

  it('imports the contract example and downloads the golden export byte for byte', async () => {
    const page = await open(`${appUrl}#transfer`);
    await page.getByLabel('Project:').waitFor();
    await page.locator('#import-file').setInputFiles(example);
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
    await panel.getByRole('link', {name: 'Open the new test library'}).click();
    const page = await opened;
    await page.waitForLoadState();
    expect(page.url()).toBe(appUrl);
    await page.close();
    await panel.close();
  });
});
