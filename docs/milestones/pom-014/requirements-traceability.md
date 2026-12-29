# Requirements traceability

[Structured records](requirements-traceability.json) preserve the assessment at each stage. Use the [current scope](pom-014i-resumption.md) for outstanding work. Schema v3 rejects unsupported records without migration. Stable bindings and ordered execution supersede the earlier positional and terminal constraints. Run history is external.

The main table covers 85 independently assessed product requirements. POM-014B established the draft contracts, and POM-014E verifies direct case management and manual sequence editing. Live test-owned capture remains a separate requirement. Milestone-specific tables record implementation and verification evidence at their respective scopes.

| Status | Count | Share |
| --- | ---: | ---: |
| Implemented and verified | 51 | 60.0% |
| Implemented but not verified | 2 | 2.4% |
| Partially implemented | 25 | 29.4% |
| Implemented but disconnected | 3 | 3.5% |
| Not implemented | 3 | 3.5% |
| Defective | 1 | 1.2% |
| Obsolete | 0 | 0.0% |
| Unknown or blocked | 0 | 0.0% |

## Project lifecycle

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-PR-01 | Create project | P1 | Implemented and verified | Project creation and persisted identity evidenced | Retain | Low | POM-014M |
| 014-PR-02 | Open existing project | P1 | Implemented and verified | Active project selection and restart demonstrated | Retain | Low | POM-014M |
| 014-PR-03 | Maintain active project context | P0 | Partially implemented | Catalog active ID exists; no shared shell context | Extend or consolidate | High | POM-014J |
| 014-PR-04 | Save complete project | P1 | Implemented and verified | Revision-checked catalog replacement and export | Retain | Low | POM-014M |
| 014-PR-05 | Restore complete project | P1 | Implemented and verified | Full Chromium restart with existing profile | Retain | Low | POM-014M |
| 014-PR-06 | Automatically save changes | P0 | Partially implemented | Committed operations write immediately; local drafts need apply | Extend or consolidate | High | POM-014J |
| 014-PR-07 | Import and export projects | P1 | Implemented and verified | Round-trip backup as new project ID | Retain | Low | POM-014M |
| 014-PR-08 | Import existing page objects | P1 | Implemented but not verified | readPageModel and import control exist; project import of individual page not independently verified | Retain and verify | High | POM-014J |
| 014-PR-09 | Detect unsaved changes | P0 | Partially implemented | JSON editor detects source change; no unified draft guard | Extend or consolidate | High | POM-014J |
| 014-PR-10 | Preserve artifact relationships | P1 | Implemented and verified | Stable references survive rename, repair and backup | Retain | Low | POM-014M |
| 014-PR-11 | Recover interrupted authoring | P0 | Partially implemented | The integrated editor resumes acknowledged checkpoints after Chromium restart. Live capture recovery routing remains pending. | Extend or consolidate | High | POM-014J |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## Test-centric recording

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-RC-01 | Create a test case before recording | P0 | Partially implemented | Manual test drafts and workflow-free committed tests are verified. Recording still binds the project. | Integrate | High | POM-014F |
| 014-RC-02 | Record into an existing test | P0 | Partially implemented | Existing-test draft contract verified. Live capture still lacks test ownership. | Integrate | High | POM-014F |
| 014-RC-03 | Start pause resume stop | P1 | Implemented and verified | Project capture and paused reinjection | Retain | Low | POM-014M |
| 014-RC-04 | Capture supported interactions | P1 | Implemented and verified | Trusted and normalized actions in recorder | Retain | Low | POM-014M |
| 014-RC-05 | Preserve recording across navigation | P0 | Partially implemented | Same-origin continuation and SPA verified; broader contexts restricted | Extend or consolidate | High | POM-014F |
| 014-RC-06 | Display recorded steps in real time | P1 | Implemented and verified | Live workflow timeline and project step count | Retain | Low | POM-014M |
| 014-RC-07 | Record across tabs popups and frames | P0 | Partially implemented | Same-origin frames and explicitly attached popup verified; unrelated and unsupported scopes excluded | Extend or consolidate | High | POM-014F |
| 014-RC-08 | Append or insert recorded steps into a test | P0 | Partially implemented | Domain append and insertion verified. Recorder-to-test command and UI are pending. | Integrate | High | POM-014F |
| 014-RC-09 | Discard recordings safely | P1 | Implemented but not verified | Discard clears the recording and checkpoint; dedicated discard acceptance pending | Retain and verify | High | POM-014F |
| 014-RC-10 | Protect sensitive recorded values | P1 | Implemented and verified | No input values in capture; sanitized route and privacy tests | Retain | Low | POM-014M |
| 014-RC-11 | Bound capture and surface recording limit | P0 | Defective | D and E baseline/packaged evidence is recorded with the open F-000 investigation. | Diagnose before refactor | High | POM-014F |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## Page identity

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-PG-01 | Identify logical pages | P0 | Partially implemented | Origin/path association; logical state identity incomplete | Extend or consolidate | High | POM-014G |
| 014-PG-02 | Match existing page definitions | P1 | Implemented and verified | SPA scenario reuses saved page and element | Retain | Low | POM-014M |
| 014-PG-03 | Parameterized URL patterns | P1 | Implemented and verified | Named single-segment pattern tested in resolver | Retain | Low | POM-014M |
| 014-PG-04 | Distinguish views sharing a URL | P0 | Not implemented | Exact and pattern matching do not use state signatures | Introduce | High | POM-014G |
| 014-PG-05 | Discover unknown pages | P1 | Implemented and verified | Empty project proposes interacted-with pages | Retain | Low | POM-014M |
| 014-PG-06 | Resolve ambiguous matches | P1 | Implemented and verified | Resolver rejects ambiguity and accepts explicit assignment in unit tests | Retain | Low | POM-014M |
| 014-PG-07 | Extend known pages | P1 | Implemented and verified | Additive proposal tested with stable old element ID | Retain | Low | POM-014M |
| 014-PG-08 | Scan independently | P1 | Implemented and verified | Explicit scan works independent of project recording | Retain | Low | POM-014M |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## Artifact reuse

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-RE-01 | Shared project page library | P1 | Implemented and verified | Saved pages reopen across restart | Retain | Low | POM-014M |
| 014-RE-02 | Reuse page objects | P1 | Implemented and verified | Recorded journey uses stable page ID | Retain | Low | POM-014M |
| 014-RE-03 | Reuse element definitions | P1 | Implemented and verified | Existing element reused with matching structural evidence | Retain | Low | POM-014M |
| 014-RE-04 | Discover elements | P1 | Implemented and verified | Recorder proposes target with bounded validated selector | Retain | Low | POM-014M |
| 014-RE-05 | Extend saved page objects | P1 | Implemented and verified | Reviewed addition preserves existing identity | Retain | Low | POM-014M |
| 014-RE-06 | Prevent duplicate pages and elements | P1 | Partially implemented | Proposal deduplication works; legacy semantic-only and same-route matches need judgment | Extend or consolidate | High | POM-014H |
| 014-RE-07 | Stable identifiers | P1 | Implemented and verified | Project/artifact UUIDs and preserved saved element IDs | Retain | Low | POM-014M |
| 014-RE-08 | Rename without breaking references | P1 | Implemented and verified | Browser repair and rename scenario | Retain | Low | POM-014M |
| 014-RE-09 | Shared locator repair | P1 | Implemented and verified | Regenerated pytest passes with same reference | Retain | Low | POM-014M |
| 014-RE-10 | Identify dependent tests | P1 | Implemented and verified | affectedTests unit coverage and protected browser operation | Retain | Low | POM-014M |
| 014-RE-11 | Project reuse of components | P1 | Implemented but disconnected | Component discovery/export exists; project step references address page elements | Integrate | High | POM-014H |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## Test authoring

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-TA-01 | Project test library | P1 | Implemented and verified | Saved tests and suite membership demonstrated | Retain | Low | POM-014M |
| 014-TA-02 | Create edit rename duplicate delete tests | P0 | Implemented and verified | Integrated create/edit/rename plus retained duplicate/delete commands. | Retain | Low | POM-014M |
| 014-TA-03 | Ordered actions and assertions | P0 | Partially implemented | Direct ordered actions and inline visibility actions are supported. Terminal pytest checks keep their established phase. | Extend or consolidate | Medium | POM-014I |
| 014-TA-04 | Insert reorder modify remove test steps | P0 | Implemented and verified | Integrated append/insert/edit/reorder/remove with stable sequence identities and binding review. | Retain | Low | POM-014M |
| 014-TA-05 | Add steps manually | P0 | Implemented and verified | Direct manual actions and shared target selection in the test editor. | Retain | Low | POM-014M |
| 014-TA-06 | Reference shared page objects | P1 | Implemented and verified | Saved workflow and assertions reference durable targets | Retain | Low | POM-014M |
| 014-TA-07 | Reference reusable workflows | P1 | Implemented and verified | SavedTest resolves workflow IDs at generation | Retain | Low | POM-014M |
| 014-TA-08 | Parameterize test data | P1 | Implemented and verified | Environment-backed datasets execute in synthetic acceptance | Retain | Low | POM-014M |
| 014-TA-09 | Configure expected results | P1 | Implemented and verified | Text count visibility and expected values tested | Retain | Low | POM-014M |
| 014-TA-10 | Author setup and teardown | P0 | Partially implemented | Generated fixture setup/cleanup exists; no per-test phase authoring | Extend or consolidate | Medium | POM-014E |
| 014-TA-11 | Identify unresolved references | P1 | Implemented and verified | Validators and generators reject broken dependencies | Retain | Low | POM-014M |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## Assertions

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-AS-01 | Add assertions during recording | P1 | Partially implemented | Last-target visibility only, through recorder controls | Extend or consolidate | Medium | POM-014I |
| 014-AS-02 | Add assertions after recording | P1 | Implemented and verified | Saved test checks rendered and executed | Retain | Low | POM-014M |
| 014-AS-03 | Select assertion targets | P1 | Implemented and verified | Saved page and element selection used in browser acceptance | Retain | Low | POM-014M |
| 014-AS-04 | Configure expected values | P1 | Implemented and verified | Exact count and environment/parameter checks execute | Retain | Low | POM-014M |
| 014-AS-05 | Validate element state and content | P1 | Implemented and verified | Visibility and text pass/fail checks | Retain | Low | POM-014M |
| 014-AS-06 | Validate navigation and page state | P1 | Implemented and verified | Reviewed SPA wait and page verdicts | Retain | Low | POM-014M |
| 014-AS-07 | Validate downloaded files | P1 | Implemented and verified | Reviewed terminal download checks through generated pytest | Retain | Low | POM-014M |
| 014-AS-08 | Validate PDF content | P1 | Implemented and verified | Existing generated PDF and local parser tests | Retain | Low | POM-014M |
| 014-AS-09 | Validate spreadsheet content | P1 | Implemented and verified | Existing generated XLSX and local parser tests | Retain | Low | POM-014M |
| 014-AS-10 | UI-to-document comparisons | P1 | Not implemented | No typed operand bridge between page and document data | Introduce | Medium | POM-014I |
| 014-AS-11 | Cross-document comparisons | P1 | Implemented but disconnected | Runtime and separate editor verified; project authoring uses JSON | Integrate | Medium | POM-014I |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## Generation and execution

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-GE-01 | Generate Python page objects | P1 | Implemented and verified | Existing browser locator and page export tests | Retain | Low | POM-014M |
| 014-GE-02 | Generate pytest tests | P1 | Implemented and verified | Standalone sync and async plus configured sync fixture | Retain | Low | POM-014M |
| 014-GE-03 | Reuse generated page objects across tests | P1 | Partially implemented | Authoring references resolve live; generated RecordedWorkflow modules are per case | Extend or consolidate | High | POM-014K |
| 014-GE-04 | Export complete project | P1 | Implemented and verified | Project JSON backup and executable ZIP | Retain | Low | POM-014M |
| 014-GE-05 | Export selected tests and dependencies | P1 | Implemented and verified | Selected suite and test packaging covered | Retain | Low | POM-014M |
| 014-GE-06 | Integrate with existing pytest frameworks | P1 | Partially implemented | Synchronous fixture contract verified; discovery and compatibility remain open | Extend or consolidate | High | POM-014K |
| 014-GE-07 | Validate generated artifacts | P1 | Implemented and verified | Real pytest execution and ZIP/path regression tests | Retain | Low | POM-014M |
| 014-GE-08 | Regenerate affected artifacts | P1 | Implemented and verified | Dependency selection and locator repair replay | Retain | Low | POM-014M |
| 014-GE-09 | Detect external changes to generated files | P1 | Implemented but disconnected | Static source review can check exact revisions; no project output baseline comparison | Integrate | High | POM-014K |
| 014-GE-10 | Prevent unintended overwrites | P1 | Implemented and verified | ZIP export has no destination writes; reviewed source proposal handled separately | Retain | Low | POM-014M |
| 014-GE-11 | Execute generated automation independently | P1 | Implemented and verified | Generated sync async and existing fixture tests run via pytest | Retain | Low | POM-014M |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

## UI and usability

| ID | Requirement | Priority | Status | Evidence outcome or gap | Action | Risk | Target |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 014-UX-01 | Visible active project context | P0 | Partially implemented | Project selector and heading exist inside its disclosure | Extend or consolidate | Medium | POM-014D |
| 014-UX-02 | Visible active test context | P0 | Partially implemented | Case selector exists inside project editor; no shared header | Extend or consolidate | Medium | POM-014D |
| 014-UX-03 | Display identified application page | P0 | Partially implemented | Scanned URL and recording path hints exist in separate controls | Extend or consolidate | Medium | POM-014D |
| 014-UX-04 | Global recording status | P0 | Partially implemented | Status duplicated in project and recorder views; no shell status | Extend or consolidate | Medium | POM-014D |
| 014-UX-05 | Preserve capture when switching views | P0 | Partially implemented | App-scoped recorder survives disclosure changes; no test workspace navigation contract | Extend or consolidate | Medium | POM-014D |
| 014-UX-06 | Display save status | P0 | Partially implemented | Operation-local messages; no shared pending dirty or recovery status | Extend or consolidate | Medium | POM-014D |
| 014-UX-07 | Distinguish new reused modified unresolved artifacts | P0 | Partially implemented | Proposal lists additions and errors; no unified per-step review state | Extend or consolidate | Medium | POM-014D |
| 014-UX-08 | Navigate from test step to page object | P0 | Not implemented | No direct navigation from a saved test step | Introduce | Medium | POM-014D |
| 014-UX-09 | Navigate from page object to dependent test | P0 | Partially implemented | Affected tests are listed and can be exported; no open-test navigation | Extend or consolidate | Medium | POM-014D |
| 014-UX-10 | Minimize navigation | P0 | Partially implemented | Core capture handoff crosses separate sections and JSON editors | Extend or consolidate | Medium | POM-014D |
| 014-UX-11 | Routine authoring inside side panel | P1 | Implemented and verified | Verified two-page setup through export without external source editing | Retain | Low | POM-014M |

Source, test and dependency fields for every row are in [requirements-traceability.json](requirements-traceability.json).

Evidence references resolve under src/sidepanel, src/core, src/content and tests/browser as detailed in the [inventory](capability-inventory.md). The [baseline](baseline-verification.md) records the actual run and its environment.

## POM-014B domain and architecture requirements

B requirements cover the domain foundation. Browser capture, restart persistence and new workspaces have separate application-level requirements above. The test names below are in `tests/test-draft.test.ts` unless marked browser. The browser integration is in `tests/browser/locators.browser.ts`. Unqualified domain symbols are in `src/core/test-draft.ts`.

| ID | Requirement | Status | Source | Verification | Remaining scope |
| --- | --- | --- | --- | --- | --- |
| B-001 | Project and test ownership | Implemented and verified | createTestDraft; ownership | owns either a proposed test | Recorder integration in F. |
| B-002 | New and existing test targets | Implemented and verified | DraftTarget; candidateFor | owns either a proposed test | None within B |
| B-003 | Explicit sequence operations | Implemented and verified | SequenceOperation; applyTestSequence | applies deterministic append | None within B |
| B-004 | Base revision capture | Implemented and verified | createTestDraft; prepareTestCommit | owns either a proposed test | Durable enforcement in C. |
| B-005 | Actions, assertions and unresolved interactions | Implemented and verified | readDraftSteps; TargetReview | rejects unconfirmed targets | None within B |
| B-006 | Stage discoveries | Implemented and verified | stageDiscoveries | commits test and staged library changes | Matching and approval UI in G/H. |
| B-007 | Stable shared artifact references | Implemented and verified | testSequence; resolveWorkflow | repairs a locator in place | None within B |
| B-008 | Validate ownership and reference scope | Implemented and verified | ownership; candidateFor | reports stale, deleted and conflicting artifacts | None within B |
| B-009 | Sequence edit, prepare and discard | Implemented and verified | applyTestSequence; prepareTestCommit; transitionTestDraft | applies deterministic append; isolates edits | None within B |
| B-010 | Revision and discovery conflicts | Implemented and verified | candidateFor; rebaseTestDraft | reports stale, deleted and conflicting artifacts | Stale is conservative and covers edited references. |
| B-011 | Retain workflow and suite behavior | Implemented and verified | project.ts resolveSuite | keeps legacy variants; existing project and browser suites | None within B |
| B-012 | Reuse lowering and generation | Implemented and verified | project.ts resolveSuite; generateProject | browser draft sync and async test | None within B |
| B-013 | Versioned serialization and compatibility | Implemented and verified | readTestDraft; serializeTestDraft | round trips unfinished and stale drafts | None within B |
| B-014 | Existing project fixtures | Implemented and verified | tests/test-drafts/legacy-library.json | keeps legacy variants | None within B |
| B-015 | Unfinished draft recovery | Implemented and verified | recoverTestDraft; rebaseTestDraft | round trips unfinished and stale drafts | Application checkpoint and restart integration in C/J. |
| B-016 | Structured diagnostics | Implemented and verified | DraftDiagnostic; DraftResult | rejects unconfirmed targets; reports stale, deleted and conflicting artifacts | None within B |
| B-017 | Isolation of unrelated artifacts | Implemented and verified | editTestDraft; candidateFor | isolates edits; uses an explicitly selected compatible dataset | None within B |
| B-018 | Combined candidate preparation | Implemented and verified | prepareTestCommit; stageDiscoveries | commits test and staged library changes | Catalog write and locking in C. |
| B-019 | Value-blind recording serialization | Implemented and verified | readObservation; readDraftSteps; serializeTestDraft | round trips unfinished and stale drafts | Configured titles and sanitized route paths are retained. |
| B-020 | Workflow-free test ownership | Implemented and verified | candidateFor; project.ts resolveSuite | browser draft sync and async test | None within B |
| ARCH-001 | Consume existing graph | Implemented and verified | graph-analysis/baseline-analysis.md | Original graph query | None within B |
| ARCH-002 | Reproducible architectural baseline | Implemented and verified | graph-analysis/baseline-analysis.md | HEAD code-only extraction | None within B |
| ARCH-003 | Identify affected relationships | Implemented and verified | graph-analysis/milestone-comparisons/pom-014b.md | Post-change query and import comparison | None within B |
| ARCH-004 | Identify reusable services | Implemented and verified | domain-model-assessment.md | Source inventory and project regressions | None within B |
| ARCH-005 | Avoid duplicate domain models | Implemented and verified | graph-analysis/milestone-comparisons/pom-014b.md | Shared readers and generators | None within B |
| ARCH-006 | Regenerate graph | Implemented and verified | graph-analysis/milestone-comparisons/pom-014b.md | Working-tree code-only extraction | None within B |
| ARCH-007 | Compare architecture | Implemented and verified | graph-analysis/milestone-comparisons/pom-014b.md | Before and after extraction | None within B |
| ARCH-008 | Investigate cycles | Implemented and verified | graph-analysis/milestone-comparisons/pom-014b.md | TypeScript import scan | Pre-existing locator cluster cycles retained. |
| ARCH-009 | Document coupling and boundaries | Implemented and verified | graph-analysis/milestone-comparisons/pom-014b.md | Import scan and source inventory | None within B |
| ARCH-010 | Update technical debt | Implemented and verified | technical-debt-register.md | Updated TD-01, TD-02, TD-09, TD-11 | None within B |
| ARCH-011 | Document architectural exceptions | Implemented and verified | test-sequence-contract.md | Indexed binding policy and legacy fixture | None within B |
| ARCH-012 | Report comparison | Implemented and verified | pom-014b-completion-report.md | Comparison and verification sections | None within B |



## POM-014C application and architecture requirements

The C-series requirements cover the application foundation. C-ARCH rows repeat the architecture obligations for this milestone. The [report](pom-014c-completion-report.md) records the test commands, file locations and limits. Broader authoring requirements retain their end-to-end statuses.

| ID | Requirement | Status | Evidence | Remaining scope |
| --- | --- | --- | --- | --- |
| C-001 | Project mutations shall use a canonical application boundary. | Implemented and verified | Panel adapter and revision-bound catalog commands | None within C |
| C-002 | Application commands shall consume existing domain contracts. | Implemented and verified | Draft review and preparation; existing reader and lowering | None within C |
| C-003 | Project lifecycle commands shall preserve existing catalog behavior. | Implemented and verified | Catalog lifecycle and existing UI project reload | None within C |
| C-004 | Test case commands shall preserve stable identities and variant semantics. | Implemented and verified | Stable IDs and shared dataset query | None within C |
| C-005 | Test-owned draft creation shall not require workflow creation. | Implemented and verified | Workflow-free draft commit | None within C |
| C-006 | Draft updates shall preserve isolation from committed project state. | Implemented and verified | Unpublished work and invalid draft isolation | None within C |
| C-007 | Draft validation shall use canonical domain validators. | Implemented and verified | Read-only validation, review and unresolved target rejection | None within C |
| C-008 | Project mutations shall use consistent concurrency controls. | Implemented and verified | Concurrent same- and different-project commands | Cooperative extension-origin Web Lock. |
| C-009 | Project revision checks shall occur within the protected commit boundary. | Implemented and verified | Protected reads with delayed panel commands | None within C |
| C-010 | Stale project revisions shall produce recoverable conflicts. | Implemented and verified | Stale contenders and explicit rebase | None within C |
| C-011 | Reviewed test and discovery changes shall be committed as one logical operation. | Implemented and verified | Single catalog, discoveries and receipt write | None within C |
| C-012 | Failed commits shall not expose partially committed project state. | Implemented and verified | Failure before publication preserves checkpoint and catalog | None within C |
| C-013 | Successful commits shall advance project revisions according to defined semantics. | Implemented and verified | Catalog lifecycle, no-op and draft-only versions | None within C |
| C-014 | Duplicate commit requests shall not duplicate committed artifacts. | Implemented and verified | Concurrent commit and duplicate receipt | None within C |
| C-015 | Draft persistence shall preserve recoverable authoring state. | Implemented and verified | Browser restart and checkpoint recovery | None within C |
| C-016 | Persisted drafts shall remain isolated from committed project artifacts. | Implemented and verified | Catalog unchanged during unfinished draft operations | None within C |
| C-017 | Unfinished drafts shall be recoverable after supported interruptions. | Implemented and verified | Persistent Chromium restart | Acknowledged checkpoints. Recorder routing in F. |
| C-018 | Recovery shall detect stale or invalid draft state. | Implemented and verified | Stale and unreadable draft diagnostics | None within C |
| C-019 | Interrupted commit recovery shall prevent duplicate project changes. | Implemented and verified | Lost response and duplicate receipt after service recreation | None within C |
| C-020 | Draft discard shall preserve committed project state. | Implemented and verified | Repeated discard and unchanged catalog revision | None within C |
| C-021 | Application commands shall return structured results and diagnostics. | Implemented and verified | Structured conflict, missing IDs, cancellation and storage failures | None within C |
| C-022 | Application state ownership shall be explicit. | Implemented and verified | State ownership design and catalog writer inspection | None within C |
| C-023 | Derived state shall not become an independently mutable source of truth. | Implemented and verified | Stable draft version, catalog revision and derived dependencies | None within C |
| C-024 | Application queries shall expose consistent project and draft state. | Implemented and verified | Workspace snapshot and test/page dependency queries | None within C |
| C-025 | Notifications shall follow successful authoritative persistence. | Implemented and verified | Notification invalidation follows write | None within C |
| C-026 | Missed or duplicate notifications shall not corrupt application state. | Implemented and verified | Missed and duplicate invalidations | Consumers reload snapshots after invalidation or restart. |
| C-027 | Project switching shall not retarget existing drafts or operations. | Implemented and verified | Explicit scope survives project switch | None within C |
| C-028 | Browser context interruption shall not invalidate documented durability guarantees. | Implemented and verified | Chromium context restart and lock-holder closure | Chrome restart verified. Media failures are outside the guarantee. |
| C-029 | Existing UI paths shall consume canonical application services where migrated. | Implemented and verified | Existing panel commands and browser workflows | Advanced and legacy recording candidates use replace-project parity bridge. |
| C-030 | Existing user-created project data shall remain supported. | Implemented and verified | Legacy catalog fixture and project import/reload | None within C |
| C-031 | Existing workflow and generation behavior shall remain functional. | Implemented and verified | Existing Chromium generation, sync and async draft pytest tests | None within C |
| C-032 | Sensitive data shall not be exposed through draft persistence or diagnostics. | Implemented and verified | Draft serializer sanitization and generic persistence diagnostics | None within C |
| C-033 | Application services shall provide the contracts required by POM-014D and POM-014E. | Implemented and verified | Documented command, query and subscription interfaces | D mounts the UI; F routes live capture. |
| C-034 | Direct external filesystem writes shall remain out of scope. | Implemented and verified | Production import and storage source inspection | None within C |
| C-035 | Unnecessary duplicate application services shall not be introduced. | Implemented and verified | Single catalog write adapter and dependency analysis | Legacy independent recorder and suite drafts remain. |
| C-ARCH-001 | Consume existing Graphifyy analysis before production changes. | Implemented and verified | Existing graph query | Graphify edges are approximate. |
| C-ARCH-002 | Establish a reproducible architectural baseline. | Implemented and verified | Comparable code-only baseline | Graphify edges are approximate. |
| C-ARCH-003 | Identify affected dependency relationships. | Implemented and verified | Post-graph and import scan | Graphify edges are approximate. |
| C-ARCH-004 | Identify existing services suitable for reuse. | Implemented and verified | Source inventory and shared validators | Graphify edges are approximate. |
| C-ARCH-005 | Avoid unnecessary duplicate domain and application representations. | Implemented and verified | Single catalog owner source evidence | Graphify edges are approximate. |
| C-ARCH-006 | Regenerate the project graph following implementation. | Implemented and verified | Post-change Graphify output | Graphify edges are approximate. |
| C-ARCH-007 | Compare pre-implementation and post-implementation architecture. | Implemented and verified | Before/after graph and import comparison | Graphify edges are approximate. |
| C-ARCH-008 | Investigate newly introduced dependency cycles. | Implemented and verified | Static import back-edge comparison | Graphify edges are approximate. |
| C-ARCH-009 | Document significant coupling and boundary changes. | Implemented and verified | Source and dependency comparison | Graphify edges are approximate. |
| C-ARCH-010 | Update technical debt using verified evidence. | Implemented and verified | Updated TD-03/04/12 | Graphify edges are approximate. |
| C-ARCH-011 | Document justified architectural exceptions. | Implemented and verified | Atomicity and compatibility documentation | Graphify edges are approximate. |
| C-ARCH-012 | Include architectural comparisons in the completion report. | Implemented and verified | Architectural comparison in completion report | Graphify edges are approximate. |


## POM-014D shell verification

D lists shell requirements, D-E2E lists acceptance paths, and D-ARCH records the architecture checks for this milestone. The [completion report](pom-014d-completion-report.md) identifies release and runtime boundaries.

| ID | Requirement | Status | Evidence | Remaining scope |
| --- | --- | --- | --- | --- |
| D-001 | The extension shall provide a canonical project-centric shell. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-002 | Tests shall be the default workspace for an active project. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-003 | The extension shall provide consistent project context across workspaces. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-004 | Users shall be able to navigate between Tests, Pages, and Project. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-005 | Workspace navigation shall preserve recording context. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-006 | The shell shall consume existing application commands and queries. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-007 | The shell shall subscribe to authoritative application invalidations. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-008 | The shell shall accurately represent project and persistence status. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-009 | Structured application errors shall be presented appropriately. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-010 | Loading, empty, unavailable, and error states shall be supported. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-011 | Obsolete asynchronous responses shall not overwrite current presentation state. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-012 | Project switching shall preserve explicit recording and draft ownership. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-013 | Recoverable drafts shall have discoverable entry points. | Implemented and verified | Chromium restart and draft inspection browser test | None within D |
| D-014 | Existing supported functionality shall remain accessible. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-015 | Directly affected shared presentation responsibilities shall be consolidated. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-016 | Primary controls and navigation shall support keyboard accessibility. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-017 | The shell shall support practical browser side panel dimensions. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-018 | Packaged extension workspace behavior shall be verified. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-019 | Presentation shall not introduce independent mutable project state. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-020 | The shell shall provide integration points for POM-014E and F. | Implemented and verified | Shell onboarding, navigation and sync browser test | Full editor, capture and retirement depend on E/F and later parity. |
| D-021 | Users shall be able to create and open projects through existing application capabilities. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-022 | Users shall be able to browse the authoritative test library. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-023 | Users shall be able to browse the authoritative shared page library. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-024 | Existing project-level management capabilities shall be discoverable. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-025 | Selected artifacts shall use stable identities. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-026 | Artifact selections shall reconcile with authoritative project changes. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-027 | Pending operation state shall be scoped to the relevant request. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-028 | Revision conflicts shall preserve relevant local edits. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-029 | Persistence failures shall not produce false success indicators. | Implemented and verified | Recorded project journey, popup and SPA browser tests with injected storage failure | None within D |
| D-030 | Existing recorder state shall be represented accurately. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-031 | Existing project-owned recordings shall not be misrepresented as test-owned recordings. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-032 | Recoverable draft inspection shall not implicitly mutate or commit the draft. | Implemented and verified | Chromium restart and draft inspection browser test | None within D |
| D-033 | Existing advanced capabilities shall remain accessible. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-034 | Transitional adapters shall have documented retirement criteria. | Implemented and verified | Existing packaged extension browser regressions | Full editor, capture and retirement depend on E/F and later parity. |
| D-035 | The shell shall not introduce direct project persistence access. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-036 | Workspace navigation shall not create project revisions. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-037 | Workspace navigation shall not implicitly commit or discard drafts. | Implemented and verified | Chromium restart and draft inspection browser test | None within D |
| D-038 | Application subscriptions shall be disposed appropriately. | Implemented and verified | Effect cleanup and browser closed/reopened contexts | None within D |
| D-039 | Existing generated automation capabilities shall remain functional. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-040 | The extension shall preserve existing user-created project data. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-ARCH-001 | Consume existing Graphify analysis before production changes. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-002 | Establish a reproducible architectural baseline. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-003 | Identify affected dependency relationships. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-004 | Identify existing components suitable for reuse. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-005 | Avoid unnecessary duplicate domain, application, and presentation representations. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-006 | Regenerate the project graph after implementation. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-007 | Compare pre-implementation and post-implementation architecture. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-008 | Investigate newly introduced dependency cycles. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-009 | Document significant coupling and boundary changes. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-010 | Update technical debt using verified evidence. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-011 | Document justified architectural exceptions. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-ARCH-012 | Include architectural comparisons in the completion report. | Implemented and verified | Before/after Graphify and static import comparison | None within D |
| D-E2E-001 | A new user opens the extension and can create a project. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-002 | Opening a project presents the Tests workspace by default. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-003 | A user can create or access a test through existing supported functionality. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-004 | A user can navigate to the shared Pages workspace without losing project context. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-005 | A user can access existing page inspection and editing capabilities. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-006 | A user can navigate to Project and access existing project management capabilities. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-007 | A user can return to Tests without creating a project revision. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-008 | A user can start an existing supported recording and navigate between workspaces without losing recording context. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-E2E-009 | A user can stop a recording and access its existing review workflow. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-E2E-010 | A user can switch projects without silently retargeting a recording or draft. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-E2E-011 | A project mutation in another extension context refreshes the active workspace. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-012 | A delayed response from a previous project does not replace the current workspace. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-013 | A revision conflict is presented without silently losing relevant local edits. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-014 | A failed persistence operation does not display a successful save state. | Implemented and verified | Recorded project journey, popup and SPA browser tests | None within D |
| D-E2E-015 | A recoverable draft is discoverable after reopening the extension. | Implemented and verified | Chromium restart and draft inspection browser test | None within D |
| D-E2E-016 | Inspecting a recoverable draft does not commit or discard it. | Implemented and verified | Chromium restart and draft inspection browser test | None within D |
| D-E2E-017 | Existing shared page identities and test references remain unchanged. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-018 | Existing Python and pytest generation remain accessible and functional. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-019 | Existing project import and export remain accessible and functional. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-020 | Existing advanced capabilities remain accessible through the new shell. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-021 | The shell is usable at representative narrow side panel widths. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-022 | Primary navigation and project selection are keyboard accessible. | Implemented and verified | Shell onboarding, navigation and sync browser test | None within D |
| D-E2E-023 | Existing project fixtures load without destructive conversion. | Implemented and verified | Existing packaged extension browser regressions | None within D |
| D-E2E-024 | The exact packaged extension candidate passes applicable browser regression verification. | Implemented and verified | Existing packaged extension browser regressions | None within D |


## POM-014E editor verification

E rows track the integrated editor requirements. E-E2E rows distinguish packaged browser assertions from related application-level coverage. E-ARCH rows track the architecture checks. See [verification](test-editor-verification.md) and the [completion report](pom-014e-completion-report.md).

| ID | Requirement | Status | Evidence | Remaining scope |
| --- | --- | --- | --- | --- |
| E-001 | Provide a canonical integrated test editor within the Tests workspace. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-002 | Support new and existing test authoring. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-003 | Support existing test metadata editing. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-004 | Present the canonical test sequence. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-005 | Support manual insertion of supported actions. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-006 | Support editing existing actions. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-007 | Support explicit step removal. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-008 | Support validated step reordering. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-009 | Support explicit sequence insertion points. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-010 | Support shared page and element references. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-011 | Support optional reusable workflow references. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-012 | Present existing assertions in the test context. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-013 | Preserve existing assertion capabilities. | Implemented and verified | Sequence/binding and application tests | Advanced and shared-artifact compatibility paths remain. |
| E-014 | Support existing parameters and test variants. | Implemented and verified | Integrated editor and existing packaged Chromium tests | Advanced and shared-artifact compatibility paths remain. |
| E-015 | Present shared artifact dependencies. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-016 | Consume canonical test-owned draft contracts. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-017 | Persist applicable unfinished editor drafts through existing checkpoints. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-018 | Support draft review and validation. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-019 | Support explicit commit and discard. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-020 | Support safe stale draft reconciliation. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-021 | Preserve local edits during application conflicts. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-022 | Prevent silent positional binding changes. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-023 | Support deliberate rebinding for justified and supported cases. | Implemented and verified | Sequence/binding and application tests | Ordinary positional checks only; document and implicit input moves remain guarded. |
| E-024 | Preserve existing project and test compatibility. | Implemented and verified | Sequence/binding and application tests | Advanced and shared-artifact compatibility paths remain. |
| E-025 | Preserve existing generation behavior. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-026 | Provide integration points for test-owned recording. | Implemented and verified | Editor contract and F handoff | Live test-owned capture remains F. |
| E-027 | Consolidate overlapping test authoring components. | Implemented and verified | Integrated editor and existing packaged Chromium tests | Advanced and shared-artifact compatibility paths remain. |
| E-028 | Preserve accessibility and responsive behavior. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-029 | Verify executable generated automation. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-030 | Verify the exact packaged extension candidate. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-031 | Create tests without requiring a separate reusable workflow. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-032 | Preserve stable test and sequence identities. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-033 | Preserve shared artifact ownership. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-034 | Prevent silent reassignment of missing targets. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-035 | Support direct actions and shared workflow references within one test. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-036 | Preserve unrelated tests, variants, and shared artifacts during editing. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-037 | Distinguish checkpoint persistence from committed project persistence. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-038 | Support persistence of incomplete but recoverable drafts. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-039 | Prevent obsolete asynchronous responses from replacing current editor state. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-040 | Preserve checkpoint version enforcement. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-041 | Preserve project revision enforcement. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-042 | Preserve existing interrupted commit recovery. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-043 | Prevent duplicate logical commits. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-044 | Preserve sensitive-data handling. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-045 | Provide discoverable dependency navigation. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-046 | Preserve draft context across supported workspace navigation. | Implemented and verified | Integrated editor and existing packaged Chromium tests | None within E |
| E-047 | Prevent implicit draft commit or discard. | Implemented and verified | Version, atomic commit and editor application tests | None within E |
| E-048 | Preserve existing advanced authoring capabilities until parity. | Implemented and verified | Integrated editor and existing packaged Chromium tests | Advanced and shared-artifact compatibility paths remain. |
| E-049 | Avoid competing test models, draft stores, and generation pipelines. | Implemented and verified | Sequence/binding and application tests | None within E |
| E-050 | Document exact integration contracts for POM-014F. | Implemented and verified | Editor contract and F handoff | Live test-owned capture remains F. |
| E-ARCH-001 | Consume existing Graphify analysis before production changes. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-002 | Establish a reproducible architectural baseline. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-003 | Identify affected dependency relationships. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-004 | Identify existing reusable components and services. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-005 | Avoid unnecessary duplicate representations. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-006 | Regenerate the architectural graph after implementation. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-007 | Compare pre-implementation and post-implementation architecture. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-008 | Investigate newly introduced dependency cycles. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-009 | Document coupling and boundary changes. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-010 | Update the technical debt register. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-011 | Document justified architectural exceptions. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-ARCH-012 | Include architectural comparisons in the completion report. | Implemented and verified | Graphify and static source/import comparison | None within E |
| E-E2E-001 | A user creates a new test directly from the Tests workspace. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-002 | Creating the test does not require creating a reusable workflow. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-003 | A user opens and edits an existing test. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-004 | A user edits test metadata. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-005 | A user adds an action referencing an existing shared element. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-006 | A user inserts an action before an existing step. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-007 | A user inserts an action after an existing step. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-008 | A user edits a supported action without losing its logical identity. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-009 | A user removes an unreferenced step. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-010 | A user reorders supported steps. | Implemented and verified | Integrated editor reorder and undo | None within E |
| E-E2E-011 | A sequence edit that would silently change a binding is rejected. | Implemented and verified | Legacy positional-check Chromium journey and application tests | None within E |
| E-E2E-012 | A supported affected binding can be explicitly reassigned. | Implemented and verified | Legacy positional-check Chromium journey and application tests | None within E |
| E-E2E-013 | Cancelling a binding resolution preserves the original sequence. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-014 | A test combines direct actions and a shared workflow reference. | Implemented and verified | Legacy positional-check Chromium journey and application tests | None within E |
| E-E2E-015 | Editing a test does not modify an unrelated shared workflow. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-016 | A user references an existing parameter from a supported action. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-017 | Existing test variants remain valid or produce actionable diagnostics. | Implemented and verified | Legacy positional-check Chromium journey and application tests | None within E |
| E-E2E-018 | Existing shared datasets remain accessible. | Implemented and verified | Legacy positional-check Chromium journey and application tests | None within E |
| E-E2E-019 | Existing assertions remain accessible in the test context. | Implemented and verified | Legacy positional-check Chromium journey and application tests | None within E |
| E-E2E-020 | Existing PDF, XLSX, and cross-document assertions remain supported. | Implemented and verified | Existing exact-archive Chromium regression | None within E |
| E-E2E-021 | A user navigates to a shared page dependency and returns to the draft. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-022 | A missing shared target produces a diagnostic rather than silent reassignment. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-023 | An incomplete draft can be checkpointed without committing a test. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-024 | A checkpointed draft survives a supported extension restart. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-025 | A recovered draft retains sequence and target identities. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-026 | A stale draft requires explicit reconciliation. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-027 | A checkpoint version conflict preserves relevant local edits. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-028 | A user validates and reviews a draft before committing. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-029 | A successful commit updates the authoritative test and catalog revision. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-030 | A failed commit preserves recoverable draft state. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-031 | Repeated commit submission does not duplicate sequence changes. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-032 | Discarding a draft leaves the committed test unchanged. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-033 | Project switching does not retarget an existing draft. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-034 | A delayed response from another test does not overwrite the current editor. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-035 | Workspace navigation does not implicitly commit or discard a draft. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-036 | A legacy project can be opened without destructive conversion. | Implemented and verified | Existing exact-archive Chromium regression | None within E |
| E-E2E-037 | Generated synchronous pytest executes successfully. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-038 | Generated asynchronous pytest executes successfully. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-039 | Existing suite generation and ZIP export remain functional. | Implemented and verified | Existing exact-archive Chromium regression | None within E |
| E-E2E-040 | The integrated editor remains usable at representative narrow panel widths. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-041 | Primary sequence editing operations are keyboard accessible. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-042 | Sensitive values are absent from applicable persisted checkpoints. | Implemented and verified | Integrated editor Chromium journey | None within E |
| E-E2E-043 | Existing recorder context remains available across editor navigation. | Implemented but not verified | Focused application/domain tests and existing workspace coverage | Covered at the application, source or existing workspace boundary; no dedicated integrated browser assertion. |
| E-E2E-044 | Existing project-owned recording and review remain functional. | Implemented and verified | Existing exact-archive Chromium regression | None within E |
| E-E2E-045 | The exact packaged extension passes applicable browser regression verification. | Implemented and verified | Existing exact-archive Chromium regression | None within E |

## POM-014F traceability

See [recording verification](recording-verification.md), [workflow-free acceptance](workflow-free-project-acceptance.md) and the [architecture comparison](graph-analysis/milestone-comparisons/pom-014f.md). Application evidence is identified separately from the dedicated browser acceptance rows.

| ID | Requirement | Status | Evidence | Coverage note |
| --- | --- | --- | --- | --- |
| F-001 | Complete the recorder reliability investigation before substantial lifecycle changes. | Implemented and verified | F-000 investigation | Historical failure remains unattributed. A separate F poll observed the correct terminal state just past its deadline. |
| F-002 | Reuse the existing browser recording transport. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-003 | Establish explicit test-owned capture sessions. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-004 | Support recording into newly created tests. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-005 | Support recording into existing tests. | Implemented and verified | Workflow-free Chromium acceptance | Recorded after an existing action and preserved identity, existing entries and assertion. |
| F-006 | Require explicit project, test, and draft ownership. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-007 | Preserve capture ownership across workspace navigation. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-008 | Prevent project switching from retargeting capture. | Implemented and verified | Chromium pause and restart recovery | Owner preserved across project switching. |
| F-009 | Prevent test switching from retargeting capture. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-010 | Provide primary recording controls within the integrated test editor. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-011 | Preserve persistent recording context across workspaces. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-012 | Support explicit recording insertion points. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-013 | Use stable insertion anchors. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-014 | Detect invalidated insertion anchors. | Implemented and verified | Application capture and canonical draft tests | Invalid anchors and action placement after terminal assertions are rejected. Anchor relocation is deferred. |
| F-015 | Map supported captured interactions into canonical test sequence steps. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-016 | Preserve meaningful capture event ordering. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-017 | Prevent duplicate actions caused by duplicate message delivery. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-018 | Reject or safely ignore obsolete session events. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-019 | Preserve intentional repeated interactions. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-020 | Support existing multi-page recording behavior. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-021 | Preserve page and element target evidence. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-022 | Support safe references to existing shared targets. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-023 | Support explicit target assignment. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-024 | Support reviewed staged page discoveries. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-025 | Support reviewed staged element discoveries. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-026 | Preserve unresolved targets for review. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-027 | Prevent unsafe automatic target reassignment. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-028 | Persist applicable capture checkpoints through the existing application boundary. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-029 | Distinguish acknowledged and uncheckpointed capture work. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-030 | Preserve checkpoint version enforcement. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-031 | Preserve catalog revision enforcement. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-032 | Handle capture checkpoint persistence failures safely. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-033 | Recover acknowledged capture checkpoints after supported interruptions. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-034 | Prevent duplicate capture application during recovery. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-035 | Preserve capture ownership during recovery. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-036 | Support explicit stale capture reconciliation. | Implemented and verified | Application capture and canonical draft tests | Explicit compatible rebase preserves the capture and after anchor. Three-way reconciliation is deferred. |
| F-037 | Present stopped recordings within the test authoring context. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-038 | Support review of captured actions. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-039 | Support removal of unwanted captured actions. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-040 | Support existing applicable target review capabilities. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-041 | Apply reviewed capture through canonical sequence operations. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-042 | Preserve existing draft edits when discarding a capture. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-043 | Prevent implicit test commit when recording stops. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-044 | Preserve explicit positional assertion rebinding. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-045 | Preserve implicit input binding protections. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-046 | Preserve download and document binding protections. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-047 | Preserve existing test parameters and variants. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-048 | Preserve existing shared workflow references. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-049 | Commit reviewed tests and applicable discoveries through the existing atomic boundary. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-050 | Preserve duplicate commit protection. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-051 | Preserve interrupted commit recovery. | Implemented and verified | Application capture and canonical draft tests | None within this evidence scope |
| F-052 | Preserve sensitive-data protections. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-053 | Generate executable automation from recorded tests. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-054 | Verify synchronous pytest execution. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-055 | Verify asynchronous pytest execution. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-056 | Preserve existing project backup and import capabilities. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-057 | Preserve existing executable automation export. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-058 | Preserve existing workflow-backed tests. | Implemented and verified | Retained recorder and project regressions | None within this evidence scope |
| F-059 | Consolidate overlapping recording responsibilities. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| F-060 | Prevent introduction of a competing test editor. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| F-061 | Prevent introduction of a competing durable draft store. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| F-062 | Prevent introduction of a competing recording controller without architectural justification. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| F-063 | Preserve accessibility and responsive behavior. | Implemented and verified | Workflow-free Chromium acceptance | Widths of 280, 340 and 480 px and keyboard start, stop and apply verified. |
| F-064 | Verify the exact packaged extension candidate. | Implemented and verified | Exact-candidate verification | None within this evidence scope |
| F-065 | Document exact POM-014G integration contracts. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| WF-001 | Workflows shall be secondary, optional reusable artifacts. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-002 | Test creation shall not require workflow creation. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-003 | Test recording shall not require workflow creation. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-004 | Recorded actions shall enter the test-owned authoring lifecycle directly. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-005 | Tests shall support direct shared page and element references. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-006 | Executable tests shall be generatable without workflows. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-007 | Projects containing no workflows shall support export and reopening. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-008 | Existing workflows shall remain reusable within test sequences. | Implemented and verified | Retained recorder and project regressions | None within this evidence scope |
| WF-009 | Workflow management shall not dominate the primary test authoring interface. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-010 | Workflow creation shall be an explicit user decision. | Implemented and verified | Retained recorder and project regressions | None within this evidence scope |
| WF-011 | Test recording shall not automatically create intermediate workflows. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| WF-012 | Existing workflow-backed tests shall remain supported. | Implemented and verified | Retained recorder and project regressions | None within this evidence scope |
| WF-013 | Future milestones should support extracting reusable workflows from test sequences. | Deferred | ADR-014-014 | Future workflow extraction |
| WF-014 | Future workflow extraction shall preserve test semantics and dependencies. | Deferred | ADR-014-014 | Future workflow extraction |
| WF-015 | Workflow-free projects shall receive complete end-to-end acceptance coverage. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| ARCH-001 | Consume existing Graphify analysis before production changes. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-002 | Establish a reproducible architectural baseline. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-003 | Identify affected dependency relationships. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-004 | Identify existing reusable components and services. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-005 | Avoid unnecessary duplicate representations. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-006 | Regenerate architectural graphs after implementation. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-007 | Compare pre-implementation and post-implementation architecture. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-008 | Investigate newly introduced dependency cycles. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-009 | Document coupling and boundary changes. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-010 | Update the technical debt register. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-011 | Document justified architectural exceptions. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| ARCH-012 | Include architectural comparisons in the completion report. | Implemented and verified | Graphify and static import comparison | None within this evidence scope |
| F-E2E-001 | Create a project containing no workflows. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-002 | Create a new test without a workflow. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-003 | Start recording directly from the new test editor. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-004 | Verify capture ownership identifies the correct project, test, and draft. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-005 | Record actual browser interactions. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-006 | Record supported interactions across multiple pages. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-007 | Stop recording manually. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-008 | Reach the recording limit and observe the correct terminal status. | Implemented and verified | Test-owned capture limit | Verified 250 acknowledged actions and cleanup. The retained recorder limit assertion also runs. |
| F-E2E-009 | Review captured actions within the test authoring context. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-010 | Resolve a captured action to an existing shared element. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-011 | Review and stage a new page discovery. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-012 | Review and stage a new element discovery. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-013 | Preserve an ambiguous target for explicit resolution. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-014 | Remove an unwanted captured action. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-015 | Apply captured actions directly to the test draft. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-016 | Verify that no workflow was created. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-017 | Open an existing test and append recorded actions. | Implemented and verified | Workflow-free Chromium acceptance | Recorded after an existing action and preserved identity, existing entries and assertion. |
| F-E2E-018 | Record actions before a selected step. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-019 | Record actions after a selected step. | Implemented and verified | Workflow-free Chromium acceptance | Recorded after an existing action and preserved identity, existing entries and assertion. |
| F-E2E-020 | Detect an invalidated insertion anchor. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-021 | Preserve unrelated sequence steps. | Implemented and verified | Workflow-free Chromium acceptance | Recorded after an existing action and preserved identity, existing entries and assertion. |
| F-E2E-022 | Preserve intentional repeated interactions. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-023 | Prevent duplicate message delivery from duplicating actions. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-024 | Reject obsolete capture session messages. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-025 | Navigate to Pages while recording. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-E2E-026 | Navigate to Project while recording. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-E2E-027 | Return directly to the owning test. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-E2E-028 | Switch tests without retargeting the active capture. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-029 | Switch projects without retargeting the active capture. | Implemented and verified | Chromium pause and restart recovery | Owner preserved across project switching. |
| F-E2E-030 | Persist an acknowledged capture checkpoint. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-031 | Recover acknowledged capture work after side panel closure. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-032 | Recover acknowledged capture work after supported Chromium restart. | Implemented and verified | Chromium pause and restart recovery | None within this evidence scope |
| F-E2E-033 | Preserve capture action identities during recovery. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-034 | Prevent duplicate action application after repeated recovery. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-035 | Detect a stale project revision. | Implemented but not verified | Implementation and retained boundary checks | Dedicated test-owned scenario pending |
| F-E2E-036 | Detect a checkpoint version conflict. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-037 | Preserve captured work after a checkpoint failure. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-038 | Discard a capture while preserving existing draft edits. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-039 | Stop an empty recording without creating artifacts. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-040 | Reject unsafe positional check changes. | Implemented but not verified | Retained recorder and project regressions | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-041 | Resolve a supported positional check explicitly. | Implemented but not verified | Retained recorder and project regressions | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-042 | Preserve implicit input binding protections. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-043 | Preserve download and document binding protections. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-044 | Preserve existing parameters and variants. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-045 | Preserve existing shared workflow definitions. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-046 | Add an assertion to the recorded test. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-047 | Review and commit the recorded test. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-048 | Commit applicable reviewed discoveries with the test. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-049 | Retry a commit without duplicating actions or discoveries. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-050 | Preserve recoverable work after a failed commit. | Implemented but not verified | Application capture and canonical draft tests | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-051 | Create a second recorded test in the same project. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-052 | Explicitly reuse existing shared page and element references. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-053 | Verify the project still contains no workflows. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-054 | Export the editable project. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-055 | Import and reopen the exported project. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-056 | Verify both recorded tests and their dependencies remain intact. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-057 | Generate executable synchronous pytest automation. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-058 | Execute the generated synchronous pytest successfully. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-059 | Generate executable asynchronous pytest automation. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-060 | Execute the generated asynchronous pytest successfully. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-061 | Verify existing workflow-backed test compatibility. | Implemented and verified | Retained recorder and project regressions | None within this evidence scope |
| F-E2E-062 | Verify secondary workflow management remains accessible. | Implemented and verified | Retained recorder and project regressions | None within this evidence scope |
| F-E2E-063 | Verify recording controls at representative narrow panel widths. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-064 | Verify primary recording and review controls are keyboard accessible. | Implemented and verified | Workflow-free Chromium acceptance | Keyboard start, stop and apply verified. |
| F-E2E-065 | Verify sensitive values are absent from applicable persisted capture data. | Implemented and verified | Workflow-free Chromium acceptance | None within this evidence scope |
| F-E2E-066 | Verify repeated recording sessions do not accumulate duplicate listeners. | Implemented but not verified | Retained recorder and project regressions | Evidence at a retained or application boundary. Dedicated test-owned browser assertion pending. |
| F-E2E-067 | Verify the exact packaged extension passes applicable regression tests. | Implemented and verified | Exact-candidate verification | None within this evidence scope |

## POM-014F.1

C11 and TD-10 are retired. ARCH-001 through ARCH-012 continue in the [F.1 architecture comparison](graph-analysis/milestone-comparisons/pom-014f-1.md). [Verification](execution-history-removal-verification.md)

| ID | Requirement | Status | Evidence | Coverage note |
| --- | --- | --- | --- | --- |
| SCOPE-001 | The extension shall focus on test automation authoring and maintenance. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-002 | Historical test execution management shall be outside product scope. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-003 | Historical execution reporting shall be outside product scope. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-004 | Historical execution artifact retention shall be outside product scope. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-005 | Authoring shall not depend on historical execution results. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-006 | Project persistence shall not require historical execution records. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-007 | Project export shall not require historical execution records. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-008 | Generated automation shall remain independently executable. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-009 | Generated automation shall remain compatible with external reporting. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-010 | Authoring-time validation shall remain supported. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-011 | Reusable workflows shall remain secondary capabilities. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| SCOPE-012 | Existing user-authored automation shall remain supported. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| HIST-001 | Inventory existing historical reporting capabilities. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-002 | Identify historical reporting dependencies. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-003 | Remove historical reporting UI. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-004 | Remove historical test run history UI. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-005 | Remove historical result import controls. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-006 | Remove historical result aggregation functionality. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-007 | Remove historical reporting-specific application commands. | Not applicable | Static project application, browser transport, companion and manifest audit | Baseline has no equivalent shared command, query, message, endpoint or dedicated dependency. Panel-local history operations were removed. |
| HIST-008 | Remove historical reporting-specific application queries. | Not applicable | Static project application, browser transport, companion and manifest audit | Baseline has no equivalent shared command, query, message, endpoint or dedicated dependency. Panel-local history operations were removed. |
| HIST-009 | Remove historical reporting-specific message contracts. | Not applicable | Static project application, browser transport, companion and manifest audit | Baseline has no equivalent shared command, query, message, endpoint or dedicated dependency. Panel-local history operations were removed. |
| HIST-010 | Remove obsolete historical reporting-specific data models. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-011 | Remove obsolete historical reporting-specific persistence. | Implemented and verified | Component inventory, package audit and architecture comparison | Production storage access removed. Legacy IndexedDB left untouched. |
| HIST-012 | Remove obsolete historical reporting-specific companion functionality. | Not applicable | Static project application, browser transport, companion and manifest audit | Baseline has no equivalent shared command, query, message, endpoint or dedicated dependency. Panel-local history operations were removed. |
| HIST-013 | Remove unused reporting-specific dependencies. | Not applicable | Static project application, browser transport, companion and manifest audit | Baseline has no equivalent shared command, query, message, endpoint or dedicated dependency. Panel-local history operations were removed. |
| HIST-014 | Remove obsolete reporting-specific documentation. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-015 | Exclude historical reporting data from newly exported projects. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-016 | Safely handle supported legacy projects containing historical metadata. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-017 | Preserve user-authored test definitions during migration. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-018 | Preserve shared page objects during migration. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-019 | Preserve shared elements during migration. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-020 | Preserve reusable workflows during migration. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-021 | Preserve assertions, parameters, variants, and datasets. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-022 | Preserve draft checkpoints and recovery metadata. | Implemented and verified | Retained packaged recovery and workflow scenarios plus application checks | None within this evidence scope |
| HIST-023 | Preserve commit receipts and concurrency metadata. | Implemented and verified | Retained packaged recovery and workflow scenarios plus application checks | None within this evidence scope |
| HIST-024 | Preserve existing external reporting compatibility. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| HIST-025 | Prevent unnecessary destruction of historical user data. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| HIST-026 | Preserve POM-014F recording functionality. | Implemented and verified | Retained packaged recovery and workflow scenarios plus application checks | None within this evidence scope |
| HIST-027 | Preserve POM-014G integration contracts. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-028 | Verify removal using source and dependency analysis. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| HIST-029 | Verify the exact packaged extension candidate. | Implemented and verified | Exact packaged extension regression suite | None within this evidence scope |
| HIST-030 | Update remaining milestones to exclude historical reporting. | Implemented and verified | Component inventory, package audit and architecture comparison | None within this evidence scope |
| F1-E2E-001 | Create a new project without historical execution records. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-002 | Create a test directly within the project. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-003 | Record actual browser interactions. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-004 | Review captured actions and shared targets. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-005 | Add an assertion. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-006 | Save a draft checkpoint. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-007 | Commit the recorded test. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-008 | Create a second test. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-009 | Reuse existing shared page objects and elements. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-010 | Commit the second test. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-011 | Export the editable project. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-012 | Verify exported project data excludes historical execution records. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-013 | Import and reopen the exported project. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-014 | Verify both tests and shared dependencies remain intact. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-015 | Generate synchronous pytest automation. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-016 | Execute synchronous pytest externally. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-017 | Generate asynchronous pytest automation. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-018 | Execute asynchronous pytest externally. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-019 | Verify standard external reporting remains functional. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-020 | Verify the extension does not require imported execution results. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-021 | Verify historical reporting controls are absent. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| F1-E2E-022 | Verify secondary workflow management remains available. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-023 | Verify authoring-time validation remains available. | Implemented and verified | Packaged two-test recording, backup, import and external pytest | None within this evidence scope |
| F1-E2E-024 | Import a supported legacy project containing historical execution metadata, where applicable. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| F1-E2E-025 | Verify legacy authored automation remains intact. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| F1-E2E-026 | Verify new exports exclude obsolete historical metadata. | Implemented and verified | Packaged legacy metadata and history isolation check | None within this evidence scope |
| F1-E2E-027 | Recover an acknowledged capture checkpoint after supported interruption. | Implemented and verified | Retained packaged recovery and workflow scenarios plus application checks | None within this evidence scope |
| F1-E2E-028 | Verify existing workflow-backed tests remain supported. | Implemented and verified | Retained packaged recovery and workflow scenarios plus application checks | None within this evidence scope |
| F1-E2E-029 | Verify the exact packaged extension passes applicable regressions. | Implemented and verified | Exact packaged extension regression suite | None within this evidence scope |

## POM-014G discovery verification

The [verification report](automatic-discovery-verification.md) distinguishes browser, domain and application evidence. ARCH-001 through ARCH-012 continue in the [G comparison](graph-analysis/milestone-comparisons/pom-014g.md).

| ID | Requirement | Status | Evidence | Coverage note |
| --- | --- | --- | --- | --- |
| G-001 | Reuse the existing capture transport. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-002 | Preserve capture ownership and event identities. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-003 | Collect bounded page and element evidence. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-004 | Normalize evidence deterministically. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-005 | Resolve page identity using compatible evidence. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-006 | Preserve existing exact page associations. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-007 | Support approved dynamic URL associations. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-008 | Detect overlapping route associations. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-009 | Distinguish supported same-URL application states. | Implemented and verified | Resolver, evidence and project application tests | Explicit document markers are supported. Implicit state classification is outside this evidence. |
| G-010 | Preserve origin and frame boundaries. | Implemented and verified | Source inspection and retained authoring checks | Scoped capture remains supported for manual assignment. Automatic matching uses top-level evidence. |
| G-011 | Resolve existing logical element identities. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-012 | Distinguish element identity from locator identity. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-013 | Reuse existing locator generation. | Implemented and verified | Source inspection and retained authoring checks | Verified within the stated evidence boundary |
| G-014 | Evaluate locator uniqueness and compatibility. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-015 | Automatically reuse confidently identified pages. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-016 | Automatically reuse confidently identified elements. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-017 | Automatically propose new page objects. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-018 | Automatically propose new elements. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-019 | Extend existing pages with new elements. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-020 | Reuse staged pages within the same capture. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-021 | Reuse staged elements within the same capture. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-022 | Prevent duplicate page creation. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-023 | Prevent duplicate element creation. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-024 | Detect conflicting identity evidence. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-025 | Preserve ambiguous targets for explicit review. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-026 | Support validated manual resolution overrides. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-027 | Provide deterministic resolution outcomes. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-028 | Provide explainable resolution evidence. | Partial | Source inspection and retained authoring checks | The panel shows reasons by classification. Detailed evidence rankings are not exposed. |
| G-029 | Preserve existing stable artifact identifiers. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-030 | Generate readable page name proposals. | Implemented and verified | Source inspection and retained authoring checks | Verified within the stated evidence boundary |
| G-031 | Generate readable element name proposals. | Implemented and verified | Source inspection and retained authoring checks | Verified within the stated evidence boundary |
| G-032 | Handle generated naming collisions. | Partial | Source inspection and retained authoring checks | Element names gain suffixes and Python generation retains its collision handling. Page display names may coincide. |
| G-033 | Detect changed locator evidence. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-034 | Prevent silent shared locator modification. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-035 | Preserve existing dependent tests and workflows. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-036 | Integrate discovery into existing CaptureReview. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-037 | Prioritize exception-driven review. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-038 | Stage discoveries within the canonical draft. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-039 | Persist acknowledged discovery state through existing checkpoints. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-040 | Recover acknowledged discovery state. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-041 | Preserve explicit resolution choices during recovery. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-042 | Prevent duplicate application during retries. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-043 | Detect conflicting concurrent discoveries. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-044 | Preserve stale drafts for explicit reconciliation. | Implemented and verified | Resolver, evidence and project application tests | Verified within the stated evidence boundary |
| G-045 | Commit reviewed discoveries through the existing application boundary. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-046 | Prevent orphaned artifacts after discard or failed commit. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-047 | Preserve existing sequence and insertion behavior. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-048 | Preserve existing assertion and parameter bindings. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-049 | Preserve existing Python and pytest generation. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-050 | Preserve workflow-free authoring. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-051 | Preserve optional reusable workflows. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-052 | Exclude historical execution dependencies. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-053 | Prevent unnecessary sensitive evidence collection. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-054 | Preserve browser authorization boundaries. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-055 | Bound evidence storage and processing overhead. | Partial | Source inspection and retained authoring checks | Measured resolver p95 at the 250-action limit. Browser rendering and memory remain unmeasured. |
| G-056 | Verify cross-test page and element reuse. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-057 | Verify dynamic route scenarios. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-058 | Verify changed DOM and ambiguous target scenarios. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-059 | Preserve architectural boundaries. | Implemented and verified | Source inspection and retained authoring checks | Verified within the stated evidence boundary |
| G-060 | Verify the exact packaged extension candidate. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Verified within the stated evidence boundary |
| G-E2E-001 | Create a test without preexisting page objects. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-002 | Automatically propose the first logical page. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-003 | Automatically propose the first element. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-004 | Reuse a staged element across repeated interactions. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-005 | Discover multiple logical pages within one capture. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-006 | Reuse committed pages in a subsequent test. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-007 | Reuse committed elements in a subsequent test. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-008 | Extend an existing page with a new element. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-009 | Match an approved dynamic route association. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-010 | Reject unsafe dynamic route generalization. | Implemented but not verified | Resolver, evidence and project application tests | No dedicated G browser assertion |
| G-E2E-011 | Detect overlapping route associations. | Implemented but not verified | Resolver, evidence and project application tests | No dedicated G browser assertion |
| G-E2E-012 | Distinguish supported logical states sharing a URL. | Implemented but not verified | Resolver, evidence and project application tests | Same-URL markers are covered directly at the resolver boundary. |
| G-E2E-013 | Avoid creating pages for ordinary transient DOM changes. | Implemented but not verified | Resolver, evidence and project application tests | No dedicated G browser assertion |
| G-E2E-014 | Detect ambiguous repeated elements. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-015 | Resolve ambiguity through explicit assignment. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-016 | Create a distinct element through explicit review. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-017 | Detect changed locator evidence. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Changed test ID with the original CSS path is ambiguous and cannot apply silently. |
| G-E2E-018 | Preserve existing shared locators without approval. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-019 | Explicitly approve a supported locator repair. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-020 | Preserve dependent tests after shared page extension. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-021 | Insert recorded interactions into an existing test. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-022 | Preserve stable sequence identities. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-023 | Preserve existing assertion bindings. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-024 | Preserve existing parameter bindings. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-025 | Recover acknowledged staged discoveries after restart. | Implemented but not verified | Resolver, evidence and project application tests | Accepted proposals survive panel reload. Chromium restart was tested for acknowledged raw capture. |
| G-E2E-026 | Recover explicit review choices after restart. | Implemented but not verified | Resolver, evidence and project application tests | Accepted choices survive panel reload. No dedicated full Chromium restart for accepted choices. |
| G-E2E-027 | Detect conflicting catalog revisions. | Implemented but not verified | Resolver, evidence and project application tests | No dedicated G browser assertion |
| G-E2E-028 | Prevent duplicate application after retry. | Implemented but not verified | Resolver, evidence and project application tests | No dedicated G browser assertion |
| G-E2E-029 | Discard a capture without orphaned artifacts. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-030 | Fail a commit without partially persisted discoveries. | Implemented but not verified | Resolver, evidence and project application tests | No dedicated G browser assertion |
| G-E2E-031 | Export and import a project containing shared discoveries. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-032 | Execute generated synchronous pytest. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-033 | Execute generated asynchronous pytest. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-034 | Verify workflow-free project authoring. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-035 | Verify existing workflow-backed projects remain supported. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-036 | Verify sensitive target evidence is excluded. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-037 | Verify capture ownership across project switching. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-038 | Verify supported recording-limit behavior. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-039 | Verify responsive and keyboard-accessible discovery review. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |
| G-E2E-040 | Verify the exact packaged extension candidate. | Implemented and verified | Packaged discovery and retained Chromium scenarios | Dedicated browser evidence |

## POM-014H workspace acceptance

H.1 through H.10 are covered by the workspace architecture, lifecycle and the acceptance matrix. ARCH-001 through ARCH-012 continue in the [H comparison](graph-analysis/milestone-comparisons/pom-014h.md).

| ID | Scenario | Status | Evidence | Coverage note |
| --- | --- | --- | --- | --- |
| H-AT-001 | Open page object workspace | Implemented and verified | Focused exact-package Pages journey | Committed pages are displayed for the active project. |
| H-AT-002 | Create page manually | Implemented and verified | Focused exact-package Pages journey | Valid page is committed and available to test authoring. |
| H-AT-003 | Edit page | Implemented and verified | Focused exact-package Pages journey | Metadata changes persist without changing page identity. |
| H-AT-004 | Create element manually | Implemented and verified | Focused exact-package Pages journey | Element is associated with the correct page. |
| H-AT-005 | Edit element | Implemented and verified | Focused exact-package Pages journey | Changes persist without breaking existing references. |
| H-AT-006 | Rename referenced page | Implemented and verified | Retained packaged editor and project regression | Referencing tests remain valid. |
| H-AT-007 | Rename referenced element | Implemented and verified | Focused exact-package Pages journey | Referencing tests remain valid. |
| H-AT-008 | Update shared locator | Implemented and verified | Focused exact-package Pages journey | Referencing tests use the updated locator. |
| H-AT-009 | Validate unique locator | Implemented and verified | Focused exact-package Pages journey | Exactly one matching element is reported. |
| H-AT-010 | Validate ambiguous locator | Implemented and verified | Focused exact-package Pages journey | Multiple matches are reported accurately. |
| H-AT-011 | Validate missing locator | Implemented and verified | Focused exact-package Pages journey | Zero matches are reported accurately. |
| H-AT-012 | Discover new page | Implemented and verified | Retained packaged editor and project regression | Page is proposed and committed only after approval. |
| H-AT-013 | Discover existing page | Implemented and verified | Focused exact-package Pages journey | Compatible existing page is reused. |
| H-AT-014 | Discover existing element | Implemented and verified | Focused exact-package Pages journey | Compatible existing element is reused. |
| H-AT-015 | Extend existing page | Implemented and verified | Focused exact-package Pages journey | Approved new elements are added without duplicating the page. |
| H-AT-016 | Resolve ambiguous discovery | Implemented but not verified | Scan conflict review and shared discovery regression | The workspace blocks conflicting additions and supports exclusion or explicit locator repair. A dedicated workspace ambiguity browser case remains open. |
| H-AT-017 | Cancel discovery | Implemented and verified | Focused exact-package Pages journey | Committed catalog remains unchanged. |
| H-AT-018 | Inspect artifact usage | Implemented and verified | Focused exact-package Pages journey | Referencing tests and relevant steps are identified. |
| H-AT-019 | Delete unreferenced element | Implemented and verified | Focused exact-package Pages journey | Element is removed safely. |
| H-AT-020 | Delete referenced element | Implemented and verified | Focused exact-package Pages journey | Invalid deletion is prevented. |
| H-AT-021 | Delete unreferenced page | Implemented and verified | Focused exact-package Pages journey | Page and owned artifacts are handled consistently. |
| H-AT-022 | Delete referenced page | Implemented and verified | Focused exact-package Pages journey | Invalid deletion is prevented. |
| H-AT-023 | Create conflicting artifact | Implemented and verified | Project application and catalog boundary tests | Conflict is surfaced and invalid commit is prevented. No dedicated H browser assertion. |
| H-AT-024 | Navigate from test to element | Implemented and verified | Focused exact-package Pages journey | Correct workspace artifact is selected. |
| H-AT-025 | Maintain artifact during test authoring | Implemented and verified | Focused exact-package Pages journey | Unrelated test draft changes are preserved. |
| H-AT-026 | Encounter stale revision | Implemented and verified | Project application and catalog boundary tests | Conflict is handled without silent data loss. No dedicated H browser assertion. |
| H-AT-027 | Reopen workspace | Implemented and verified | Focused exact-package Pages journey | Committed changes remain available. |
| H-AT-028 | Restart extension | Implemented and verified | Retained packaged editor and project regression | Committed page objects remain available. |
| H-AT-029 | Switch projects | Implemented and verified | Retained packaged editor and project regression | Page object catalogs remain isolated. |
| H-AT-030 | Generate Python after maintenance | Implemented and verified | Focused exact-package Pages journey | Generated page objects and tests reflect committed changes. |
| H-AT-031 | Execute generated pytest suite externally | Implemented and verified | Focused exact-package Pages journey | Generated tests execute successfully without workflows. |
| H-AT-032 | Import external JUnit results | Superseded | External JUnit XML from maintained workflow-free pytest | ADR-014-015 keeps result import outside the extension. |
| H-AT-033 | Simulate failed catalog mutation | Implemented and verified | Project application and catalog boundary tests | No partial changes or dangling references are persisted. No dedicated H browser assertion. |
| H-AT-034 | Inspect uncommitted test discoveries | Implemented and verified | Project application and catalog boundary tests | Draft discoveries do not appear as committed workspace artifacts. No dedicated H browser assertion. |
| H-AT-035 | Complete workspace-only maintenance journey | Implemented and verified | Focused exact-package Pages journey | No test or workflow creation is required. |

## POM-014I schema v2 evidence

| Scope | Status | Evidence and limits |
| --- | --- | --- |
| I-001 through I-011, I-016 through I-028 | Implemented in the current editor and generator | Explicit sequence placement, stable shared references and occurrence-targeted checks. Project, draft and application tests distinguish compatible edits from incompatible source replacement. Dedicated Chromium verifies intermediate positive and negative behavior and stable targeting after insertion. |
| I-012 through I-015 | Superseded | ADR-014-016 replaces historical conversion with current-schema validation and unsupported-version rejection. |
| I-029 through I-049 | Partial | Stable producer references, terminal integrity, PDF label and XLSX cell controls, and structured scalar cross-document authoring. Existing worker and external generated regression cover advanced selectors and comparisons. Arbitrary interleaving and the complete structured document editor are pending. |
| I-050 through I-066 | Partial | Typed test parameter UUIDs, action and browser assertion bindings, environment-backed variant edits and dataset column mappings. Generated sync and async pytest verified with two typed variants. Dataset column and variant IDs, defaults and additional bindings remain open. |
| I-067 through I-077 | Partial | Existing application validation and revision enforcement plus checkpointed typed parameters, variants and document settings. Recovery and atomic catalog updates have dedicated application evidence. Diagnostics and artifact ordering coverage remain incomplete. |
| I-078 through I-083 | Regression and dedicated evidence | Generated sync and async tests, external JUnit, and the document workers are exercised externally. Runtime values remain environment-backed. |
| I-084 and I-085 | Partial | Common assertion, dataset and document edits use the integrated draft. Focused Chromium checks cover PDF and XLSX controls at 280, 340 and 480 px. Advanced controls and the full accessibility journey remain open. |
| I-086 | Working-tree evidence | The extracted, hash-identified working-tree ZIP was used for Chromium verification. A clean-commit release artifact requires commit authorization. |

The mandatory end-to-end scenario remains open. [Capability inventory](assertion-data-capability-inventory.md) · [Milestone report](pom-014i-completion-report.md)

## POM-014X engineering credit

| Phase | Implemented and verified engineering scope | Remaining X responsibility |
| --- | --- | --- |
| X.1 | Bounded Graphify analysis verified against source, targeted Git and source discovery, concise context, baseline retrieval | Assess the current architecture and identify actual consolidation targets. |
| X.8 | Structured reporters, compact passing output, failure groups, progressive inspection, anomaly qualification, targeted verification, evidence retention and output measurements | Qualify regression and acceptance of the future X implementation. |
| X.9 | Best-effort redaction for model-facing diagnostics, engineering-tool and evidence exclusion, release verifier integration and exact-package workflow | Product security and formal clean-commit release qualification. |
| X.10 | Repository engineering policy, completion reporting, authoritative current-state ownership and run-ID evidence | Qualify the X changes and deliver their handoff. |

Credit applies to the listed engineering scope. POM-014X has not begun. [POM-ENG-001 qualification](../../engineering/token-efficiency/te-d-qualification.md)

## POM-014X.1 remaining requirements

This assessment overlay records current dispositions for the remaining I-N scope. It retains historical qualification and earlier statuses for provenance. The original X phase references below remain traceable. X.2 now delivers the X.3 contracts and X.6 delivers the X.7 parity work. X.8–X.10 use a shared qualification slice with distinct product gates. [Revised delivery sequence](implementation-roadmap.md#pom-014x-implementation-order)

| Scope | Current classification and evidence | Remaining gate |
| --- | --- | --- |
| I: 014-TA-03 ordered actions and assertions | Implemented and verified for browser assertions. Tests cover intermediate checks, insertion and portable lowering. Document placement is partial. | X.4 artifact execution order. |
| I: 014-AS-01 in-recording assertions | Partial. Last-target visibility recording and the post-capture sequence editor are available. | Broader in-recording authoring needs parity evidence if it stays in scope. |
| I: 014-AS-10 browser-to-document operands | Missing. Browser expectations and document extraction have separate value and target contracts. | X.4 witnessed producer/consumer and operand semantics. |
| I: 014-AS-11 cross-document comparisons | Implemented and verified for terminal comparisons through generated pytest. Structured scalar editing exists. Broader structured authoring and interleaving are partial. | X.4 ordering and X.7 controls. |
| I: I-012 through I-015 historical conversion | Superseded by ADR-014-016. Safe unsupported-version rejection is verified at the app boundary. | Verify rejection in current-schema backup/recovery. |
| I: I-029 through I-049 artifacts, worker and comparison scope | Partial. Stable source references and current PDF/XLSX/cross-document workers are verified. Multiple independent validations and arbitrary interleaving depend on canonical producers and consumers. | X.2-X.4 identity, validation and execution, then X.7 UI and X.8 combined acceptance. |
| I: I-050 through I-066 typed data scope | Partial. Typed browser inputs and expectations with environment-backed variants are verified. Stable column and variant IDs, defaults, optional values and remaining consumers are missing. | X.2-X.4 and X.7. |
| I: I-067 through I-077 authoring integrity | Partial. Revision checks, atomic commit and checkpoint recovery have domain and application evidence. Shared dependency explanations and final artifact order rules remain open. | X.3 validation and X.5 recovery. |
| I: I-078 through I-083 execution boundary | Implemented and verified for supported profiles, external pytest/JUnit and value-blind capture. | Broader scope depends on X.4 and X.8. |
| I: I-084 through I-086 workflow parity and qualification | Partial. Key forms have responsive Chromium evidence. Exact current working-tree verification passed. Clean-commit package and the combined journey remain open. | X.7-X.10. |
| J: 014-PR-03 active project | Implemented and verified for the shared shell, project switching and revision-aware workspaces. | Retain the tested ownership boundary. |
| J: 014-PR-06 saving | Partial. Committed operations and acknowledged checkpoints persist. Unacknowledged editor/capture work can remain volatile. | X.5 save and interruption policy. |
| J: 014-PR-08 existing page import | Implemented but insufficiently verified in the dedicated fresh-install page-import journey. The UI and reader exist. | X.5/X.8 prove individual page import and isolation. |
| J: 014-PR-09 unsaved changes | Partial. Integrated draft buffer and advanced JSON editor have separate dirty-state handling. | X.5/X.7 verify conflict and navigation parity. |
| J: 014-PR-11 recover interrupted work | Implemented and verified for acknowledged test drafts and capture prefixes, explicit rebase and lost acknowledgements. Quota, fault breadth and full backup/restore are partial. Historical draft conversion is obsolete. | X.5 recovery qualification. |
| K: 014-GE-03 reuse generated page objects | Partial. Shared authored pages supply current locators, while lowering and rendered modules remain test-specific. | X.6 plan ownership and reuse with output equivalence. |
| K: 014-GE-06 pytest framework integration | Implemented and verified for the supported synchronous existing fixture. Broader fixture discovery and compatibility are partial. | Preserve supported behavior through X.4 and X.6. |
| K: 014-GE-09 external changes | Static reviewed Python comparison is implemented, but project-output conflict detection is missing. | X.6 compare selected committed exports to an explicit baseline with read-only preflight. |
| L: authoring consolidation | Duplicated draft/portable controls and alternate direct write paths remain. Legacy catalog conversion and schema-v1 project-reader support are obsolete. Portable execution and workflows still have active capabilities. | X.7 retire callers after parity, and retain the portable boundary. |
| M: E2E-001-003, 005-010, 012-019, 021-022, 025 | Implemented and verified at existing scenario scope across workflow-free discovery, catalog maintenance, editing, executable exports and value-blind capture. The 51 product IDs assigned M in the structured trace retain their existing verified scope. | X.8 combine the journey with the new typed and artifact requirements. |
| M: E2E-004, 011, 020, 023-024 | Partial or insufficiently verified as an integrated journey. Baseline covers capture assertion visibility, acknowledged restart recovery, imported-project execution and individual tab/popup/frame behavior. | X.5/X.8 cover fresh install, suspension and combined scope with current semantics. |
| M: E2E-026 | Dependent on X.6 project-output comparison. | X.8 prove read-only conflict detection and preservation of manual changes. |
| N: candidate reproducibility, exact regression and integrity | Working-tree scope verified, including members and SHA-256. Formal clean-commit qualification is dependent on complete product scope and authorized commit. | X.9 run existing release prepare/verify and same-byte Chromium on the candidate. |
| N: native browsers, current release audits, store and publication | Partial. Prior smoke and readiness checks exist. Current native toolbar/permissions, hosted/release qualification, certification and go/no-go are open. | X.9/X.10 retain existing release acceptance statuses. Publication requires authorization. |

L and N are roadmap and release-acceptance scopes without dedicated product rows in the structured I-N traceability list. Product acceptance remains open. [Assessment and evidence](x1-architecture-assessment.md) · [I requirements](#pom-014i-schema-v2-evidence) · [E2E strategy](acceptance-test-strategy.md) · [Release acceptance](../../release/acceptance.md)

## POM-014X.2 foundation checkpoint

| Opportunity | Evidence | Open qualification |
| --- | --- | --- |
| X1-01 | Existing source occurrences now receive shared missing, invalid and reused producer checks. | Stable dataset and unified artifact identities, explicit consumer placement and the v3 boundary remain open. |
| X1-02 | Draft target and workflow references and reverse page usage share derived facts. | Dataset, assertion and artifact traversal across consumers, transitive impact and generation selection remain partial. |
| X1-03 | Draft comparison configuration uses the shared reader without synthetic placement. Catalog suite verification reuses lowered cases. | Full lifecycle validation outside the renderer and structured readiness rejection remain open. |
| X1-06 | Store mock verifies quota rejection leaves the acknowledged checkpoint and revision intact. Retry after reload commits once. | Final-schema recovery and real cross-context fault acceptance remain X.5 work. |

X.2 acceptance remains open. [Implementation and verification evidence](x2-foundations-report.md)

## POM-014X.2B dataset checkpoint

| Opportunity | Evidence | Remaining scope |
| --- | --- | --- |
| X1-01 | Catalog, backup and draft use v3. Dataset columns, variant rows and column bindings have stable identities. | X.2C owns unified artifact identities and consumer placement. |
| X1-02 | Dataset usage resolves test and variant column references over the reviewed project. | X.2D owns broader traversal and lifecycle validation. |
| X1-06 | v3 checkpoint recovery, supported backup import and preservation of unsupported v2 records are covered by the application suite. | X.5 owns final-schema and real cross-context qualification. |

The implementation extends I-050 through I-066 with stable column and variant identities. New value precedence and remaining authoring acceptance stay open. [X.2B report](x2b-dataset-identities.md)

## POM-014X.2C artifact checkpoint

| Opportunity | Evidence | Remaining scope |
| --- | --- | --- |
| X1-01 | One v3 record owns artifact and consumer UUIDs, download occurrences and execution boundaries. | X.4 owns interleaved execution and runtime instance management. |
| X1-02 | Artifact dependencies and reverse usage operate on committed tests and draft overlays. | X.2D owns broader dependency traversal. |
| X1-03 | Draft review distinguishes reference errors from unsupported execution and retains the checkpoint. | X.2D owns broader lifecycle validation. |

The existing terminal PDF, XLSX and cross-document capabilities retain their portable renderer contracts. [X.2C report](x2c-runtime-artifacts.md)

## POM-014X.2D dependency and lifecycle checkpoint

| Opportunity | Evidence |
| --- | --- |
| X1-01 | Test copy remaps its sequence, parameters, checks and runtime dependencies together. Shared datasets, pages and workflows retain their project identities. |
| X1-02 | Forward and reverse facts preserve test and workflow invocation identities. Shared edit and deletion checks report the affected references. |
| X1-03 | Draft queries isolate one checkpoint. Reference integrity, unsupported execution, and application conflicts remain separately diagnosed. |
| X1-06 | The application fixture and existing fault suite verify atomic mutations, rebase, storage failure and receipt behavior in the current local contract. X.5 retains cross-context qualification. |

[Acceptance scenarios and evidence](x2d-dependency-lifecycle.md#acceptance-coverage) · [Dependency inventory and lifecycle matrix](x2d-dependency-contract.md)

## POM-014X.4A execution lowering checkpoint

| Scope | Evidence | Next boundary |
| --- | --- | --- |
| X1-01 through X1-03 | The ordered suite retains action, parameter, variant and artifact identities and validates dependency placement. Draft inspection and generation share the suite lowerer. | X.4B invokes one logical plan in independent runtime contexts. |
| X.4 execution ordering | Interleaved shapes are represented and unsupported renderer shapes are rejected. The qualified terminal projection still supplies the existing workers. | X.4C implements interleaving. X.4E and X.4F qualify parity and retire the projection. |
| X.4 typed values | Slots, typed parameter references, runtime-output declarations and variant environment references are represented. | X.4D implements runtime resolution and coercion. |

[Acceptance scenarios and evidence](x4a-ordered-execution-plan.md#acceptance-evidence) · [Portable contract](x4a-execution-contract.md)

## POM-014X.4B invocation lifecycle checkpoint

| Scope | Evidence | Next boundary |
| --- | --- | --- |
| Invocation and variant isolation | Fresh context and private storage per invocation, including repeated variants and concurrent processes. | X.4C reuses the context to execute ordered artifact operations. |
| Artifact availability and storage | Shared sync/async publication, checked lookup, size limits, cancellation and cleanup. | X.4C adds ordered consumer execution and dependency failures. |
| Generated pytest and worker delivery | Terminal paths hand invocation-owned files to the existing workers. External pytest and JUnit remain the outcome boundary. | X.4E and X.4F qualify renderer parity and retire the terminal execution projection. |

[Acceptance and package evidence](x4b-runtime-artifact-lifecycle.md#acceptance-evidence) · [Invocation contract](x4b-invocation-contract.md)

## POM-014X.4C ordered artifact consumer checkpoint

| Scope | Evidence | Next boundary |
| --- | --- | --- |
| C-AT-001–042 | Real ordered Playwright fixture qualifies producer order, reuse, PDF/XLSX validation and comparison through the invocation API. | X.4E migrates both production renderers. |
| C-AT-043–064 | Fail-fast, worker-result, cancellation and variant coverage use the shared consumer module and retained invocation fault tests. | X.4D adds typed runtime values to the same invocation boundary. |
| C-AT-065–076 | Delivered runtime modules, external JUnit, generated terminal parity and the interleaved generation gate are qualified separately. | X.4F retires the terminal projection after parity. |

[Acceptance and runtime delivery evidence](x4c-interleaved-artifact-consumers.md) · [Consumer contract](x4c-consumer-contract.md)

## POM-014X.4D typed runtime value checkpoint

| Scope | Evidence |
| --- | --- |
| D4-AT-001–012, 033–042 | Resolver tests cover scalar types and lexical environment conversion. Ordered fixtures cover checksum and nested table keys. External JUnit checks value privacy. |
| D4-AT-013–032 | Invocation tests and existing project identity and copy tests exercise typed slots, stable dataset columns and workflow binding. The authored model has no implicit missing-value defaults or general workflow-literal binding. |
| D4-AT-043–054 | Invocation tests exercise declared outputs, publication, type and ownership failures, and cleanup. Extraction stays local to the worker. |
| D4-AT-055–070 | TypeScript and Python check slot completeness. The ordered fixture and terminal browser suite exercise both format adapters and comparison. Runtime-produced document expectations require a future slot contract. |
| D4-AT-071–092 | Ordered Playwright fixtures exercise typed fill, waiting assertions, variants, cleanup and plan immutability in both modes. Invocation tests cover isolation and resolver faults. Exhaustive live fault placement and generated ordered assertions are carried into renderer qualification. |
| D4-AT-093–104 | Exact-package Chromium and the separately generated pytest archive exercise terminal compatibility, unsupported-shape gating, exported support source and external results. |

[Acceptance and runtime delivery evidence](x4d-typed-runtime-values.md) · [Typed value contract](x4d-value-contract.md)

## Engineering evidence identifiers

| ID | Engineering requirement |
|---|---|
| POM-014X.1-ENG | Bounded architecture evidence and baseline retrieval |
| POM-014X.8-ENG | Structured verification, diagnostics, regression guidance, evidence retention and measurements |
| POM-014X.9-ENG | Diagnostic redaction, engineering artifact exclusion, existing verifier and exact extraction workflow |
| POM-014X.10-ENG | Engineering policy, baseline-bound current state, completion and run-ID evidence |
