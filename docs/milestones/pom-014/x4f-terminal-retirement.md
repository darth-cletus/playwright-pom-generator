# X.4F terminal projection retirement

Complete and qualified on the working tree. X.4 closes for supported project execution. The final full command exited zero. The four core suites passed 341 current-checkout cases, or 833 including historical Vitest copies. The external 150 positive cases and 14 expected failures are separate. Final short status contains 51 tracked changes and 44 untracked entries.

## Readiness and inventory

Ready with portable compatibility limitations. The [X.4E handoff](x4e-ordered-renderer.md#x4f-handoff), source calls and retained evidence agree. Both modes use orderedModules, Invocation.from_plan, operation_operand, acquire or acquire_async and execute. The prior audit verified 34 ZIPs with 150 passes and 14 intentional failures including popup, negative and ordering evidence. The prior ten-entry ZIP matched its extracted files and dist. No prerequisite renderer change was needed.

| X.4E component | Responsibility to retire | Required preservation |
| --- | --- | --- |
| runtimeProjection | Infer terminal download or comparison and boundary | Historical position of trailing checks |
| lowerRuntimeArtifacts | Draft projection probe | Direct producer and consumer diagnostics |
| projectOrderedCase | Flatten ordered cases for validation and packaging | Explicit portable pytest output only |
| resolveSuite metadata mode | Catalog and detail round trips | Stable source references, input and suite limits |
| generateProject and generatePytest | Send parallel TestSuite and OrderedSuite | Ordered project input, manifest, CLI document file |
| orderedChecks, executableWorkflow and testModule | Standalone recording pytest v1 | Keep outside project dispatch |
| RecordedWorkflow.dispatch | One action on active page | Keep, no independent scheduler |

## Engineering baseline

Branch `refactor/project-centric-workflow` at `4f05e16` included the uncommitted X.4E implementation. The previous X.4E before.zip predates the renderer migration. The new local `release/pom-014x/x4f/before.zip` captures 336 tracked and nonignored working files. Its CRC passed and SHA-256 is `88b6d20e71b821720e72e0843c40cb94eb41355973e8e9e10f29cbc190ce987e`. The adjacent status.txt records paths, including the pre-existing deleted fixture. Initial short status had 51 tracked changes and 42 untracked entries. The X.4E audit matched all 141 retained code files and the package check confirmed `1858cedd8c5db7047003d2e228b239cc97924e7c986f1956c984062b45defdf7`. No commit, reset, publication or destructive Git operation was performed.

## Canonical production execution contract

1. The catalog and draft retain project schema v3. A project owns saved pages, datasets, workflows and tests. A test sequence owns direct actions, workflow calls and assertions. A workflow action occurrence combines its sequence entry and step IDs. A direct action uses its entry ID and /0. Stable targets and source references survive edits. The current-test application query returns action descriptions for display only.
2. `lowerOrderedSuite` expands the authored sequence, validates stable references and input bindings, then uses `resolveRuntimeOperations` to place producers and consumers. The same resolver reports invalid draft boundaries directly. `validateOperationOrder` checks identities, ownership and producer precedence. `validateOrderedSuite` checks names, marker, variant, slot, override, target and expansion limits without a portable TestCase. `reviewedInputs` checks popup and input rules without constructing private Page Objects. The standalone model builder alone requests generation output.
3. `trailingCheckIndex` computes one insertion index. The original X.4A semantics put final checks ahead of one final validated download or a contiguous final set of two to eight documents with extraction-compatible profiles and comparisons at the last occurrence. Other shapes keep supplemental checks at the end. Intervening assertions stay at their authored positions. This rule produces no artifact list for dispatch, no runtime phase and no persisted data.
4. `generateProject` owns page UUID, module, class and member selection. It passes an OrderedSuite and ProjectPageExports to `generateOrderedPytest`. The latter collects environment names and support dependencies from variants and operations. Shared `finishPackage` writes support files, fixture configuration, README and manifest. Its inputs contain no alternate project execution sequence.
5. `orderedModules` emits one Invocation.from_plan per row and a single loop over case operations. RecordedWorkflow dispatches one action at a time on the active page. Typed values use operation_operand. Waiting assertions, downloads and page-bound checks use the canonical class on the current receiver. Downloads identify both logical artifact and occurrence. Both terminal and interleaved validation and comparison call execute. Async awaits browser calls, acquire_async and Invocation.worker. The invocation owns mutable values, artifact storage, primary failure handling and cleanup. Runtime outputs remain contract-only. No new resolver, registry, worker, schema or execution history was added.

## Retirement disposition and compatibility

| Component | Final disposition and evidence |
| --- | --- |
| ordered-execution.ts runtimeProjection and LoweredRuntime | Removed. The check index preserves the historical boundary. The runtime receives only ordered operations. |
| project.ts lowerRuntimeArtifacts and test-draft.ts probe | Removed. Draft review directly checks resolveRuntimeOperations issues. Producer, duplicate, missing and early-consumer tests remain. |
| projectOrderedCase, projectSuite and metadata overload | Removed. Catalog read, suite validation, test details, draft inspection and project packaging take the ordered path. Saved checks retain stable source IDs. |
| pytest.ts mixed generatePytest entry | Split. Project generation has no optional plan or fallback. Standalone generation receives only portable pytest v1. Shared package creation has no action dispatch. |
| project.ts resolveSuite and portableTestCase | Explicit standalone v1 serialization for callers requesting numeric check positions and named variant maps. The ordered overload remains compatible. Neither conversion nor standalone rendering is reachable from generateProject. Unsupported portable interleaving still fails. |
| comparisonDocument | Emits optional version-one document-plans/CASE.json for external CLI use with representable comparisons. This file supplies no ordering or dependencies to pytest. |
| testModule, executableWorkflow, orderedChecks and legacy_inputs | Retained for the independent standalone pytest editor and existing workflow fixtures. This path has no project identities. The standalone workflow generator remains available. |
| Python runtime, workers, case-local wrapper, page ownership and manifest | Retained. Same-input regeneration reproduced every file in 12 reference ZIPs. |

### Architecture evidence and metrics

The before and after Graphify 0.9.127 code snapshots under `graphify-out/pom-014x4e/` and `graphify-out/pom-014x4f/` cover src, tests, companion and scripts. The latter includes source.zip, hashes, the comparison and depth-one queries with budget 1500 for generation, lowering, validation, invocation, operands, acquisition, consumers and delivery. Nodes changed from 1,641 to 1,651 and graph edges from 5,723 to 5,772. Generated Python calls are verified by AST and execution because source graphs cannot infer all embedded code.

| Metric and counting rule | X.4E | X.4F |
| --- | ---: | ---: |
| Project runtime schedulers, case operation loops | 1 | 1 |
| Project projection producers, runtimeProjection and projectOrderedCase | 2 | 0 |
| Direct source functions consuming those outputs, lowerRuntimeArtifacts, resolveSuite, projectOrderedCase and generateProject | 4 | 0 |
| Project metadata modes used as compatibility adapters | 1 | 0 |
| Mixed renderer entry points selecting ordered or standalone dispatch | 1 | 0 |
| Python projection helpers required for ordered project dispatch | 0 | 0 |
| Relative static imports, including types and fixtures | 439 | 442 |
| New production import edges | 0 | 0 |
| Static cycle-participating edges including types | 19 | 19 |
| Non-init pom_support modules for single PDF or XLSX / comparison or mixed | 5 / 7 | 5 / 7 |

Only the new ordered-export test adds static edges. No new cycle was found. The existing type coupling described in X.4E remains. The production graph now links generateProject directly to lowerOrderedSuite and generateOrderedPytest. The retained `release/pom-014x/x4f/authority.mjs` checks direct named calls and callback arguments in six TypeScript files. Its authority.json distinguishes standalone and project reachability. That bounded analysis does not resolve arbitrary dynamic calls. Vitest replaces standalone entry points with throwing functions and the external checker inspects and runs generated Python to cover actual dispatch.

### Test inventory

No tests were deleted. In tests/cross-document.test.ts the runtime-only fixture now rejects unsupported portable output conversion explicitly. The previous helper test checks renamed and copied artifacts by occurrence and consumer ID, preserves invalid-reference cases and now accepts an intervening action. The numeric step and portable assertion ID checks moved to the actual document file in tests/project.test.ts and compare with standalone serialization. The two new tests in tests/ordered-export.test.ts make portable conversion, standalone generation and private workflow modeling fail if called. They verify historical check placement, interleaving, manifest inputs, support delivery, unchanged source and rejection of an undeclared download.

tests/browser/check_ordered.py now checks exactly one invocation entry and one operation loop, stable plan equality, occurrence-based acquisition and direct sync or worker-based async consumer dispatch inside that loop. It rejects legacy calls and case-level terminal fields. The X.4D.1 and X.4E identity, AST, popup, negative, privacy and cleanup guards remain enabled.

## Capability gates and acceptance scenarios

| Scenarios | Representation and observable result required in both modes | Gate |
| --- | --- | --- |
| A, H, I | Workflow-free integer rows, shared and overlapping page scopes, canonical imports and member checks | Keep identity and dependency validation |
| B, C, D | Final PDF, XLSX and comparison cases with ordinary loop dispatch. Preserve CLI comparison JSON | Allow final positions, no terminal renderer |
| E, F | PDF then XLSX validation, nested row keys, comparison, fill and waiting title. Wrong first checksum prevents workbook acquisition | Allow supported interleaving |
| G, L | Same workflow step under distinct entries, reversed input slots, two logical artifacts, repeated first digest after second download | Preserve separate occurrence and artifact IDs |
| J | Acquire both documents in popup, check popup state, close and finish on opener | Single popup, no arbitrary tabs |
| K | Missing binding, invalid integer, missing workbook record, wrong title, comparison mismatch and failed acquisition | Stop on primary failure, verify privacy and cleanup |
| M | Single, shared, overlap, affected, repeated, popup and full scopes | Only required page classes |
| N | Unsupported portable shape, early consumer, missing producer, bad references and incompatible fixture | Reject without fallback. Existing framework stays sync only |
| O | Project v3, ordered pytest v1, portable pytest v1, worker plans and manifest | No schema migration or new output authoring |
| P, Q | Named call audit, throwing adapters, generated AST, same-input byte comparison and sync/async outcome parity | Ordered plan is the only project scheduler |

## Qualification evidence

The development archive is `release/pom-014x/x4f/extension.zip` with SHA-256 `fbcc9efee06b798d070f909b420cc045192f0677246fb33cb6ef48d96d09a929`. The retained helper calls scripts.release.create_extension, checks the ten allowlisted entries and CRC and compares every file against dist and the extraction. The browser wrapper records the absolute extracted directory in command.json. This is a working-tree development package. Formal clean-commit qualification and publication remain separate.

| Suite | X.4E | X.4F | Local run ID or artifact |
| --- | ---: | ---: | --- |
| Full Vitest discovery | 623 | 625 | 61a3a75c92474afe8dcb7d1c743c8217 |
| Current tests directory, subset of above | 131 | 133 | current-unit.json |
| TypeScript and production build | Pass | Pass | c62c54998c4c4e71a0479ea2d488c2c4 |
| Ruff check and format | Pass | Pass | ac9e944aa6404e74a7f537b6b5652438 and ce99cf9bbb66419e9d8373315a0ced7a |
| Exact-package Chromium | 67 | 67 | f18d8916b1ff43e9804646b1ea6941c3 |
| Python | 124 | 124 | 59e4d51c332e490c9e0950baed64aaf8 |
| Verification processor | 17 | 17 | processor.xml |
| External pytest, separate | 150 + 14 intentional failures | 150 + 14 intentional failures | audit.json |

Both full Vitest reports include 492 cases from old source copies under .venv. The X.4E checkout count was computed from the retained JSON paths. The X.4F checkout count was also rerun with --dir tests, giving 19 files, 133 passes and no skips. Keep the full gate for comparability. Do not add the subset to its total. The Python skip is the expected unavailable Windows symlink. The processor passed with one cache-directory warning. No skip thresholds changed.

The initial focused type check 940bb2dbe4a342868e331679545e6243 failed to narrow the combined assertion/check union. Filtering on the check property resolved it. Focused unit runs 4617dc63ad43492c91724658618a2e3d and e8ec18891e774c96a0f1aa21d79b9940 passed 623 before the two new guard cases. Final focused runs 4a24fbb4dc344e1bbcbb01099e24d9f2 and d3922ead3ffa4b1c8e3d2b8cc5773e9f passed 625 and TypeScript respectively.

### Unmodified project exports

The 34 fresh ZIPs produced 46 external JUnit reports. Each matrix matched sync and async operation records. The audit checked archive bytes against extracted files after execution, manifest mapping consistency, test IDs, report counts, cleanup and negative outcome parity. The additional parity comparison regenerated six historical projects in both modes, comparing every archive entry byte for byte against X.4E. These twelve comparison-only archives are excluded from the execution counts.

| Scope | Tests | Distinct pages | Classes | Sync passes | Async passes |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single | 1 | 1 | 1 | 2 | 2 |
| Shared | 3 | 1 | 1 | 6 | 6 |
| Overlap | 3 | 3 | 3 | 6 | 6 |
| Affected | 8 | 3 | 3 | 16 | 16 |
| Repeated workflows | 2 | 1 | 1 | 4 | 4 |
| Popup | 1 | 1 | 1 | 2 | 2 |
| Full | 9 | 3 | 3 | 18 | 18 |

- `release/verification/shared-pages-dfBoIY/` retains 14 archives and 108 passes. The module pytest imports as _pom_page_pytest and resolves to FormPage__e15f2934f35048f99295af08dc31db38. The AST checks also cover canonical construction and locator repair.
- `release/verification/ordered-vuhyvK/` retains authored models, expected plans, 12 archives, 14 positive cases and 14 classified failures. Each mode observed /pdf then /xlsx then /finish on success. Popup cases first reached /popup. A bad checksum stopped at /pdf. A missing nested binding, invalid typed input, oversized second download, missing workbook record or comparison failure stopped after /xlsx. Only the intentional title failure reached /finish before failing. The checks verify the nested key path, typed occurrence, clean invocation directories and absence of synthetic private operands, digests and temporary paths in JUnit and logs. The same PDF was validated again after XLSX acquisition.
- `release/pom-014x/x4f/scope/` retains six archives and 24 passes for selected, affected and full workflow-free integer-row cases with overlapping page pairs. `repeat/` retains two archives and four passes with variant-specific reversed inputs to the same workflow step. The ordered fixture uses project authoring records and production ZIP generation. The exact extension tests separately exercise panel flows. No fixture callbacks or generated-source edits were used to drive the exported tests.

### Reproduction

From the repository root use the documented Node and virtual environment. Evidence is local and ignored. Preserve the original directories and choose new paths for repeat runs.

1. Copy the retained qualify.py helper to a fresh evidence directory. Run `.venv/Scripts/python.exe release/pom-014x/x4f/qualify.py build` with the fresh path. Set POM_EXTENSION_DIR to the absolute extracted directory. Run `.venv/Scripts/python.exe scripts/verify.py run full --max-skipped 1`, then repeat the helper without build to compare the rebuilt dist.
2. Run `.venv/Scripts/python.exe -m pytest tests/verification -q` with fresh --basetemp and --junitxml paths. Use `node node_modules/vitest/vitest.mjs run --dir tests` for the current-directory check.
3. The browser suite runs the shared and ordered matrices. Run node on scope/scopes.mjs and repeat/repeat.mjs and the virtual environment interpreter on each corresponding run.py for the extra matrices. The retained harnesses specify their evidence roots. Change those roots in copies before regenerating.
4. Run node on authority.mjs and parity/regenerate.mjs and the interpreter on parity/compare.py and audit.py. Point copies of the audit at the new run directories. Inspect results.json, individual XML and log files and comparison.json. The byte comparison requires the retained X.4E inputs.

## X.4 closure assessment

The cumulative gate passes for supported shapes. X.4A supplies stable ordered operations. X.4B owns per-row lifecycle and cleanup. X.4C consumer execution and X.4D typed resolution pass nested, missing, falsy and failure cases. Runtime output publication remains qualified by Python contracts without a new authoring action. X.4D.1 single-class ownership holds across seven scopes. X.4E project dispatch still passes terminal, interleaved, popup and repeated-input scenarios in both modes. X.4F removes the remaining dependency on project terminal conversion and proves same-input file parity. The rebuilt dist matches the fresh extension archive. No outstanding execution requirement blocks X.4 closure. Broader editor delivery, recovery and release qualification remain separate.

## X.5 recovery handoff

The authoritative record is the current schema library plus versioned authoring checkpoints and bounded commit receipts. See src/infrastructure/projects.ts for chrome.storage.local, invalidation and the five-second Web Lock acquisition timeout. src/application/projects.ts checks library revisions, checkpoint ownership and versions, writes the library and authoring record together and recognizes duplicate commits using up to 64 receipts. A current-schema backup imports as an independent project with a fresh project ID. Review nested page, element, workflow, test, dataset, column, variant, sequence and artifact identities in their owner scope.

Rebuild plans, page bindings, generated names, manifests and packages after recovery. Never restore a prior invocation, live page, artifact path, resolved value, worker result or execution history into the project. External reports remain external.

X.5 should exercise extension reload and browser restart, simultaneous panels and windows, stale revisions, missed invalidation, interrupted editing or capture, interrupted project mutation, cancelled lock acquisition, quota and failed writes, lost acknowledgements, duplicate retries and receipt expiry. Check unreadable record preservation, conservative rebase, backup/import isolation and deterministic regeneration after a shared repair. Verify stale derived data is discarded and surviving identifiers remain bound to the correct owner. These are recovery qualification tasks. No persistence change or X.5 execution was made here.
