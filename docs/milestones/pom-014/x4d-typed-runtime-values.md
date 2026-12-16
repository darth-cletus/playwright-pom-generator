# POM-014X.4D typed runtime values and binding resolution

X.4D is complete and qualified against a fresh working-tree package. X.4 remains in progress.

## Working-tree requalification

The request started on `refactor/project-centric-workflow` at `4f05e16` with 50 tracked changes and additional untracked work, including the earlier X.4D implementation and report below. The earlier qualification was 616 unit, 63 browser, 120 Python and 17 processor passes. The checkout had since gained four unit cases and two browser cases. Those changes predate this review. The X.4C counts below are historical.

The review strengthened `ordered-execution.ts` and `runtime_values.py` against ambiguous identities and mutable variant overrides. `artifact_consumers.py` preserves nested binding paths. The shared plan and tests in `tests/cross-document`, `tests/cross-document.test.ts` and `tests/invocation/test_runtime_values.py` cover browser output publication, repeated inputs, forward references, malformed keys, diagnostic context and redaction. [Slot inventory and migration targets](x4d-value-contract.md#slot-coverage-and-x4e-migration)

### Acceptance and delivery

Evidence lives under `release/pom-014x/x4d-review/`. Run the retained Node generation scripts from repository root and their corresponding Python runners with the repository virtual environment. The fixture uses local synthetic inputs and browser downloads.

| Scenario | Evidence |
| --- | --- |
| A | `project.mjs` and `exercise-project.py` build a workflow-free project with integer rows 0 and 9, a waiting value assertion, SHA-256 and PDF field and table-key checks. Unmodified selected, affected and full ZIPs passed 2, 4 and 4 cases per mode. `readback.mjs` and `readback.py` additionally declare a test-only output on the lowered fill and add a publication and second assertion in the extracted callback. Both rows passed in both modes. |
| B | Two occurrences bind distinct columns, publish the same output name under separate occurrence IDs and acquire separate artifacts. The later fill reads the first output after the second publication. Both modes passed. This uses the ordered fixture because schema v3 has no output-authoring action. |
| C | The repeated fixture publishes before download, validates the PDF, continues in the browser, acquires XLSX and compares both files. The original fixture also exercises same-boundary reorder and two variants. Four isolated passes against shipped support modules are in `ordered-{sync,async}-final.xml`. |
| D | Reference, ownership, failed output, invalid type and nested binding tests pass. `generate.mjs` and `exercise.py` verify two terminal comparison cases per mode, then intentionally fail one row per mode. Both negative JUnit files identify invalid type and omit the synthetic operand. |
| E | Both profiles use the same runtime modules. All shipped support sources in the eight unmodified ZIPs matched after newline normalization and compiled. See `delivery-results.json`, positive and negative JUnit, and the separate `*-readback.xml` files. |

### Review verification

The development ZIP `release/pom-014x/x4d-review/extension.zip` has SHA-256 `9316bca2975fa0889b574b51cb47ab388d553dd5e8e666a4451e11618126ac12`. Build with `scripts.release.create_extension`, verify the exact ten allowlisted names, CRC and bytes against dist, extract and point `POM_EXTENSION_DIR` at that extraction. Run `.venv/Scripts/python.exe scripts/verify.py run full --max-skipped 1` and `.venv/Scripts/python.exe -m pytest tests/verification`. The final rebuild, extraction and ZIP entries matched. This is development evidence only.

| Gate | Result and run |
| --- | --- |
| Unit | 621 passed, `0e499babe5894c7c8cdfb99d9a72b403` |
| TypeScript and build | Passed, `b99e51a06ed1426286aad96ce12a2dad` |
| Ruff lint and format | Passed, `23038679912c42fdb277ab01dbb90c6d` and `8ee91661fd794120a868cab78f953731` |
| Python | 123 passed, one expected Windows symlink skip, `f210ae5ba5a04f8e974e4be5bea6ff81` |
| Processor | 17 passed, `processor-final.xml` |
| Exact-package browser | 65 passed, `70a8fe5f22e84f45aecabd14bcf38958` |

The initial run caught an extra test argument, corrected before the focused 20-pass run `b0636ca7686e459d9e8b7db08168fc92`. The first browser attempt `d1577313e79945e08d8b17136e79fa2d` timed out waiting for project creation before recorder-limit capture. A temporary source snapshot added 129 duplicate tests to the second full run's unit count of 750. Moving the copy out of the repository and rerunning with a minimum of 621 and zero skips confirmed the clean count above. The second browser run `76bb60167e714efab8abfcd811ca8a74` reproduced the same project-creation timeout. The case passed alone in `b59bfb1a47c04356b1c7e9425d94841c`. The browser harness now starts a separate persistent profile for that case and reopens the shared profile afterwards. Focused verification `fd6d3c127f0a422ab2234feb186e1004` passed. The precise shared-profile trigger is unknown. No timeout, test or skip threshold was relaxed.

Graphify code-only snapshots under `graphify-out/pom-014x4d` and `graphify-out/pom-014x4d-review` contain 1,581 and 1,613 nodes. The latter has 5,624 edges. Bounded queries traced invocation setup, operand dispatch and override lookup. Comparing relative imports across source and tests including raw module targets gave 419 and 434 edges with the same 15 cycle edges. This broader scope differs from the earlier source-only comparison. The additional imports come from intervening checkout changes. This review added no production dependencies.

## Historical X.4D baseline and implementation

The starting branch was `refactor/project-centric-workflow` at `4f05e16`. X.4C qualified 616 unit, 63 Chromium, 100 Python and 17 processor tests with one expected Windows symlink skip. Its archive SHA-256 was `10739976fff46058202358f1ba73ba1349db98b78d9aa0e273dc5d1d4315642f`. Schema v3 and the ordered pytest v1 wire version are unchanged. [X.4C evidence](x4c-interleaved-artifact-consumers.md)

The shared Python resolver handles scalar, environment and ordered references, with publication and availability owned by the existing invocation. Legacy generated pytest uses that resolver and retains its existing text-input spelling and terminal execution. The ordered runtime fixtures resolve typed browser operands and keep Playwright assertions. Unsupported production interleaving remains gated pending X.4E. [Types, phase inventory and runtime contract](x4d-value-contract.md)

TypeScript lowering and the ordered reader share the document reference inventory. The Python consumer verifies the complete worker slot set, including both kinds of table keys, before resolving it. A missing slot can no longer pass through the consumer until a worker reports a generic missing expectation. Comparison semantics and worker isolation remain in the existing workers.

## Acceptance evidence

| Area | Evidence |
| --- | --- |
| Literal types, environment and browser operands | `test_runtime_values.py` covers false, zero, empty text, whitespace, null, conversions, missing values, and sanitized type errors. Ordered browser fixtures exercise typed inputs and live assertions. |
| Parameters, variants and workflow inputs | Shared ordered JSON, existing X.2 identity and duplication tests, and invocation tests exercise stable slot and column resolution, variant isolation and repeated workflow occurrences. |
| Runtime output publication and lifetime | Invocation tests cover unavailable, failed, wrong-producer, duplicate, wrong-type and closed-state outcomes. User-authored extraction-to-output mappings remain outside the current plan. |
| Nested and complete bindings | The shared fixture covers PDF and XLSX keyed table presence, expectation and checksum slots, variant overrides, TypeScript rejection of an omitted slot, and Python rejection before worker dispatch. |
| Compatibility and external results | Exact-package Chromium and separately generated pytest exercise the current renderers, workers, sanitized errors and JUnit. |

## Historical package and runtime delivery

The working-tree extension archive is `release/pom-014x/x4d-qualified/extension.zip`. Its SHA-256 is `84b06b64cd66388a2a5b5e890c6d1d51c1b8284c88f9ef5684bd0ea39846a6c0`. The entry manifest records the files passed to Chromium from the extracted archive.

The separately generated `generated-typed-example.zip` has SHA-256 `e7e942733014c4d0f067721891b13afc4ade9c059ba68909e67fac842a1b130f`. Seven shipped support modules compiled and matched their source after newline normalization. External pytest filled the browser input with integer zero and passed PDF/XLSX comparison. A second run rejected an invalid input and produced a failing JUnit entry without exposing the supplied value. The archive directory retains both JUnit files and module checksums.

| Verification | Result | Evidence |
| --- | --- | --- |
| Vitest | 616 passed | `5332d566ceb649d5a15a630e07d8de1d` |
| TypeScript and build | Passed | `d1dce830a2c74903bb5a6962b74469f1` |
| Ruff lint and formatting | Passed | `c4eeb1dab9f7434ca2ccc8968d15c147`, `8e8f130538024b31991467e7d5b46189` |
| Python | 120 passed, one expected Windows symlink skip | `4150ff0f7d1046f5bc4f0068162722de` |
| Exact-package Chromium | 63 passed | `9c9f73fd2b354554ae13446e2f8bceea` |
| Verification processor | 17 passed | `release/pom-014x/x4d-qualified/processor.xml` |
| Focused ordered typed runtime | 9 passed, also included in Python qualification | `release/pom-014x/x4d-qualified/ordered-typed-junit.xml` |

## Historical architecture comparison

The code-only X.4C baseline and X.4D snapshot cover `src`, `tests`, `companion` and `scripts`. Their graphs contain 132 and 134 files, respectively. The bounded checks traced value resolution from invocation setup through the action and consumer call sites. The static import comparison found the same 310 edges and the same 15 edges participating in existing cycles. The X.4D snapshot and comparison are retained under `graphify-out/pom-014x4d/`.

## Handoff

X.4D.1 adds the [canonical project page mapping and regression gates](x4d1-shared-page-generation.md#x4e-handoff). X.4E must preserve that mapping. It can consume ordered operation references and call the same invocation value and consumer APIs in either renderer. The renderer still owns browser action and assertion dispatch. X.4F retains terminal projection retirement and X.5 retains final cross-context recovery qualification. Formal clean-commit release qualification is separate.

| Ordered boundary | Renderer integration |
| --- | --- |
| Case and variant entry | Enter `Invocation.from_plan(suite, case, variant=...)` with the sync or async context manager. Its exit owns cleanup and preserves primary failures. Iterate `case["operations"]` in order. |
| Action, assertion and supplemental check | Pass value-bearing operations to `operation_operand` at dispatch. Use the existing Playwright action and waiting expectation APIs. For the allowed text and count operands, see the [value contract](x4d-value-contract.md#types-and-browser-operands). |
| Download | Use `acquire` or `acquire_async` with the operation's logical artifact and occurrence. |
| Validation and comparison | Dispatch through `artifact_consumers.execute`. Use `Invocation.worker` for asynchronous blocking work. Keep profile and variant slot mapping at the consumer boundary and extraction inside the delivered workers. |
| Declared runtime output | Use `invocation.values.publish` or `fail` with the exact producer operation, occurrence and declared output name. Consumers read through `resolve` or `operation_operand`. The current authoring model exposes no new producer action. |
| Packaging and capability | Ship invocation and value modules with generated pytest and the existing consumer and PDF/XLSX/comparison modules when applicable. Keep the terminal projection and gate wider production shapes until both renderers execute those shapes equivalently. |

Renderer qualification should execute extracted sync and async pytest exports with variant input, interleaved downloads and consumers, and a later typed waiting assertion. Exercise failing value resolution and assertion or comparison mismatch after acquisition, and verify external JUnit privacy and invocation cleanup.
