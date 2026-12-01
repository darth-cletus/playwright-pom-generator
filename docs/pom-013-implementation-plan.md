# POM-013 implementation sequence

1. Audit the active POM-011C checkout and establish the prerequisites. Portable page JSON uses `readPageModel` and `serializePage`. Recording uses the `useWorkflow` draft, pytest uses `PytestControls`, generation profiles are persisted by `useGeneration`, and offline reporting uses its own IndexedDB history. These capabilities are accessible independently. Saved page identities, a project catalog, reusable references and automatic project generation were absent.
2. Reuse the existing readers and renderers. Introduce one versioned local project library for project-backed artifacts. Leave the earlier independent drafts available as entry points so upgrades preserve their meaning.
3. Save portable page snapshots and assign stable project-scoped IDs. Require an explicit choice to add a scanned element or replace a saved locator.
4. Resolve workflow references against the owning project. Keep recording capture value-blind and allow reviewed manual corrections to target assignments.
5. Adapt project tests, assertions and datasets into the existing pytest suite pipeline. Retain its document workers, framework bindings and archive paths.
6. Reuse stable references to surface affected tests and select a generation scope. Add project identifiers to the existing generated manifest. Export ZIPs without writing into a user source tree.
7. Run the two-page user journey, regressions and packaging. Record the evidence and remaining release gates in the [verification report](pom-013-verification.md).

The [requirements](pom-013-requirements.md) describe the acceptance gates. The [architecture decision](decisions/0014-project-automation-authoring.md) owns the data and persistence contract.

The follow-up builds on this baseline and consolidates capture, target review, and generation for project recordings. [Recording decision](decisions/0015-project-recording.md)

## Baseline capability map

| Area | Existing contract and evidence | Consolidation decision |
| --- | --- | --- |
| Page capture and editable locators | `src/sidepanel/index.tsx`, `serializePage` in `src/core/model.ts`, and the scan and panel override scenarios in `tests/browser/locators.browser.ts` | Adopt the portable `PageModel` as the saved payload. Durable element IDs are allocated only when saving into a library. |
| Model import and components | `readPageModel` in `src/core/review.ts` and the component graph in `src/core/components.ts`. Covered by source review and component browser scenarios. | Use the same import reader and validation. Keep component export independent of project workflow references. |
| Workflow recording and drafts | `src/content/recorder.ts`, `useWorkflow` in `src/sidepanel/workflow.tsx`, and `workflowDraft`. Covered by recorder browser scenarios and `workflow.test.ts`. | Keep capture value-blind. Bind reviewed recordings to durable project element IDs before generation. |
| Test cases, data and document assertions | `src/sidepanel/pytest.tsx`, `readTestSuite` and `generatePytest` in `src/core/pytest.ts`. Covered by `pytest-generation.test.ts` and document integration suites. | Keep the earlier suite draft available. Project references assemble the same suite model and reuse its environment and document contracts. |
| Profiles and output | `src/core/generation-profile.ts`, `src/core/python.ts`, `pytestPackageZip` and `scripts/release.py`. | Retain one Python renderer and one pytest ZIP allowlist. Keep project ownership in the existing test manifest. |
| Reporting and companion | `src/core/report-history.ts` and `src/sidepanel/reports.tsx` own offline results. `companion/src/pom_validator` owns loopback locator and source review. Covered by JUnit import scenarios and companion tests. | Leave these persistence and authorization boundaries intact. Project authoring works in the extension without a companion or runner. |
