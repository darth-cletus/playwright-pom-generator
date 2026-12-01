# POM-011C cross-document validation

POM-011C binds two to eight reviewed downloads to named PDF or XLSX extraction profiles. One pytest case can compare scalar fields, reconcile keyed table rows, or perform multiple assertions over the same artifacts. Mappings use extraction IDs and field IDs. The same exported Python runtime handles local validation and generated tests.

## Baseline

Started from `feature/POM-011B-xlsx-validation` at `a8eebb3` with a clean working tree. The feature branch is `feature/POM-011C-cross-document-validation`. Git history confirms pytest generation (`ae922cc`), offline reporting (`67e7be4`), PDF validation (`bb77673`), and XLSX validation (`a8eebb3`) are ancestors. No prerequisite merge was needed. Before the change, Vitest passed all 72 tests. Prior recorded milestones supply the historical Chromium and Python evidence. [POM-011](pom-011-verification.md) · [PDF](pom-011a-verification.md) · [XLSX](pom-011b-verification.md) · [Reporting](pom-011f-verification.md)

## Author and run a comparison

1. Review a workflow with at least one executable setup action followed by two or more consecutive download actions. Approve each target.
2. Open **Generate pytest suite** and **Configure cross-document assertions**. Bind each final download, then edit the artifact extraction JSON. Each entry has a stable lowercase `id`, a display `name`, a one-based workflow `step`, a `maxBytes` bound, a `format`, and an existing format `profile`.
3. Choose the left and right artifact and comparison mode. Add a comparison and edit the assertion mappings. In scalar mode, use one field mapping and an empty key list. In keyed modes, select a table by its `extraction` ID on each side and map one to eight key components in order. Each compared field specifies `left`, `right`, and `operator`. Use the existing profile types to normalize values and set `caseInsensitive: true` on string mappings when needed.
4. Apply the plan and use the normal suite save, import, export, preview, and package controls. To duplicate an assertion, copy it with a distinct ID. Remove assertions from the list, or delete the case to remove its plan. [Synthetic example](../tests/cross-document/plan.json)

Operators are `equals`, `notEquals`, `greaterThan`, `atLeast`, `lessThan`, and `atMost`. Ordered operators apply to numbers and compatible dates or times. Numeric equality accepts a string `tolerance` in the normalized units. The boundary is inclusive. Currency uses decimal arithmetic with the existing USD and thousands separator rules. Percentage values use percentage points. Text uses existing Unicode and whitespace normalization and optional case folding. Dates use ISO input. Blank fields surface as missing, typed conversion failures surface as extraction errors, and numeric zero and Boolean false remain valid. These extraction profiles do not define an explicit null literal or separately selectable empty text values.

Exact mode requires the same keys on both sides. Left containment permits unmatched right records. Right containment permits unmatched left records. All modes reject duplicate or invalid matching keys, empty collections, and mismatched fields. Optional `expectedCount` applies to the count of matched keys. Key components are tuples, so concatenation collisions are impossible. The configured comparison keys govern cross-document matching. Existing single-document profiles continue to apply their own intrinsic table keys during single-document assertions.

From a generated project, install the included requirements and bind the local files explicitly. In existing-fixture mode, install both document requirements files and keep the `pom_support` package alongside the tests.

```text
python -m pom_support.cross_document document-plans/compare_plans.json summary=summary.pdf workbook=workbook.xlsx
```

The command prints versioned JSON and exits with status 1 on a comparison, extraction, or configuration failure. Each comparison reports counts, applied mappings, and up to 40 differences. Source references include configured PDF fields or tables with page and table text line where available, and configured XLSX worksheet and cell coordinates. Results exclude extracted values, key contents, and local paths. The ordinary pytest failure uses a redacted summary suitable for JUnit XML. [Architecture decision](decisions/0013-cross-document-validation.md)

## Traceability

| Requirements | Implementation | Verification |
| --- | --- | --- |
| R01, R04, R11 | `readCrossDocumentPlan` and `readTestSuite` | `tests/cross-document.test.ts` exercises round trips and rejects invalid references, types, tolerances, and approvals. Existing v1 suites use the same reader. |
| R02, R05 | `document_validation.exchange`, existing PDF and XLSX parsers | `test_real_documents_match_despite_reordering_and_tolerance_boundary`, `test_workbook_differences_are_redacted`, and `test_invalid_or_missing_artifacts_fail` exercise actual parsers, types, source locations, and invalid values. |
| R03, R06–R09 | `cross_document.reconcile` | Cross-document Python suite covers scalar dates, ordered decimals, composite keys, duplicates, containment, counts, mismatch, missing and additional rows, empty extraction, and bounded deterministic diagnostics. |
| R10 | `CrossDocumentControls` and local CLI | Production panel browser scenario exercises case authoring, invalid tolerance feedback, saving, reloading, export, import and edit. Local CLI is the comparison preview path after project export. |
| R12, R14 | `testModule`, `generatePytest`, and `failure_summary` | `compares real PDF and XLSX downloads in all generated pytest modes` runs passing and failing generated tests in standalone sync, standalone async and existing sync fixture modes and checks JUnit output and cleanup. Existing offline reporting coverage remains in the Chromium suite. |
| R13, R15 | `validate_cross_documents` and isolated document worker | `test_local_cli_uses_same_results_and_explicit_path_bindings`, `test_configuration_cannot_bind_a_path_or_supply_an_executable_operator`, `test_rejects_symlink_bindings`, and the PDF/XLSX security regressions. |

## Verification commands

```text
npm test
npm run build
python -m pytest companion tests/pdf tests/xlsx tests/cross-document
npm run test:browser
python scripts/release.py prepare --candidate 1
python scripts/release.py verify release/v1.0.0-rc1 --commit COMMIT
```

The packaged extension is exercised by setting `POM_EXTENSION_DIR` to its extracted ZIP. Both hosted workflows include the cross-document Python suite, Ruff and the Chromium tests. Candidate and CI evidence is recorded separately from the historical POM-012 results. [Release readiness](release/readiness.md)

## Remaining acceptance and handoffs

Manual Chrome and Edge workflows, real authorized documents, accessibility review, and platform breadth remain open. Local file selection is through the existing exported CLI pattern. The panel validates configuration and previews generated files. Workflow actions between downloads, independent execution, OCR, relative tolerance, currency conversion, and arbitrary locale parsing are outside the implemented scope.

POM-011D can reuse the existing synchronous fixture contract. POM-011E would supply authorized execution and run identity. POM-011F continues to import completed JUnit tests as outcomes. A future live adapter can carry versioned redacted comparison results and artifact IDs on the authorized run channel. The POM-012 public release remains no-go.
