# POM-013 integrated authoring verification

The feature branch starts at `2c75e71` on `feature/POM-011C-cross-document-validation` with a clean working tree. The branch already contained pytest generation, PDF and XLSX validation, offline reporting, and POM-011C. No prerequisite merges were needed. The implementation and candidate source revision is `f608a4899d980965fdc50f91f138d1d58b7f482b`. POM-011D advanced discovery and POM-011E execution remain separate. This work adds no runtime dependencies.

The follow-up integrates actual project recording with the page library, including same-origin popup capture. [POM-013C verification](pom-013c-verification.md)

## Authoring

Open **Automation projects** and create a project. Scan an application page, choose and label its elements, and **Save current scan as new page object**. Scan the next application page to save another. Select a saved page and element to review dependencies, rename it, or replace its locator from a new scan. URL hints surface matching saved pages. Locator updates require selecting the specific saved element and replacement.

Create a workflow, choose a saved page and element for each step, and supply environment-backed parameter names as appropriate. Use a destination element assertion on the same browser page to wait for the next state. To use a recording, approve its targets and review suggested assignments. Resolve ambiguous step matches explicitly before saving the workflow.

Create a test from the workflow. Use the test controls to edit dataset variants and add visibility, text, count, title or URL assertions. Use the project definition editor for advanced composition, navigation profile settings, and existing document validation definitions. Dataset values are environment variable names. Add tests to one or more suites and choose a profile and generation target. Preview or export the complete pytest ZIP. Individual page object export remains available from the page library. Locator repair and **Export affected automation** use the same dependency resolver.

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
- JUnit import remains available through offline reporting. Automatic association of an imported run with a project is open. The manifest provides stable IDs for a future runner and reporting adapter.
- Generation exports a complete or selected dependency closure to a ZIP. Incremental file-level patching, conflict resolution for manual edits, and a cross-version project backup and restore exercise remain open.
- Hosted Windows and Linux checks require separate authorization for external source transfer. The POM-012 public release remains no-go.
