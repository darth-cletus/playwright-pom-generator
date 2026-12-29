// The new recorder's selectors (RECORDER.md selector order) measured with Playwright's own engine on the mock
// shop and the fixtures, and its password detection (R5) on fields that hide what they are.
import {readdir} from 'node:fs/promises';
import {join} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {build} from 'esbuild';
import {chromium, type Browser, type Page} from 'playwright';
import {afterAll, beforeAll, expect, it} from 'vitest';
import type {Selector} from '../../src/core/library/types';

declare global {
  interface Window {
    pomSelectors: typeof import('../../src/content/library-selectors');
    measured: Selector[][];
    recorderAgrees: boolean[];
  }
}

let browser: Browser;
let page: Page;
let bundle: string;

beforeAll(async () => {
  const result = await build({
    entryPoints: [fileURLToPath(new URL('../../src/content/library-selectors.ts', import.meta.url))],
    bundle: true, format: 'iife', write: false, globalName: 'pomSelectors',
  });
  bundle = result.outputFiles[0]?.text ?? '';
  browser = await chromium.launch();
  page = await browser.newPage();
});

afterAll(async () => {
  await browser.close();
});

async function htmlFiles(directory: URL): Promise<string[]> {
  const entries = await readdir(directory, {recursive: true, withFileTypes: true});
  return entries.filter((entry) => entry.isFile() && entry.name.endsWith('.html')).map((entry) => join(entry.parentPath, entry.name));
}

function playwrightLocator(selector: Selector) {
  if (selector.by === 'role') return page.getByRole(selector.role as Parameters<Page['getByRole']>[0], {name: selector.value});
  if (selector.by === 'label') return page.getByLabel(selector.value);
  if (selector.by === 'text') return page.getByText(selector.value);
  if (selector.by === 'placeholder') return page.getByPlaceholder(selector.value);
  if (selector.by === 'test_id') return page.getByTestId(selector.value);
  return page.locator(selector.by === 'xpath' ? `xpath=${selector.value}` : selector.value);
}

async function findsOnly(selector: Selector, index: number): Promise<boolean> {
  const locator = playwrightLocator(selector);
  if (await locator.count() !== 1) return false;
  return locator.evaluate((element, index) => element.getAttribute('data-measure') === String(index), index);
}

it('gives every control on the mock shop and fixture pages a first and backup selector that Playwright finds uniquely', async () => {
  const files = [
    ...await htmlFiles(new URL('../../docs/redesign/contract/mock-shop/demo_site/', import.meta.url)),
    ...['login', 'locators', 'components', 'workflow', 'product-search', 'product-results', 'inspector']
      .map((name) => fileURLToPath(new URL(`../../fixtures/${name}.html`, import.meta.url))),
  ];
  const failures: string[] = [];
  let controls = 0;
  let backups = 0;
  for (const file of files) {
    await page.goto(pathToFileURL(file).href);
    await page.addScriptTag({content: bundle});
    const count = await page.evaluate(() => {
      const elements = [...document.querySelectorAll('a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], [role=checkbox], [role=tab]')]
        .filter((element) => element.getClientRects().length > 0);
      elements.forEach((element, index) => element.setAttribute('data-measure', String(index)));
      window.measured = elements.map((element) => window.pomSelectors.selectorsFor(element));
      window.recorderAgrees = elements.map((element, index) => window.pomSelectors.firstMatch(window.measured[index] ?? []) === element);
      return elements.length;
    });
    for (let index = 0; index < count; index += 1) {
      const [selectors, agrees] = await page.evaluate((index) => [window.measured[index] ?? [], window.recorderAgrees[index] ?? false] as const, index);
      const where = `${file.split(/[\\/]/).slice(-2).join('/')} control ${index}`;
      controls += 1;
      if (!agrees) failures.push(`${where}: the recorder finds another element`);
      const [first, backup] = selectors;
      if (!first || !await findsOnly(first, index)) failures.push(`${where}: ${JSON.stringify(first)}`);
      if (backup) {
        backups += 1;
        if (!await findsOnly(backup, index)) failures.push(`${where} backup: ${JSON.stringify(backup)}`);
      }
    }
  }
  expect(failures).toEqual([]);
  expect(controls).toBeGreaterThan(60);
  expect(backups / controls).toBeGreaterThan(0.85);
}, 60_000);

it('treats password, one-time code and secret-named fields as secret, also after a show-password toggle', async () => {
  await page.setContent(`
    <label>Password <input id="password" type="password"></label>
    <label>Email <input id="email" type="email"></label>
    <label>Search <input id="search" placeholder="Find a plant"></label>
    <input id="hint" autocomplete="current-password" aria-label="Login">
    <input id="code" autocomplete="one-time-code" aria-label="Code from your app">
    <label>PIN <input id="pin" inputmode="numeric"></label>
    <label for="phrase">Recovery passphrase</label><input id="phrase">
    <input id="token" name="api_secret" aria-label="Key">
    <textarea id="notes" aria-label="Delivery notes"></textarea>`);
  await page.addScriptTag({content: bundle});
  const secret = (id: string) => page.evaluate((id) => window.pomSelectors.isSecretField(document.getElementById(id) as HTMLInputElement), id);
  expect(await secret('password')).toBe(true);
  // A "show password" button turns the field into plain text: it stays secret.
  await page.evaluate(() => { (document.getElementById('password') as HTMLInputElement).type = 'text'; });
  expect(await secret('password')).toBe(true);
  for (const id of ['hint', 'code', 'pin', 'phrase', 'token']) expect(await secret(id), id).toBe(true);
  for (const id of ['email', 'search', 'notes']) expect(await secret(id), id).toBe(false);
});
