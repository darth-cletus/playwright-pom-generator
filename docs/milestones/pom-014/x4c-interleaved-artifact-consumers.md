# POM-014X.4C interleaved artifact validation and comparison

X.4C is complete and qualified against a fresh working-tree package. X.4 remains in progress.

## Baseline and implementation

The starting branch was `refactor/project-centric-workflow` at `4f05e16`. X.4B qualified 615 unit, 63 exact-package Chromium, 92 Python and 17 processor tests, with one expected Windows symlink skip. The starting archive SHA-256 was `08f7d1595eded360fd6438f61dce22cd39b736d9f7924f729a9271b3c5bf4c64`. [X.4B evidence](x4b-runtime-artifact-lifecycle.md)

The delivered Python consumer module now serves ordered operations and existing terminal pytest. It uses invocation lookup and the existing PDF, XLSX and comparison workers. The renderer's inline checksum and worker-result handling were retired. The terminal phase and portable worker contracts remain for renderer parity. [Consumer inventory, capability and worker contract](x4c-consumer-contract.md)

The real Playwright fixture executes an ordered plan with browser actions, independent PDF and XLSX downloads, validation and comparison at their authored boundaries, and a final assertion. It exercises reused artifacts, same-boundary reorder, distinct repeated workflow occurrences, variants, and sync and async execution. Failures stop later operations, including comparison mismatch and unavailable artifacts. Cancellation waits for the active worker before cleanup.

## Acceptance coverage

| Scope | Evidence |
| --- | --- |
| C-AT-001–022 | The ordered JSON fixture passes the TypeScript plan reader. Real browser-driven Python cases use plan order and dispatch production invocation and consumer calls. Registry fault tests supply the underlying ownership and availability coverage. |
| C-AT-023–042 | PDF and XLSX validation, SHA-256, field comparison, expectation overrides and repeated consumers use the existing workers. Worker-specific coverage remains in the PDF, XLSX and comparison suites. |
| C-AT-043–064 | Tests cover PDF and XLSX expectation failure, checksum failure, comparison mismatch, unavailable artifact, malformed worker response and cancelled worker ownership. Existing invocation tests cover concurrent storage, cleanup faults and primary exception preservation. |
| C-AT-065–076 | The TypeScript gate regression verifies that the same valid ordered plan remains gated for production export. Exact-package Chromium and a separately delivered pytest example cover the generated terminal paths and external JUnit. |

## Architecture comparison

Graphify 0.9.127 analyzed 132 code files, up from 129 in X.4B. Nodes increased from 1,509 to 1,544 and edges from 5,238 to 5,348. There were 310 unique relative TypeScript imports and the same 15 cycle-participating edges in both snapshots. The new consumer module depends on the invocation API and existing workers. The workers retain independent parser and comparison boundaries, and no renderer imports an alternative authoring resolver. Retained sources and import comparison are under `graphify-out/pom-014x4b/` and `graphify-out/pom-014x4c/`.

## Package and runtime delivery

The full corrected run passed 616 unit, 63 exact-package Chromium and 100 Python tests, with one expected Windows symlink skip. Compared with X.4B, this adds one TypeScript unit test and eight Python tests. TypeScript, build, Ruff and all 17 processor tests passed.

The working-tree package is `release/pom-014x/x4c-qualified/extension.zip`, SHA-256 `10739976fff46058202358f1ba73ba1349db98b78d9aa0e273dc5d1d4315642f`. Its package evidence manifest records all ten allowlisted entries.

The separately extracted `generated-consumer-example.zip` executed a passing terminal comparison and an expected comparison mismatch through external pytest. Six delivered invocation, consumer and worker modules matched source after newline normalization and compiled. Both executions removed invocation storage. The archive directory retains the module checksums, passing and failing JUnit XML, and eight real ordered consumer and fault-fixture outcomes.

| Scope | Evidence |
| --- | --- |
| Unit | `eaa5321bc87c4aef9078d2b0843bdc1a` |
| TypeScript and build | `59ab8944da1944aaa2d28022896ab85a` |
| Ruff lint and format | `9fb14abfc34a471ca346fa0d3e91320a`, `aa24d2c4063f4389ae50257f8456850a` |
| Python | `ae2388e4e6014b238028cb8638a43b04` |
| Chromium | `8331c7f46c4b42829a7902bf54438d47` |
| Focused Chromium compatibility | `a042f4ba29e548b680127f033cf55c19` |
| Processor | `release/pom-014x/x4c-qualified/processor.xml` |
| Ordered fixture | `release/pom-014x/x4c-qualified/ordered-consumer-junit.xml` |

The first package regression exposed missing table-key environment bindings in the consumer adapter. Both terminal and ordered callers now pass their declared slots, including table keys. The four browser scenarios that had failed passed on the corrected archive.

## Handoff

X.4D owns typed runtime values and is next. X.4E owns the sync and async renderer migration and must retain plan order, worker isolation, variant ownership and capability gating. X.4F retains terminal projection retirement. X.5 retains final cross-context recovery. Formal clean-commit release qualification is separate.
