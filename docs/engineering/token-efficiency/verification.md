# Structured verification

Use the repository Python environment from the repository root. The wrapper calls existing runners, keeps stdout and stderr separate, and requests built-in JSON or JUnit only for test suites. Existing product behavior and CI gates remain intact. CI adds the processor tests.

```text
python scripts/verify.py run unit
python scripts/verify.py run browser --match PDF-to-XLSX --min-executed 1 --max-skipped 62
python scripts/verify.py run python --match contract --min-executed 1
python scripts/verify.py run types
python scripts/verify.py run lint
python scripts/verify.py run format
python scripts/verify.py run build
python scripts/verify.py run full --max-skipped 1
python scripts/verify.py run package --candidate release/<candidate> --commit <sha>
python scripts/verify.py run full --candidate release/<candidate> --commit <sha> --max-skipped 1
```

`full` runs unit, build, Ruff lint and format, Python tests and Chromium. With a candidate, it calls the existing release verifier, extracts its verified archive into that run's evidence directory and points Chromium at the extraction. A package failure blocks the browser leg. Without a candidate, use the default `dist/` build or manually set `POM_EXTENSION_DIR` to an already verified extraction. CI audit and any required manual Chrome or Edge verification still apply. Use the actual expected selected count for `--min-executed` and an explicit upper bound for `--max-skipped`. The examples' skip limits reflect observed scopes. They are not permanent suite counts. The unit and browser reporters count filtered and skipped cases together for name-filtered runs. For discovery-only tasks, use the runners' discovery commands directly.

## Evidence and qualification

Each command gets a new run directory under ignored `release/verification/<run>`. It contains `command.json`, `stdout.log`, `stderr.log`, applicable reporter data and `result.json`. `--screenshots` points the existing browser harness at that directory. Existing browser artifact settings remain valid. The package command retains the verifier's archive path in stdout. Keep the verified ZIP and its release evidence in their original location.

The result records suite, run ID, original exit code, result, runtime, processing time, outcome counts, anomalies, failure groups and evidence directory. JSON `null` represents unavailable metrics. Vitest does not independently report expected failures and unexpected passes in this JSON contract. For name filtering it exposes a combined skip/filter count. Pytest reports skipped and expected-failure nodes through JUnit. Its quiet terminal summary supplements explicit deselection and unexpected-pass counts. Python's executed count covers cases with a pass or failure outcome. Expected failures may run or be suppressed by pytest and are counted separately. Setup errors are also separate. Test counts qualify supplied expectations rather than relying on historical totals.

Fresh run directories and report file timestamps prevent a previous report from qualifying a new run. Report structure and counts are checked against recorded outcomes. Nonzero exit, execution below the minimum, missing or malformed evidence, stale evidence, unacknowledged skips, unexpected passes, timeout and process termination all fail qualification where applicable. An interrupted build cannot qualify stale `dist/` as the full run's browser build.

## Progressive inspection

```text
python scripts/verify.py summary <run>
python scripts/verify.py groups <run> --offset 5
python scripts/verify.py group <run> 2 --offset 0
python scripts/verify.py test <run> "<affected test identity>" --start 1
python scripts/verify.py evidence <run> stderr --start 25 --lines 10
```

Group pages show five representatives up to 420 characters each. Group details page affected IDs ten at a time. A specific test can retrieve a ten-line, 2,000-character report excerpt. Evidence windows allow up to 30 lines and 2,400 characters. Omission and truncation markers point back to the retained evidence. These are character limits, not token counts. Grouping matches failure kind, message and source where available. Temporary paths are normalized. Meaningful assertion values and whitespace remain in the grouping key.

The wrapper redacts common passwords, token and cookie assignments, authorization headers and resolved values from conventionally named sensitive environment variables. Add `--redact-env VARIABLE` for fixture-specific secrets at execution and when retrieving raw excerpts. Run IDs and local reports are for engineering use. Reports and raw logs may still hold sensitive data and should stay local. Redaction is best-effort, especially for encoded values, unlabelled recorded data and values unavailable to the retrieval process.

## Processor tests

Run `python -m pytest tests/verification` with your local Python environment. These tests require locked Node dependencies and exercise real Vitest collection, synthetic Vitest and JUnit reports and bounded subprocesses. Real unit, focused Chromium and targeted Python runs use the same commands above. [Output measurements](te-b-results.md)

## Targeted verification matrix

For an isolated change with understood callers, use the smallest applicable test scope and check the relevant production entry point. Set a meaningful selection with `run unit|browser|python --match <pattern>` and verify the executed count. Use broader regression for shared contracts, cross-layer or uncertain impact, and milestone qualification. Include build verification for production TypeScript changes. Required acceptance journeys, exact-package regression and manual gates still apply.

| Change | Focused evidence | Broader trigger |
| --- | --- | --- |
| Domain models and validators | Project, locator, draft and document-profile unit cases | Schema, shared locator operations or validation semantics change |
| Application commands | `tests/project-application.test.ts` cases for affected mutation, query or conflict | Command shape, project invariants or revision enforcement change |
| Persistence and recovery | Draft serialization and application tests, then a browser checkpoint/reload case for lifecycle changes | Storage, schema, atomicity, concurrency or recovery contracts change |
| Recording | Capture and draft unit cases plus the relevant trusted-input Chromium journey | Capture ownership, insertion, navigation or recording transport changes |
| Discovery and shared locator maintenance | Capture discovery and application tests plus the relevant scan, reuse, repair or removal journey | Selection, matching, permission or shared-reference behavior changes |
| UI components | Focused Chromium interaction, including responsive and accessibility evidence where relevant | Shared editor shell, lifecycle or navigation changes |
| Generation | Python and pytest generation unit cases, then generated sync and async execution when semantics change | Ordering, profiles, package layout or shared renderer changes |
| Python runtime workers | Targeted pytest, Ruff lint and format. Exercise generated runtime when output semantics change | Shared worker normalization or runtime contract changes |
| Verification infrastructure | Processor tests, one representative real runner, and a failure retrieval check | Reporter, orchestration, qualification or package-provenance contract changes |
| Packaging | Existing release verifier, manifest/allowlist checks and evidence from the exact extracted ZIP | Release tooling, manifest, packaged entry points or milestone candidate changes |

## Failure investigation

Start with `summary` and `groups` using an explicit run ID. Compare failure kind, normalized message, source location and scope with the previous run. Investigate new groups and materially changed diagnostics. Continue the existing investigation for unchanged signatures and link prior evidence. Record resolved groups by outcome and run ID. Open one representative through `group` or `test` and expand to additional cases or an `evidence` window when a conclusion depends on them. A group suggests a common cause. Confirm the cause through source or a focused reproduction before stating it as fact.

## Source and artifact inspection

- Start with `git status --short`, `git diff --stat` and `git diff --name-only`. Include staged scope when present. Use path-limited diffs and focused `rg` symbol searches before reading source ranges. Keep `node_modules/`, `.venv/`, `dist/`, `release/`, `coverage/` and Graphify outputs outside broad searches. Check known local evidence paths explicitly.
- For architecture, query the nearest graph with known provenance. Use a bounded query or path for concrete symbols, then confirm ownership and behavior in source. Never load complete graphs or generated reports. [Graphify policy and verification](../../milestones/pom-014/graph-analysis/verification.md)
- Reuse the Chromium harness's JSON assertions and Python AST parsing to check relevant structure. Reuse external pytest and JUnit for execution outcomes. Compare inventories and member bytes through the existing release verifier, manifest and hashes. A hash proves byte identity. For a behavior change, inspect the smallest relevant generated function or execution result. [Browser and release inventory](verification-inventory.md)

## Evidence retention

Keep qualification runs and reports, current unresolved failure evidence, verified package bytes and provenance, architecture comparison snapshots, and measurement baselines. Link the run ID, archive or evidence path and source baseline from the relevant decision or handoff. Keep raw evidence in its ignored local directory or existing CI artifact storage. Share bounded and redacted excerpts. Older exploratory or duplicate runs can be proposed for authorized cleanup after checking that no report, unresolved investigation or gate still depends on them. Keep existing CI retention in place.

## Documentation integrity

Run [the offline checker](../README.md#documentation-checks) before the separate processor suite. Include its fixtures in processor totals only. Treat earlier qualification counts as revision-specific.

## Test discovery contract

Use `npm test` or `python scripts/verify.py run unit` from the repository root. Focused `--match` and full runs use the same default Vitest config. The wrapper resolves the repository from its script path even when invoked from a subdirectory. Use `node node_modules/vitest/vitest.mjs list --filesOnly` to inspect actual paths. Vitest suite counts include nested describe blocks. Use file entries and individual assertion results for qualification.

- Unit, application, contract and generation files belong directly in `tests/` with a .test or .spec suffix and supported JS or TS extension. `vitest.config.ts` sets that directory and a nonrecursive include. Leave Vitest default exclusions in force.
- Chromium integration lives directly in `tests/browser/*.browser.ts` under its separate config. Build first. Python runtime roots are explicit in scripts/verify.py. Run `python -m pytest tests/verification` separately after installing Node dependencies.
- Adding a valid file needs no count update. To introduce a maintained subdirectory deliberately update the configuration, report path checks and discovery tests together. Run the processor suite and verify both full and filtered entry points. Investigate unexpected or repeated paths before accepting results.
- Preserve historical evidence in archives under ignored release output. Use disposable directories for extraction and remove those temporary copies after validation. Never use an interpreter environment as a source workspace. Keep generated projects and Graphify output outside maintained roots. For targeted historical comparisons, fingerprint files first and inspect changed assertions and resolved imports. Restrict ordinary source inventory to maintained paths. Existing Graphify exclusions and Git-based code snapshot selection apply.
- Count core passes once across current units, exact-package Chromium, Python runtime and processor tests. Show failures and skips explicitly. Report generated pytest separately with passing cases and intended negative cases. Never add a focused rerun, a historical snapshot or a subset to core coverage. Keep original evidence intact and annotate any historical count correction.

[ENG-001A baseline and reconciliation](eng-001a-discovery.md)
