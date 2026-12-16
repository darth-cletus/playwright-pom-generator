# POM-014X.2B dataset identities

X.2B is complete and qualified against a fresh working-tree package.

## Source and scope

Implemented on `refactor/project-centric-workflow` at base commit `4f05e16`, with the X.2 foundation and earlier milestone changes in the working tree. The foundation checkpoint supplied 609 unit, 63 Chromium, 76 Python and 17 verification processor passes, with one expected Windows Python skip. Its shared document validation, sequence references, page usage, lowering cache and quota fault coverage remain in use. [Foundation checkpoint](x2-foundations-report.md)

## Authoring contract

Catalogs, backup envelopes and serialized test draft payloads use schema v3. The same storage key and version-one authoring container carry checkpoints and receipts. Historical payloads are rejected and remain in storage until an explicit operation resolves them. Backups carry committed definitions. Portable pytest and cross-document schemas retain their own existing versions.

Datasets own their columns and variants by containment. Each collection uses UUIDs unique within its category across the owning project. Typed parameters hold column UUIDs and named or implicit workflow input slots bind to column UUIDs through the test. Variants map those UUIDs to environment variable names. The PDF and XLSX override maps remain keyed by the portable document expectation slots they address. The test editor presents column and variant names while its selections and row keys carry UUIDs.

Renaming and reordering preserve UUIDs, input bindings and environment references. The pytest renderer derives portable variant identifiers from names and emits the complete dataset in authored variant order. Rename can change a pytest case label and reorder can change execution order. A variant copy receives a fresh UUID and independent value maps. Removing a variant explicitly removes that execution case, and a dataset keeps at least one variant. Tests currently consume whole datasets and have no separate variant selection. A bound column or a column with a variant value must be rebound or cleared before deletion can commit.

## Queries and persistence

`datasetReferences` identifies the test, dataset, column and referring field. `datasetUsage` derives test and variant value usage and accepts a proposed test overlay. Draft review queries the candidate, including sibling consumers of a shared dataset. A missing binding, a deleted referenced column or missing required variant value reports the stable referring test or variant and the relevant field. Catalog reads also enforce duplicate UUID and ownership constraints.

Checkpoints preserve incomplete authoring that passes the structural reader. Review checks value coverage and ownership. A new dataset receives its generated UUIDs before the ready checkpoint is saved, so prepare and commit reuse the reviewed identities. Dataset edits and test bindings commit together under the existing application lock and revision check. The dataset fingerprint protects rebase after another writer edits the same dataset. Existing receipt and retry paths remain in use.

## Architecture comparison

The same code-only scope covers 125 files under `src`, `tests`, `companion` and `scripts`. Graphify 0.9.127 with `extract --code-only` changed the graph from 1,379 nodes and 4,796 edges to 1,390 nodes and 4,846 edges. The baseline source and graph are under `graphify-out/pom-014x2/`. The X.2B snapshot and graph are under `graphify-out/pom-014x2b/`. Bounded queries found `datasetReferences`, `datasetUsage`, `workflowInputSlots`, `resolveSuite` and `candidateFor`. Source inspection confirms the authoring records stay in the catalog, draft review constructs an in-memory candidate and portable values are derived at suite lowering. The TypeScript static pass found 297 unique relative import edges and 15 cycle-participating edges in each snapshot, with no new cycle-participating edges.

## Verification

The unit regressions cover column and variant rename and reorder, owner and duplicate UUID rejection, referenced column deletion, unreferenced column deletion, and ready checkpoint recovery. The application suite exercises v3 save and reopen, backup import, atomic dataset and test writes, and preservation of unsupported v2 catalog and draft records. The existing model-independent processor qualification remains the foundation evidence.

`scripts/verify.py run full --max-skipped 1` passed 611 unit, 63 Chromium and 76 Python tests, with one expected Windows symlink skip. TypeScript, the extension build, and both Ruff checks passed. Exact-package Chromium exercised generated synchronous and asynchronous pytest, external JUnit, and the two-dataset project journey with independent UUID bindings.

| Scope | Evidence |
| --- | --- |
| Unit | `dade8ec62be34bd98c3d5084ee8a7ea3` |
| TypeScript and build | `195649384129468ea0802fa4ea868f55` |
| Ruff lint and format | `b9c681a9f4c44c66a528bda1e8ab7c8c`, `13859b6a02704eb9a809856bbdd1c283` |
| Python | `f646ff1eeaa745ae8ec7bad0e6e0739b` |
| Chromium | `11285434eb654b48a00a174e989e0e88` |
| Processor, reused | `release/pom-014x/x2-processor/processor.xml` |

The retained working-tree archive is `release/pom-014x/x2b-qualified/extension.zip`. Its SHA-256 is `c6d7c9f28fb4512ac06488353619af27a9bb28381ad458d15bb9711a6cc54d1d`. The ten allowlisted entries match the extraction and the bundle rebuilt by the verification run.

## Handoff

X.2 remains open. X.2C owns unified artifact identities and explicit consumer placement under the same in-development v3 contract. X.2D owns broader dependency and lifecycle validation, X.4 owns value precedence and runtime orchestration, and X.5 owns final-schema and real cross-context persistence qualification. Formal clean-commit release verification is a separate gate. [Requirements traceability](requirements-traceability.md#pom-014x2b-dataset-checkpoint)
