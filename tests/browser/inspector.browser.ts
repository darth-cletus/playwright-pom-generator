// The side panel's element finder in the unpacked extension: scanning, the inspector, live discovery,
// browsing contexts and the page overlay.
import {required} from '../../src/core/required';
import {cp, mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {createServer, type Server} from 'node:http';
import {tmpdir} from 'node:os';
import {dirname, join, resolve} from 'node:path';
import {chromium, type BrowserContext, type Page} from 'playwright';
import {afterAll, beforeAll, beforeEach, expect, it} from 'vitest';
import {defaultSettings} from '../../src/core/locator';

declare global {
  interface Window {
    dynamicFixture: Record<'replace' | 'delayed' | 'navigate' | 'replaceRoute' | 'rename' | 'recycle' | 'showDialog' | 'hideDialog' | 'duplicate', () => void>;
  }
}

let context: BrowserContext;
let server: Server;
let temp: string;
let app: Page;
let panel: Page;
let extensionUrl: string;
let fixtureUrl: string;
let debugPort: number;
const panelButton = (name: string) => panel.getByRole('button', {name, exact: true});
async function clickPanel(name: string) {
  await panelButton(name).evaluate((element: HTMLButtonElement) => element.click());
}
const section = () => panel.getByRole('region', {name: 'Element inspector'});
const target = () => section().locator('article strong');
/** The found elements, one article each, named by the element's label. */
const rows = () => panel.locator('section[aria-label="Find elements"] > article');
const row = (name: string) => rows().filter({has: panel.locator(`strong:text-is(${JSON.stringify(name)})`)});

async function freePort() {
  const listener = createServer();
  await new Promise<void>(done => listener.listen(0, '127.0.0.1', done));
  const address = listener.address();
  await new Promise<void>((done, reject) => listener.close(error => error ? reject(error) : done()));
  if (!address || typeof address === 'string') throw Error('No loopback port');
  return address.port;
}

beforeAll(async () => {
  const fixture = await readFile(new URL('../../fixtures/inspector.html', import.meta.url));
  const login = await readFile(new URL('../../fixtures/login.html', import.meta.url));
  const components = await readFile(new URL('../../fixtures/components.html', import.meta.url));
  const dynamic = await readFile(new URL('../../fixtures/dynamic.html', import.meta.url));
  const scoped = await readFile(new URL('../../fixtures/contexts.html', import.meta.url));
  const nested = await readFile(new URL('../../fixtures/context-frame.html', import.meta.url));
  const workflow = await readFile(new URL('../../fixtures/workflow.html', import.meta.url));
  const productSearch = await readFile(new URL('../../fixtures/product-search.html', import.meta.url));
  const productResults = await readFile(new URL('../../fixtures/product-results.html', import.meta.url));
  server = createServer((request, response) => {
    response.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (request.url?.startsWith('/record-spa')) {
      response.end(`<button id="open">Open record</button><button id="details" hidden>Review record</button>
        <script>
          document.querySelector('#open').onclick = () => {
            history.pushState(null, '', '/record-spa/details?private=fixture');
            document.querySelector('#details').hidden = false;
          };
        </script>`);
      return;
    }
    if (request.url === '/record-opener') {
      response.end(`<button onclick="window.open('/record-popup')">Open details</button><button>Back in opener</button>`);
      return;
    }
    if (request.url === '/record-popup') {
      response.end('<button>Review details</button>');
      return;
    }
    response.end(request.url?.startsWith('/product-search') ? productSearch : request.url?.startsWith('/product-results') ? productResults :
      request.url === '/workflow' ? workflow : request.url === '/login' ? login : request.url?.startsWith('/components') ? components :
      request.url?.startsWith('/dynamic') ? dynamic :
      request.url?.startsWith('/contexts') ? scoped :
      request.url?.startsWith('/context-') ? nested : fixture);
  });
  await new Promise<void>(resolveListening => server.listen(0, '127.0.0.1', resolveListening));
  const address = server.address();
  if (!address || typeof address === 'string') throw Error('Fixture did not bind to a TCP port');
  fixtureUrl = `http://127.0.0.1:${address.port}`;
  temp = await mkdtemp(join(tmpdir(), 'pom-inspector-'));
  const extension = join(temp, 'extension');
  await cp(resolve(process.env.POM_EXTENSION_DIR ?? 'dist'), extension, {recursive: true});
  const manifestPath = join(extension, 'manifest.json');
  const manifest = JSON.parse(await readFile(manifestPath, 'utf8')) as {host_permissions: string[]; permissions: string[]; optional_permissions: string[]};
  // The extension is loaded normally. Pregrant only the loopback fixture host
  // because browser permission prompts are outside Playwright's page APIs.
  manifest.host_permissions = ['http://127.0.0.1/*', 'http://localhost/*'];
  manifest.permissions.push('webNavigation');
  manifest.optional_permissions = manifest.optional_permissions.filter((permission: string) => permission !== 'webNavigation');
  await writeFile(manifestPath, JSON.stringify(manifest));
  await launchExtension();
});

async function launchExtension(profile = 'profile') {
  const extension = join(temp, 'extension');
  debugPort = await freePort();
  context = await chromium.launchPersistentContext(join(temp, profile), {
    channel: 'chromium', headless: true, viewport: {width: 1050, height: 760},
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`,
      `--remote-debugging-port=${debugPort}`],
  });
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  extensionUrl = worker.url().replace(/\/background\.js$/, '/sidepanel.html');
}

beforeEach(async () => {
  const old = context.pages();
  app = await context.newPage();
  app.setDefaultTimeout(4000);
  panel = await context.newPage();
  for (const page of old) await page.close();
  panel.setDefaultTimeout(4000);
  await app.goto(fixtureUrl);
  await panel.goto(extensionUrl);
  await app.bringToFront();
  await panelButton('Start inspection').waitFor();
  await expect.poll(() => panelButton('Start inspection').isEnabled()).toBe(true);
});

afterAll(async () => {
  await context?.close();
  server?.close();
  if (temp && dirname(resolve(temp)) === resolve(tmpdir())) await rm(temp, {recursive: true, force: true});
});

async function start() {
  await clickPanel('Start inspection');
  await expect.poll(() => section().getByRole('status').textContent()).toContain('Inspector active');
}

it('keeps found elements across replacement, navigation and a pause in live discovery', async () => {
  await app.goto(fixtureUrl + '/dynamic');
  await clickPanel('Enable live discovery');
  const live = panel.getByRole('region', {name: 'Live discovery'});
  const status = live.getByRole('status');
  await expect.poll(() => status.textContent()).toContain('/dynamic');
  const dental = row('Dental plans');
  await expect.poll(() => dental.count()).toBe(1);
  await app.evaluate(() => window.dynamicFixture.replace());
  await expect.poll(() => row('Vision plans').textContent()).toContain('Unavailable in the current application state');
  expect(await dental.getByRole('button', {name: 'Highlight'}).isEnabled()).toBe(true);
  await clickPanel('Pause live discovery');
  await app.evaluate(() => window.dynamicFixture.delayed());
  await app.getByRole('button', {name: 'Request quote'}).waitFor();
  expect(await row('Request quote').count()).toBe(0);
  await clickPanel('Resume live discovery');
  await expect.poll(() => row('Request quote').count()).toBe(1);
  await app.evaluate(() => window.dynamicFixture.navigate());
  await expect.poll(() => status.textContent()).toContain('/dynamic/quote');
  await app.evaluate(() => window.dynamicFixture.replaceRoute());
  await expect.poll(() => status.textContent()).toContain('/dynamic/confirm');
  await app.evaluate(() => history.back());
  await expect.poll(() => status.textContent()).toMatch(/live · \/dynamic ·/);
  await app.evaluate(() => history.forward());
  await expect.poll(() => status.textContent()).toContain('/dynamic/confirm');
  const fullScans = async () => Number((await live.locator('details > p').first().textContent())?.match(/(\d+) full scans/)?.[1]);
  const beforeSamePath = await fullScans();
  await app.evaluate(() => history.pushState({}, '', '?state=quote'));
  await expect.poll(fullScans).toBeGreaterThan(beforeSamePath);
  const beforeHash = await fullScans();
  await app.evaluate(() => { location.hash = 'plans'; });
  await expect.poll(fullScans).toBeGreaterThan(beforeHash);
  await app.reload();
  await expect.poll(() => dental.count()).toBe(2);
  await expect.poll(() => status.textContent()).toContain('live · /dynamic/confirm');
}, 15_000);

it('refreshes external labels and rejects recycled DOM identity', async () => {
  await app.goto(fixtureUrl + '/dynamic');
  await clickPanel('Enable live discovery');
  await expect.poll(() => row('Customer 0').count()).toBe(1);
  await app.evaluate(() => {
    window.dynamicFixture.rename();
    window.dynamicFixture.recycle();
    window.dynamicFixture.showDialog();
  });
  await expect.poll(() => row('Compare specialty plans').count()).toBe(1);
  await expect.poll(() => row('Customer 0').textContent()).toContain('Unavailable in the current application state');
  expect(await row('Customer 20').textContent()).not.toContain('Unavailable');
  await expect.poll(() => row('Close details').count()).toBe(1);
  await app.evaluate(() => {
    window.dynamicFixture.hideDialog();
    window.dynamicFixture.duplicate();
  });
  await expect.poll(() => row('Close details').textContent()).toContain('Unavailable in the current application state');
}, 15_000);

it('compares incremental and full discovery on dynamic workloads', async () => {
  const timings: object[] = [];
  for (const size of [1_000, 10_000, 50_000]) {
    await app.goto(fixtureUrl + '/dynamic');
    await app.evaluate(size => {
      const parent = document.createElement('div');
      const fragment = document.createDocumentFragment();
      for (let n = 0; n < size; n++) fragment.append(document.createElement('span'));
      parent.append(fragment);
      document.body.append(parent);
    }, size);
    await clickPanel('Enable live discovery');
    const live = panel.getByRole('region', {name: 'Live discovery'});
    await expect.poll(() => live.getByRole('status').textContent()).toContain('live');
    await live.getByText('Live discovery details').waitFor();
    if (!(await live.locator('details').getAttribute('open'))) {
      await live.getByText('Live discovery details').evaluate((element: HTMLElement) => element.click());
    }
    const start = performance.now();
    const name = `New quote ${size}`;
    await app.evaluate(label => {
      const button = document.createElement('button');
      button.textContent = label;
      document.querySelector('#portal')!.append(button);
    }, name);
    await expect.poll(() => row(name).count(), {timeout: 10_000}).toBe(1);
    const incrementalMs = Math.round(performance.now() - start);
    const labels = () => rows().locator('strong').allTextContents();
    const incremental = await labels();
    const fullStart = performance.now();
    await clickPanel('Full rescan');
    await expect.poll(() => live.getByText(/2 full scans/).count(), {timeout: 10_000}).toBe(1);
    const fullMs = Math.round(performance.now() - fullStart);
    expect(await labels()).toEqual(incremental);
    timings.push({size, incrementalMs, fullMs});
    if (size === 50_000) {
      const burstStarted = performance.now();
      await app.evaluate(() => {
        const portal = document.querySelector('#portal')!;
        for (let n = 0; n < 1000; n++) portal.setAttribute('data-update', String(n));
        const button = document.createElement('button');
        button.textContent = 'After mutation burst';
        portal.append(button);
      });
      await expect.poll(() => row('After mutation burst').count()).toBe(1);
      await expect.poll(() => live.getByText(/256 mutation records.*3 full scans/).count()).toBe(1);
      timings.push({mutationRecords: 1000, settlementMs: Math.round(performance.now() - burstStarted)});
    }
    await clickPanel('Disable live discovery');
  }
  console.info('Dynamic DOM benchmark (panel settlement)', JSON.stringify(timings));
}, 45_000);

it('scans nested frames and open roots, highlights in a frame and keeps picks in one list', async () => {
  await app.goto(fixtureUrl + '/contexts');
  await app.frameLocator('#billing').frameLocator('#nested').getByTestId('submit').waitFor();
  const started = performance.now();
  await clickPanel('Scan active page');
  await expect.poll(() => panel.getByText(/Browsing contexts \(\d+\)/).count()).toBe(1);
  console.info(`Mixed frame and shadow scan reached the panel in ${Math.round(performance.now() - started)} ms.`);
  await panel.getByText(/Browsing contexts \(\d+\)/).evaluate((node: HTMLElement) => node.click());
  await expect.poll(() => panel.getByText(/iframe\[id="isolated"\].*unavailable/).count()).toBe(1);
  const confirm = row('Confirm');
  expect(await confirm.count()).toBe(5);
  const payment = confirm.filter({hasText: /iframe.*billing.*#secure|iframe.*billing.*div\[id="secure"\]/}).filter({hasNotText: 'nested'});
  expect(await payment.count()).toBe(1);
  await payment.getByRole('button', {name: 'Highlight'}).click();
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(1);
  await app.bringToFront();
  await start();
  await app.frameLocator('#billing').getByTestId('submit').hover();
  await expect.poll(() => target().textContent()).toContain('Confirm');
  await app.frameLocator('#billing').getByTestId('submit').click();
  await expect.poll(() => panel.getByText('Element already in the list.').count()).toBe(1);
}, 20_000);

it('correlates an authorized cross-origin frame with its owner and routes inspection to its document', async () => {
  await app.goto(fixtureUrl + '/contexts?cross-origin');
  await app.frameLocator('#external-payment').getByTestId('payment').waitFor();
  await clickPanel('Scan active page');
  const contexts = panel.getByText(/Browsing contexts \(\d+\)/);
  await contexts.evaluate((node: HTMLElement) => node.click());
  await clickPanel(`Scan embedded frames from http://localhost:${new URL(fixtureUrl).port}`);
  await expect.poll(() => panel.getByText('1 embedded frame(s) accessible.').count()).toBe(1);
  const inspect = panel.getByRole('button', {name: /Inspect iframe.*external-payment/});
  await inspect.evaluate((node: HTMLButtonElement) => node.click());
  await app.frameLocator('#external-payment').getByTestId('payment').hover();
  await expect.poll(() => target().textContent()).toContain('Cardholder');
  await app.frameLocator('#external-payment').getByTestId('payment').click();
  const cardholder = row('Cardholder').filter({hasText: /iframe.*external-payment.*secure/}).filter({hasNotText: 'nested'});
  await expect.poll(() => cardholder.count()).toBe(1);
  expect(await panel.content()).not.toContain('synthetic-scoped-payment-value');
}, 20_000);

it('refreshes live contexts after embedded navigation and preserves unavailable rows', async () => {
  await app.goto(fixtureUrl + '/contexts');
  await clickPanel('Enable live discovery');
  const status = panel.getByRole('region', {name: 'Live discovery'}).getByRole('status');
  await expect.poll(() => status.textContent()).toContain('/contexts');
  await app.evaluate(() => {
    const frame = document.createElement('iframe');
    frame.id = 'dynamic-frame';
    frame.srcdoc = '<button id="review">Review order</button>';
    document.body.append(frame);
  });
  const review = row('Review order').filter({hasText: 'dynamic-frame'});
  await expect.poll(() => review.count()).toBe(1);
  await app.evaluate(() => {
    const frame = document.querySelector<HTMLIFrameElement>('#dynamic-frame')!;
    frame.srcdoc = '<button id="submit">Pay order</button>';
  });
  await expect.poll(() => row('Pay order').count()).toBe(1);
  await expect.poll(() => review.textContent()).toContain('Unavailable');
  await app.locator('#dynamic-frame').evaluate(frame => frame.remove());
  await expect.poll(() => row('Pay order').getByText(/Unavailable in the current application state/).count()).toBe(1);
}, 20_000);

it('inspects repeated plans in the actual extension and keeps one row across duplicate picks', async () => {
  await start();
  const dental = app.getByTestId('dental-plans');
  await dental.locator('svg').hover();
  await expect.poll(() => target().textContent()).toContain('button · button · See plans');
  expect(await app.locator('[data-pom-overlay]').count()).toBe(1);
  expect(await dental.locator('span').evaluate(node => {
    const rect = node.getBoundingClientRect();
    return document.elementFromPoint(rect.left + 3, rect.top + 3) === node;
  })).toBe(true);
  await section().getByText('Target locators', {exact: true}).click();
  expect(await section().getByText(/Role and accessible name.*Ambiguous/).count()).toBeGreaterThan(0);
  await clickPanel('Parent');
  await expect.poll(() => target().textContent()).toContain('article');
  await clickPanel('Add target');
  await expect.poll(() => rows().count()).toBe(1);
  await clickPanel('Original target');
  await expect.poll(() => target().textContent()).toContain('See plans');
  await dental.locator('span').click();
  await expect.poll(() => rows().count()).toBe(2);
  expect(await app.locator('#actions').textContent()).toBe('0');
  await dental.locator('span').click();
  await expect.poll(() => panel.getByText('Element already in the list.').count()).toBe(1);
  expect(await rows().count()).toBe(2);
  await app.getByTestId('vision-plans').locator('span').click();
  await expect.poll(() => rows().count()).toBe(3);
  await app.keyboard.press('Escape');
  await expect.poll(() => section().getByRole('status').textContent()).toContain('Escape');
  expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
  await dental.click();
  expect(Number(await app.locator('#actions').textContent())).toBeGreaterThan(0);
}, 25_000);

it('handles exact and semantic targets, hierarchy, live replacement and panel closure', async () => {
  await app.locator('#account').fill('fixture-sensitive-password');
  await start();
  await app.locator('label span').hover();
  await expect.poll(() => target().textContent()).toContain('input');
  await clickPanel('Add target');
  await expect.poll(() => rows().count()).toBe(1);
  expect(await panel.content()).not.toContain('fixture-sensitive');
  await clickPanel('Clear the list');
  await app.locator('#image-link img').hover();
  await expect.poll(() => target().textContent()).toContain('a · link');
  await section().locator('select').first().selectOption('exact');
  await expect.poll(() => target().textContent()).toContain('img · img');
  await app.getByTestId('dental-plans').locator('svg').hover({position: {x: 2, y: 2}});
  await expect.poll(() => target().textContent()).toContain('svg');
  await clickPanel('Next sibling');
  await expect.poll(() => target().textContent()).toContain('span');
  await clickPanel('Previous sibling');
  await expect.poll(() => target().textContent()).toContain('svg');
  await clickPanel('Parent');
  await expect.poll(() => target().textContent()).toContain('button');
  await clickPanel('Inspect child');
  await expect.poll(() => target().textContent()).toContain('svg');
  await app.evaluate(() => {
    const node = document.createElement('button');
    node.id = 'dynamic-pick';
    node.textContent = 'Dynamic';
    document.querySelector('#dynamic')!.append(node);
  });
  const dynamic = app.locator('#dynamic-pick');
  await dynamic.evaluate((node: HTMLButtonElement) => node.click());
  expect(await rows().count()).toBe(0);
  await app.locator('#account').blur();
  await dynamic.hover();
  await expect.poll(() => target().textContent()).toContain('Dynamic');
  await app.keyboard.press('Enter');
  await expect.poll(() => rows().count()).toBe(1);
  await dynamic.evaluate(node => node.replaceWith(node.cloneNode(true)));
  await expect.poll(() => panel.getByText('Detached element.', {exact: false}).count()).toBe(1);
  await dynamic.click();
  await expect.poll(() => rows().count()).toBe(2);
  expect(await rows().first().getByRole('button', {name: 'Highlight'}).isDisabled()).toBe(true);
  expect(await panel.content()).not.toContain('fixture-sensitive');
  await panel.close();
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
  await app.getByTestId('dental-plans').click();
  expect(Number(await app.locator('#actions').textContent())).toBeGreaterThan(0);
}, 25_000);

it('keeps scan and picks in one list and stops after tab change or reload', async () => {
  await app.goto(fixtureUrl + '/login');
  await clickPanel('Scan active page');
  await expect.poll(() => rows().count()).toBe(5);
  await start();
  await app.getByTestId('email').click();
  await expect.poll(() => panel.getByText('Element already in the list.').count()).toBe(1);
  expect(await rows().count()).toBe(5);
  const another = await context.newPage();
  await another.goto(fixtureUrl);
  await another.bringToFront();
  await expect.poll(() => section().getByRole('status').textContent()).toMatch(/switching|disconnected/i);
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
  await app.bringToFront();
  await start();
  await app.reload();
  await expect.poll(() => panelButton('Start inspection').count()).toBe(1);
  expect(await app.locator('[data-pom-overlay]').count()).toBe(0);
}, 25_000);

it('keeps isolated overlay bounds aligned after scrolling and resizing', async () => {
  await start();
  const row = app.locator('#coverage-row');
  await row.hover();
  const cdp = await context.newCDPSession(app);
  type Tree = {nodeId: number; attributes?: string[]; children?: Tree[]; shadowRoots?: Tree[]};
  function hoverBox(node: Tree): Tree | undefined {
    const index = node.attributes?.indexOf('data-pom-state') ?? -1;
    if (index >= 0 && node.attributes?.[index + 1] === 'hover') return node;
    for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? [])]) {
      const found = hoverBox(child);
      if (found) return found;
    }
  }
  async function boundsMatch() {
    const {root} = await cdp.send('DOM.getDocument', {depth: -1, pierce: true});
    const node = hoverBox(root);
    if (!node) return false;
    const {object} = await cdp.send('DOM.resolveNode', {nodeId: node.nodeId, objectGroup: 'overlay-check'});
    const {result} = await cdp.send('Runtime.callFunctionOn', {
      objectId: object.objectId, returnByValue: true,
      functionDeclaration: 'function() { const r = this.getBoundingClientRect(); return [r.x,r.y,r.width,r.height]; }',
    });
    await cdp.send('Runtime.releaseObjectGroup', {objectGroup: 'overlay-check'});
    const rect = await row.boundingBox();
    return rect && [rect.x, rect.y, rect.width, rect.height]
      .every((number, index) => Math.abs(number - required((result.value as number[])[index])) < 1);
  }
  try {
    await expect.poll(boundsMatch).toBe(true);
    await row.evaluate(node => {
      node.querySelector('td')!.style.minWidth = '220px';
      node.closest('.scroll')!.scrollTop += 8;
    });
    await app.setViewportSize({width: 1000, height: 740});
    await expect.poll(boundsMatch).toBe(true);
    await app.locator('dialog').evaluate((dialog: HTMLDialogElement) => dialog.showModal());
    await app.getByText('Options', {exact: true}).hover();
    await expect.poll(() => target().textContent()).toBe('p');
    expect(await app.locator('dialog [data-pom-overlay]').count()).toBe(1);
  } finally {
    await cdp.detach();
  }
}, 20_000);

it('coalesces hover work on a 2,500-control DOM and reports measured timing', async () => {
  await app.goto(fixtureUrl + '/?large=1');
  expect(await app.locator('[id^=perf-]').count()).toBe(2500);
  await start();
  const boxes = await app.locator('[id^=perf-]').evaluateAll(nodes => nodes.slice(0, 25).map(node => {
    const rect = node.getBoundingClientRect();
    return {x: rect.left + rect.width / 2, y: rect.top + rect.height / 2};
  }));
  const cdp = await context.newCDPSession(app);
  const samples: number[] = [];
  for (let batch = 0; batch < 20; batch++) {
    const start = performance.now();
    await Promise.all(boxes.map(box => cdp.send('Input.dispatchMouseEvent', {type: 'mouseMoved', ...box})));
    samples.push(performance.now() - start);
  }
  await cdp.detach();
  samples.sort((a, b) => a - b);
  const started = performance.now();
  await app.locator('#perf-49').hover();
  await expect.poll(() => target().textContent()).toContain('Fixture control 49');
  const settle = performance.now() - started;
  console.info(`Inspector 2,500-control fixture, 500 CDP moves in 20 batches: median batch ${required(samples[10]).toFixed(1)} ms, p95 ${required(samples[18]).toFixed(1)} ms, settled panel update ${settle.toFixed(0)} ms.`);
  expect(await app.locator('[data-pom-overlay]').count()).toBe(1);
  await clickPanel('Stop inspection');
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
}, 25_000);

it('rejects invalid commands and makes repeated starts idempotent on one document port', async () => {
  await start();
  await clickPanel('Stop inspection');
  // Open a direct same-extension port to exercise the wire contract in Chromium.
  const states = await panel.evaluate(async settings => {
    const [tab] = await chrome.tabs.query({active: true, currentWindow: true});
    if (tab === undefined) throw Error('Missing tab.');
    const port = chrome.tabs.connect(tab.id!, {name: 'pom-inspector', frameId: 0});
    return new Promise<string[]>(resolveStates => {
      const output: string[] = [];
      port.onMessage.addListener((event: {type: string}) => {
        output.push(event.type);
        if (event.type === 'stopped') {
          port.disconnect();
          resolveStates(output);
        }
      });
      port.postMessage({type: 'start', settings, mode: 'semantic'});
      port.postMessage({type: 'start', settings, mode: 'semantic'});
      port.postMessage({type: 'inspect', id: 'old-document:1'});
      port.postMessage({type: 'navigate', direction: 'invalid'});
      port.postMessage({type: 'stop'});
    });
  }, defaultSettings);
  expect(states).toEqual(['active', 'stale', 'error', 'stopped']);
}, 15_000);

it('shows actionable guidance for unsupported browser pages', async () => {
  await app.goto('about:blank');
  await app.bringToFront();
  await clickPanel('Start inspection');
  await expect.poll(() => panel.getByText(/Open an HTTP or HTTPS page/).count()).toBe(1);
});

it('releases page listeners and overlay when the extension reloads', async () => {
  await start();
  const dental = app.getByTestId('dental-plans');
  await dental.hover();
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(1);
  const worker = context.serviceWorkers()[0] ?? await context.waitForEvent('serviceworker');
  await worker.evaluate(() => { setTimeout(() => chrome.runtime.reload(), 0); });
  await expect.poll(() => app.locator('[data-pom-overlay]').count()).toBe(0);
  await dental.click();
  expect(Number(await app.locator('#actions').textContent())).toBeGreaterThan(0);
}, 15_000);
