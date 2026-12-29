# X.4C artifact consumer execution contract

## Execution inventory and capability

| Path | X.4C behavior |
| --- | --- |
| Ordered pytest v1 runtime | Execute each operation at its existing position in the canonical case array. The verification harness supplies browser actions and assertions and invokes the production download and consumer APIs. |
| Generated single terminal download | The existing renderer acquires through `Invocation` and delegates checksum, PDF or XLSX validation to the shared consumer module. |
| Generated trailing comparison | The existing renderer retains its terminal phase and portable comparison payload. Worker aliases resolve to invocation-owned logical artifacts. |
| Interleaved production generation | Draft inspection retains ordered intent. The renderer still reports `unsupported-execution` at review and generation. |
| Typed runtime values | Ordered consumers accept existing environment-backed expectations. Runtime-produced value bindings remain reserved for X.4D. |

Generated pytest and the test harness share `artifact_consumers.py`. The module consumes a single operation at a time and never schedules actions, chooses placement, or resolves authoring definitions. The catalog, ordered plan and runtime invocation remain separate. Portable schemas are unchanged.

## Operation contract

Open one X.4B invocation per test and variant. Acquire against the authored logical artifact and producer occurrence. For an ordered `validate` or `compare` operation, call `execute(invocation, operation, definitions, variant, environment)`. Definitions are the logical declarations from the validated plan's download operations. Callers supply the same variant's environment resolver. The ordered caller dispatches one operation at a time in the plan array's existing order. Same-boundary consumers run in authored list order, with no implicit retry.

`validate` obtains the available file through invocation lookup. It checks optional SHA-256 and invokes the existing PDF or XLSX worker with the profile and resolved expectation slots. Slot declarations include table keys and expected values. Ordered validation reads those declarations from the plan. The generated terminal path uses the existing profile query for the same slots. `compare` obtains both files through lookup, then adapts the logical IDs to worker-local aliases. The compare projection retains named extraction and field mappings and field presence checks admitted by the existing comparison worker. Value expectations stay with the validation consumer. `compare_plan` also serves the existing terminal renderer without changing its batch semantics.

## Worker and failure handling

The existing workers own parsing, normalization, resource bounds and process isolation. A validation error retains the worker's safe description and the consumer's logical identity. Comparison mismatch, extraction failure and configuration failure retain their distinct worker outcomes. Artifact acquisition and availability failures remain distinguishable. A missing input, malformed result or worker exception fails the operation. Messages exclude file paths, environment values and extracted content.

An available artifact can feed multiple consumers and remains owned by the invocation. A failed consumer does not delete or replace either artifact. Its exception stops the sequential caller before later actions. The invocation cleans up on exit. The async caller invokes `await invocation.worker(execute, ...)` so the same worker and result handling run off the event loop. Cancellation propagates after the owned worker releases its files, preserving the existing cleanup boundary.

## Handoff

X.4D can extend the environment binding seam with typed runtime values while preserving logical artifact IDs and availability. X.4E must consume the canonical order, pass the same variant and invocation to each operation, and preserve fail-fast behavior and external pytest/JUnit. The production generation gate can be lifted only for shapes executed by the migrated renderer. X.4F owns retirement of the terminal projection once both modes achieve parity.
