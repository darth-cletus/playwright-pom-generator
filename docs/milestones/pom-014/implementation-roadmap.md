# Revised implementation roadmap

## Current delivery sequence

A through H and the X.1 through X.5 foundation have delivered their documented scopes. Resume [I](pom-014i-resumption.md), carrying forward [J hardening](x5-recovery.md#pom-014j-backlog). K and X.6/X.7 cover export and authoring parity. L, M and N retain consolidation, end-to-end and release obligations alongside X.8 through X.10. See [delivery slices](#pom-014x-implementation-order) for dependencies. Engineering verification alone cannot close these product gates.

## Original stage briefs and handoffs

The following briefs preserve original estimates and design intent. Use the current delivery sequence above for scheduling.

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

Depends on I. Harden current-schema checkpoint recovery, conflict handling, backup and restore, import transactions, storage quota and interrupted writes in real extension contexts. Verify restart, cross-window conflicts, fresh install imports, and safe rejection of unsupported records.

## POM-014K Export and regeneration

Depends on B/E/H/I. Use committed current-schema snapshots for output manifests and read-only conflict preflight. Preserve synchronous, asynchronous and existing fixture output and format workers. Verify selected and full pytest exports and retained hand edits.

## POM-014L Consolidation and removals

Depends on D–K. Retire duplicate authoring controls after current-schema capability parity. Verify current callers across Projects, Workflows and generation views, and run the full regression suite.

## POM-014M End-to-end verification

**Depends on** F/G/H/I/J/K/L. **Effort** L. **Scope and tasks** Execute the target journey through real browser and generated pytest **Retain** Parent POM-013 and POM-013C acceptance paths. **Affected components** Chromium fixtures, release harness, Python suite. **Migration and removals** No production behavior changes just to pass tests **Acceptance and done** E2E-001–026 evidenced or explicitly deferred with approval.

## POM-014N Release evaluation

**Depends on** M. **Effort** M. **Scope and tasks** Verify exact candidate, platform and native Chrome/Edge checks and publish decision **Retain** Existing prepare/verify workflow and release no-go gate. **Affected components** scripts/release.py, CI, documentation. **Migration and removals** Hosted external source transfer and publication require separate approval **Acceptance and done** Candidate reproducibility, checksums, advisories, accessibility, licenses and standalone fixture acceptance.

## POM-014X Proposed foundation consolidation

X.1 assessed the current POM-014I working-tree baseline and identified the ownership and ordering seams below. Reuse the POM-ENG-001 workflow for subsequent phases. [Assessment](x1-architecture-assessment.md)

Reuse the verification wrapper and reporter processing, aggregate output, failure grouping, progressive retrieval, anomaly qualification, targeted regression guidance, evidence retention and measurement baseline under X.8. Reuse diagnostic redaction, allowlisted packaging, the existing release verifier and exact-extraction Chromium workflow under X.9. Reuse repository policy, baseline-bound context, delta handoffs and run-ID evidence under X.10. These items do not need new implementation in X.

X retains canonical models, dependency resolution, validation, typed values, execution lowering, persistence, generation, security and architecture consolidation. Assessment and qualification of future product changes remain X work. POM-014I remains incomplete and publication remains gated. [Engineering qualification](../../engineering/token-efficiency/te-d-qualification.md) · [Traceability](requirements-traceability.md#pom-014x-engineering-credit)

X.2 is complete with conservative rebase behavior for changes to shared workflow action bodies. The v3 identity, dependency and lifecycle contracts are qualified. X.4 consumes the stable artifact occurrences and bindings. [X.2 closure and qualification](x2d-dependency-lifecycle.md#x2-closure-and-handoff)

X.4A qualified the ordered plan, X.4B qualified invocation state and artifact lifecycle, X.4C qualified interleaved consumers, and X.4D qualified invocation-scoped typed values, nested document bindings and browser output readback through the ordered test adapter. [X.4D.1](x4d1-shared-page-generation.md) establishes one generated class per referenced project page UUID. [X.4E](x4e-ordered-renderer.md) integrates ordered project execution in both renderers using the same mapping. [X.4F](x4f-terminal-retirement.md) closes X.4 by removing project terminal projection while retaining standalone portable contracts. [X.5](x5-recovery.md) qualifies cross-context recovery and regeneration. [Resume integrated authoring](x5-recovery.md#pom-014i-resumption) with the existing application and ordered renderer. [Hardening backlog](x5-recovery.md#pom-014j-backlog). [Typed value qualification and handoff](x4d-typed-runtime-values.md)

The [structured backlog](implementation-backlog.json) carries the existing product stage records.

### POM-014X implementation order

Five delivery slices replace nine standalone workstreams. Original phase IDs remain traceability references. P0 work precedes affected product expansion. P1 work belongs with its consumer. P2 reuse is local and P3 optimization is deferred. [Register and approval points](x1-architecture-assessment.md#consolidation-opportunity-register)

| Delivery slice | Original phases | Priority / effort | Dependencies | Affected milestones | Objective and exit criteria |
| --- | --- | --- | --- | --- | --- |
| X.2 Stable bindings and qualification | Combine X.2 and X.3 | P0 / Large | X.1 and schema decision | I, J, K | Use existing project/draft types, expansion and readers for stable column, variant and artifact refs, plus shared dependency and validation stages. Retire replaced positional/name fallbacks and synthetic draft placement when parity passes. Prove round-trip, rename, repeated invocation, safe deletion, and actionable invalid-order diagnostics. Hand off qualified references to X.4. |
| X.4 Ordered execution and typed values | Retain X.4 with one execution slice | P0 / Large | X.2 and value/execution decisions | I, K, M | Extend existing pytest/Python lowering and workers. Prove two isolated, independently validated downloads, interleaving and comparison, missing and optional typed values, sync/async execution, synchronous existing fixture mode and failure cleanup. Retire project terminal branches after parity. Hand off finalized execution relationships to recovery and authoring. |
| X.5 Recovery and persistence | Complete with documented limitations | P0 / Medium | X.2 and X.4 | J, I, M | [Qualified guarantees](x5-recovery.md#scenario-results-and-guarantee-matrix) cover acknowledged state, reload, restart, stale writers, quota, receipt reconciliation, backup and recovered execution. Keep product parity and release gates open. |
| X.6 Export and authoring parity | Combine scoped X.6 and X.7 delivery. Reduce X.7 to demonstrated reuse. | P1 / Large | X.2, X.4, X.5 | I, K, L | Extend the existing manifest and read-only preflight. Complete structured controls against the finalized model. Prove identical/changed output, manual-file conflicts, selection and fixture output. Retire competing writes after parity. L audits remaining exceptions. Hand off the supported authoring/export journey to qualification. |
| X.8 to X.10 Product qualification | Remove duplicated engineering implementation. Keep distinct product gates. | P0 gate / Medium | X.6 | L, M, N | X.8 proves the combined workflow-free journey and external JUnit. X.9 verifies product trust boundaries and the exact authorized release candidate. X.10 compares architecture evidence, audits retirement and reconciles traceability. Release gates and separate publication authorization remain. |

The first slice sets stable reference shape and lifecycle qualification before UI or recovery work can entrench temporary bindings. The value and execution slice proves document placement before presentation controls expand. Early store testing exercises infrastructure independently of schema refinement. Project output comparison uses actual emitted files and explicit baseline data. Product security checks start with affected changes and are repeated as applicable for the exact candidate. No slice adds historical migration, another store, a persisted graph, an execution engine, automatic merge or external writes.

## POM-014C handoff to D

The new shell can initialize from `catalog` or `workspace`, subscribe with cleanup, and route changes through `projectsApplication`. Use explicit project and draft IDs, keep request-local busy state, and present the common error result. C delivers durable versioned checkpoints and receipts. F routes live capture into the draft service and J hardens checkpoint cadence and recovery UX. Keep legacy panel paths until parity. [Application commands](application-command-contract.md) · [Application queries](application-query-contract.md)

## POM-014D handoff

Tests, Pages and Project are implemented over the C snapshot and command service. E can add the test details/editor using the selected project and test IDs. F can extend the persistent recording strip without moving recorder ownership into a workspace. The [workspace integration contract](workspace-integration-contract.md) documents the entry points and retirement criteria.

## POM-014E handoff

The verified editor supports direct test creation and saved-case editing through the canonical draft, preview and output paths. F can bind capture to the project/test/draft identifiers and existing sequence operations without another durable model. Run [F-000](recorder-limit-investigation.md) before changing terminal recorder behavior. Advanced assertion rebinding and recovery policy remain I and J work.

## POM-014F handoff

G extends explicit target review with evidence and matching on the F contracts. H exposes shared dependencies and repairs, I extends check and data editing, J hardens competing-context recovery, and K works from committed snapshots. L may remove compatibility entry points after parity. M owns full automatic-discovery acceptance and N owns release qualification. [F report and integration points](pom-014f-completion-report.md)
