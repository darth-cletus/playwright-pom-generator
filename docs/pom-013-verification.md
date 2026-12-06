# POM-013 integrated authoring verification

The feature branch starts at `2c75e71` on `feature/POM-011C-cross-document-validation` with a clean working tree. The branch already contained pytest generation, PDF and XLSX validation, offline reporting, and POM-011C. No prerequisite merges were needed. The implementation and candidate source revision is `f608a4899d980965fdc50f91f138d1d58b7f482b`. POM-011D advanced discovery and POM-011E execution remain separate. This work adds no runtime dependencies.

The follow-up integrates actual project recording with the page library, including same-origin popup capture. [POM-013C verification](pom-013c-verification.md)

## Authoring

Open **Automation projects** and create a project. Scan an application page, choose and label its elements, and **Save current scan as new page object**. Scan the next application page to save another. Select a saved page and element to review dependencies, rename it, or replace its locator from a new scan. URL hints surface matching saved pages. Locator updates require selecting the specific saved element and replacement.

Create a workflow, choose a saved page and element for each step, and supply environment-backed parameter names as appropriate. Use a destination element assertion on the same browser page to wait for the next state. To use a recording, approve its targets and review suggested assignments. Resolve ambiguous step matches explicitly before saving the workflow.

### Create a project test

These steps cover creating a test from a reusable workflow. For the test-first path, including recording directly into an existing or new test, see [Test-owned recording](milestones/pom-014/test-owned-recording-design.md).

1. In **Reusable workflows**, select the **Saved workflow** you want to test. Under **Tests and suites**, enter a **Test case name** and click **Create test from selected workflow**. The project selects the new test and creates a default dataset.
2. Select a **Saved test case** to manage it. Use **Test dataset** to assign an existing dataset, or **Edit dataset variants** to update the assigned dataset. Changes to a shared dataset affect every test that uses it. Keep one entry per variant and map every required workflow parameter to an environment variable name. Click **Save dataset variants**.
3. Choose a **Test assertion** and click **Add test assertion**. For visibility, text, or count checks, first select a **Saved page object** and **Saved element**. A count check takes an exact count. Text can compare with an environment variable or a workflow parameter. Title and URL checks take an expected-value environment variable.
4. To group tests, enter a **Test suite name**, click **Create test suite**, and select its members under **Suite test cases**. The same test can belong to multiple suites. Remove it from its suites before deleting it.
5. Set the **Python generation profile**. In **Generate test or suite**, select a test, a suite, or **Complete project**. Use **Preview pytest automation** to inspect the files and **Export pytest automation** to download the ZIP.

For a workflow with a single parameter named `search_term`, **Dataset variants JSON** can contain:

```json
[
  {"id": "laptop", "variables": {"search_term": "POM_LAPTOP"}},
  {"id": "monitor", "variables": {"search_term": "POM_MONITOR"}}
]
```

Set `POM_LAPTOP` and `POM_MONITOR` to the actual values in the environment where pytest runs. The exported README lists the required environment variable names, including the base URL variable for standalone generation.

### Configure document checks in a project

Open **Edit project definitions as JSON** and click **Open project definitions**. Find the saved case in `tests` by its `definition.name`. Edit that test and its referenced dataset, then click **Apply project definitions** and preview the selected test or suite.

- **PDF or XLSX:** Use a workflow with a terminal download. Keep `definition.download.maxBytes` and add the profile under `definition.download.pdf` or `definition.download.xlsx`. Use one format per download. If variants need different expectations, put the `pdfVariables` or `xlsxVariables` maps on the variants in the referenced dataset. [PDF profile examples](pom-011a-verification.md) ? [XLSX profile examples](pom-011b-verification.md)
- **Cross-document:** Use `definition.crossDocument` and remove `definition.download` from that case. The plan binds consecutive final download steps by their one-based positions in the resolved workflow. If the create-test button rejects a workflow that already ends in several downloads, create the test from its setup workflow first, then point the test's `workflow` reference at the saved multi-download workflow and add the plan in the same JSON edit. Keep the referenced dataset aligned with the workflow parameters. [Cross-document plan and reference rules](pom-011c-verification.md)

For dedicated document profile controls, use the separate **Generate pytest suite** editor. Applying a profile there updates that suite draft.

### Run and review

Extract a standalone ZIP into its own directory. Install its requirements, provision Playwright Chromium, and set the environment variables listed in the generated README. Run these commands in the extracted directory:

```sh
python -m pip install -r requirements.txt
python -m playwright install chromium
python -m pytest --collect-only
python -m pytest --junitxml=results.xml
```

For an existing-fixture export, use the generated README to integrate the modules and supply the configured synchronous Playwright Page fixture. Keep `results.xml` with the external execution system or CI report. [Authoring and execution boundary](milestones/pom-014/authoring-execution-boundary.md)

## Traceability

| Requirements | Implementation | Automated coverage | Result and limitations |
| --- | --- | --- | --- |
| A.1–A.3 | `readLibrary`, `readProject`, `Projects` | Project catalog round trip, isolation and version rejection tests. Browser scenario exercises project creation, switching and panel reload. | Pass for the local catalog, export and import isolation, and browser restart. Upgrade and storage-failure acceptance remain open. |
| B.1–B.2 | `savePageSnapshot`, `updateSavedElement`, `pageMatchesUrl`, `pageDependents` | Unit tests cover portable identity and repair. Browser scenario scans two pages, saves both, reloads, renames and blocks referenced deletion. | Pass for saving, reopening, locator repair, renaming and protected deletion. URL suggestions cover exact origin and pathname. |
| C.1–C.2 | `resolveWorkflow`, `recordingTargets`, `bindRecording` | Unit test covers ambiguous recorded matches. Browser scenario composes saved targets, fills a parameter, navigates and waits for the result page. | Pass for two-page composition and ambiguous recording matches. Recording the entire journey remains open. |
| D.1–D.3 | `newProjectTest`, `resolveSuite`, `generateProject`, `generatePytest` | Unit tests cover data bounds and missing dependencies and package an existing POM-011C plan. Browser scenario executes generated sync, async and existing sync fixture cases and imports a JUnit report. | Pass for all three generation modes and the cross-document export contract. Advanced document and sequence editing uses validated JSON. |
| E.1–E.2 | `affectedTests`, project manifest, selection and affected ZIP export | Unit tests verify propagation and ownership. Browser scenario checks that stale output fails and regenerated code uses the repaired locator while preserving authoring IDs. | Pass for affected exports, stable repair and ZIP ownership. Existing-tree reconciliation remains open. |
| F.1–F.2 | Product fixtures, browser test runner and release packaging | `authors and executes a saved two-page project, then repairs the locator through the library` in `tests/browser/inspector.browser.ts`, plus the existing regression suites. | Pass for the synthetic two-page journey. Hosted and installed-browser evidence remain open. |

## Two-page acceptance

The browser test creates **Product Search Automation**, scans and saves **SearchPage**, follows a same-tab form submission, and saves **ResultsPage** with the count, matching item, submitted text, and a heading captured by the inspector. After panel reload, it composes **SearchForProduct** from stable saved elements and a destination heading assertion. Two tests share the workflow and use environment-backed datasets for Laptop, Monitor, Keyboard, and a missing product. Counts, matching-item visibility, and echo text are asserted. Both cases are added to **ProductSearchRegression**.

The exported ZIP runs with four passing cases in standalone sync, standalone async, and a configured synchronous Page fixture. Three positive variants fail on a deliberately wrong count. All four tests fail when the fixture removes the original search-button locator. Replacing the saved locator and regenerating restores the passing results. The page and element IDs are unchanged after repair and rename, and the UI blocks deletion of the referenced page. The test imports a four-pass JUnit report, verifies isolation with a second project, imports a project backup as a new copy, and launches a new Chromium instance with the same profile to verify the project, both pages, workflow, and suite. The authoring journey uses the extension UI and its project definition editor. It requires no individual page object exports, hand assembly of Python, generated import or locator edits, or external IDE.

## Local checks

| Check | Result |
| --- | --- |
| `npm test` from a clean candidate checkout | 80 passed across 16 files. |
| `npm run build` | Passed TypeScript checks and production bundling. |
| `npm run test:browser -- -t 'authors and executes a saved two-page'` | Passed in 53 seconds. Executed six generated pytest invocations, with 17 passing cases and seven intended failures across them. |
| `python -m pytest -p no:cacheprovider -q --basetemp .venv/pom-013-python companion tests/pdf tests/xlsx tests/cross-document --tb=short` | 76 passed, one skipped. Windows symlink creation was unavailable. |
| `POM_EXTENSION_DIR=<extracted ZIP> npm run test:browser` | 48 passed across two files in 157 seconds. The first full run exposed four legacy test assumptions about preview selectors and the mock storage API. The corrected checks and the complete rerun passed against the same candidate. |
| Ruff check and format check | Passed on the companion, document runtimes, and browser test helpers. |
| `npm audit --audit-level=high` and `pip_audit -r companion/constraints.txt --no-deps --disable-pip` | No known vulnerabilities reported for the checked dependencies. |

The project library probe used 20 pages in a two-project catalog. In one local sample it took 1.29 ms to import and open the catalog, 0.85 ms to validate a save, 0.71 ms to validate a project switch, and 0.23 ms to resolve and generate a selected suite. These are in-memory measurements and exclude Chrome storage, rendering and disk I/O.

## Candidate identity

Windows candidate preparation used `python scripts/release.py prepare --candidate 1` from the clean implementation commit. The retained bundle is `release/v1.0.0-rc1-f608a48`. It contains the Chrome ZIP, companion wheel and sdist, CycloneDX SBOMs, third-party notices and release checksums. The wheel installed in a fresh environment, passed `pip check`, and displayed the expected CLI commands. The verifier accepted the commit-bound archive and rejected a wrong revision and a modified ZIP.

The Chrome archive SHA-256 is `287b7df2023f5797317c406ae33059196b0725bb1e5cd36503aba352930a9e37`. A second extension build reproduced the same ZIP byte for byte.

## Remaining acceptance

- Automated Chromium restart verifies the persistent browser profile, project library, workflow, and suite. Installed Chrome and Edge workflows, supported upgrades with existing user data, accessibility review, and manual acceptance remain open.
- The project editor supports advanced composition and PDF, XLSX, and cross-document configuration via validated JSON. Dedicated project forms for those document profiles and in-sequence assertions beyond visibility remain open.
- POM-013C adds named path segments, explicitly attached same-origin popups and reviewed additions for newly discovered targets. Cross-origin, nested and opener-less targets remain open.
- POM-014F.1 retired JUnit import and run history. The generated manifest still identifies authored automation and external tools can consume standard pytest results.
- Generation exports a complete or selected dependency closure to a ZIP. Incremental file-level patching, conflict resolution for manual edits, and a cross-version project backup and restore exercise remain open.
- Hosted Windows and Linux checks require separate authorization for external source transfer. The POM-012 public release remains no-go.
