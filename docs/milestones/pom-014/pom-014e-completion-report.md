# POM-014E completion report

## Executive summary

The Tests workspace now provides a single integrated editor for starting a test without a reusable workflow, and for editing existing cases. It checkpoints metadata, ordered actions, workflow references and assertions together through the established draft service. Sequence edits preserve stable identities, and review requires an explicit choice when a positional check would change its source.

## Repository and baseline

Work began on `refactor/project-centric-workflow` at `3f49c9ee3874cd952f47a987d323c83b6ee1a551` with the verified POM-014B through D changes in the working tree. The branch remains at that commit with E changes in the working tree. The retained D package baseline passed 103 unit and all 54 browser tests in this session. The recorder lifecycle is unchanged. The historical recording-limit defect remains [F-000](recorder-limit-investigation.md).

## User experience

Open a saved case to inspect its committed sequence or select **Edit selected test** to start or resume its draft. **New test** reserves an ID and creates a recoverable checkpoint without requiring a workflow. Add an action against a saved page and element, add a direct navigation action, or reference a workflow block. The editor shows parameters, dataset variants, direct and transitive page dependencies, and retained test/document checks. Metadata and sequence can be checkpointed together.

The editor uses native keyboard controls and a narrow single-column layout. See the [local checkpoint screenshot](../../../release/pom-014e-evidence/test-editor-checkpoint.png) and [viewport verification](test-editor-verification.md).

## Presentation architecture

`IntegratedTestEditor` and `TestStepForm` are mounted in Tests. The project shell scopes local buffers by draft and existing project context. Entry forms remain local until applied. Project recovery opens the same editor. Pages dependency links identify saved pages, and the existing recorder stays above navigation. See the [component inventory](test-authoring-component-inventory.md).

## Domain and application integration

The existing `TestAuthoringDraft` and application command boundary own all durable edits. Draft v1 accepts optional metadata, explicit check decisions and an editor-base digest. Existing project and suite readers still validate committed cases. The application checks versions before saving, guards rebase against changes in the base test or referenced workflows, and commits through the existing receipt-producing storage transaction. [Editor integration](test-editor-integration-contract.md)

## Sequence and binding safety

The editor supports append, before/after insertion, replacement, movement, removal and local sequence undo. `expandTestSequence` is shared with suite lowering and binding analysis. When an edit would change a positional pytest check, the user can choose a target-bearing action or remove the check explicitly. Changes to implicit input positions or download bindings remain guarded and are reported with their original positions. [Sequence and rebinding](sequence-editing-and-rebinding.md)

## Draft persistence and recovery

Save checkpoint persists the compound change, including incomplete drafts. Local edits remain session-scoped until acknowledged. Validate is read-only and Review persists readiness. Commit is explicit and duplicate-resistant. Recovery restores acknowledged metadata and sequence IDs after restart. Version conflicts preserve local edits and block overwrites. The editor saves no captured input values, and test parameters use environment-backed datasets. [Lifecycle](test-editor-draft-lifecycle.md)

## Capability parity

Workflow-backed creation, shared dataset administration, suite membership, portable pytest edits, advanced JSON and document validation remain supported. Shared workflow definitions and existing variants are preserved during test edits. Generated automation continues to use the existing renderer and committed project data. [Consolidation and remaining paths](test-authoring-consolidation.md)

## Requirements coverage

The [traceability matrix](requirements-traceability.md#pom-014e-editor-verification) records the 50 E requirements, 45 end-to-end scenarios, and 12 architecture checks. It distinguishes browser assertions from application/domain evidence. Direct case management, sequence operations and manual steps advance the overall product requirements. F still owns integrated recording and I still owns advanced binding work.

## Architectural comparison

Graphify 0.9.127 queried D before implementation and regenerated a comparable code-only graph for E. The TypeScript import comparison found 62 modules and 238 edges before, and 64 modules and 247 edges after. Existing locator/runtime back-edges were unchanged. No new project storage writer or generator was introduced. [Graph comparison](graph-analysis/milestone-comparisons/pom-014e.md)

## Verification results

| Check | Result |
| --- | --- |
| Vitest | 106 passed, including one new domain guard test and two new application tests. |
| Build and type check | Production build and TypeScript checks passed. |
| Integrated editor Chromium | The workflow-free editor test, restart, stable sequence IDs and both generated pytest modes passed in the final packaged focused check. |
| Positional binding Chromium | The legacy fixture passes explicit rebind from action 1 to action 2 on the same final archive. |
| Chromium full regression | All 56 passed against the final extracted extension archive. The focused rerun on that archive also passed at 280, 340 and 480 pixels. |
| Python regressions | 76 passed, one Windows symlink skip. |
| Ruff | Existing 27 Python paths passed lint and formatting. |
| Package | Release helper validated the extension allowlist and manifest. Exact local ZIP SHA-256 `77c81d99173ca6d9d7c62716dea9691867fb5544200f071bb22ed1e2b6e38dc9`. |
| Documentation | Requirements, source paths, links and structured artifacts verified. |

An initial browser integration attempt blocked its own loopback server by launching pytest synchronously. The final harness runs the child asynchronously. POM-012 release status remains no-go.

## Technical debt and risks

Implicit input and document position changes remain conservatively guarded. Existing shared dataset administration and richer assertion tools remain compatibility paths. Uncheckpointed form buffers are recoverable only while the panel session is alive. The F-000 reliability work item records recorder observations and hypotheses separately.

## POM-014F handoff

Use the owning project, target test or reserved test ID, draft ID, base revision and checkpoint version from the editor/application contracts. Capture should use the existing sequence operation and target/discovery fields. Preserve the existing recording controller and add actual test ownership only at the integration boundary. Reproduce the terminal limit before changing acknowledgement behavior. [Editor contract](test-editor-integration-contract.md) · [F-000](recorder-limit-investigation.md)

## Deliverables

| Files | Purpose |
| --- | --- |
| `src/sidepanel/test-editor.tsx`, `src/sidepanel/test-step-form.tsx`, `src/sidepanel/projects.tsx`, `src/sidepanel/draft-recovery.tsx`, `style.css` | Integrated authoring, workspace selection, checkpoint resume and responsive controls. |
| `src/core/test-draft.ts`, `src/core/project.ts`, `src/application/projects.ts` | Compound draft edits, shared sequence expansion, binding decisions and protected rebase. |
| `tests/test-draft.test.ts`, `tests/project-application.test.ts`, `tests/browser/inspector.browser.ts` | Domain, application and packaged browser verification. |
| [Editor design](integrated-test-editor-design.md), [inventory](test-authoring-component-inventory.md), [consolidation](test-authoring-consolidation.md), [lifecycle](test-editor-draft-lifecycle.md), [binding review](sequence-editing-and-rebinding.md), [editor contract](test-editor-integration-contract.md), [verification](test-editor-verification.md) | Editor-specific design and evidence. |
| [Traceability](requirements-traceability.md), [architecture](target-architecture.md), [roadmap](implementation-roadmap.md), [debt](technical-debt-register.md), [risks](risk-register.md), [recorder investigation](recorder-limit-investigation.md), [milestone index](README.md) | Updated canonical docs and machine-readable companions. |
| [Graph comparison](graph-analysis/milestone-comparisons/pom-014e.md) | Before/after Graphify and source-level evidence. |

## Final status

Complete with documented nonblocking limitations. The editor and checkpoint contracts are ready for POM-014F, with F-000 open for recorder reliability investigation.
