# POM-013 integrated authoring verification

The feature branch starts at `2c75e71` on `feature/POM-011C-cross-document-validation` with a clean working tree. The branch already contained pytest generation, PDF and XLSX validation, offline reporting, and POM-011C. No prerequisite merges were needed. POM-011D advanced discovery and POM-011E execution remain separate. This work adds no runtime dependencies.

## Authoring

Open **Automation projects** and create a project. Scan an application page, choose and label its elements, and **Save current scan as new page object**. Scan the next application page to save another. Select a saved page and element to review dependencies, rename it, or replace its locator from a new scan. URL hints surface matching saved pages. Locator updates require selecting the specific saved element and replacement.

Create a workflow, choose a saved page and element for each step, and supply environment-backed parameter names as appropriate. Use a destination element assertion on the same browser page to wait for the next state. To use a recording, approve its targets and review suggested assignments. Resolve ambiguous step matches explicitly before saving the workflow.

Create a test from the workflow. Use the test controls to edit dataset variants and add visibility, text, count, title or URL assertions. Use the project definition editor for advanced composition, navigation profile settings, and existing document validation definitions. Dataset values are environment variable names. Add tests to one or more suites and choose a profile and generation target. Preview or export the complete pytest ZIP. Individual page object export remains available from the page library. Locator repair and **Export affected automation** use the same dependency resolver.

## Traceability

| Requirements | Implementation | Automated coverage |
| --- | --- | --- |
| A.1–A.3 | `readLibrary`, `readProject`, `Projects` | Project catalog round trip, isolation and version rejection tests. Browser scenario exercises project creation, switching and panel reload. |
| B.1–B.2 | `savePageSnapshot`, `updateSavedElement`, `pageMatchesUrl`, `pageDependents` | Unit tests cover portable identity and repair. Browser scenario scans two pages, saves both, reloads, renames and blocks referenced deletion. |
| C.1–C.2 | `resolveWorkflow`, `recordingTargets`, `bindRecording` | Unit test covers ambiguous recorded matches. Browser scenario composes saved targets, fills a parameter, navigates and waits for the result page. |
| D.1–D.3 | `newProjectTest`, `resolveSuite`, `generateProject`, `generatePytest` | Unit tests cover data bounds and missing dependencies and package an existing POM-011C plan. Browser scenario executes generated sync, async and existing sync fixture cases and imports a JUnit report. |
| E.1–E.2 | `affectedTests`, project manifest, selection and affected ZIP export | Unit tests verify propagation and ownership. Browser scenario checks that stale output fails and regenerated code uses the repaired locator while preserving authoring IDs. |
| F.1–F.2 | Product fixtures, browser test runner and release packaging | `authors and executes a saved two-page project, then repairs the locator through the library` in `tests/browser/inspector.browser.ts`, plus the existing regression suites. |

## Remaining acceptance

- Full installed Chrome and Edge workflows, browser restart and upgrade with existing user data, accessibility review, and manual acceptance remain open. Automated panel reload exercises persisted storage.
- The project editor supports advanced composition and PDF, XLSX, and cross-document configuration via validated JSON. Dedicated project forms for those document profiles and in-sequence assertions beyond visibility remain open.
- URL associations use exact origin and pathname. Dynamic patterns, popup ownership, and automatic creation of newly discovered workflow targets remain open.
- JUnit import remains available through offline reporting. Automatic association of an imported run with a project is open. The manifest provides stable IDs for a future runner and reporting adapter.
- Generation exports a complete or selected dependency closure to a ZIP. Incremental file-level patching, conflict resolution for manual edits, and a cross-version project backup and restore exercise remain open.
- Hosted Windows and Linux checks require separate authorization for external source transfer. The POM-012 public release remains no-go.
