# POM-014X.4A ordered execution plan

X.4A is complete and qualified against a fresh working-tree package. X.4 remains in progress.

## Baseline and implementation

Implemented on `refactor/project-centric-workflow` at base `4f05e16` over the X.2D working tree. The X.2D archive and graph supply the baseline of 614 unit, 63 Chromium and 76 Python passes with one expected Windows symlink skip. [X.2D qualification](x2d-dependency-lifecycle.md)

`resolveSuite` now lowers each test into an ordered plan that combines resolved browser actions, checks, artifact operations and explicit value bindings. It reuses sequence expansion and the existing producer and ownership checks. A typed case template retains test, dataset, parameter and variant identities, while an independent ordered pytest v1 document transfers the plan without runtime state. The selected draft can expose its plan through `inspectDraftExecution` without changing committed state. The existing project reader retains its per-test portable-case reuse.

The terminal download and comparison lowerer now projects from ordered artifact operations. The supported synchronous and asynchronous pytest paths still use their existing portable inputs and workers. Interleaved operations retain authored order in the plan and report unsupported execution at review or generation when the current renderer cannot preserve that order. [Execution inventory, contract and retirement conditions](x4a-execution-contract.md)

## Acceptance evidence

| Scenarios | Automated evidence |
| --- | --- |
| A-AT-001–010 | Ordered workflow-free and duplication regression in `project.test.ts`, repeated invocation and reorder regressions, and the X.2D multi-owner copy fixture. |
| A-AT-011–025 | Ordered interleaving and consumer-order regression, canonical project comparison packaging, and existing producer, boundary, ownership and terminal validation tests in `cross-document.test.ts` and `test-draft.test.ts`. |
| A-AT-026–035 | Typed parameter, count-zero, variant, environment and runtime-output round trips in the ordered fixture. Empty string, false and null are interoperable literal payloads at the contract level. Schema v3 has no general literal or runtime-output authoring. |
| A-AT-036–044 | Malformed plan, invalid dependency order, draft inspection, recovery, repeat serialization and unsupported renderer regressions. The existing reader reuses already lowered cases for saved suites. |
| A-AT-045, 053–055 | Ordered project fixture rejects an unknown discriminator, checks stable diagnostic sources, retains the input and checks serialized output for runtime state. |
| A-AT-046–052 | Existing portable pytest, comparison-worker and exact-package Chromium acceptance, including workflow-free sync and async execution and external JUnit. |

## Architecture comparison

Graphify 0.9.127 analyzed the same source roots. The two new modules increased classified files from 125 to 127, nodes from 1,412 to 1,439 and edges from 4,942 to 5,059. Static relative TypeScript imports increased from 297 to 310. Both snapshots contain the same 15 cycle-participating edges. The plan and projection depend on existing action and document validators. Canonical runtime artifact types live in a type-only module shared with authoring. No renderer or Python worker resolves authoring data through a new path. The snapshots and import comparisons are retained under `graphify-out/pom-014x2d/` and `graphify-out/pom-014x4a/`.

## Verification and package

`scripts/verify.py run full --max-skipped 1` passed 615 unit, 63 exact-package Chromium and 76 Python tests, with one expected Windows symlink skip. The baseline had 614 unit tests and the same Chromium and Python totals. TypeScript, build and both Ruff checks passed. All ten allowlisted archive entries matched the rebuilt bundle and the exact Chromium extraction.

| Scope | Evidence |
| --- | --- |
| Unit and final contract assertions | `c47891208f4242fd8e059e1beb4e45f0`, `4551b59115504e8796bc86bf471a7f12` |
| TypeScript and build | `b8dab10be7b7405cac3646b64f7bd13a` |
| Ruff lint and format | `5260fea92aa6474691de4cd48aa05fcf`, `1d12599f1ab241159b29d5f24c08bcca` |
| Python | `c60bd1602d9f40f8bbd55194d4eff097` |
| Chromium | `1dd48361681e4df2bf17ab0a10bea75e` |
| Processor, reused | `release/pom-014x/x2-processor/processor.xml` |

The processor and its verification contracts were unchanged. The working-tree archive is `release/pom-014x/x4a-final/extension.zip`, with SHA-256 `98c0beb81142bccd131db11280006e727bcbbac873f3f4281b8972953f6d2cea`. The sibling `package-evidence.json` records each allowlisted entry hash.

## Handoff

X.4A supplies the ordered document and logical dependency declarations. X.4B owns per-invocation resources, artifact availability and cleanup. X.4C owns interleaved document execution, X.4D owns typed value resolution, X.4E owns renderer integration, and X.4F owns parity-based retirement. X.5 retains final cross-context recovery. [Runtime context contract](x4a-execution-contract.md#runtime-handoff)
