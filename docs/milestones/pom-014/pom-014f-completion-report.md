# POM-014F Test-owned browser recording

## Result

The Tests workspace records directly into a new or existing test draft. Review assigns or stages shared targets, composes the capture with existing sequence entries, and leaves the test available for assertions, validation and commit. Two recorded tests executed from an imported, workflow-free project using both sync and async pytest exports. Existing workflow recording and workflow-backed projects retain their compatibility paths. [Workflow-free acceptance](workflow-free-project-acceptance.md)

## Baseline and recorder reliability

Work was based on the POM-014E working tree on branch `refactor/project-centric-workflow` at HEAD `3f49c9e`. The retained E candidate passed the four focused limit attempts and all 56 browser checks. F observed a polling deadline before the correct limit state, count and cleanup appeared. The harness uses failure-only diagnostics and keeps the original assertions. The historical failure remains unattributed, and the content stop protocol and panel event ordering remain intact. [F-000 investigation](recorder-limit-investigation.md)

## Architecture and data integrity

- `useWorkflow` owns browser port authorization, document lifecycle, transport session identity and monotonic event order. `CaptureOwner` pins one project, existing or reserved test and draft. The existing per-window lease and project storage lock continue to serve their respective lifetimes. [Session contract](capture-session-contract.md)
- The project application owns capture start, checkpoint and review commands. A 400 ms coalescing window balances live acknowledgement and storage cost. Pause and stop request immediate checkpointing. A failed write retains its in-memory snapshot and can retry. Restart recovery includes only acknowledged actions and review choices. [Checkpoint and recovery](capture-checkpoint-and-recovery.md)
- The existing draft and sequence model own insertion, stable IDs, staged artifacts, binding validation and commit. The application rejects stale and competing versions. Compatible stale drafts can explicitly rebase. Unsupported anchor and positional changes preserve the draft for review. [Mapping contract](capture-to-sequence-contract.md) · [Insertion semantics](recording-insertion-semantics.md)
- Test recording is the primary authoring entry point. Reusable workflows are secondary and explicit. The previous workflow tools remain for their existing authoring and import behavior. [ADR-014-014](workflow-secondary-capability-design.md)
- The code-only graph and static import comparison show the new ownership and review edges. The eight existing locator/runtime back edges are unchanged. [Graphify comparison](graph-analysis/milestone-comparisons/pom-014f.md)

## Verification and remaining coverage

The exact-candidate record lists the ZIP and checksum, suite results and test harness details. Browser coverage includes explicit stop, automatic 250-action stop, acknowledged open-capture recovery after Chromium restart, project switching, two workflow-free tests, native keyboard start/stop/apply and review widths of 280, 340 and 480 px. Tests cover lost write acknowledgement, retry, stable insertion, compatible rebase, omissions and duplicate application at the application boundary. [Verification](recording-verification.md)

The traceability matrix identifies cases without dedicated integrated browser assertions, including some existing-test insertion variants, deliberate ambiguity, delayed transport events and storage fault injection. Recovery of an unacknowledged suffix after process exit, richer stale reconciliation, and automatic discovery remain outside the verified F path. The historical recorder-limit symptom remains tracked. [Traceability](requirements-traceability.md) · [Risk register](risk-register.md)

## POM-014G integration

1. Extend evidence collection at the existing recorder and panel transport. Preserve `CaptureOwner`, document port identity, capture ordinal and existing origin boundaries. Add only bounded page, element and locator evidence to the capture decoder.
2. Build a pure resolver using `recordingTargets`, shared page URL/context matching and normalized evidence. Keep uncertain matches unresolved. Present candidates and staged additions through `CaptureReview`, with manual override available. Apply typed selections through `CaptureChoice`.
3. Extend `TargetReview` and staged discoveries where richer evidence requires it. Use the existing application checkpoint, `applyCaptureToDraft`, `stageDiscoveries`, canonical validator and `commitDraft`. Keep sequence identity, shared page references and the generator intact.
4. Verify known-page reuse, new page and element discovery, ambiguous repeated elements and changed routes or DOM structures using the F workflow-free acceptance fixture. [Target evidence](recording-target-evidence.md) · [Acceptance strategy](acceptance-test-strategy.md)

## Deliverables

F adds `test-capture.ts`, `capture-checkpoint.ts` and `capture-review.tsx`. It extends the project application, canonical draft, test editor, shell recording context and retained controller integration. Browser and application tests verify the implementation. The milestone directory contains the recording contracts, acceptance and verification records, Graphify comparison, decision, traceability, debt, risk and roadmap updates. No existing authoring paths were removed.

## Final status

**Complete with documented nonblocking limitations.** The final ZIP passed all 59 Chromium checks and the additional focused existing-test insertion scenario. The mandatory workflow-free scenario passed through editable backup and import and both generated pytest executions. Automatic target discovery, advanced conflict reconciliation and dedicated coverage for the remaining scenarios are tracked in the handoff and traceability matrix.
