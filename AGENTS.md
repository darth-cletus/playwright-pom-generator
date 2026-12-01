# Repository guidance

Playwright Page Object Generator is a local Chromium Manifest V3 extension. It scans the active page and generates synchronous or asynchronous Python Playwright page objects.

## Development

- Use Node.js 22.12 or newer on the Node 22 line, or a supported newer LTS line. Install locked dependencies with `npm ci`.
- Run `npm test` for the Vitest suite and `npm run build` for TypeScript checks and the extension bundle. In Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.
- Build before running `npm run test:browser`. The browser suite needs both Chromium and its Headless Shell plus the Python requirements in the README. Use Node and Python Playwright versions that share the same browser revision.
- Install the Python companion with `python -m pip install -c companion/constraints.txt -e './companion[dev]'`. Run `python -m pytest companion`, `python -m ruff check companion`, and `python -m ruff format --check companion` for runtime changes.
- Load `dist/` as an unpacked extension in Chrome or Edge. Rebuild and reload the extension after manifest or static asset changes. Keep generated output out of Git and update `package-lock.json` alongside dependency changes.
- For browser checks, serve the repository with `python -m http.server 8000` and open `http://localhost:8000/fixtures/login.html`.

## Code map

- `src/background/index.ts` configures the toolbar action to open the side panel.
- `src/content/index.ts` installs browser messaging. `elements.ts` shares discovery and identity across scans and picks. `inspector.ts` owns the inspection lifecycle, and `highlight.ts` renders isolated overlays.
- `src/core/locator.ts` and `src/core/model.ts` define the serializable model. `src/core/scoring.ts` ranks candidates and `src/core/python.ts` emits Python code.
- `src/sidepanel/index.tsx` owns scanning, permission prompts, selection, preview, and export. `manifest.json` declares extension capabilities.

## Changes to scanning and generation

- Keep scanning user-initiated. Use temporary `activeTab` access when available and request optional access for the selected site from an explicit click.
- Keep page data local. Avoid collecting input values, cookies, or tokens.
- For changes to scanning or permissions, check the unpacked extension against the login fixture. Exercise the toolbar path and test both approving and declining the optional site prompt when relevant.
- For changes to generated Python, check identifier collisions and locator uniqueness with the existing generator tests.
- Exercise repeated cards, event suppression and restoration, document changes, and detached nodes in `tests/browser/inspector.browser.ts` when changing inspector behavior.
- Keep the companion loopback-only. Validate the exact extension origin and bearer secret, dispatch structured locators through the allowlist, and keep marker values and pairing secrets out of exported models.
- Use the shared locator engine for component roots and members. When extending structured locator operations, update the TypeScript matcher and generator, the Python companion dispatcher, and the scoped Playwright tests together.
- Route live discovery and Playwright invalidation through the document lifecycle in `src/content/lifecycle.ts`. Keep panel edits independent of observation messages and test dynamic changes against `fixtures/dynamic.html`.
- Extend [browsing context paths](docs/decisions/0004-scoped-browsing-contexts.md) through the structured locator contract. Keep authorized frame injection document-scoped and keep live document references out of scoped exports.
- Keep Python import static. Bind source transformations to exact revisions and preserve bytes outside approved expression spans. [Source review decision](docs/decisions/0005-static-source-review.md)
- Use the same typed generation pipeline for preview, single files and packages. Keep profile and template data declarative. [Generation profiles decision](docs/decisions/0006-generation-profiles.md)
- Keep recorder capture value-blind. Validate targets before the recording port sends them and lower reviewed workflows through the shared Python renderer. [Recording design](docs/decisions/0007-workflow-recording.md)
- Keep pytest model values as environment references. Exercise generated sync and async projects with synthetic fixtures. Treat pytest collection as Python execution when evaluating future integrations. [Pytest generation design](docs/decisions/0008-pytest-generation.md)
- Keep imported reports local, bounded and text-only. Test artifact cleanup and run deletion in the same IndexedDB transaction model. [Reporting decision](docs/decisions/0010-offline-run-reporting.md)
- Keep document processing in the exported worker and keep raw values and filenames out of diagnostics. Run `python -m pytest companion tests/pdf tests/xlsx` for Python verification. [PDF decision](docs/decisions/0011-structured-pdf-validation.md) [XLSX decision](docs/decisions/0012-structured-xlsx-validation.md)
- Build candidates with `python scripts/release.py prepare` from a clean commit after installing the pinned release build tools. Exercise the extracted ZIP with `POM_EXTENSION_DIR` and retain the exact artifacts under test. [Release readiness](docs/release/readiness.md)

See [architecture](docs/architecture.md) for model and validation details and [current state](docs/current-state.md) for the verification snapshot.
