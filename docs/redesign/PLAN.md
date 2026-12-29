# Redesign plan

Stage 1 audit of the existing Playwright Page Object Generator against `docs/redesign/`. Written 27 December 2026 on branch `refactor/project-centric-workflow` at `ef8a9f9`. No product code was changed.

## 0. Decisions (27 December 2026)

| Topic | Decision | Effect on the plan |
| --- | --- | --- |
| Main interface | Full-tab extension page | A new `app.html` holds Tests, Components, Test data, and Import and export. The side panel becomes the recorder. No server. |
| Test data | Environment references only (option A) | Every value, `base_url` included, names an environment variable. The product never stores values. The contract changes as section 4 describes. |
| Existing data | No migration, no conversion, no support for old projects | The new library starts empty under a new key. After switch-over nothing reads `pom.projects.v1`. |
| Download and document checks | Later | Hidden at switch-over. Code and tests kept. Added to the contract later. |
| Output format | Single sync format | Generation profiles, async output and "existing framework" mode are removed at switch-over. |
| Suites | Prompt | Every new, recorded, copied or imported test asks for its one suite. |
| Drafts | Draft versions | Editing a ready test starts a draft version (E3). The draft, review and commit sequence goes away. |
| Storage | `unlimitedStorage` allowed | Added to the manifest with the new library. |
| Recording typed values (R5) | Allowed; collecting typed values is fine | The recorder may store what is typed in ordinary fields as literals. Password fields still prompt for a variable or generated value. |
| Graphify | Use and update it as we go | Baseline taken (section 9). Each stage queries the graph first and ends with a comparable after graph. |
| Engineering process | Test suites, `check_docs.py` and Graphify at each stage | No new milestone reports or release packaging for redesign stages. |
| Data tables | Plain values | Cells are literal strings, as in the contract. No variable references in tables. |
| Draft export (28 December 2026) | Last ready version | While a ready test is being edited, the export keeps using its latest ready version from history, under the test's current suite and tags, and warns that a newer draft exists. Archived tests and `needs_update` tests are left out. |
| Side panel after switch-over (28 December 2026) | Recorder home plus scanner | The side panel opens the library, records a new test on the current tab, and keeps scanning, Pick and live discovery with no export. A found element can be added to a shared page. The companion, repeated components and document checks leave the interface; their code is kept unwired. |

These change rules in AGENTS.md: "Keep recorder capture value-blind" (decision 0007), "Avoid collecting input values", the generated-output rules, and the earlier decision documents behind them. `CLAUDE.md` says the redesign decisions win for redesign work. Stage 0 updates AGENTS.md to match.

Option A also departs from SPEC.md and wireframe 04. D1 and D2 work on environment-variable names instead of values. D4's plain-text warning no longer applies, because no value is stored or exported. The Test data screen shows names such as `SHOP_STAGING_PASSWORD`, not values.

**Working tree at audit time:** ten modified files in `src/sidepanel/` and three new ones (`messages.ts`, `page-edits.ts`, `tests/page-edits.test.ts`). They were not committed and look like the first phase of an earlier review prompt. The baseline below covers the working tree as found. Resolved in stage 0: commit `50cd949` contains them.

## 1. What exists today

### Stack and structure

| Part | Today |
| --- | --- |
| Product | A Chromium Manifest V3 extension. Its whole interface is the side panel. There is no server and no web app. |
| Language and UI | TypeScript (`strict`), React 19, esbuild bundles (`build.mjs`), one stylesheet (`style.css`). No component library. No linter at audit time; ESLint was added after stage 0 (section 10). |
| Layers | `src/core` (pure model, validation and Python generation), `src/application/projects.ts` (commands with revision checks and a Web Lock), `src/infrastructure/projects.ts` (`chrome.storage.local`), `src/content` (scanning, inspector, recorder, live discovery), `src/sidepanel` (about 5,700 lines of UI), `src/background` (one line: the toolbar opens the panel). |
| Python companion | `companion/`, an optional loopback service. It checks locators live against a browser over CDP and analyzes or rewrites Python page-object files. |
| Python runtime shipped in exports | `src/core/*.py`, bundled as text: value resolution, download and document validation (PDF, XLSX, cross-document). |
| Engineering tooling | `scripts/verify.py`, `scripts/release.py`, `scripts/check_docs.py`, about 160 documentation files, Graphify architecture checks. |

### Data storage

- Everything is in `chrome.storage.local` under one key, `pom.projects.v1`, holding a library with `schemaVersion: 3`: up to 20 projects, each with `pages`, `workflows`, `datasets`, `tests` and `suites` (`src/core/project.ts:15-64`). Test drafts and commit receipts sit in an `authoring` record under the same key (`src/application/projects.ts:106-152`).
- All IDs are UUIDs (`project.ts:65-69`). Python names are derived from display names by `identifier()` (`src/core/python-names.ts`).
- A page holds a scanned `PageModel`. Each element has a list of scored locator candidates and a chosen one (`src/core/model.ts:14-36`). The locator types are richer than the contract's: `alt`, `title`, a custom test-ID attribute, and the combinators `chain`, `frame`, `filter` and `index` (`src/core/locator.ts:3-12`).
- Test steps refer to shared elements by page and element ID (`ProjectStep`, `project.ts:16-17`). A test is an ordered `sequence` of actions, workflow calls and assertions (`project.ts:28-43`).
- Dataset variants store **environment-variable names** such as `POM_EMAIL`, not values. The exported code reads them from `os.environ` at run time (`src/core/runtime_values.py:56-67`, decision 0008).
- There is no test status, no version history and no archive. The only version is a revision counter for the whole library.
- Limits: 4 MB for the library (`projectLimit`), 32 drafts.

### How recording works

1. The side panel injects `content.js` into the active tab. If injection fails, it asks for optional access to that site from the same click (`src/sidepanel/index.tsx`, `openPage`).
2. The recorder in the page (`src/content/recorder.ts`) streams steps to the side panel over a port. It is value-blind: what is typed is never recorded.
3. The panel saves the steps into a draft checkpoint, debounced by 400 ms (`src/sidepanel/capture-checkpoint.ts`).
4. After recording, the user reviews proposed pages and elements (`capture-review.tsx`) and applies them to a test draft. The draft goes through editing, review and ready, and is then committed to the library (`src/core/test-draft.ts`, `commitDraft` in `application/projects.ts`).
5. Recording stays on one tab and one origin. If the panel closes, the port drops and recording stops.

### How export works

There are three generators:

- `generateOrderedPytest` (`src/core/pytest.ts:504`) for projects. Pages are shared, but each test gets its own workflow module.
- `generatePytest` (`pytest.ts:529`), the older path. It writes a page module per test, built from embedded workflow snapshots.
- `generate` in `src/core/python.ts`, the single-page page-object preview and package.

The output layout is `pom_pages/`, `pom_workflows/`, `pom_support/`, `tests/test_*.py`, `pytest.ini`, `requirements.txt`, `README.md` and `test-manifest.json`. It can produce sync or async code, through generation profiles. It depends on `pytest` and `playwright`, not `pytest-playwright`, and on `pypdf` or `openpyxl` when document checks are used.

### Test coverage, run on this working tree

| Suite | Result |
| --- | --- |
| `npm test` (Vitest, `tests/*.test.ts`) | 143 passed in 20 files (140 in 19 files at `ef8a9f9`, before the uncommitted `page-edits.test.ts`) |
| `npm run build` (`tsc --noEmit` and esbuild) | passes |
| `npm run test:browser` (Chromium 1255 and Headless Shell), with `POM_PYTHON` set to the venv Python | 68 passed in 4 files |
| Python with `.venv`: `companion tests/pdf tests/xlsx tests/invocation tests/cross-document tests/verification` | 150 passed, 1 skipped (the expected Windows symlink skip) |
| Ruff 0.12.12 on `companion scripts src/core tests/invocation` | clean |
| `python scripts/check_docs.py` | 0 errors. It now also counts the 9 redesign documents. |

The side panel has no component tests. Two browser suites drive it (`inspector`, `recovery`).

These are the audit-time counts. Section 10 has the current ones.

### Contract, run as `docs/redesign/README.md` describes

| Check | Result |
| --- | --- |
| `pytest test_contract.py` | 15 passed |
| `contract/expected-export` against `contract/mock-shop`, in Chromium | 6 of 6 passed |

I ran both from a separate venv in a temporary folder, with Playwright pinned to 1.65.2 to match the installed browsers. The export ran from a copy, so no caches were written into the golden folder. The project's `.venv` has neither `jsonschema` nor `pytest-playwright`.

## 2. Requirements

Status: **done**, **partly** (some of the behaviour exists), **missing**, or **conflicting** (existing behaviour works against the requirement).

### Shared components

| ID | Status | Evidence and notes |
| --- | --- | --- |
| C1 | partly | Project steps refer to elements by page and element ID (`project.ts:16-17`). The recorder's `RecordedStep` still carries a locator (`src/core/workflow.ts`), and the older suite format embeds workflow snapshots with selectors (decision 0008, `pytest.ts:529-545`). |
| C2 | partly | The project export shares page modules (`generateOrderedPytest`, `pytest.ts:504-527`). The older export writes a copy of the page for each test (`pytest.ts:541-543`). A workflow change rewrites every test's `pom_workflows/<test>.py`. |
| C3 | partly | `pageUsage` and `workflowUsage` exist (`project.ts`). Saving a workflow is blocked when bindings break (`application/projects.ts:237-247`). No view lists what an element change reaches before saving. |
| C4 | done | Deleting a used page, element or workflow is refused, with references (`application/projects.ts:233-273`). |
| C5 | missing | No component versions. |
| C6 | missing | Tests can be copied (`copyProjectTest`). A test cannot get its own copy of a component. |
| C7 | missing | A workflow cannot call another workflow (`ProjectStep`, `project.ts:17`). So no loops can occur, but nested flows, which the contract allows, are not supported. |
| C8 | conflicting | The ID is a UUID and the Python name comes from the display name (`identifier()`), so renaming changes the Python name without an explicit action. In the contract, the ID is the Python name. |

### Editing and versions

| ID | Status | Evidence and notes |
| --- | --- | --- |
| E1 | partly | The sequence editor shows steps (`test-editor.tsx`, `test-step-form.tsx`). The wording is not the sentence style of the wireframes, and locator details appear in several panels. |
| E2 | conflicting | Drafts are saved as checkpoints, but changes reach the library only through an explicit review, ready and commit sequence (`test-draft.ts`, `commitDraft`). |
| E3, E4, E5 | missing | No version history. |
| E6 | missing | No test status. |
| E7 | partly | A whole-file preview exists (`projects.tsx:349`). It comes from the current generators, not the contract exporter, and is not shown per step. |

### Test data

| ID | Status | Evidence and notes |
| --- | --- | --- |
| D1 | conflicting | There are no environments. Values are environment-variable names resolved when the tests run (`runtime_values.py:56-67`). The contract stores real values per environment. |
| D2 | partly | A missing value is reported only when the generated tests run (`missing-environment`), not in the product. |
| D3 | missing | No generated accounts. |
| D4 | not yet relevant | No values are stored today. Becomes required with D1. |

### Library

| ID | Status | Evidence and notes |
| --- | --- | --- |
| L1 | partly | Filter by name, shown above six tests (`projects.tsx:268, 286`). No tags, status filter or suite list. |
| L2 | missing | No acting on several tests at once. |
| L3 | missing | Deleting a test is permanent (`delete-test`, `application/projects.ts:219-226`). |

### Import and export

| ID | Status | Evidence and notes |
| --- | --- | --- |
| X1 | missing | Different layout, names and fixtures (see section 1). |
| X2 | partly | Generation is deterministic and has a hash manifest (`generationManifest`, `artifactHashes`), but for a different output. |
| X3 | missing | No status, so there is nothing to leave out. |
| X4 | partly | Parsing rejects bad references, and identifier collisions are checked (`readProject`, `python-names.ts`). Messages are not in the contract's form. |
| X5 | conflicting | The export ships its own `pom_support` runtime and needs `playwright` instead of `pytest-playwright`, plus `pypdf` or `openpyxl` for document checks. It does not import the product. |
| X6 | partly | A project JSON backup and import exist (`projects.tsx:101`, `import-project`), but import creates a copy with a new ID, and there are no versions to keep. |
| X7 | missing | Only this product's JSON is imported. No Selenium IDE or Playwright recording import. |

### Recorder

| ID | Status | Evidence and notes |
| --- | --- | --- |
| R1 | partly | Optional host access is requested from the click, but only after `activeTab` injection fails (`index.tsx`, `openPage`). |
| R2 | conflicting | A different origin is refused: "Continue in the original tab and origin, or start a new recording" (`workflow.tsx:126-130`). |
| R3 | partly | Steps are saved by the side panel with a 400 ms debounce (`capture-checkpoint.ts:26-34`), not through the service worker. Steps in flight are lost if the panel closes. |
| R4 | done | The recorder ignores its own elements (`inspectable`, `content/elements.ts:17`) and untrusted events (`recorder.ts:137`). The banner has `pointer-events: none`. |
| R5 | partly | Nothing typed is ever recorded, in any field (decision 0007). There is no "which value is this?" prompt; references are bound later in the editor. |
| R6 | conflicting | Recording stops when the panel's port disconnects (`content/index.ts:161-165`). |
| R7 | missing | The editor can insert a visibility check after a step (`workflow.tsx:522`). Nothing suggests a check when finishing. |
| REC badge | missing | No `setBadgeText` anywhere. |
| One panel per window | done | `setPanelBehavior` only, with no per-tab `setOptions` (`background/index.ts:1`). |
| Overlay in a shadow root | done | Closed shadow root (`content/highlight.ts:21`). |
| Selector order | conflicting | The scorer ranks test ID first (100), then role and label (95) (`core/scoring.ts:3-7`). RECORDER.md wants role and name first, with test ID as the backup. |
| Page and element recognition | partly | Route patterns with `:param` parts (`routePattern`, `capture-discovery.ts`), match proposals (`liveCaptureChoices`), and a review step after recording (`capture-review.tsx`). Not measured against the RECORDER.md rules. |
| `or_()` warning | missing | The current export uses one chosen locator, not `or_()` chains. |
| Edge packaging | missing | One package. No Edge build differences. |

## 3. Code now out of scope

None of the existing code runs tests, signs users in or handles approvals. The only "Approve" in the code accepts a locator replacement (`review.tsx:234`). The rest is outside the contract's scope.

| Area | Where | What depends on it | Recommendation |
| --- | --- | --- | --- |
| Python companion: live locator checks and Python source review or rewrite | `companion/`, `src/sidepanel/runtime*.ts*`, `review.tsx`, automatic validation in `index.tsx` | Runtime panel, imported page-object review, ADR 0005 | **Hide.** "Live page checks" is listed under "later", and C2-style updates could reuse it. Keep the code and its tests. |
| Download and document checks (PDF, XLSX, cross-document) | `src/core/*.py`, `pdf-profile.ts`, `xlsx-profile.ts`, `cross-document.ts`, `runtime-artifact.ts`, side-panel document editors, `tests/pdf`, `tests/xlsx`, `tests/cross-document`, `tests/invocation` | Test `runtime` artifacts, `finishPackage` in `pytest.ts`, about 100 Python tests | **Hide** at switch-over (decided: later). Keep the code and tests, and extend the contract when the feature returns. |
| Generation profiles, async output, "existing framework" mode, integration snippet, generation manifest, CI workflow file | `generation-profile.ts`, `generation.tsx`, `pytest.ts`, `python.ts`, `python-package.ts` | Both pytest exports and the page preview | **Remove** at switch-over (decided: single sync format). |
| Older suite export with embedded workflow snapshots | `generatePytest`, `TestSuite` in `pytest.ts`, `pytest.tsx`, `workflow.tsx` | The standalone recording-to-pytest path | **Remove after stage 3.** It stores copies of selectors, which breaks C1. |
| Single-page page-object generator (scan, review, export one `.py`) | `python.ts generate`, `index.tsx` Pages tools | The original product, and "Pick on page" | **Keep scanning, hide the standalone export.** Scanning should feed "New page", "Add element" and "Pick on page". |
| Repeated-component definitions (cards, rows) | `core/components.ts`, `content/components.ts`, `ComponentsPanel` | Live discovery, page models | **Hide.** "Shared parts such as a site header" are listed under "later". |
| Frame and shadow-root locators | `core/context.ts`, `content/contexts.ts`, `frames.ts` | Scanning embedded frames | **Keep internally.** The contract cannot express them yet (see risks). |
| Draft, review, commit authoring and recovery | `test-draft.ts`, `application/projects.ts` authoring, `draft-recovery.tsx` | The test editor and recording capture | **Replace** with autosave and versions (E2, E3). Keep it until the new editor works. |
| Release, verification and Graphify tooling, documentation registry | `scripts/`, `docs/` | CI, release | **Keep.** It is engineering, not product scope. |

## 4. Existing data and the contract change

### No migration and no support for old projects

- The new library uses its own storage key (for example `pom.library.v1`) and starts empty.
- New code never reads or writes `pom.projects.v1` (schema 3).
- Until switch-over (stage 6), the old side panel keeps working on the old key.
- At switch-over, the old project screens and schema 3 code are removed, with no download or import path. The record stays in browser storage until the extension is removed; nothing deletes it on purpose, and nothing reads it.
- The new model never imports `src/core/project.ts` or the other schema 3 modules. Each stage checks this with `graphify importers`.

### Contract change: environment references (option A, decided)

Contract v1 stores real values per environment and writes them to `environments.json`. Option A replaces every stored value with an environment-variable reference. Stage 2a changes the schema, the reference exporter, the example project, the golden export and the contract tests together, and then repeats the mock-shop run.

Shape, settled in stage 2a (28 December 2026):

- The `set` variable kind is replaced by `env`, whose per-environment entries name an operating-system environment variable. Example: `{"id": "customer_password", "kind": "env", "names": {"staging": "SHOP_STAGING_PASSWORD", "production": null}}`. `base_url` becomes an `env` variable like any other.
- "No entry: same as the default environment" and "null: missing" keep their meaning, so D1 and D2 work on the names.
- `environments.json` holds the names. The exported `conftest.py` reads `os.environ` once per session. An unset variable fails only the tests that need it, with a message naming the variable and environment. `--base-url` on the pytest command line still wins. The export needs only `pytest` and `pytest-playwright` (X5).
- `generated` variables are unchanged. They create accounts at run time and store nothing (D3).
- Data tables stay as literal CSV rows (decided). They hold test inputs only. Secrets belong in variables, and the Test data screen says so.
- Files that change: `project.schema.json`, `reference_exporter.py`, `example-project.json`, `test_contract.py`, and in `expected-export` at least `environments.json` and `conftest.py`. README.md's "proven" statement is re-run with the variables set, and its instructions are updated.
- As built: the exported `env` fixture is a `dict` subclass filled once per session from `os.environ`. Its `__missing__` fails the calling test with `<variable> on <environment>: set the environment variable <NAME>`, or `no environment variable is named` when the entry is null. Test files keep `env["..."]` and are unchanged. An empty environment variable counts as unset.
- `validate` adds three errors: `base_url` must be an `env` variable, every `names` key must be a known environment, and every name must match `[A-Z_][A-Z0-9_]*` (also in the schema as `envName`). Report messages say `no environment variable for <variable>`.

## 5. Stages

These replace the stages in `PROMPTS.md`. The new product is built next to the old one and replaces it in one switch-over, so the product works at every stage.

| Stage | Work | Product state afterwards |
| --- | --- | --- |
| 0 | Commit or discard the uncommitted side-panel changes. Update AGENTS.md and the affected decision records for section 0 (recorder capture, input values, single output format, environment-reference contract, no support for old projects). | Unchanged |
| 2a | Contract change for option A (section 4): schema, reference exporter, example, golden export, contract tests and README together, then the mock-shop run again with the environment variables set. | Unchanged |
| 2b | Contract model in TypeScript, in its own module (for example `src/core/library/`): types, parser, `validate`, `usage` and flow loop detection, ported from `reference_exporter.py`. Tests copy the cases in `test_contract.py`. Add versions, archive and suites to the schema as SPEC.md allows. | Unchanged; new code is unused |
| 2c | Exporter ported to TypeScript, with a Vitest test comparing every file to `contract/expected-export` byte for byte, and the mock-shop run in CI. X2 to X4 and X6. | Unchanged |
| 2d | Storage for the new library: its own key, a store behind the existing `ProjectStore`-style interface, autosave (E2), draft versions (E3), archive (L3), `unlimitedStorage` in the manifest. | Unchanged |
| 3 | `app.html`, a full-tab page opened from a link in the side panel: Tests (L1-L3, suite prompt), Components (C1-C8), Test data (D1-D4 with environment references), Import and export (X1-X7). Use the tokens in UI.md, since the codebase has no component library. | Old side panel unchanged. The new app works for building tests by hand. |
| 4 | Test editor and version history (E1-E7), with the preview from the stage 2c exporter. | Works |
| 5 | Recorder for the new library: the side panel becomes the wireframe 07 recorder. Covers R1-R7, the REC badge, the selector order in RECORDER.md, page and element recognition, the password prompt, and literal values in ordinary fields. | Works, both recorders present |
| 6 | Switch-over and final check. Remove the old project screens and the schema 3 authoring code. Remove generation profiles, async output and the older suite export. Hide the companion, document checks and repeated components behind a setting. Then the final check in `PROMPTS.md`. | Works on the new model only |

Each stage starts with a bounded Graphify query against the latest graph and ends with a comparable after graph (section 9).

## 6. Risks

- **Contract change.** Changing the golden export moves away from the proven contract. The mock-shop run must be repeated after it.
- **Users lose old projects at switch-over.** This is decided. Say so in the release notes, and warn in the old side panel before the release that removes it.
- **Recorder privacy.** Literal capture means typed values are now read. Password detection must be reliable (input type, autocomplete hints, name patterns), and anything uncertain should prompt rather than store.
- **Lossy selectors in new recordings.** Frames, shadow roots, filters and index positions have no form in the contract. New recordings on such pages need either a schema extension or a clear "cannot record this element" message.
- **Two products in one extension until stage 6.** Both write to storage and both own the recorder. Keep the keys and modules apart, and test that one never affects the other.
- **Selector order and page matching are untested** (RECORDER.md says so). Measure them against the mock shop and the existing fixtures in stage 5.
- **Large replacement.** About 10,000 lines of side-panel, draft and capture code go away at stage 6. The Graphify before and after comparison is the check that nothing still depends on them.

## 7. Open questions

None at the end of stage 1. My interpretation of two answers, to correct if wrong:

- "Suites should prompt": every test belongs to exactly one suite, and creating, recording, copying or importing a test asks for it.
- "Draft versions": applies to the new editor (E3). With no migration, there are no old drafts to convert.

## 8. Browser suite note

The first browser run without `POM_PYTHON` had 24 failures and 44 passes. All 24 failures came from the helpers starting the system Python (`POM_PYTHON` defaults to `python`, or `py` on Windows), which lacks `playwright` and `openpyxl`. With `POM_PYTHON` set to `.venv/Scripts/python.exe`, all 68 pass. This is a local setup trap, not a product fault.

## 9. Graphify

**Baseline for the redesign**, taken 27 December 2026 with Graphify 0.9.127:

- Source: `src`, `tests`, `companion` and `scripts` from `refactor/project-centric-workflow` at `ef8a9f9`, plus the uncommitted side-panel changes. 150 files, selected with `git ls-files --cached --others --exclude-standard`.
- Command: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-27-baseline`. Local syntax-tree extraction only, with no LLM. Not clustered.
- Result: 1,694 nodes, 5,976 edges, 64 communities. Seven files yielded no symbols, including `src/background/index.ts` and `tests/browser/helpers.ts`.
- Retained (ignored by Git): the graph is at `graphify-out/redesign/2026-12-27-baseline/graphify-out/graph.json` and the SHA-256 source manifest at `graphify-out/redesign/2026-12-27-baseline/source.sha256`. The snapshot is not retained, because it includes uncommitted files. Reproducing it needs the manifest plus those files.
- Findings: `graphify cycles` reports no file-level import cycles, which agrees with the earlier source check that every cycle is type-only. `graphify importers src/core/project.ts` lists 19 source files and 11 test files, which is the schema 3 surface the new library must not import.

**Each stage:**

1. Before changing code, query the latest graph with concrete symbols (`query --budget 1500`, `importers`, `affected`, `callers`).
2. At the end, extract an after graph with the same version and options into `graphify-out/redesign/<date>-<stage>/`.
3. Compare cycles, importers of the boundaries (the new library must not reach `src/core/project.ts`, `test-draft.ts` or `application/projects.ts`), and node and edge totals.
4. Record the commands, totals and findings here.

Never load `graph.json` or report files into context; only bounded command output.

## 10. Stage log

### Stage 0 (27 December 2026)

- Side-panel changes: already committed in `50cd949` ("pre-refactor"), with the ten modified files and `messages.ts`, `page-edits.ts` and `tests/page-edits.test.ts`. Nothing was discarded.
- Decisions: new [decision 0016](../decisions/0016-redesign-project-library.md) records section 0. Supersession notes were added to decisions 0006, 0007, 0008, 0014 and 0015 and to ADR-014-002, -004, -006, -007 and -011 in the POM-014 decision log. Their original text is unchanged.
- Guidance: AGENTS.md has a Redesign section, and its recorder, input-value, generation and release rules now name the schema 3 product. `CLAUDE.md` and `docs/project-contracts.md` point to decision 0016.
- Checks: `check_docs.py` 0 errors (170 Markdown files). Vitest 143 passed in 20 files. `npm run build` passes. Python suites 150 passed, 1 skipped. Browser suite 68 passed in 4 files, with `POM_PYTHON` set to the venv Python.
- Graphify before: baseline `importers src/core/project.ts` (30 files), `importers src/core/generation-profile.ts` (13 source files plus browser and unit tests, which confirms removal belongs to stage 6), `cycles` (none).
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-27-stage0`, Graphify 0.9.127, from the 150 files in `src`, `tests`, `companion` and `scripts` at `50cd949`. The SHA-256 manifest is identical to the baseline, as expected for a documentation-only stage. 1,694 nodes, 5,976 edges, 64 communities, no cycles, 30 importers of `src/core/project.ts`.

### Code-quality pass after stage 0 (28 December 2026)

Changes outside the stage plan, made to the schema 3 product and committed with the stage 0 documents in `6903e8e` ("cleanup"). No new-library or contract code is involved.

- ESLint 9 with `typescript-eslint` type-checked rules and `react-hooks` (`eslint.config.js`, `npm run lint` on `src` and `tests`), added to both CI workflows. CI's Ruff and Python steps now run through `scripts/verify.py run lint|format|python`, checked by `tests/verification/test_verify.py`.
- `tsconfig.json` adds `noUncheckedIndexedAccess` and `isolatedModules`. Typed extension messages moved to `src/core/messages.ts` and `message-replies.ts`. About 700 lines moved out of `src/sidepanel/index.tsx` into `page-access.ts`, `embedded-frames.ts`, `preview-panel.tsx`, `send-to-tab.ts`, `downloads.ts` and `handle-async.ts`.
- Checks: lint clean, `npm run build` passes, Vitest 165 passed in 21 files, Python suites 152 passed and 1 skipped, browser suite 69 passed in 4 files, `check_docs.py` 0 errors.
- Graphify (scratch extraction of the 161 working-tree files, same version and options, not retained): 1,769 nodes, 6,474 edges, no cycles. Most of the refactored side-panel code is removed at stage 6.

### Stage 2a (28 December 2026)

- Contract changed for option A, as section 4 records: `project.schema.json` (`set` with `values` became `env` with `names`, plus `envName`), `reference_exporter.py` (`env_var`, the new validation and report messages, the `Values` conftest), `example-project.json` (names such as `SHOP_STAGING_PASSWORD`), and in `expected-export` only `conftest.py` and `environments.json`. Both golden files were written by the reference exporter with LF endings. Every other golden file is unchanged.
- `test_contract.py`: 23 passed (15 before). New tests cover "no entry: same as default", names-only `environments.json`, schema rejection of stored values, the exported `Values` behaviour, and the three new validation errors.
- Mock-shop run, from a copy of `expected-export` with a separate venv (Playwright 1.65.2, browser revision 1255): 6 of 6 passed with `SHOP_GUEST_EMAIL`, `SHOP_CUSTOMER_EMAIL` and `SHOP_STAGING_PASSWORD` set and `--base-url`. 6 of 6 passed with `SHOP_STAGING_BASE_URL` instead of `--base-url`. With `SHOP_STAGING_PASSWORD` unset, `sign_in` and `order_history` failed with `customer_password on staging: set the environment variable SHOP_STAGING_PASSWORD`, and the other 4 passed. With no base URL, tests error with `base_url on staging: set the environment variable SHOP_STAGING_BASE_URL`.
- `README.md` records the change, says the contract wins over SPEC D1 and D4 and wireframe 04, and gives the variables for the mock-shop run. `CLAUDE.md`'s contract command notes the variables.
- Graphify: the contract is outside the graphed roots (`src`, `tests`, `companion`, `scripts`), and `git grep` finds no reference to `docs/redesign` from them. No product code changed in this stage, so the source and graph are the same as the code-quality pass above (161 files, 1,769 nodes, 6,474 edges, no cycles). No new stage graph was extracted.

### Stage 2b (28 December 2026)

- New module `src/core/library/` (`types.ts`, `parse.ts`, `validate.ts`, `usage.ts`, `index.ts`). It imports only its own files. `parseProject` and `parseProjectText` check a decoded or raw project file against the schema and report errors with paths such as `tests[0].status`. `validate`, `flowLoop`, `envVar`, `variablesUsed`, `exportVersion` and `usage` are ports of the reference exporter, with the same messages in the same order. `flowUsage` and `pageUsage` add the same reach for flows and pages (C3, C4). Usage guards against flow loops, where the reference would recurse forever.
- Contract additions, changed in the schema, reference exporter and contract tests together; the golden export is unchanged:
  - Version history: optional `history` on pages, flows and tests, oldest first, each entry with `version` and `savedAt` (UTC). Test versions hold content only (`name`, `status`, `version`, `dataTable`, `steps`); suite and tags are not versioned. Versions must increase and stay below the current one.
  - Archive: optional `archived` on tests (L2, L3). Archived tests are left out of the export with the reason `archived`. Components keep C4: in use, they cannot be deleted.
  - Draft export, as decided in section 0: a draft exports its latest ready version, which `validate` checks under the owner `test <id> version <n>` and `usage` counts as a use. The report warns `test <id>: exports ready version <n>, not draft version <m>`.
  - Five reference checks the reference lacked: unknown default environment, unknown suite, unknown rule environment, data-table rows with the wrong number of cells, and repeated columns.
- Tests: `test_contract.py` 39 passed (23 after stage 2a). `tests/library.test.ts` 109 passed, including 66 changes whose parser verdict must equal the schema's verdict through ajv 8 (new dev dependency, used only by this test).
- Parity with the reference, one-off from the scratchpad: a seeded generator produced 1,000 schema-valid broken projects (804 with errors, 23 with warnings, 87 tests with history, 62 archived). The bundled TypeScript `validate` returned identical errors and warnings for all 1,000, and `usage` matched for all 3,331 elements of the 196 error-free cases.
- Checks: lint clean, `npm run build` passes, Vitest 274 passed in 22 files, Python suites 152 passed and 1 skipped, browser suite 69 passed in 4 files, `check_docs.py` 0 errors.
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage2b`, Graphify 0.9.127, 167 files. 1,863 nodes, 6,667 edges, 72 communities, no cycles. No file in `src/core/library` imports `src/core/project.ts`, `src/core/test-draft.ts` or `src/application/projects.ts`; their importer lists are unchanged from the code-quality pass. Only `tests/library.test.ts` imports the new module. One false edge: `tests/verification/test_verify.py` appears to import `library/types.ts` because of `from types import SimpleNamespace`.

### Stage 2c (28 December 2026)

- `src/core/library/export.ts`: `exportProject(project, {readyOnly})` ports the reference `export()` and returns `{ok: true, files, report}` or `{ok: false, errors}` instead of raising. It reproduces Python's string escaping (`json.dumps` with `ensure_ascii=False`), `str.split()` whitespace for step notes, `csv.writer` quoting (including a lone empty cell written as `""`), code-point sorting and `json.dumps(indent=2)`.
- `src/core/library/backup.ts` (X6): `backupText` writes the whole project, history and archived tests included. `restoreBackup` refuses text that fails the parser, and otherwise restores the project with any `validate` errors listed as problems, so a backup always restores.
- `tests/library-export.test.ts`, 15 tests: every file equals `expected-export` byte for byte (X1), repeatability (X2), left-out reasons and `readyOnly: false` (X3), errors stop the export (X4), a shared element change touches one file (C2), D2 left-out, names-only `environments.json`, CSV quoting, note whitespace, draft and archive export, and backup round trips (X6).
- `.gitattributes` pins `docs/redesign/contract/expected-export/**` to LF, so Windows checkouts with `core.autocrlf` keep the golden bytes.
- `scripts/export_project.mjs` bundles `src/core/library` in memory with esbuild and writes an export. CI (`tests.yml`, Linux) exports the example with it, starts the mock shop and runs the export with pytest in a separate venv (Playwright and pytest from `companion/constraints.txt`, `pytest-playwright==0.10.0`, `python-slugify==9.2.1`, `text-unidecode==1.3`), so the plugin stays out of the other Python checks. Locally the script's output had no byte differences from `expected-export` (`diff -r`), and it passed 6 of 6 against the mock shop.
- Parity with the reference, one-off: 1,000 seeded projects with awkward strings (quotes, backslashes, braces, CR and LF, tabs, emoji, U+001C, U+0085, U+00A0, U+FEFF, U+2028), statuses, history, archive and missing names. All 1,000 gave identical results: 975 exports (18,174 files and their reports) and 25 sets of errors.
- Checks: lint clean, `npm run build` passes, Vitest 289 passed in 23 files, Python suites 152 passed and 1 skipped, contract tests 39 passed, browser suite 69 passed in 4 files, `check_docs.py` 0 errors. One run of Vitest and one Python test failed while the browser suite ran at the same time; both passed alone (see CLAUDE.md).
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage2c`, 171 files. 1,909 nodes, 6,799 edges, 70 communities, no cycles. No new-library file imports the schema 3 modules. `export.ts` and `backup.ts` import only library siblings.

### Stage 2d (28 December 2026)

- Storage design. The index of projects is under `pom.library.v1`, and each project is under `pom.library.v1.project.<uuid>`, with its revision, save time, the contract project and per-object edit metadata (last save and editing session of each page, flow and test). One storage call writes the project and the index. All writes take one Web Lock named `pom.library.v1`, separate from the schema 3 lock and key. Nothing reads `pom.projects.v1`; a test checks this.
- `src/core/library/edits.ts`: pure edits with the versioning rules.
  - E3: the first content edit to a ready test keeps the ready state in history (with the time that version was last saved) and starts draft version n+1. Drafts and `needs_update` tests change in place, so the 2b export rule is unchanged. An edit that changes nothing creates no version.
  - E4: restoring a test version creates a new draft and keeps the history. E6: marking a test ready returns its "checks nothing" warnings.
  - C5: a page or flow edit starts a new version unless it belongs to the same editing session as the previous edit. Restoring an old version is a new version for every test that uses it.
  - C4: pages, flows and elements in use cannot be deleted; the error lists the flows and tests (archived tests and exported history versions included).
  - L3: tests are archived and restored; only archived tests can be deleted.
  - Suites: a new test needs an existing suite. Suite and tags change without a version.
  - Environments, variables, data tables, suites and the project name change through one settings edit, which cannot touch pages, flows or tests.
- Product rule stricter than the contract: test IDs are unique across a project, so commands can address a test by ID. Importing a backup with one ID in two suites is refused with the IDs listed.
- `src/application/library.ts`: `projectLibrary(store)` with list, open, create, import and back up (X6), delete, and `edit(key, command, {expectedRevision, session})`. Each edit applies to the latest saved project inside the lock and saves at once (E2). A changed result must pass `parseProject`; reference problems are allowed while editing and stop only the export. An edit that changes nothing is not written. `expectedRevision` gives a `revision-conflict` error with the current revision. A project whose record cannot be read can still be deleted.
- `src/infrastructure/library.ts`: the `chrome.storage.local` adapter. Nothing in the extension uses it until stage 3, so it has no browser test yet.
- `manifest.json` adds `unlimitedStorage`, as decided. `scripts/release.py` allows it in its permission check, and `docs/release/security.md` lists it.
- Tests: `tests/library-store.test.ts`, 15 tests against an in-memory store whose lock serializes work like a Web Lock.
- Checks: lint clean, `npm run build` passes (the built manifest has `unlimitedStorage`), Vitest 304 passed in 24 files, Python suites 152 passed and 1 skipped, Ruff lint and format through `verify.py` passed, browser suite 69 passed in 4 files, `check_docs.py` 0 errors. Suites ran one at a time.
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage2d`, 175 files. 1,992 nodes, 7,056 edges, 72 communities, no cycles. Nothing new imports `src/core/project.ts`, `src/core/test-draft.ts`, `src/application/projects.ts` or `src/infrastructure/projects.ts`. Graphify confuses the two files named `library.ts` (it lists `src/infrastructure/library.ts` as importing itself); in source both the adapter and the test import `src/application/library.ts`.

### Stage 3 (28 December 2026)

- `app.html`, `app.css` and `src/app/`: a full-tab test library opened from a link in the side panel header ("Open the new test library", through `chrome.tabs.create`). The side panel is otherwise unchanged. `build.mjs` builds `app.js` and copies the page and stylesheet. `scripts/release.py` allows the three files in the package. The stylesheet uses the UI.md tokens. Plex fonts are named but not bundled, so the system font is used where they are not installed.
- Top navigation: Tests, Components, Test data, Import and export. A project chooser in the bar holds "New project", and an empty library opens "Start a test library": project name, first environment and the environment variable for its base URL, or a JSON backup. The page reopens the project named in its address, or else the one changed last. Changes saved in another tab reach every open tab, and a change made against an older revision is refused with a message and the latest project shown.
- Tests (L1 to L3, wireframes 01 and 06): suites with counts and New suite, find by name or tag, status filter, selection with Move, Add tag, Duplicate, Export (a pytest ZIP of the selected tests) and Archive. Archived tests have their own list with Restore and Delete. Status always shows an icon, a word and a color. A test opens as its steps in sentences, with status changes and Archive. New test asks for a suite when the project has none, then builds an empty draft or copies a test. Start recording is shown disabled until stage 5. Steps are edited in stage 4.
- Components (C1 to C5, C7 and C8, wireframes 02 and 03): pages with "N elements, used in M tests", their elements with Found by and Used in, and a Change panel that shows what the change reaches ("This updates 1 flow and 3 tests.", with names) next to Update everywhere. One panel session makes one new page version. Add element, New page (one address or many), history with Restore, Delete page and Remove element only when unused, and "Exports as class X in pages/x.py". Renaming keeps the ID, which is the Python name (C8). Flows show steps in sentences, nested flows included (C7), their inputs, the tests and flows that use them, history and delete. New flow needs a first step. C6 (a test's own copy of a component) belongs with the test editor in stage 4.
- Test data (D1 to D4, wireframe 04, option A): a table of environment variable names per environment, "Same as Staging" for no entry and "✕ Missing" for null, with the tests each variable reaches. Change a variable per environment (same as default, its own name, or missing), add environments and variables (environment variable or generated account), remove unused variables, choose the default environment. Data tables come from CSV upload, with columns turned into Python names, and can be deleted when unused. Only names are stored.
- Import and export (X1 to X6, wireframe 05): JSON backup import into a new project, with problems listed. Export by suite, default environment and ready-only, as a pytest ZIP or JSON backup, with the tests left out and the warnings. The code preview uses the same exporter with drafts included. Another default environment is exported by `withDefaultEnvironment` (`edits.ts`), which writes out the "same as default" entries first so every environment keeps its variable. X7 (Selenium IDE and Playwright imports) is moved to a stage 3b, and the page says these files cannot be imported yet.
- Library additions: `describe.ts` (selectors, steps, usage and counts in words, `idFromName` for Python names) and `files.ts` (CSV parsing, `tableFromCsv`, and `exportZip`, a stored ZIP with fixed dates so the same export gives the same bytes). `OpenProject.changes` gives when each page, flow and test last changed, for the Changed column.
- Tests: `tests/library-describe.test.ts` (9) and `tests/browser/app.browser.ts` (7) against the built extension. The browser test creates a project with the suite prompt, imports the contract example and checks that the downloaded ZIP equals `expected-export` byte for byte and that the preview matches, changes an element and checks the effect text and history, checks the Missing cell and that no value is shown, follows a change into a second tab, checks every view at 390 pixels for horizontal overflow, and opens the page from the side panel link.
- Checks: lint clean, `npm run build` passes, Vitest 313 passed in 25 files, Python suites 152 passed and 1 skipped, Ruff lint and format through `verify.py` with the venv passed, browser suite 76 passed in 5 files, `check_docs.py` 0 errors. Suites ran one at a time. The contract and exporter are unchanged, so the contract tests were not rerun.
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage3`, 186 files. 2,106 nodes, 7,498 edges, 74 communities, no cycles. Nothing new imports the schema 3 modules; only `src/app/` and the library tests import `src/core/library`.

### Stage 4 (28 December 2026)

- Test editor (wireframe 08, `src/app/editor-view.tsx`) at `#tests/<id>`, opened from the test list, New test and Duplicate. Steps read as sentences, with rule steps shown as "Only when the environment is not Production" above the steps they hold, and flows as "Flow Add item to cart (3 steps)" (E1). Selectors appear only in the selected step's element.
- Every change saves as it happens (E2): selects and buttons at once, text boxes shortly after typing stops and when they lose focus. The header shows Saving, Saved or Not saved. The first edit to a ready test starts a new draft version and says that the ready version is still exported (E3). Mark as ready shows the E6 warnings from `setTestStatus`.
- The selected step can change action (click, type, go to page, the three checks, run a flow), element (page and element), value (text, variable, generated value or data table column), flow inputs (or their usual value), note and condition. "Run only in some environments" puts it in a rule, and "Always run these steps" takes the rule away. Steps move up and down, duplicate, delete, and save as a new flow. Details hold the name, suite, tags and data table.
- Passwords: a Type step into an element whose name or ID suggests a password cannot use typed text, and choosing such an element replaces typed text with a variable.
- C3 and C6: the element and flow of a step say how many tests share them, link to Components (`#components/page/<page>/<element>` opens that element's Change panel, `#components/flow/<flow>` the flow), and offer Stop sharing. Stop sharing copies the element or flow as "<name> (own copy for <test>)", a new component used only by this step, so later changes to the shared one no longer reach it. The contract has no per-test components, so the copy is an ordinary page element or flow, marked by its name.
- E7: the Python for the selected step, and for the whole file, comes from `exportProject`. `stepPreview` (`src/core/library/preview.ts`) exports the test up to and including the step and up to just before it, and shows the lines added, so page objects appear where the exporter first creates them. Drafts are included. Export errors are listed in place of the code. The wireframe's copy of the page at the step needs the recorder (stage 5) and is not shown.
- Version history (wireframe 09, `src/app/history-view.tsx`) at `#tests/<id>/history`: versions with status, summary and date, Compare and Restore on each. The comparison lists the changed runs of steps in words, such as "Steps 1 to 3 replaced with a flow" and "Step 2: note added", with the old and new steps side by side (E4, `compareVersions` in `compare.ts`). Restoring makes a new draft and keeps the history. The page says that every version uses the current pages and flows (E5).
- Library additions: `steps.ts` (paths into nested steps: flatten, insert, replace, move, remove, wrap in and unwrap rules, steps before a step), `preview.ts`, `compare.ts`.
- Tests: `tests/library-editor.test.ts` (9), including the per-step Python of `guest_checkout` against the golden file, and 5 more browser tests in `tests/browser/app.browser.ts`: editing a ready test into a draft with the per-step Python, E6 warnings, comparing and restoring, adding and changing a step with the password rule, Stop sharing, and 390 pixels.
- Checks: lint clean, `npm run build` passes, Vitest 322 passed in 26 files, Python suites 152 passed and 1 skipped, Ruff lint and format through `verify.py` with the venv passed, browser suite 81 passed in 5 files, `check_docs.py` 0 errors. Suites ran one at a time. The new unit file failed to load three times with `Cannot read properties of undefined (reading 'config')`, then every unit file failed the same way, with no other Vitest or Node process running. The failures stopped after the new file was moved out of `tests/` and back. The contract and exporter are unchanged.
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage4`, 192 files. 2,176 nodes, 7,765 edges, 72 communities, no cycles. Nothing new imports the schema 3 modules.

### Stage 5 (28 December 2026)

- Recorder for the new library (wireframe 07). Start recording in New test (with a site address) and Record more in the editor open the site in a new tab and the side panel as the recorder. The badge shows REC while a recording runs. The recording lives in its own storage key, `pom.recording.v1`, with allowed sites and a pending site in session storage. It survives the panel closing and ends in review when the tab closes. The schema 3 side panel is unchanged underneath and shows whenever no recording runs in its window.
- The page script (`src/content/library-recorder.ts`, bundled as `recorder.js`) is injected only into origins the user allowed, after each load. On another origin, recording pauses with "Record on this site too" (R2). It sends clicks, typing and page changes. In check mode it swallows clicks and offers "It shows the text ..." or "It is visible, whatever it says" (R4). Choosing from a list and uploading a file are reported as not recorded, to add in the editor. The contract has no "is not on the page" check, so the recorder does not offer one.
- Selectors (`src/content/library-selectors.ts`) follow the RECORDER.md order and keep the first selector unique, with a backup that prefers a test ID. Their matcher follows Playwright's rules, so the recorder knows which shared element a selector finds. Pages are recognized by path with ID-like parts allowed to differ (R3). Known elements are reused, with a flag when several shared elements match or when an element's selectors find different elements on the page.
- Measured, as section 6 asked: on the 7 mock-shop pages and 7 fixtures, all 75 visible controls get a first selector that Playwright's own engine finds uniquely, and the recorder's matcher agrees on every one. 70 also get a backup selector, all unique. 5 get a CSS selector with no backup. `tests/browser/library-selectors.browser.ts` keeps this as a test.
- Passwords (R5, section 6 privacy risk): typed text never leaves the page for a password field, a field that was one earlier (a show-password toggle makes it plain text), a field whose autocomplete hint names a password or one-time code, or one whose name, ID, label or placeholder suggests a secret (`looksSecret`, shared with the editor). As a second guard, the library drops typed text aimed at a field named like a secret. The panel asks "Which value is this?" (variable, generated value or a new variable), and the test cannot be saved until it is answered. Typed values in other fields are kept as literals, and typing into the same field again replaces the value.
- Review (R6, R7): the steps, names for new pages and elements, and the warning "This test checks nothing yet" with Add a check or "Save as a draft anyway". Saving (`applyRecording`) adds new pages and elements (an existing page gets a new version), new variables, and the test as a draft, or appends the steps to an existing test as a new draft version. The editor then opens on it.
- Library additions: `src/core/library/recording.ts`, `src/application/recording.ts`, `src/background/recording.ts`, `src/recorder/panel.tsx` and `src/app/recording.tsx`. Not built: the editor's copy of the page at each step, which would need a page snapshot per step.
- Tests: `tests/library-recording.test.ts` (10) and three browser files: `recorder.browser.ts` (2, the extension recording a mini shop, from New test to the saved draft, and Record more with a site pause), `library-selectors.browser.ts` (2) and the earlier files. The schema 3 side panel tests found that the gate hid the old panel when a Chrome API call failed. The gate now falls back to the old panel.
- Checks: lint clean, `npm run build` passes, Vitest 332 passed in 27 files, browser suite 85 passed in 7 files, Python suites 152 passed and 1 skipped, Ruff lint and format with the venv passed, `check_docs.py` 0 errors. Suites ran one at a time. Two full browser runs each had one timeout under parallel load, in different tests (`recorder.browser.ts` site pause, `inspector.browser.ts` companion pairing); both passed alone and the third full run passed. The new unit file again failed at its first `describe` with `reading 'config'`; one run with `--no-cache` repaired the stale `node_modules/.vitest-cache` entry. No new manifest permissions. The contract and exporter are unchanged.
- Graphify after: `graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage5`, 202 files. 2,304 nodes, 8,213 edges, 74 communities, no cycles. Nothing new imports the schema 3 modules. Graphify again confuses two files with one name: it lists `src/app/editor-view.tsx` as importing `src/core/library/recording.ts`, where the source imports `src/app/recording.tsx`.

### Stage 6 (28 December 2026)

- Switch-over. Removed the schema 3 product: the old project screens and side panel workspaces, the schema 3 model, drafts, capture, review and workflow modules, generation profiles, the sync and async renderers, the standalone suite and package export, the schema 3 recorder and their tests and helpers (64 paths, listed with the last commit that held them in `docs/redesign/removed-at-switch-over.json`). `src` lost about 10,100 lines and `tests` about 6,200.
- Side panel (decision in section 0): a home that opens the library, picks a project and records a new test on the current tab, plus the element finder (scan, Pick, inspector, live discovery, browsing contexts) with no export. Add to library asks the page for selectors in the RECORDER.md order (`POM_LIBRARY_SELECTORS`, refused for frames, shadow roots and selectors that do not find the element), suggests the page and names, says when the element is already shared, and adds it with a new page version. The recorder takes over the panel while a recording runs.
- Hidden: the companion, repeated components and document checks leave the interface. Their code (`cross-document.ts`, `pdf-profile.ts`, `xlsx-profile.ts`, `runtime-client.ts`, the Python runtimes and `companion/`) and tests are kept and still run.
- `scripts/check_docs.py` lets only historical records (the POM-014 register and documents under `docs/milestones`) name removed files, and fails if a listed file comes back. README, CHANGELOG, guides, architecture, current state, project contracts, AGENTS.md, CLAUDE.md and decision 0016 describe the new product.
- Final check (PROMPTS.md), with evidence by requirement ID from tests and runs, and hazards checked in source: steps hold only element and flow IDs; Python text appears only in `export.ts` (the preview searches its output); no `console` use in `src`; a typed password is absent from storage (`recorder.browser.ts`) and dropped by the model (`library-recording.test.ts`); nothing reads `pom.projects.v1` (`library-store.test.ts`). Small fixes: a browser test for L1 and L2 (find by name or tag, status filter, bulk tag, export, duplicate, move, archive), an E5 assertion that history says versions use today's shared pages, and the companion README marked hidden.
- Gaps, most serious first: X7 imports are not built; C8 has no action to change an ID and update references (renaming keeps the ID); D2 leaves a test out of the export without naming the affected tests in the interface; R3 has no test for a service worker restart during recording; Edge is untested; the editor's copy of the page at each step is not built; no "is not on the page" check, and choosing from a list and file upload are not recorded; R1 is tested with hosts already granted; C6 is tested for flows, not elements; D3 rests on the golden export, since the contract run was not repeated in this stage.
- Checks: lint clean, `npm run build` passes, Vitest 229 passed in 17 files, browser suite 44 passed in 5 files, Python suites 153 passed and 1 skipped, Ruff lint and format passed, `check_docs.py` 0 errors, `export_project.mjs` output equals `expected-export`. Suites ran one at a time. Once all unit files failed to load with Vitest's "failed to find the current suite"; moving `node_modules/.vitest-cache` aside and one warm-up run cleared it.
- Graphify after: `python -m graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-stage6`, 139 files. 1,544 nodes, 4,880 edges, 59 communities, no cycles. None of the removed modules remain or are imported.

### Test import, X7 (28 December 2026)

- Import and export reads a JSON backup from this tool, a Selenium IDE file (`.side`) or a Playwright recording in Python (`run()` or pytest functions), lists the tests found with how many steps convert, asks for a suite (or a new one) and saves the chosen tests as drafts in one change (`apply-import`). A test whose name is taken can be kept alongside, replace the existing test's steps as a new draft version, or be skipped. A JSON backup can still become a new project (X6).
- `src/core/library/imports.ts`: three readers produce the same plain actions, and one planner maps them onto the project as the recorder does (known pages by path, known elements by first selector, new pages and elements otherwise). Steps hold only IDs. Selenium window sizes and mouse moves are left out and counted. Elements from Selenium and Playwright files go on the page opened last, because the files do not say where a step happened.
- Contract change, made together as CLAUDE.md requires: a `gap` step (`{action: "gap", source}`) holds the original text of a step that could not be converted. The schema, the reference exporter, the TypeScript reader, checks and exporter, and three new contract tests change together. A test with a gap cannot be marked ready and is left out of a ready-only export with the reason "has steps that were not converted"; a flow with a gap stops the export; previews show the gap as a comment and `pytest.fail`. The golden export is unchanged.
- Passwords: a typed value in a field that looks like a password becomes a reference to a new variable with no environment variable yet, and the test is flagged. Text typed in a command that is not converted (Selenium `sendKeys`, `store`, Playwright `keyboard.type`) is dropped from the gap. Tests check both the stored project and browser storage.
- Editor: a gap shows as "Not converted" with its original text and can be replaced with any action. Mark as ready stays disabled until no gaps remain.
- Tests: `tests/library-import.test.ts` (11) and two browser tests in `app.browser.ts` (a Selenium file into a new suite, the gap in the editor, and a Playwright file with a name clash).
- Checks: lint clean, `npm run build` passes, Vitest 240 passed in 18 files, browser suite 46 passed in 5 files, Python suites 153 passed and 1 skipped, Ruff lint and format passed, contract tests 42 passed, `check_docs.py` 0 errors, `export_project.mjs` output equals `expected-export`. The Vitest load failures seen in stage 6 and here came from a lowercase drive letter in the working directory, not from the cache; CLAUDE.md says how to run.
- Graphify after: `python -m graphify extract <snapshot> --code-only --out graphify-out/redesign/2026-12-28-x7-import`, 141 files. 1,611 nodes, 5,115 edges, 66 communities, no cycles. `imports.ts` imports only its siblings in `src/core/library`; `transfer-view.tsx`, `application/library.ts` and its test import it.
