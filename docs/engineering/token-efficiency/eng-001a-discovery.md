# POM-ENG-001A — Test discovery integrity

**Complete with documented limitations.** The maintained baseline is 354 core passes. POM-014I can resume. No production, schema, renderer or release policy change was needed.

## Starting point and evidence

Branch `refactor/project-centric-workflow`, base `4f05e16`, working-tree qualification on Windows. The previous [X.5 evidence](../../milestones/pom-014/x5-recovery.md#qualification-evidence) reported real executions, including other source versions. Its current-source interpretation is 348 core passes. This correction preserves the original counts.

Local paths below are under `release/eng-001a/` unless indicated. Before modifications, before.txt captured 50 modified entries, one deletion and 47 untracked short-status entries. The CRC-checked before.zip contains 341 existing nonignored working files. SHA-256 `9d5d72d97add65416a0a992eee8890587ada7a53fb82526904c8b18ac61486d4`. Extract separately for recovery and consult the status record for deleted paths. Final short status in final.txt shows 50 modifications, one deletion and 48 untracked entries. The work adds the unit config, discovery guards, wrapper validation, one restored boundary test, guidance and inventory to the existing uncommitted work. No push, commit or publication.

## Cause and provenance

The npm script uses `vitest run`. The unit wrapper invokes the installed Vitest CLI from the repository root. Before this change no default Vitest, Vite or workspace configuration bounded that search. Vitest 5.1.2 includes `**/*.{test,spec}.?(c|m)[jt]s?(x)` by default and excludes node_modules and .git. Git ignores .venv but that did not prevent collection. Explicit browser configuration was separate. The six directories were ordinary files and directories without junctions or symlinks in the discovered paths. Their nested browser configs did not register unit projects. Relative production imports resolved into each copy's own src directory. Reusing the installed runner did not make these current-source tests.

| Root below .venv | Origin | Files | Executions |
|---|---|---:|---:|
| playwright-pom-generator | Release manifest 4191a60 | 15 | 74 |
| pom013-release/playwright-pom-generator | Release manifest f608a48 | 16 | 80 |
| pom013c-release/playwright-pom-generator | Release manifest fe44bbb | 16 | 82 |
| pom013c-final/playwright-pom-generator | Release manifest 5213f9a | 16 | 82 |
| pom014a-baseline/playwright-pom-generator | Baseline manifest 3f49c9e | 16 | 82 |
| pom014c-graph-before | Code snapshot containing src, tests, companion and scripts | 17 | 92 |

The first five trees have v1.0.0-rc1 release manifests. All 79 unit file contents match their sourceCommit Git blobs after newline normalization. The last tree has the layout of a graph input and no established commit. Directory names and file contents do not prove the original extraction command or author. Current release preparation uses a scratch Python environment, the verifier retains evidence under release, browser exports use disposable profiles and evidence roots, and Graphify guidance already selects named Git source roots. No active script was found recreating these copies under .venv. No compatibility suite depends on running them.

The [machine-readable inventory](eng-001a-inventory.json) maps paths to SHA-256 groups, normalized fingerprints, actual cases, imports and dispositions. The historical trees are ignored and retained in place to preserve their qualification context. A separate CRC-checked historical-tests.zip preserves all 96 unit files with their relative paths and verified hashes. SHA-256 `9a216207b25968aa98b72d93afba6bb0d0060e9ad4b30faaf2e5453582def75d`. No original copies or dependencies were deleted. Both temporary source extractions were verified against their archives and removed. Test probes are disposable and the guard cleans them up automatically.

## Historical reconciliation

The baseline reporter identified 115 paths and 122 suites including nested blocks. There were 19 current files (18 tracked plus the untracked ordered-export test) and 96 historical files. The latter produced 492 expanded assertion results, including parameterized rows. There are 92 distinct historical full names. Names alone do not establish semantic uniqueness.

The retained fingerprints.cjs reads before.json and the baseline test files from before.zip extracted under baseline. It hashes raw bytes, prints TypeScript ASTs without comments, compares named test bodies and records imports and fixtures. inventory.py checks the manifest revisions against Git and joins those results to the baseline. There are 34 distinct historical byte hashes and 19 normalized file shapes. A preliminary grouping by normalized hash mixed exact and newline-only matches. Grouping by raw digest preserves that distinction.

| Classification | Files | Executions | Decision |
|---|---:|---:|---|
| Byte-identical to maintained baseline | 12 | 63 | Exclude copies |
| Equivalent | 60 | 353 | Current coverage retained |
| Superseded | 13 | 47 | Current contracts and runtime tests |
| Obsolete | 6 | 24 | Retain as historical evidence |
| Separate compatibility | 0 | 0 | None required |
| Applicable gap | 5 | 5 | Restore once |
| Unknown coverage | 0 | 0 | None |
| Total | 96 | 492 | Zero in current qualification |

File counts assign one primary disposition per file. Cases are classified individually. The 60 normalized matches account for 315 executions. Another 38 unchanged cases occur inside materially changed files. The five affected project files contain five copies of one useful version-rejection assertion. The restored unit covers both historical versions and input preservation. The old v1-only assertion moved into it. No retired schema reader was restored.

| Material difference | Current protection |
|---|---|
| Cross-document generation counted two inline download blocks | tests/cross-document.test.ts verifies two invocation acquisitions. Ordered browser execution verifies both real downloads, ordering and failure stops. |
| pytest generation expected a fixed file count and inline cleanup | tests/pytest-generation.test.ts checks current package contents and runtime dispatch. External checks inspect temporary artifact cleanup. |
| Project tests used positional steps, name-based bindings and per-test page modules | tests/project.test.ts verifies stable identities, current data binding validation, distinct occurrences, affected tests, page reuse and rejection of v1 and v2. |
| Legacy draft positions required reselection or rejected insertion | tests/test-draft.test.ts checks stable assertion rebinding, missing anchors, conflict diagnostics, dataset ownership and missing references. Current sequence IDs replace the old positional assumptions. |
| Report comparison, JUnit re-export, flaky history and attachment bundles | The report module and bundle API were retired at 4f05e16. The [execution boundary](../../milestones/pom-014/authoring-execution-boundary.md) keeps results external. Supported ZIP path validation remains covered by components, project, PDF and pytest generation tests. |

## Discovery and reporting contract

See the [maintained roots and commands](verification.md#test-discovery-contract). Unit discovery uses the nonrecursive tests directory and inherits Vitest's default exclusions. Browser, Python and processor roots stay separate. CI already calls npm test and the processor suite. Release verification and browser configuration remain unchanged. The wrapper validates resolved report paths and rejects duplicates, including focused reports. The processor suite enumerates installed Vitest collection independently of totals and checks inclusion and exclusion in a disposable root. It requires the locked Node dependencies. There is no extra repository scan on focused runs. Any future maintained historical compatibility suite needs a named owner, contract, explicit separate command and separate totals.

## Acceptance scenarios

| Scenario | Expected result and observed evidence |
|---|---|
| A | Reproduce baseline. before-list.json and before.json agree on 115 files. Wrapper 588aebdfd17b4d009b6fb35c0c445958 passed 631. |
| B | Identify exact matches. Raw digests matched 12 files to the original checkout. |
| C | Reconcile changed assertions. The inventory accounts for all 492 historical executions across six trees. |
| D | Preserve applicable coverage. Focused 3e03c55065b742ea95d0b017244621ad passed one restored test with 139 filtered. |
| E | Default discovery limited to maintained tests. after-list.json and after.json agree on 19 files and the run passed 140 cases. |
| F | Keep .venv present. No reported path under it. |
| G | Generated projects, release and graph output ignored. The guard exercised nested decoys and real evidence remained present. |
| H | Preserve all existing maintained units and allow new files. Real list matched disk, new synthetic test and spec files collected. |
| I | Direct npm, explicit --dir tests, root wrapper, focused wrapper from tests/ and full unit leg agree. CI uses the same entry points. Hosted CI was not run. |
| J | Isolated working-tree extraction with no historical trees passed the same 140 file/title pairs using shared installed dependencies. See isolated.json. No clean-commit claim. |
| K | Historical source hashes, manifests, X.5 package and evidence preserved. |
| L | Only this run's scratch copies and decoys were cleaned. npm test passed again afterward. |
| M | Current full regression, processor, recovery and exact-package browser gates passed. |
| N | Fresh sync and async execution and archive audit passed. See audit.json. |
| O | Pre-fix guard run failed on the contaminated list and absent config. Both checks passed after configuration. Injected zero-exit contaminated and duplicate reports fail qualification. |
| P | Actual file paths, assertions, full and isolated reports agree. External and intentional negative executions remain separate. |
| Q | Same-machine timing comparison below. Single measurements, no speed guarantee. |

The guard-before log records two expected failures and 19 passes. guard-after passed 21. The duplicate-path regression brought the processor suite to 22. final-processor.xml includes the automatic scratch cleanup rerun. During investigation an initial scratch verification assumed only .vite cache files. Inspection found Vitest's own .vitest-cache as well. Both cache locations were checked before removal.

## Corrected baseline

| Suite | X.5 reported | X.5 maintained | ENG-001A |
|---|---:|---:|---:|
| Vitest | 631 | 139 | 140 |
| Chromium | 68 | 68 | 68 |
| Python runtime | 124 | 124 | 124 |
| Processor | 17 | 17 | 22 |
| Core passes | 840 | 348 | 354 |
| External passes | 182 | 182 | 182 |
| Intended external failures | 16 | 16 | 16 |

The difference from 348 is one current unit and five processor executions. The single expected Python skip is unavailable Windows symlink creation. No unexpected failures or skips. The full gate runs unit, build, lint, format, runtime and browser. Processor execution is separate. Focused runs and subsets add nothing to core totals.

| Gate | Evidence ID under release/verification |
|---|---|
| Corrected unit | 53676b1262c84dda935322dc6e8a6019 |
| Full unit | 940f8d2e30c5498a8f5a29e44608ea14 |
| TypeScript and production bundle | 9193eea0e73e4e2b8dfe195c3641d2dd |
| Ruff lint | 952412ff53fd476281143a57443ca05a |
| Ruff format | dacef51491ec438bb1cf70b6e1437889 |
| Python | 4834107ab1da4f47a0282212f65d6c95 |
| Exact Chromium | 774f38a855a44b9e92eaf3bd876c5395 |

The fresh engineering package `release/eng-001a/extension.zip` has SHA-256 `deb32c4190ea61c152ba11c0f63b43db044ae5fa0f76550adfa02a299b3d6a3a`. The unchanged production build reproduced X.5 bytes. qualify.py uses the existing release packager, checks ten allowlisted entries and CRC and compares each extracted member to dist before and after verification.

```powershell
.venv/Scripts/python.exe release/eng-001a/qualify.py build
$env:POM_EXTENSION_DIR=(Resolve-Path release/eng-001a/extracted).Path
.venv/Scripts/python.exe scripts/verify.py run full --max-skipped 1
.venv/Scripts/python.exe release/eng-001a/qualify.py
.venv/Scripts/python.exe -m pytest tests/verification -q
```

Use a fresh evidence directory for reproduction. The local packaging helper refuses an existing ZIP. The browser run generated shared-pages-CLlOGi, ordered-DcjaWu and recovery-qvTuhw under release/verification. Local scope/scopes.mjs and repeat/repeat.mjs with their Python run.py helpers regenerated the supplemental matrices. domain.mjs and domain.py used the newly restarted record. audit.py compared 44 ZIPs with executed files and audited 58 JUnit reports. This includes ordered, shared-page, recovery, repeated workflow and workflow-free exports. The helpers and evidence are local ignored artifacts.

## Efficiency

| Measure | Before | After |
|---|---:|---:|
| Files / reporter suites | 115 / 122 | 19 / 20 |
| Current / historical executions | 139 / 492 | 140 / 0 |
| Total executions | 631 | 140 |
| Vitest list wall time | 1.172 s | 0.377 s |
| npm test with JSON wall time | 4.043 s | 1.884 s |
| Wrapper unit duration | 2.826 s | 1.354 s |
| Full verification wall time | Not measured | 360.405 s |
| Historical trees retained / removed | 6 / 0 | 6 / 0 |
| Historical disk space reclaimed | 0 | 0 |

Measured with `node node_modules/vitest/vitest.mjs list --filesOnly --json=<path>`, `npm.cmd test -- --reporter=json --outputFile=<path>` and `.venv/Scripts/python.exe scripts/verify.py run unit --min-executed 139 --max-skipped 0`. Same Windows machine, installed dependencies and base revision. Normal existing caches were left enabled without forcing identical warmth. Configuration, guards and the new unit differed. Total unit executions fell by 77.8%. No proportional full-suite performance or token saving is inferred. No new pre-change full timing was taken.

## POM-014I readiness

Ready to resume using the corrected baseline. Keep the discovery guards, stable identities, dependency validation, acknowledged drafts, recovery and conflict tests, canonical ordered execution, shared page ownership, privacy and both external Python modes. The remaining [I authoring work](../../milestones/pom-014/x5-recovery.md#pom-014i-resumption) and clean-commit release qualification are separate. No I implementation was performed.
