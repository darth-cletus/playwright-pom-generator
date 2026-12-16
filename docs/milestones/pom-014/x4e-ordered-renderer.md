# X.4E production renderer contract and inventory

Complete and qualified on the working tree. All 831 core tests passed with zero failures and one expected Windows symlink skip. The 150 positive and 14 intentionally failing external pytest executions are counted separately. The exact-package browser run passed all 67 tests including the expanded matrices. X.4 remains in progress. X.4F can proceed with the [retirement inventory](#x4f-handoff).

## Before migration

At 4f05e16 plus 50 tracked changes and 40 untracked entries, all 140 code snapshot files matched X.4D.1. The recovered archive hash matches the [baseline](x4d1-shared-page-generation.md). Local checkpoint release/pom-014x/x4e/before.zip preserves tracked and nonignored untracked files. The virtual environment provides Graphify.

Both modes enter generateProject through resolveSuite. projectOrderedCase previously blocked nonterminal artifacts at catalog read and generation. Draft review used lowerRuntimeArtifacts. The portable pytest entry uses testModule and legacy_inputs. Existing fixtures require sync. Project dispatch uses the same operation IDs in both modes, with await for async Playwright and Invocation.worker for blocking consumers.

| Family | Previous dispatch | Ordered dispatch, receiver and binding | Gate and regression |
| --- | --- | --- | --- |
| Click, dblclick, check, uncheck, clear, key, visible assert | Whole workflow method | action occurrence on current page, press reviewed key, waiting expect | Reviewed targets, project and browser |
| Fill, select, upload | Method arguments | action occurrence, operation_operand for stable parameter or workflow slot via variant column | Text conversion in runtime, typed rows |
| Navigation and popup | Generated method locals | goto or wait on active page, popup event on opener, restore on close | No nested popup or arbitrary tab switching, popup fixture |
| Title, URL, state, text, containsText, attribute, value, count | Boundary callbacks and final checks | assertion/check ID at plan position, active page or shared member, operation_operand for environment, parameter or count literal | Waiting Playwright expectations, shared exports |
| Reuse and datasets | Expanded sequence with eager variables | invocation per case and variant UUID, separate entry/step occurrences | Repeated workflow and two rows |
| Download | Terminal acquire | logical UUID and occurrence, active member click | Single producer per occurrence, repeated acquisition |
| PDF, XLSX, binary | Terminal validate | validate consumer ID, execute with variant, checksum and [nested slots](x4d-value-contract.md) | Worker profile and byte limits, failure cleanup |
| Comparison | Terminal compare_plan | compare ID and explicit requires pair via execute | Supported extraction fields, earlier artifact after later acquisition |
| Outputs | Runtime only | Invocation.values.publish/fail and resolve | No authorable producer or artifact-derived browser operand, contract tests only |

## Execution contract

The project suite, selection and affected-test paths enter `generateProject`. It asks `resolveSuite` for ordered pytest v1, resolves shared targets by expanded occurrence and assertion identity and emits each required Page Object once. `ProjectPageExports` retains the X.4D.1 member and alias mapping. The action and check arrays bind the corresponding plan operations during generation. Dispatch branches match stable IDs. Their physical order in Python has no effect on scheduling.

`generatePytest` calls `orderedModules` for a project. It embeds a case-local ordered suite, parametrizes its variant records and enters `Invocation.from_plan` with the selected UUID. The sole scheduler is the loop over `_case["operations"]`. Each iteration sends one action to `RecordedWorkflow.dispatch`, runs one waiting expectation, acquires one download or executes one consumer. A workflow wrapper holds only an invocation-local opener and active page. The renderer constructs canonical classes on that receiver at use time. A reviewed open click uses expect_popup, a closing action closes the popup if necessary and restores the opener. Unconfigured recorded navigation remains observational. A standalone profile can specify initial navigation. The existing Page fixture remains synchronous.

Action emission reuses `python.ts` operation formatting, including profile timeouts, select_option, set_input_files and press. A page assertion uses the live page. An element assertion or source-bound supplemental check uses the mapped member. The pre-existing explicit-locator supplemental check has no project target and keeps its authored locator. The shared expectation mapping covers visible, hidden, attached, absent, checked, enabled, disabled, text, containsText, attribute, value and count. Absent waits for zero. URL and title use page expectations. Dispatch resolves operands only when reached. [X.4D](x4d-value-contract.md) owns text conversion, integer count validation, declared outputs and failure categories. Parameter UUIDs and workflow slots resolve against the invocation's selected dataset columns. Document expectation variables, table keyVariable, keyVariables entries and checksum references stay with the worker binding and validation APIs. The browser renderer never reads an environment value directly. The standalone fixture retains its base URL setup.

The generated definitions lookup contains immutable plan metadata only. Invocation owns files and registry state. Acquisition uses the exact artifact and occurrence with the current Page and shared member click. The sync renderer calls execute directly. Async uses acquire_async and awaits Invocation.worker for each consumer. Both pass the selected variant and defer environment lookup to runtime defaults. Consumer checks use explicit logical dependencies, including repeat validation of a prior PDF after workbook acquisition. Invocation context exit handles cleanup on success and exception. Runtime exceptions retain their redacted categories. Browser expectation failures identify the method and operation without the Playwright exception text. Other browser exceptions report a generic reviewed-action failure. External pytest owns reporting.

Both modes ship the invocation and value modules. Artifact operations add consumers. Profiles select PDF and XLSX validation, and comparison includes both formats and the comparison worker. Manifest environment names include validation operands and variant overrides. Portable document plans remain available for representable terminal comparisons. Existing fixture users must supply their framework Page fixture and install the documented dependencies. No new runtime package or schema version was added.

## Capability gates and acceptance

| Scenario | Prior restriction or behavior | Project representation and evidence for both modes | Disposition |
| --- | --- | --- | --- |
| A, B | Whole method and callbacks | Single and three workflow-free tests share the repaired field across rows | Ordered actions and checks |
| C | Dependencies split across sequences and checks | AB, AC, BC overlapping scopes plus three workflow-free tests downloading on A/B/C and filling and checking on B/C/A | Preserve UUID mapping and aliases |
| D | Expanded workflows invoked as a batch | Shared repeat scope and two get_report entries using the same saved workflow step IDs | Separate occurrence dispatch |
| E | One terminal PDF | First get_report yields PDF, checksum and field/table validation. Bad checksum prevents workbook request | Allow interleaved validation |
| F | One terminal workbook | Second get_report yields XLSX with row-specific nested keyVariables and date check. Missing row prevents finish | Allow interleaved validation |
| G | Adjacent suffix downloads and terminal comparison only | Compare PDF effective against XLSX starts, then validate PDF again, fill progress and wait for title. Inverted comparison stops before finish | Allow valid ordered comparisons |
| H | No later consumer of earlier independent production | One shared link switches format on each workflow call. Rechecking first digest after second download detects last-file substitution | Allow repeated production with distinct logical IDs |
| I | Popup confined to a method | Shared popup fixture plus ordered popup scope with both acquisitions inside popup and finish on opener | One popup at a time, no arbitrary tab selection |
| J | Eager input resolution | Removed nested key after acquisition and invalid integer on later fill. Check path and occurrence respectively | Runtime errors retained |
| K | Terminal mismatch only | Missing workbook key, inverted comparison and wrong title. Loopback requests distinguish failure before finish from failure after finish | Preserve primary failure and privacy |
| L | Acquisition failures | Oversize second download after successful first download | Reject failed producer, no subsequent action |
| M, N | Selection and execution mode | Seven shared scopes, matching IDs and independently extracted projects | Preserve scope, variant and mode isolation |
| O | Terminal consumers | PDF, XLSX and portable two-document comparison, plus parameterized shared suites | Ordered dispatch, portable compatibility retained |
| P | Unsupported shapes | Portable resolveSuite rejects interleaving. Draft rejects consumer before producer. Project rejects undeclared downloads. Output producers remain contract-only | Keep ownership, reference, profile, popup, fixture and unsupported output gates |

The editor still offers its existing controls. The fixtures use saved project records through readProject, generateProject and pytestPackageZip. They do not add authoring controls. Existing exact-extension browser tests exercise the panel and exports. The additional ordered matrix exercises the production project API and uses Chromium via the extracted Python projects. It does not drive every fixture through the panel. The X.4D adapter tests remain the evidence for published, failed and unavailable runtime outputs. The new invocation test verifies that a failed output in one row cannot mask a later zero.

## Architecture comparison

Graphify 0.9.127 code-only snapshots under `graphify-out/pom-014x4d1` and `graphify-out/pom-014x4e` cover src, tests, companion and scripts. The new directory holds source.zip, hashes, comparison and bounded depth-one queries for generation, projection, runtime values and artifact dispatch. Nodes changed from 1,629 to 1,641 and edges from 5,678 to 5,723. Direct inspection and extracted execution verify the Python calls embedded in generated strings. The graph alone cannot establish those runtime relationships.

Static relative imports increased from 438 to 439. Including types, cycle-participating edges increased from 15 to 19. The new pytest.ts import of OrderedCase and OrderedSuite closes a direct loop with ordered-execution.ts and an indirect one through runtime-artifact.ts. TypeScript transpilation confirmed this type-only import disappears. No new executable import cycle or dependency was introduced. The type coupling remains a maintenance consideration. Reusing the plan type avoids a separate renderer metadata interface.

## X.4F handoff

- Keep the ordered plan, stable occurrence IDs, project page ownership and invocation/worker contracts. Preserve the shared and ordered AST, ZIP, negative, cleanup, privacy and terminal tests.
- `resolveSuite` without an explicit format still requests portable TestCase projection. `projectOrderedCase` also supplies metadata for catalog validation, application test details and project packaging. Its metadata mode permits ordered shapes and retains representable terminal document options. X.4F should separate these metadata needs from legacy TestCase conversion before retiring it.
- `runtimeProjection` still supplies the historical pre-download boundary for terminal checks in lowering. Preserve this ordering explicitly while removing projection dependence. `lowerRuntimeArtifacts` still distinguishes invalid references from unprojectable shapes for draft review. Replace this dependency with direct reference validation.
- The portable nonproject `generatePytest` path retains testModule, orderedChecks, executableWorkflow, legacy_inputs and terminal validate/compare_plan. It has no project UUIDs. Preserve its public compatibility when removing project adapters. Standalone recording generation remains separate. Project execution has no fallback to this path.
- Keep unsupported producer, missing binding, wrong-owner, invalid profile and browser-context gates. Final schema and recovery work remain with X.5. No release, publication or X.4F changes are included.

## Qualification evidence

Branch `refactor/project-centric-workflow`, HEAD `4f05e16`. No Git checkpoint was needed. The 334-file local snapshot includes the existing project, runtime, engineering and milestone work and excludes ignored build and evidence trees. Its CRC passed and SHA-256 is `b29caa65cec13d3860935effd723c46b9be48a74da5e5cc69c04732ef007b268`. The initial tracked deletion of legacy-library.json remains. Final short status has 51 tracked changes and 42 untracked entries. The added tracked modification is workflow.ts. The two new untracked entries are this report and check_ordered.py. No push, release commit or publication.

### Reproduction

Use Node and the repository virtual environment as described in AGENTS.md. From the root, run `.venv/Scripts/python.exe release/pom-014x/x4e/qualify.py build` in a fresh evidence directory with the retained helper copied there. It calls scripts.release.create_extension and checks all ten allowlisted entries, CRC and byte equality. Set POM_EXTENSION_DIR to the absolute extracted directory. Run `.venv/Scripts/python.exe scripts/verify.py run full --max-skipped 1` and repeat the helper without build to compare the rebuilt dist. Run `.venv/Scripts/python.exe -m pytest tests/verification -q` with a fresh --basetemp and --junitxml report. The retained development package is `release/pom-014x/x4e/extension.zip`, SHA-256 `1858cedd8c5db7047003d2e228b239cc97924e7c986f1956c984062b45defdf7`. Sandbox esbuild could not read the parent directory. The approved build and browser run used normal local access. The processor emitted a pytest cache warning.

| Suite | X.4D.1 | X.4E | Evidence under release/verification unless noted |
| --- | ---: | ---: | --- |
| Unit | 623 | 623 | 6d7faf15073344d0a4c385716c303694 |
| TypeScript and production build | Pass | Pass | 132be2c0261242488e5b6967109ed4d8 |
| Ruff lint and format | Pass | Pass | 3f2bcbb3b5a1457e9bc0112b75d37f15 and 0d2c512e23b2429180894d55afa02a6d |
| Python | 123 | 124 | e27cc8b311bc410693bbe8eaea29ac0a, one expected Windows symlink skip |
| Exact-package Chromium | 66 | 67 | c34f25cddd014cea8e5668c93adad53d |
| Processor | 17 | 17 | release/pom-014x/x4e/processor.xml |
| External generated pytest | 108 | 150 passes and 14 intentional failures | 34 archives, 46 JUnit reports. Separate from core totals |

### Structural and production evidence

- `release/verification/shared-pages-Iu0OVA/` contains the expected ownership sets, AST results, ZIPs and reports. For each mode, single, shared, overlap, affected, workflows, popup and full scopes respectively passed 2, 6, 6, 16, 4, 2 and 18 cases. Class counts equal unique page counts of 1, 1, 3, 3, 1, 1 and 3. The reserved pytest module imports as _pom_page_pytest and maps to FormPage__77b95c99c5594f35b16272bc1e9d259a.
- `release/verification/ordered-6A8tt5/` retains authored projects, expected plans, ZIPs, manifests, logs, results.json and external XML. Run the browser wrapper with --match "ordered project documents" --min-executed 1 --max-skipped 66 to repeat only that case. Repeated download clicks produced /pdf then /xlsx. A bad first digest stopped after /pdf. A missing nested binding reported checks[1].target.keyVariables[0]. The missing row, invalid integer, oversize second download and comparison mismatch also prevented /finish. Only successful comparisons and the deliberately wrong title reached /finish, where the asynchronous page update exercises waiting. The popup run added /popup before the downloads and finished on the opener. Each mode passed seven positive rows and classified seven intentional failures. Each run checked cleanup under the invocation parent and absence of synthetic sensitive operands, digest and local paths in JUnit and console output.
- `release/pom-014x/x4e/scope/` contains the additional authored project and reproducible harness. Run node on scopes.mjs and the virtual environment interpreter on run.py from the repository root in a fresh copy. The three workflow-free tests use overlapping page pairs and integer rows 0 and 9. Two validate PDF before fill. One validates binary checksum after fill. Selected, affected and full exports passed 2, 4 and 6 rows per mode. The unused page was absent.
- `release/pom-014x/x4e/repeat/` retains repeat.mjs and run.py. One saved fill step runs twice with implicit workflow slots value_1 and value_2 and a waiting value check after each call. Two rows reverse the inputs 0 and 9. Both rows passed in each mode. The audit confirms the same workflow step ID and distinct occurrence IDs.
- `release/pom-014x/x4e/audit.py` checks original ZIP bytes against all extracted files, stable page mappings across scopes, AST-embedded ordered case equality across modes and equality to the separately retained document plans, JUnit totals, expected failure parity and code snapshot hashes. Results are in audit.json. All evidence stays local.

### Investigation log

The first type check 98d4741a938848bf8775b8e71a2471b5 exposed unreachable metadata in the old path. Unit run 5023adbd86fc4937b36948e441a0b388 had two obsolete rejection expectations, now replaced by commit and invalid-order tests. Build 01f3b267cc9049deb3ce1c454a054b51 caught chained Vitest matchers. Build 7f1074ae1a1a43bfb1024d1c8aafac60 hit the sandbox denial. Fixture generation runs 157a7e4f619548dbb7e710bd12c1924c and 891a08546c26437c81f2aa7f29c99ee9 preceded the external checker and failed at its missing file. Focused run 7c140324b0c546beb319d5a859859757 established the missing workbook row category as missing, distinct from an assertion mismatch. Corrected focused runs 7ed4284c6694426ba965b80c618064fc and 697ad41d0c5c43a29387fe1fed267b63 passed the shared and ordered matrices respectively before the final expanded checks.
