# Revised implementation roadmap

Keep the provisional IDs. Start persistence ownership in C instead of waiting for J. J then hardens migrations and recovery after the main capture path exists. Design test-scoped ownership in B and build the shell only after commands have a stable contract. H and I may overlap once their prerequisites are stable. L is evidence-led cleanup, not the first point at which consolidation occurs.

Critical path **B → C → D → E → F → G → H/K → L → M → N**, with I required before K and J before L. Effort is relative (S, M, L), not a schedule estimate. Each stage must leave the existing extension functional and run its targeted tests plus the applicable baseline regressions. Refactoring risks and stage mitigations are in the [risk register](risk-register.md).

## POM-014A Assessment

**Depends on** None. **Effort** S. **Scope and tasks** Audit and verify commit-bound baseline; trace requirements before source changes **Retain** Production behavior, branch and staged edits. **Affected components** docs and existing checks. **Migration and removals** No removals or schema changes **Acceptance and done** Inventory and local/retained-candidate evidence reviewed.

## POM-014B Authoring contracts

Implemented in `src/core/test-draft.ts` and `src/core/project.ts`. The contract prepares a validated revision-bound project candidate for a new or existing test. The test sequence is additive to the project v1 envelope and the draft envelope is independently versioned. Existing project and portable suite fixtures remain readable. See the [milestone report](pom-014b-completion-report.md).

## POM-014C State and transactions

**Depends on** B. **Effort** M. **Scope and tasks** Extract revision transaction from Projects; service-level commands and capture ownership above views **Retain** Existing Web Lock, Chrome local and session keys. **Affected components** Projects.change, App, useWorkflow. **Migration and removals** No dual writer; retire old write owner after parity **Acceptance and done** Cross-panel race, failed write, stale preview and repeated submit tests.

Consume `prepareTestCommit` under the catalog lock, enforce `expectedRevision`, write the candidate and revision together, and acknowledge the draft after durable success. Establish versioned draft checkpoints, recovery decisions and diagnostics delivery. Use the [domain validation boundaries](draft-validation-contract.md) and retain the existing recorder until test capture is integrated.

## POM-014D Project shell

**Depends on** C. **Effort** M. **Scope and tasks** Add responsive Tests, Pages and Project views with persistent project/test/capture and save state **Retain** Manual scan, inspector and legacy authoring tools. **Affected components** sidepanel/index.tsx, style.css, existing views. **Migration and removals** Route sections before removing any old entry **Acceptance and done** Narrow panel, keyboard, label/focus tests and view switch preserves state.

## POM-014E Test workspace

**Depends on** B/C/D. **Effort** L. **Scope and tasks** Select test before recording; create empty draft; edit ordered actions, assertions and insertion point **Retain** Saved workflow, dataset, suite references and authoring tools. **Affected components** Projects/ProjectEditor, test commands. **Migration and removals** Legacy editor supported through adapter; separate draft until committed **Acceptance and done** Create/edit/duplicate/delete guards and cancel without mutation.

## POM-014F Test-owned recording

**Depends on** C/E. **Effort** L. **Scope and tasks** Pin project/test/revision/insertion; retain recorder and attach review as focused mode **Retain** Value-blind capture, pause, scoped document and popup behavior. **Affected components** useWorkflow, Recorder messaging, test workspace. **Migration and removals** Do not move capture to worker or widen permission **Acceptance and done** Capture into test, pause/reload, stale event, reorder, view switch and interruption tests.

## POM-014F.1 Execution history removal

Completed before G. Retired internal result import, saved runs, comparison and artifact retention. Preserved authored projects, capture recovery and standard external pytest reporting. [F.1 completion report](pom-014f-1-completion-report.md)

## POM-014G Discovery and reuse

F.1 is complete before G. The established recorder, target evidence, capture application and checkpoint contracts remain G inputs. H uses current dependency and locator evidence, I authors assertions and data, J hardens authoring persistence, K exports authored definitions, L retires superseded authoring paths, M verifies external execution and JUnit compatibility, and N qualifies the authoring candidate. Historical reporting and artifact retention belong to external systems. [F.1 scope decision](authoring-execution-boundary.md)

**Depends on** F and F.1. **Effort** L. **Scope and tasks** Combine current pattern and target evidence in pure resolver. Add reviewed same-path state discriminator **Retain** Current template matching, IDs, structural diagnostics and explicit overrides. **Affected components** project.ts, locator/context and lifecycle integration. **Migration and removals** Stage additions and preserve old IDs. No automatic merge **Acceptance and done** Second recording, new element, new page and ambiguous state/frame fixtures.

## POM-014H Pages workspace

G established explicit recording state markers, approved route patterns and reviewable target reuse. H can improve shared page navigation, evidence explanations, dependency visibility and deliberate repair over those contracts. [G handoff](pom-014g-completion-report.md)

**Depends on** D/G. **Effort** M. **Scope and tasks** Expose shared targets, components and reverse navigation. Reuse locator repair and scan. **Retain** PageModel, component graph, independent scan and stable repair. **Affected components** project page controls, inspector and components. **Migration and removals** Keep import/export and flat PageModel compatibility **Acceptance and done** Cross-test repair, rename/delete guard, component scope and stale data tests.

## POM-014I Assertion/data editor

H provides maintained shared targets, typed locator checks and stable references for the assertion and data editor. Keep shared artifact writes in the project application. [H workspace architecture](page-object-workspace-architecture.md)

**Depends on** E/F. **Effort** L. **Scope and tasks** Use one typed editing path for checks and documents. Introduce supported timeline inputs and expected variables. **Retain** Existing document parsers, suite and environment-backed variants. **Affected components** projects.tsx, pytest.tsx, document editors and schema readers. **Migration and removals** Keep standalone suite adapter until parity. UI-to-document operands require approved contract **Acceptance and done** Capture-time assertion and sync/async/fixture pass/fail document matrix.

## POM-014J Persistence and lifecycle hardening

**Depends on** C/F/G. **Effort** M. **Scope and tasks** Test backup/restore, bounded imports and interrupted save under real extension contexts **Retain** Catalog v1, clipboard/file portability and recovery contract. **Affected components** Chrome storage adapter, session and local keys. **Migration and removals** Move only if measurements justify. Version and retain legacy fixtures **Acceptance and done** Cross-window conflict, restart, fresh install import and recovery tests.

## POM-014K Export and regeneration

**Depends on** B/E/H/I. **Effort** L. **Scope and tasks** Project snapshot request, output manifest and read-only conflict preflight. Reuse generator. **Retain** Sync, async and existing fixture outputs, format workers and safe paths. **Affected components** python.ts, pytest.ts, python-package.ts and static review. **Migration and removals** No writes into existing source tree by default. Keep old output format readable **Acceptance and done** Actual pytest for full/selected contexts and retained hand edits.

## POM-014L Consolidation and removals

**Depends on** D–K. **Effort** M. **Scope and tasks** Remove duplicate presentation options only after parity; reduce orchestration surface **Retain** Legacy data and supported compatibility entry points. **Affected components** Projects, WorkflowControls, PytestControls, generation views. **Migration and removals** Old wire and schemas remain unless an approved removal has migration evidence **Acceptance and done** Prove callers migrated, historical snapshots reopen and full regressions pass.

## POM-014M End-to-end verification

**Depends on** F/G/H/I/J/K/L. **Effort** L. **Scope and tasks** Execute the target journey through real browser and generated pytest **Retain** Parent POM-013 and POM-013C acceptance paths. **Affected components** Chromium fixtures, release harness, Python suite. **Migration and removals** No production behavior changes just to pass tests **Acceptance and done** E2E-001–026 evidenced or explicitly deferred with approval.

## POM-014N Release evaluation

**Depends on** M. **Effort** M. **Scope and tasks** Verify exact candidate, platform and native Chrome/Edge checks and publish decision **Retain** Existing prepare/verify workflow and release no-go gate. **Affected components** scripts/release.py, CI, documentation. **Migration and removals** Hosted external source transfer and publication require separate approval **Acceptance and done** Candidate reproducibility, checksums, advisories, accessibility, licenses and standalone fixture acceptance.

The [traceability matrix](requirements-traceability.md) assigns requirement ownership. The [structured backlog](implementation-backlog.json) carries the same stage records. Begin with B as a smaller foundation after the assessment is accepted. B should land pure model and compatibility tests before any layout change or automatic data migration.

## POM-014C handoff to D

The new shell can initialize from `catalog` or `workspace`, subscribe with cleanup, and route changes through `projectsApplication`. Use explicit project and draft IDs, keep request-local busy state, and present the common error result. C delivers durable versioned checkpoints and receipts. F routes live capture into the draft service and J hardens checkpoint cadence and recovery UX. Keep legacy panel paths until parity. [Application commands](application-command-contract.md) · [Application queries](application-query-contract.md)

## POM-014D handoff

Tests, Pages and Project are implemented over the C snapshot and command service. E can add the test details/editor using the selected project and test IDs. F can extend the persistent recording strip without moving recorder ownership into a workspace. The [workspace integration contract](workspace-integration-contract.md) documents the entry points and retirement criteria.

## POM-014E handoff

The verified editor supports direct test creation and saved-case editing through the canonical draft, preview and output paths. F can bind capture to the project/test/draft identifiers and existing sequence operations without another durable model. Run [F-000](recorder-limit-investigation.md) before changing terminal recorder behavior. Advanced assertion rebinding and recovery policy remain I and J work.

## POM-014F handoff

G extends explicit target review with evidence and matching on the F contracts. H exposes shared dependencies and repairs, I extends check and data editing, J hardens competing-context recovery, and K works from committed snapshots. L may remove compatibility entry points after parity. M owns full automatic-discovery acceptance and N owns release qualification. [F report and integration points](pom-014f-completion-report.md)
