# Changelog

## Redesign (unreleased)

- The extension is now a test library: record browser tests, manage them with shared pages, elements and flows, keep test data as environment-variable references, and export one pytest and Playwright Python project. The design is in `docs/redesign`.
- **Old projects are not carried over.** Projects saved by earlier versions (`pom.projects.v1`) are not read, migrated or exported. Their record stays in browser storage until the extension is removed. Export anything you need with an earlier version first.
- The side panel records tests and finds elements on the page to add to shared pages. The page-object generator, generation profiles, asynchronous output, the standalone pytest suite and the old project screens are removed.
- Download and document checks, the Python companion and repeated components are hidden until the project format describes them. Their runtime code is kept.
- Tests can be imported from a JSON backup, a Selenium IDE file or a Playwright recording in Python. They arrive as drafts; steps that cannot be converted stay as gaps with their original text, and a typed password becomes a reference to a test value. The project format gains a `gap` step for this.

## v1.0.0-rc1 (unreleased)

- Added a production Chromium package and Python companion wheel and source distribution.
- Added candidate packaging and verification with SHA-256 inventories, dependency SBOMs, and a source revision manifest.
- The candidate targets release verification. See the current release gates before distributing it.
- Added local history for imported pytest JUnit results, baseline comparison, report export, and verified manual attachments with retention controls.
- Added optional typed PDF validation for terminal downloads in generated pytest projects and explicitly selected local PDFs.
- Added XLSX validation for configured worksheets, cells and keyed ranges, with formula policies and shared document validation.

## v0.11.0 (unreleased)

- Added pytest suite authoring, draft storage, JSON portability and deterministic project exports for reviewed workflows.
- Added sync and async standalone projects, named parameter variants, markers, Playwright checks and terminal download integrity checks.

## v0.10.0 (unreleased)

- Added consent-based workflow recording, target review, draft recovery, and workflow JSON import and export.
- Added optional workflow locator validation and reviewed lowering to synchronous or asynchronous Python using the active generation profile.
- Kept form values, filenames, download content, and navigation addresses outside recorded steps.

## v0.9.0 (unreleased)

- Added portable generation profiles, asynchronous Python, framework base classes and constructor dependencies.
- Added configurable locator declarations, assertions, explicit interaction sequences, package layout and comment templates.
- Added source-based profile suggestions and deterministic artifact hashes.

## v0.8.0 (unreleased)

- Added JSON model import and local static analysis of Python locator assignments.
- Added imported locator checks, reviewed replacements, revision conflicts, and Python, patch and review report downloads.

## v0.7.0 (unreleased)

- Added scoped discovery, selection and highlighting for same-origin frames and open shadow roots.
- Added optional, per-site access for authorized cross-origin iframe scans and inspection.
- Added lazy frame locator generation, scoped component members, portable schema-v3 exports, and frame-aware companion validation.

## v0.6.0 (unreleased)

- Added opt-in live discovery for SPA navigation and DOM changes, with pause, resume, and full rescan.
- Preserved editable model data when controls disappear or a stable replacement appears.
- Added rendered collection diagnostics and revision-bound Playwright validation evidence.
- Added dynamic fixture coverage and an incremental/full discovery benchmark.

## v0.5.0 (unreleased)

- Added reviewed repeated-component discovery, manual boundaries, scoped member editing, reusable instances and collections, and nested component relationships.
- Added scoped browser and optional Python Playwright evidence with separate root and child identity checks.
- Added lazy Python component classes, parameterized lookup, deterministic package previews and ZIP exports, and schema-v2 JSON.

## v0.4.0 (unreleased)

- Added an optional authenticated loopback companion for real Python Playwright locator validation over CDP.
- Added document and target correlation, match and state evidence, optional trial actions, and cancellable batch validation.
- Integrated runtime freshness, candidate recommendations, Python export policies, and JSON evidence.
- Added Python API and live Playwright tests plus an unpacked-extension companion workflow in CI.

## v0.3.0 (unreleased)

- Added interactive semantic and exact inspection, in-page highlights and tooltips, and DOM hierarchy navigation.
- Unified scanned and picked elements into one collection with stable row IDs, live references, duplicate prevention, and detached element warnings.
- Added assertion locators for static targets and collection reordering and removal.
- Added Chromium unpacked-extension tests covering selection, cleanup, regression behavior, export, and large-DOM hover timing.

## v0.2.0 (unreleased)

- Added structured locator candidates, accessibility-based strategies, configurable test ID attributes, and explainable stability and reliability scores.
- Added candidate inspection, manual overrides, and restoration of the automatic recommendation.
- Added validation provenance and blocked Python generation for choices without a unique intended match.
- Updated JSON exports to carry structured candidates and stable choice IDs.
- Added Chromium and Python Playwright integration checks alongside the existing unit tests and build.

## v0.1.0

- Introduced the Chromium side panel for discovering controls, choosing CSS and test-ID locators, highlighting, and generating synchronous Python page objects and JSON models.
