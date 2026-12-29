# Project contracts

This is the maintained overview for changes that cross the test library, the recorder, storage and the Python export. The [extension architecture](architecture.md) covers scanning, permissions and locators. The redesign's target design is in the [redesign package](redesign/README.md), its rules in [decision 0016](decisions/0016-redesign-project-library.md), and its progress in the [redesign plan](redesign/PLAN.md). The schema 3 product this page used to describe was removed at the switch-over (stage 6). Old projects are not read, migrated or supported.

## Definitions and references

A project follows the [contract schema](redesign/contract/project.schema.json): environments, variables, data tables, pages with elements, flows, suites and tests. The [model](../src/core/library/types.ts), [reader](../src/core/library/parse.ts) and [checks](../src/core/library/validate.ts) live in `src/core/library` and import nothing from the rest of the product.

- Tests and flows refer to pages, elements and flows by ID. Steps never hold copies of selectors, so changing a shared element changes every test that uses it. [Usage](../src/core/library/usage.ts) answers which tests use what.
- Every variable value, `base_url` included, is an environment-variable name per environment. The product stores and exports no real values. Data-table cells are plain values; secrets belong in variables.
- A typed password is never stored. The recorder asks which variable or generated value the field stands for (R5).
- A `gap` step holds the original text of an imported step that could not be converted (X7). A test with a gap cannot be marked ready and is left out of a ready-only export; a flow with a gap stops the export. The preview shows a gap as a comment and a `pytest.fail` line.

## Editing, versions and storage

[Edits](../src/core/library/edits.ts) are pure functions from one project to the next. The [library application](../src/application/library.ts) applies them to storage through the [Chrome adapter](../src/infrastructure/library.ts): one key per project under `pom.library.v1`, a Web Lock around each write and a revision check against concurrent changes.

- Every change saves at once (E2). Editing a ready test starts a draft version; the export keeps using the last ready version until the draft is marked ready (E3). Archived tests are never exported.
- Pages, flows and tests keep their earlier versions. Restoring one makes a new version and keeps the history.
- A [backup](../src/core/library/backup.ts) is the project file itself. Import checks it with the same reader and refuses what it cannot read.

## Recording

The [recording model](../src/core/library/recording.ts) turns page events into steps, recognizes known pages and elements, and proposes new ones. The [background worker](../src/background/recording.ts) keeps the recording in `pom.recording.v1` after every step (R3) and injects the [page script](../src/content/library-recorder.ts) only on sites the user allowed (R1, R2). The [side panel](../src/recorder/panel.tsx) shows the steps, asks for password values and saves the test with its new pages and elements in one change.

[Selectors](../src/content/library-selectors.ts) follow the RECORDER.md order and keep the first that finds exactly one element, with a backup. The side panel's element finder uses the same selectors when a scanned element is added to a page.

## Import

[Import](../src/core/library/imports.ts) reads a JSON backup from this tool, a Selenium IDE file (`.side`) or a Playwright recording in Python, and turns each test into plain actions. Planning maps them onto the open project the way the recorder does: known pages by path, known elements when their first selector matches, and new pages and elements otherwise. The chosen tests are saved as drafts in one suite, in one change (X7).

- Steps the library cannot express become gaps with their original text. Selenium window sizes and mouse moves are left out and counted.
- A typed value in a field that looks like a password becomes a reference to a new variable with no environment variable yet, and the test is flagged. Text typed in a command that is not converted is dropped from the gap.
- A test whose name is taken can be kept alongside, replace the existing test's steps as a new draft version, or be skipped. A JSON backup can still become a new project instead.
- Selenium and Playwright files say nothing about which page each step is on, so elements go on the page opened last.

## Export

[One exporter](../src/core/library/export.ts) writes all Python, including the previews in the editor. Its output for the contract's example project must equal [the golden export](redesign/contract/expected-export) byte for byte; `tests/library-export.test.ts` and CI check this. When the contract must change, change the schema, the exporter and the contract tests together.

Download and document checks, the Python companion and repeated components are hidden until the contract describes them. Their runtime code and tests are kept: `src/core/*.py`, the PDF, XLSX and cross-document profiles, and the [companion](../companion/README.md).

Protect these contracts with the library unit tests (`tests/library*.test.ts`), the [test library page checks](../tests/browser/app.browser.ts), the [recorder checks](../tests/browser/recorder.browser.ts) and the contract tests in `docs/redesign/contract`.
