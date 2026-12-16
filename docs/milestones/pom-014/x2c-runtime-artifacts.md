# POM-014X.2C runtime artifacts

X.2C is complete and qualified against a fresh working-tree package.

## Source and scope

Implemented on `refactor/project-centric-workflow` at base commit `4f05e16` over the qualified X.2B working tree. That checkpoint passed 611 unit, 63 Chromium and 76 Python tests, with one expected Windows symlink skip. The 17 processor tests remain qualified by the foundation run. [X.2B evidence](x2b-dataset-identities.md)

## Identity and placement

Schema v3 stores one runtime record on each applicable saved test. It contains artifact definitions and their consumers. Artifact and consumer UUIDs are unique within their respective categories across the project, and the containing test owns them. An artifact carries a display name, size limit, optional PDF or XLSX profile, and a producer occurrence. A validation consumer references one artifact and can specify a checksum environment reference. A comparison consumer references its two artifacts and the named extractions and fields it compares. The PDF and XLSX profile fields and expectation slots still serve the existing workers.

Producer and consumer boundaries use expanded occurrence IDs. A direct action uses its sequence UUID and the fixed direct-action discriminator. A reusable workflow action uses its invocation UUID and local action UUID. Each artifact has a distinct download producer. A consumer uses `after` to identify the action boundary and follows every producer it needs. For consumers at the same boundary, authored consumer list order is the tie-breaker. An insertion or reorder preserves the relationship while the referenced action survives and ordering remains valid.

Artifact names can change without changing references. An individual copy receives a fresh UUID, uses an explicitly selected producer, and starts without consumers. Duplicating a test duplicates its artifact and consumer UUIDs and maps its references to the copies. The integrated editor exposes the producer, referenced artifacts and boundary, and protects referenced artifact removal. Workflow edits that change a bound producer report the dependent test and its stable binding identity.

## Validation and persistence

`artifactReferences` and `artifactUsage` provide forward and reverse facts over the test or its draft overlay. Drafts can checkpoint missing references and future execution shapes. Review reports missing or wrong-owner artifacts, missing or non-download producers, repeated producer ownership and invalid placement with the referring UUID and occurrence when available. An executable draft commits artifacts and sequence changes atomically through `projectApplication`. Rebase uses the existing test and workflow fingerprint. Catalogs, backups and draft checkpoints stay on v3 through the existing storage container, revision and receipt contracts.

## Lowering and runtime handoff

The test's separate saved download and comparison fields are retired. Suite lowering derives portable `TestDownload` or `CrossDocumentPlan` inputs for the existing pytest renderer and the standalone portable authoring tools. One terminal download and supported comparisons over trailing download actions retain their existing execution paths. Their numeric positions and portable IDs are derived. Valid future shapes get `unsupported-execution` at review and generation, preserving the checkpoint and its authored bindings. X.4 will review the derived terminal execution paths when it introduces ordered runtime execution.

Each future test or variant invocation needs its own runtime instances even when definitions share logical UUIDs. X.4 owns controlled temporary storage, availability tracking, size limits, interrupted downloads and cleanup on success or failure. Runtime paths must be independent of browser filenames and authored names. Existing worker isolation and security boundaries still apply. Runtime paths, instances, outcomes and history remain outside authoring storage.

## Architecture comparison

Graphify 0.9.127 processed the same 125 code files under `src`, `tests`, `companion` and `scripts`. The graph changed from 1,390 nodes and 4,846 edges to 1,403 nodes and 4,904 edges. Bounded queries and source checks locate the shared producer resolver, canonical reference facts and the sole suite lowering path. Unique static relative TypeScript imports increased from 297 to 298. Both snapshots have the same 15 cycle-participating imports. Source archives, graphs and the import comparison are retained under `graphify-out/pom-014x2b/` and `graphify-out/pom-014x2c/`.

## Verification

`scripts/verify.py run full --max-skipped 1` passed 613 unit, 63 Chromium and 76 Python tests, with one expected Windows symlink skip. TypeScript, the build and both Ruff checks passed. Chromium covered canonical download and comparison checkpoints, generated synchronous and asynchronous PDF, XLSX and comparison execution, and external JUnit. Unit coverage included ownership, missing boundaries, producer order, copying, unsupported execution recovery and atomic commit.

| Scope | Evidence |
| --- | --- |
| Unit | `243df707762d42f097188cff705ea33f` |
| TypeScript and build | `d4dda68f6b4a4e2a9f8af2288f4ab625` |
| Ruff lint and format | `47881095b98d47b88f5e83a6b9731150`, `5670e3a9816b4901b13de4b493bf5b41` |
| Python | `a7df7fdbc23948fa98051913ff55a1de` |
| Chromium | `1c468273ff594d9aac173e1545ff97ba` |
| Processor, reused | `release/pom-014x/x2-processor/processor.xml` |

The working-tree archive is `release/pom-014x/x2c-final/extension.zip`, with SHA-256 `328abd431fc8efc8e2c1260d52c868a6a6a981577eb3b69d38005831c179d2fe`. All ten allowlisted entries matched Chromium's extraction and the rebuilt bundle.

## Handoff

X.2 remains open. X.2D can consume the artifact dependency facts for its shared dependency and lifecycle qualification. X.4 owns interleaved execution and broader typed value semantics. X.5 owns final-schema cross-context recovery. Clean-commit release qualification remains a separate gate. [Requirements traceability](requirements-traceability.md#pom-014x2c-artifact-checkpoint)
