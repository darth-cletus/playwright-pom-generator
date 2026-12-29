# POM-014X.4B runtime invocation and artifact lifecycle

X.4B is complete and qualified against a fresh working-tree package. X.4 remains in progress.

## Baseline and implementation

The starting branch was `refactor/project-centric-workflow` at `4f05e16`, with X.4A qualified against package SHA-256 `98c0beb81142bccd131db11280006e727bcbbac873f3f4281b8972953f6d2cea`. X.4A passed 615 unit, 63 exact-package Chromium and 76 Python tests, with one expected Windows symlink skip. The ordered pytest v1 and project schema v3 contracts are unchanged. [X.4A evidence](x4a-ordered-execution-plan.md)

Generated pytest uses an invocation-owned registry and private storage. The old generated single-download and comparison storage branches now share the same acquisition, size validation, lookup and cleanup code. Project tests pass the stable identities from the ordered plan, and standalone portable suites retain case-local keys. Async and sync adapters use the same availability policy. PDF, XLSX and comparison workers stay responsible for format-specific validation. [Runtime contract, inventory and threat analysis](x4b-invocation-contract.md)

The runtime rejects duplicate or mismatched producers and makes incomplete files unavailable. It keeps existing browser action and terminal document ordering. Cancellation propagates after owned pending writes or workers are safe to release. Size limits apply after Playwright acquisition, so they do not cap peak disk consumption during the browser transfer. Forced termination can leave temporary files. [Storage and failure behavior](x4b-invocation-contract.md#storage-threat-analysis-and-failure-behavior)

## Acceptance evidence

| Scenarios | Evidence |
| --- | --- |
| B-AT-001–021 | Runtime unit tests exercise lifecycle, startup rollback, repeat invocations, declared and acquiring states, wrong producers, failed lookups and closure. |
| B-AT-022–044 | Runtime security and failure fixtures exercise generated paths, redirected destinations, non-regular files, write and permission failures, timeouts, size limits and cancellation. Existing worker path tests retain their platform symlink coverage. |
| B-AT-045–059 | Cleanup, retained primary errors and independent thread and subprocess tests. Generated fixture execution covers browser and assertion failures on the existing paths. |
| B-AT-060–072 | Exact-package Chromium generates and executes terminal PDF, XLSX, comparison and ordinary sync/async tests. Python fixtures verify plan isolation and diagnostics. Generated-package tests verify runtime delivery and external JUnit. |

## Architecture comparison

Graphify 0.9.127 analyzed the same source roots as X.4A. Classified files increased from 127 to 129, nodes from 1,439 to 1,509, and edges from 5,059 to 5,238. The addition is the invocation runtime and its Python tests. Static relative TypeScript imports remained at 310. The same 15 edges participate in cycles, with no edges added or removed. The renderer accepts narrowly scoped runtime metadata from the ordered plan, which avoids a reverse dependency on the plan module. The Python runtime uses only the standard library and accepts Playwright objects from generated tests. Workers remain independent of the registry. Architecture snapshots and import comparisons are retained under `graphify-out/pom-014x4a/` and `graphify-out/pom-014x4b/`.

## Package and Python delivery

`scripts/verify.py run full --max-skipped 1` passed 615 unit, 63 exact-package Chromium and 92 Python tests. The 16 new Python cases raised the baseline from 76 to 92 passes. The Windows symlink skip was expected. Build, TypeScript and both Ruff checks passed. All ten allowlisted files matched the Chromium extraction and the rebuilt bundle. All 17 processor tests passed.

The working-tree qualification package is `release/pom-014x/x4b-final-source/extension.zip`, SHA-256 `08f7d1595eded360fd6438f61dce22cd39b736d9f7924f729a9271b3c5bf4c64`. The sibling `package-evidence.json` records all allowlisted member hashes.

The separately generated `generated-runtime-example.zip` contains `pom_support/invocation_runtime.py` with SHA-256 `2c28e6c9a31a146068e28e5a7868f5a39736d0631ff129834410bcf3b550f19b`. The member matched the source after newline normalization and compiled as Python. The extracted project ran one real Playwright download against a synthetic loopback page, passed external pytest, and left no invocation directory. The same evidence directory retains `generated-runtime-junit.xml` and `runtime-delivery-evidence.json`.

| Scope | Evidence |
| --- | --- |
| Unit | `30681461abbc417eb657b5c6d81a95c0` |
| TypeScript and build | `44dd81b2ef4a46cb9030cd7bd9de8018` |
| Ruff lint and format | `0abf456cd0c54b0290a36dab1b08c94b`, `df56a124528040cb83f8d81afb5c46ff` |
| Python | `665d3c26cd054939837966267889035a` |
| Chromium | `28563eb4c4e444d4b378c626f93cfff8` |
| Processor | `release/pom-014x/x4b-final-source/processor.xml` |

The verification processor suite was rerun because its Python suite inventory gained invocation tests.

## Handoff

X.4C is next for interleaved validation and comparison. It can open one invocation from the ordered plan and pass logical IDs and producer occurrences to the runtime. The terminal compatibility projection still supplies the existing renderer, and project authoring and draft checks still block unsupported interleaved execution. X.4D owns typed value runtime semantics. X.4E and X.4F own later renderer migration and retirement. Formal clean-commit release qualification remains separate.
