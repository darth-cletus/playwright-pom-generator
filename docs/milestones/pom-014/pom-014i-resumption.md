# POM-014I resumption checklist

**Ready for feature planning.** The [original I report](pom-014i-completion-report.md) describes an earlier schema and execution model. Use the [project contracts](../../project-contracts.md) for current behavior. Consult the [verification baseline](../../current-state.md) before comparing runs.

| Earlier gap | Present disposition | Evidence and next check |
|---|---|---|
| Name-based dataset columns and variants | Implemented for schema v3 | [X.2B](x2b-dataset-identities.md). Preserve owner IDs through rename, reorder, duplication and draft recovery in project and draft tests. |
| Stable artifact and source bindings | Implemented | [X.2C](x2c-runtime-artifacts.md) and [X.2D](x2d-dependency-lifecycle.md). Keep repeated occurrences distinct and reject deleted targets. |
| Terminal-only validation and multiple downloads | Implemented for supported ordered project operations | [Renderer](x4e-ordered-renderer.md), [retirement](x4f-terminal-retirement.md) and [browser checks](../../../tests/browser/shared-pages.browser.ts). Preserve standalone portable behavior. |
| Shared generated page ownership | Implemented | [X.4D.1](x4d1-shared-page-generation.md). Compare selected, affected and full exports. |
| Checkpoint, stale writer and restore guarantees | Implemented within documented limits | [X.5](x5-recovery.md). Preserve conflicts, receipt retry and explicit rebase. Additional hardening belongs to J. |
| Typed data and document authoring | Partial | [Runtime contract](x4d-value-contract.md) covers supported typed resolution. Inspect [parameter controls](../../../src/sidepanel/test-parameters.tsx) and [editor](../../../src/sidepanel/test-editor.tsx) before adding optional, default or per-artifact expectation controls. Separate unsupported model semantics from missing UI. |
| Structured assertions | Partial | [Earlier inventory](assertion-data-capability-inventory.md). Recheck PDF text, worksheet, table, range, keyed comparison and validation placement against existing workers and the editor. Preserve scalar PDF label and XLSX cell behavior. |
| Complete workflow-free authoring journey | Pending | [Acceptance scenario](workflow-free-project-acceptance.md). A runnable direct-action export alone does not prove an end-to-end editor journey. |
| Extension run history and historical schema migration | Retired or outside scope | [Boundary](authoring-execution-boundary.md) and [decisions](architecture-decisions.md). Keep JUnit and retained artifacts external. |

## Suggested order

1. Inventory the current editor controls against the [product requirements](requirements.md) and [traceability records](requirements-traceability.md). Select one unsupported authoring journey and reproduce the gap through the UI.
2. Stage the smallest structured assertion and data edits in the existing draft. Verify invalid references, binding diagnostics, review, reload and commit without manual JSON edits.
3. Exercise shared discovery and locator repair through a workflow-free test with multiple variants, ordered browser assertions and document checks. Verify stale context handling and affected-test selection.
4. Export the selected test and project. Execute unchanged sync and async packages, including a controlled failure, cleanup and external JUnit. Record the exact package and update traceability.

Keep export conflict handling with K and X.6, the remaining product gates with X.8 through X.10 and publication with release approval. This checklist records planning only.
