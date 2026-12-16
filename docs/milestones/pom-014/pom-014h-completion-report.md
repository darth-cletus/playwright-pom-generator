# POM-014H Page Object Workspace

## Result and baseline

Pages is now the dedicated workspace for shared page and element definitions. It supports independent manual maintenance, live locator checks and highlighting, explicit scan review, and stable links to referencing tests. Existing source generation and the workflow-free authoring path remain available.

The work began on `refactor/project-centric-workflow` at `3f49c9e` with prior milestone changes in the working tree. The G archive hash matched `0ab7904552f77fae552a2321cfbd027f591541a3ea20834cd575ae9b0b419d57`. The baseline reran at 110 passing unit tests. The retained G evidence includes 59 Chromium tests and 76 Python passes with one skip. [G verification](automatic-discovery-verification.md)

## Architecture and implementation

The existing Pages UI moved into `PageWorkspace`, and `ElementMaintenance` owns the locator form and live status. The shell retains stable item selection and test draft buffers. Browser discovery reuses G page association and locator candidate matching. Committed definitions and reviewed scan additions share the project application transaction. The existing browser matcher uses an authorized document key for current test results and highlight requests.

Page names, class names, descriptions, route associations, recording state and element metadata persist without replacing stable IDs. Dependency views show authored tests and workflows, with action positions for element usage. Referenced deletion stays blocked. Unreferenced deletion requires explicit approval. No test workflow is required to maintain the library. [Workspace architecture](page-object-workspace-architecture.md) · [Lifecycle](page-element-lifecycle.md)

## Verification and limitations

The acceptance record lists the H.1 through H.10 evidence and H-AT-001 through H-AT-035 status. The targeted exact-package run maintained shared locators while preserving referenced actions and an unrelated dirty draft, then exported an executable workflow-free project and confirmed standard JUnit externally. H-AT-032's extension import wording is superseded by ADR-014-015. [Verification and exact ZIP](page-workspace-verification.md) · [Acceptance matrix](requirements-traceability.md) · [Graph comparison](graph-analysis/milestone-comparisons/pom-014h.md)

The structured JSON editor supports existing locator types. The current live check depends on an authorized scan. Conflicting scan additions require exclusion or explicit repair, and comprehensive merge, repair suggestions and persistence recovery stay outside H. The historical recorder-limit issue and eight pre-existing locator/runtime edges remain tracked. POM-014I can use the unchanged shared target IDs, canonical dependent-test queries and project commands. [User guide](page-object-workspace-guide.md)

## Final status

**Complete with documented nonblocking limitations. Ready for POM-014I.** All 60 exact-package Chromium checks and the extended Pages acceptance run passed. The matrix records the workspace-specific ambiguity case and the cases verified at the application boundary.
