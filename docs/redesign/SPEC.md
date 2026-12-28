# Product specification

A single-user tool for recording browser tests, managing them with shared components, and exporting them as a pytest project that uses Playwright for Python.

## Scope

**In:** recording, editing, shared pages and flows, test data, versions, organizing, import, export.

**Out, for now:**

- Running tests, schedules, results, screenshot comparison and alerts. pytest runs the export outside the product.
- Sign-in to the product, roles, approvals, owners, comments and team features.
- Secret managers. Logins for sites under test are plain test data.

"Out" means do not build it. It does not mean delete existing code: see `PROMPTS.md`, stage 1.

## Core model

| Object | Meaning |
| --- | --- |
| Page | Named elements of one screen. Each element has a preferred selector and optional backups. |
| Flow | Steps shared by several tests, with inputs. Flows use pages and may use other flows. |
| Test | Ordered steps with a suite, tags and a status: `draft`, `ready` or `needs_update`. |
| Environment | A named set of values, such as staging. |
| Variable | A value per environment, or an account generated for each test. |
| Data table | Rows that a test repeats over. |
| Version | A saved state of a page, flow or test. |

The exact format is `contract/project.schema.json`. The central rule: **tests and flows hold references to shared elements and flows, never copies.**

## Requirements

### Shared components

- **C1** An element is defined once, on its page. Steps refer to it by ID.
- **C2** Changing an element or flow takes effect in every test that uses it, with no edits to those tests.
- **C3** Before saving a change to a component, show every flow and test it reaches, including through other flows. `usage()` in the reference exporter defines this.
- **C4** A component in use cannot be deleted. Show what uses it.
- **C5** Restoring an earlier version of a component restores it for every test.
- **C6** A test can stop sharing: it gets its own copy, visibly marked as separate.
- **C7** A flow cannot contain itself, directly or through other flows.
- **C8** Renaming an object changes its display name. Its ID, and so its Python name, changes only through an explicit action that updates every reference.

### Editing and versions

- **E1** Steps read as sentences. Selectors appear only inside a step or element.
- **E2** Every change saves as it happens.
- **E3** The first edit to a ready test starts a new draft version.
- **E4** Two versions can be compared by changed steps. Restoring creates a new draft and keeps the history.
- **E5** An older test version uses the current version of its components, and says so.
- **E6** Marking a test ready warns when it has no checks in some environment, but does not prevent it.
- **E7** The editor shows the generated Python for the selected step. It must come from the real exporter.

### Test data

- **D1** Each variable has a value per environment. "Same as the default" and "missing" are different states.
- **D2** A missing value names the tests it affects.
- **D3** A generated account is new for each test run and constant within one test.
- **D4** Warn that values are stored and exported as plain text.

### Library

- **L1** Find tests by name or tag, and filter by suite and status.
- **L2** Act on several tests at once: move, tag, duplicate, export, archive.
- **L3** Archive before permanent deletion. Archived items can be restored.

### Import and export

- **X1** Export matches `contract/expected-export` exactly for `contract/example-project.json`.
- **X2** The same input always produces identical files.
- **X3** Only ready tests are exported by default. List each test left out, with the reason.
- **X4** Reference errors, invalid Python names, name clashes and flow loops stop the export with a clear message.
- **X5** The export needs only `pytest` and `pytest-playwright`. It never imports the product.
- **X6** A JSON backup restores everything, including versions.
- **X7** Imported tests arrive as drafts, with a list of steps that could not be converted.

## Later than the first release

The wireframes show some things that contract version 1 leaves out: "not on the page" checks, select, hover, drag, wait, file upload, JavaScript and custom Python steps, single random text values, a flag for steps recorded with a password, shared parts such as a site header, and live page checks. Add each one to the schema, the exporter and the contract tests together, or leave its control out of the interface.

The backup in X6 also needs archived items and version history, which the example file does not contain. Extend the schema for these to suit how the codebase stores them.

## Default decisions

Use these unless the user says otherwise. Note any that turn out to be wrong.

1. Components are shared within one project, not between projects.
2. Tests always use the latest version of a component.
3. Export is a downloaded project. It does not push to Git.
4. Edits made to exported Python do not come back into the product.
5. "Needs update" is set by hand. Test results are not imported.
6. New accounts on the site under test need no email or code confirmation.
