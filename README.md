# Playwright test library

[Documentation index](docs/README.md) · [Walkthrough](docs/guides.md) · [Current verification](docs/current-state.md)

A Chrome and Edge extension for one person: record browser tests, manage them with shared pages, elements and flows, and export a pytest and Playwright Python project. Everything runs and stays in your browser. The design is in [docs/redesign](docs/redesign/README.md).

Projects saved by earlier versions of this extension are not read or migrated. See the [changelog](CHANGELOG.md).

## Build and install

Requires Node.js 22.12 or newer and npm. From this directory:

```sh
npm ci
npm run lint
npm test
npm run build
```

If Windows PowerShell blocks `npm.ps1`, use `npm.cmd`, for example `npm.cmd run build`.

Open `chrome://extensions` (or `edge://extensions`), enable Developer mode, choose Load unpacked and select the `dist` directory. Pin the extension and click its toolbar icon to open the side panel.

## The test library

The side panel's **Open the test library** opens the library in a full tab. A project holds:

- **Tests** in suites, with tags, status (draft, ready, needs update) and an archive. A test reads as sentences, one step per line. Every change saves at once, and editing a ready test starts a new draft version while the export keeps using the ready one. **History** compares and restores versions.
- **Components**: shared pages with their elements, and flows that several tests run. Tests point at them by ID, so changing a shared element changes every test that uses it. Each element and flow says which tests use it.
- **Test data**: environments, variables and data tables. A variable names an operating-system environment variable for each environment, such as `SHOP_STAGING_PASSWORD`. The library stores no real values.
- **Import and export**: import tests from a JSON backup, a Selenium IDE file or a Playwright recording in Python as drafts; export a pytest ZIP of all or some tests, or a backup of the whole project as one JSON file.

The Python shown in the editor and the exported ZIP come from one exporter. Run the export with `pip install -r requirements.txt`, `playwright install chromium`, the environment variables it lists, and `pytest --base-url <your site>`.

## Record a test

In the test library choose **New test**, give it a name and a site address, and choose **Start recording**. Or open the site yourself, open the side panel and use **Record a new test on this tab**. The browser asks once for access to the site.

While recording, the side panel lists the steps and the toolbar shows **REC**. Use the site as a customer would: each click and typed value becomes a step. Switch to **Add a check**, click something on the page and choose what should be true. Known pages and elements are reused; new ones are proposed with names. Typing into a password field never stores what you typed: the panel asks which variable or generated value it stands for. Recording pauses when the test reaches another site, until you allow it. Closing the panel does not stop the recording.

**Finish** lists the new pages and elements to name and suggests a check if the test has none. **Save test** adds the test as a draft with its new pages and elements, and opens it in the editor. **Record more** in the editor adds steps to an existing test.

## Find elements on a page

The side panel's **Scan active page** lists the controls on the page, and **Start inspection** lets you point at elements and click to add them without triggering them. **Enable live discovery** keeps the list current while the page changes. **Browsing contexts** covers same-origin frames, open shadow roots and, with your permission, cross-origin frames.

**Add to library** puts a found element on a shared page, chosen by the page's address, with the same selectors the recorder would store. Elements inside frames and shadow roots can be found but not yet added, because the project format cannot describe them.

## Try it on the mock shop

`docs/redesign/contract/mock-shop/demo_site.py` serves a small shop on `http://127.0.0.1:8123`. Import `docs/redesign/contract/example-project.json` in **Import and export**, then record or export against it. The sample environment values are in the [redesign README](docs/redesign/README.md).

## Development

`npm run dev` watches the bundled sources. Rebuild after changing static assets and reload the extension.

`npm run test:browser` needs `npm run build` first, Chromium and its Headless Shell (`npx playwright install chromium`), and `POM_PYTHON` set to a Python with the companion's dev dependencies:

```sh
python -m pip install -c companion/constraints.txt -e './companion[dev]'
npm run build
npm run test:browser
```

- [Architecture](docs/architecture.md)
- [Project contracts](docs/project-contracts.md)
- [Current implementation and verification](docs/current-state.md)
- [Changelog](CHANGELOG.md)

## Hidden for now

Download and document checks ([PDF and XLSX validation](docs/document-validation.md)), the optional [Python companion](companion/README.md) for live locator checks, and repeated components are hidden until the project format describes them. Their runtime code and tests are kept.

## Release candidates

Use the [installation guide](docs/release/installation.md) to verify candidate files and load an unpacked build. The [readiness report](docs/release/readiness.md) records the supported scope and open gates.
