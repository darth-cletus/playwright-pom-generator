# Consolidation analysis

Stage record covering the original assessment. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

| Group | Existing overlap and reason | Canonical direction | Removal condition |
| --- | --- | --- | --- |
| Test authoring | src/sidepanel/projects.tsx edits a stable reference graph. pytest.tsx edits a portable suite draft. Both use src/core/pytest.ts readers and generation. They serve different compatibility entry points. | Shared project-aware editor and validated export projection. Legacy draft adapter remains. | Retire duplicated forms after all supported imports, modes and document profiles pass parity. |
| Recording controls | Projects and WorkflowControls call the same useWorkflow hook and expose different portions of its status and review. | One shell status and one review toolbar bound to a test draft. Retain Recorder, port handling and legacy continuation. | Verify real tab, frame, popup, pause and recovery behavior before removing overlapping buttons. |
| Page and target matching | pageMatchesUrl and recordingTargets use URL and structural evidence. Manual scanning and static source review use richer locator candidates and different runtime evidence. | Shared pure resolver over structured observations and provenance. Keep DOM and Playwright evidence engines separate. | Remove per-view matching only after repeat and ambiguity tests pass. |
| Artifact handling | Page JSON, project JSON, pytest ZIP and report bundles each have format-specific policies. | Reuse readers and renderer behind explicit operations. Share a download utility only where filenames and trust boundaries agree. | Keep dedicated allowlists and package contracts. |
| Validation and generation | Static source review, browser locator/runtime checks and Python workers validate different assertions. Page/profile and suite selectors overlap. | Keep the validation kinds. Use one configured generation request per project snapshot and one readiness presentation. | Remove redundant profile state when project/global precedence is tested. |
| Persistence and state | App owns live capture, useWorkflow owns recording, Projects owns catalog transactions, draft editors use local keys, history uses IndexedDB. | Catalog adapter, test-scoped draft and shell selection above view mounts. Preserve report DB and legacy draft keys. | Remove old write paths only after migration and failure tests, with no dual writers. |

Independent scan, review, legacy export and document worker paths retain their authoring roles. F.1 removes the reporting subsystem under the approved scope decision. [Execution history consolidation](execution-history-consolidation-report.md)

## Verified POM-014C changes

`Projects` delegates authoritative reads, locking, revisions, validation, persistence and storage invalidation to the Chrome adapter and application service. Manual project, test and reusable library operations use typed commands. Legacy recording proposals, suites, datasets, assertions and advanced JSON use the revision-bound `replace-project` compatibility command. Those candidates are validated under the same lock. Separate workflow and portable suite drafts and recorder session state retain independent ownership.

## POM-014D consolidation

One header, one recording context and one snapshot/feedback hook replace the flat side-panel disclosure structure. Saved test and page controls remain reachable in their new workspaces. The shared editor still carries legacy project candidates, and the standalone artifact tools retain their established stores. Their retirement depends on E through L workflow parity.

## POM-014E authoring consolidation

The integrated editor replaces the need to create a reusable workflow before manually authoring a test. Shared workflow, suite and dataset editors remain for distinct reusable-artifact or advanced compatibility tasks. [Retained authoring paths](test-authoring-consolidation.md)

## POM-014F

The new path removes workflow creation from primary recording without duplicating the browser controller or catalog writer. Test recording and source generation converge on canonical sequences. Legacy UI and session checkpoints remain for independently authored workflows. [Recording consolidation](recording-consolidation-analysis.md)
