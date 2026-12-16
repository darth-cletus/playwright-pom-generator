# POM-014X.2 foundation checkpoint

**Status. Partial.** X.2 remains open. This change lands shared validation and reference-query work plus an initial storage fault case. The mandatory v3 identity and lifecycle gates remain outstanding.

## Baseline and scope

Work began on `refactor/project-centric-workflow` at `4f05e16`, with POM-014I, POM-ENG-001 and the X.1 documentation in the working tree. The index was left intact. The initial X.1 inventory was reconstructed from its retained source archive and the two unchanged engineering files, and all 128 baseline file hashes matched. Existing working-tree changes were preserved.

## Implemented foundations

- `readCrossDocumentConfiguration` in `src/core/cross-document.ts` validates artifacts and comparison configuration for both authored source references and portable positions. The project reader no longer constructs synthetic download steps. The portable reader still checks reviewed actions and terminal placement because that remains the executable contract.
- `resolveDocumentProducers` in `src/core/project.ts` resolves a source against the owning test's expanded occurrences. It distinguishes missing, non-download and reused producer occurrences. Candidate draft review reports the artifact ID and source occurrence for those cases. Project lowering uses the same check and derives portable positions. Existing authoring and portable formats still use their present artifact structures.
- `sequenceReferences` derives direct workflow and shared-target references, retaining the original sequence entry IDs. Workflow lookup, draft review, and `pageUsage` reuse it. The app and Pages consume one page usage query for direct and workflow-transitive users, and use those results for deletion controls. Catalog suite validation reuses per-test lowered cases while retaining suite-level checks. Broader parameter, dataset, assertion and artifact dependency traversal and the separation of integrity from generation readiness remain open.
- The existing `ProjectStore` fault fixture now simulates quota rejection during commit. The test verifies that the acknowledged checkpoint and catalog remain unchanged, a reloaded retry commits once, and another retry returns the existing receipt. Existing lock, competing revisions, rejection and lost-acknowledgement tests remain. X.5 still owns final-schema recovery, real cross-context faults and backup/restore qualification.

## Version boundary and remaining identities

Catalog, backup and draft remain v2 in this checkpoint. For the incompatible identity changes requested for X.2, the intended v3 boundary is the catalog and backup envelope through `projectSchemaVersion`, plus the serialized draft payload read by `readTestDraft`. The storage key and authoring envelope can stay unchanged if their container and transaction contracts stay unchanged. Unsupported catalog and draft payloads should be rejected and retained in storage. Portable pytest and cross-document formats are derived consumers and only need new versions if their own contracts change. No migration or dual catalog reader is proposed.

Stable dataset column and variant identities, canonical unified artifacts and explicit consumer placement are outstanding. Preserve producer occurrence identity across repeated workflow invocations. Before removing the terminal persisted structures, establish a single authored artifact collection with test ownership and explicit consumer IDs. Drafts must be able to recover an incomplete authored shape. Generation must reject unsupported execution shapes without discarding checks. General interleaving and runtime isolation across test and variant executions remain X.4.

## Architecture comparison

The before and after code-only Graphify snapshots cover the same 125 classified code files under `src`, `tests`, `companion` and `scripts`. The graph changed from 1,371 nodes and 4,774 edges to 1,379 nodes and 4,796 edges. A static production TypeScript import scan found 303 relative imports and 15 cycle-participating edges in each snapshot with no new cycle-participating imports. Bounded Graphify queries located the new project and cross-document entry points. Source confirms they share read-side facts and validation and leave `projectApplication` as the sole catalog transaction owner. Source archives and graphs are retained under `graphify-out/pom-014x2/`.

## Verification

`scripts/verify.py run full --max-skipped 1` qualified. All 609 unit tests and 63 Chromium tests passed. Python passed 76 tests with the existing Windows symlink skip. The 17 processor tests passed separately. The build includes TypeScript and both Ruff checks passed. Chromium covered generated sync and async pytest and external JUnit. No unexpected failures or skips remained.

| Scope | Evidence |
| --- | --- |
| Unit | `3a77369329ea441f8c15285070cd1a92` |
| TypeScript and build | `da1fe1a3bc2543018f3fdbd40b5ab77e` |
| Ruff lint and format | `4b18a157d6e5496998518e020359690c`, `c5271c822198457882e6c68c1008a732` |
| Python | `ff339a00fe0e41d1b8c430e170f7d590` |
| Chromium | `39909d5e40ba441d984798c68f1afa69` |
| Processor | `release/pom-014x/x2-processor/processor.xml` |

The current-source working-tree archive is `release/pom-014x/x2-foundations/extension.zip`, SHA-256 `80743ca965b052bdaf149c6ee0c764e026e02858b50da30fb6030590267a377a`. All ten allowlisted members matched the bundle rebuilt during regression and the exact directory used by Chromium. The formal clean-commit release gate remains open.
