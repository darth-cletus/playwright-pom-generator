# POM-011F reporting verification

This is historical verification for the subsystem retired in POM-014F.1. [Current reporting boundary](milestones/pom-014/authoring-execution-boundary.md)

POM-011F is partial. It delivers reporting from completed JUnit XML and local run attachments. The baseline is POM-012 commit `3152603` with 63 Vitest, 40 Chromium and 23 companion tests. The branch has no POM-011E runner, authorized execution plans, event collection or structured PDF and XLSX validators. Existing generated projects already support pytest's `--junitxml` output.

## Try it locally

1. Run a trusted pytest project with `python -m pytest --junitxml=results.xml`.
2. Open **Test run history** in the extension and choose the resulting XML file. Filter by outcome or test name. Import a second report and choose a baseline for comparison.
3. Open **Run attachments** and select a PNG, trace ZIP, WebM, PDF, or XLSX. Use **Download attachment** to verify and retrieve the saved bytes. Choose an age, preview cleanup, and confirm to expire eligible copies. Protected copies survive cleanup.
4. Reload the panel to test recovery. Export JSON, compatible JUnit XML, or plain text. Confirm run deletion to remove the run and its attachment copies.

## Evidence and boundaries

| Area | Implemented scope |
| --- | --- |
| Collection and live execution | Requires POM-011E. No execution endpoint or runner changes. |
| Result model | Imported run schema v1, normalized pass, fail, error and skip, explicit unknown completeness, named parameter cases and duration. |
| Storage | IndexedDB v1 with separate run, artifact metadata and content stores. Import, deletion and retention are transactional. No migration from another history format is required for v1. |
| Comparisons | Match unique suite, class and testcase identities, including parameter suffixes. Baseline choices use the same project label. Use explicit labels to distinguish projects. Unmatched tests are absent from the selected report. Matched failure/error transitions count as newly failing, newly passing only when a failure/error becomes passed, and persistent when both fail or error. A duration delta is current seconds minus baseline seconds when both exist. |
| Mixed outcomes | Identifies tests with at least three comparable pass/fail observations across saved runs in a labeled project, with both outcomes observed. Ambiguous identities, errors, skips and duplicate imports do not count. Changes in code, data or environment can also explain mixed outcomes. |
| Artifacts | SHA-256 registration and checked retrieval of local copies. Protected records survive age-based cleanup. Expiration retains metadata. Explicit deletion removes the selected copy, and removing a run transactionally removes its remaining attachments. |
| Exports | JSON v1 with counts and artifact metadata, normalized XML with a completeness property, and plain text. A separate bundle includes the report and explicitly selected attachments, up to 16 MiB of attachment data. |

Suite, test and parameter labels may themselves contain sensitive identifiers. Keep them free of secrets before importing or sharing. JUnit timing is the reported per-case duration and cannot reconstruct elapsed wall-clock time. XFAIL, XPASS, collection and individual fixture phases cannot be inferred reliably, so imported outcomes reflect only the visible JUnit tags. Output and diagnostics are intentionally excluded. Trace ZIP and XLSX share a ZIP signature, and registration verifies format prefix and byte integrity without validating their contents. Downloads use generated names. Browser-origin storage is local and may be removed with extension data.

Reports are limited to 1 MiB of UTF-8 input, 2,000 cases, depth 20, 240-character labels and 20 saved runs. The UI renders results in pages of 50. Attachments allow 8 MiB per file, 32 MiB and 40 available files across all runs, and up to 120 metadata records. Cleanup rechecks run ownership, eligibility and protection in the write transaction.

The browser test runs actual pytest with mixed outcomes, imports the JUnit XML, checks suppression of private diagnostics, compares a baseline, rejects unsafe input, and attaches a real Playwright screenshot. It checks persistence across panel reload, safe naming, integrity-checked download, selected bundle contents, expiration, metadata retention and cleanup. [Architecture decision](decisions/0010-offline-run-reporting.md)

Local verification passed the production build, 67 Vitest tests, 41 production Chromium tests, 23 companion tests, and Ruff. The Chromium suite includes the existing DEF-001 startup guard. POM-011F added four Vitest cases and one browser integration scenario.

Windows and Linux pull request CI passed for `4ae8fdf`. The candidate workflow built and installed the companion wheel, verified the archive and ran Chromium against the extracted production ZIP for PR merge revision `f77adb5`. It uploaded the exact tested bundle. [Hosted regressions](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46326071391) [Verified candidate bundle](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46326071359/artifacts/15336366827)

A local Chromium benchmark imported 2,000 synthetic cases in about 10 ms, seeded 20 maximum-case runs in 336 ms, read all 20 in 15 ms and compared two runs in about 2 ms. This measures parsing and IndexedDB on one machine and excludes rendering and network activity.

## Implementation coverage

| Tasks | Status |
| --- | --- |
| .01–.14 | Imported result model and bounded normalization. Live lifecycle, phase events, incremental progress and reconnect require POM-011E. |
| .15–.21 | Transactional local persistence, run details and result filtering. Live run recovery and history pagination remain open. |
| .22–.28 | Coarse error and failure categories. Full diagnostic detail and structured document evidence remain open. |
| .29–.43 | Manual run attachments, integrity, quotas, retrieval, protection, cleanup preview and expiration. Automatic capture, test-phase association and preview remain open. |
| .44–.51 | Project labels, baseline comparison, outcome and duration changes, and mixed pass/fail evidence. Authorized reruns and parent run relationships require POM-011E. |
| .52–.58 | Bounded JUnit import, duplicate detection, JSON, JUnit and text exports, and selective ZIP bundles. |
| .59–.69 | Generated projects can provide ordinary JUnit XML. Versioned live reporting, companion APIs and parallel events remain open. |
| .70–.80 | Offline side panel navigation, filtering, result pagination, quotas and measured local storage. Dedicated accessibility, interruption and backpressure acceptance remain open. |
| .81–.90 | Unit, Chromium, pytest and actual screenshot regression coverage, CI integration, documentation and release gate updates. |

## Release readiness

Live progress, reconnect and interruption recovery, phase events, parallel report reconciliation, authorized reruns, document validation results and automatic browser capture remain open. This work adds no host permissions, external infrastructure, companion endpoints or package dependencies. The candidate version remains unchanged and the public release decision remains no-go.

## Acceptance matrix

PASS applies to verified behavior in the imported-report scope. PARTIAL records narrower behavior. BLOCKED marks a missing prerequisite. OPEN marks unfinished features or verification.

| ID | Criterion | Status | Evidence or blocker |
| --- | --- | --- | --- |
| AC-011F.001 | A unified versioned run result model exists. | PASS | JUnit normalization. |
| AC-011F.002 | Individual test results preserve pytest node IDs. | PARTIAL | JUnit normalization. |
| AC-011F.003 | Parameterized cases remain distinct. | PASS | JUnit normalization. |
| AC-011F.004 | Setup, call, and teardown results are preserved. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.005 | Multiple phase reports do not inflate test counts. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.006 | Pytest outcomes are normalized accurately. | PARTIAL | JUnit normalization. |
| AC-011F.007 | Expected failures and unexpected passes remain distinguishable. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.008 | Collection failures are represented accurately. | PARTIAL | JUnit normalization. |
| AC-011F.009 | Run status is separate from individual test outcomes. | PASS | JUnit normalization. |
| AC-011F.010 | Structured pytest events are supported. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.011 | Duplicate events are handled safely. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.012 | Out-of-order events are reconciled safely. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.013 | Missing events produce accurate completeness information. | PASS | JUnit normalization. |
| AC-011F.014 | Interrupted executions preserve available results. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.015 | Live execution progress is displayed. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.016 | Unknown collection totals are handled accurately. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.017 | Individual results update incrementally. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.018 | Captured output is bounded. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.019 | Truncated output is identified. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.020 | Side panel reconnection does not duplicate execution. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.021 | Service worker restart does not corrupt run state. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.022 | Run history persists across companion restarts. | PARTIAL | IndexedDB history. |
| AC-011F.023 | Results are persisted incrementally. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.024 | Run finalization preserves data integrity. | PASS | IndexedDB history. |
| AC-011F.025 | Historical runs support pagination. | OPEN | IndexedDB history. |
| AC-011F.026 | Historical runs support filtering. | PARTIAL | IndexedDB history. |
| AC-011F.027 | Interrupted runs can be recovered or classified accurately. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.028 | Persistence schema versions are documented. | PASS | IndexedDB history. |
| AC-011F.029 | Supported migrations preserve historical data. | OPEN | IndexedDB history. |
| AC-011F.030 | Failure details preserve original evidence. | OPEN | Diagnostic and document boundaries. |
| AC-011F.031 | Assertion failures display available expected and actual values. | OPEN | Diagnostic and document boundaries. |
| AC-011F.032 | Fixture failures remain distinguishable from assertion failures. | PARTIAL | Diagnostic and document boundaries. |
| AC-011F.033 | PDF extraction results are integrated where supported. | BLOCKED | Requires structured document validation. |
| AC-011F.034 | XLSX extraction results are integrated where supported. | BLOCKED | Requires structured document validation. |
| AC-011F.035 | Cross-document comparison results are integrated where supported. | BLOCKED | Requires structured document validation. |
| AC-011F.036 | Extraction failures remain distinguishable from assertion failures. | BLOCKED | Requires structured document validation. |
| AC-011F.037 | Missing and additional document records are represented. | BLOCKED | Requires structured document validation. |
| AC-011F.038 | Document field mismatches preserve source references. | BLOCKED | Requires structured document validation. |
| AC-011F.039 | Artifacts have stable identifiers. | PASS | Attachment storage and retention. |
| AC-011F.040 | Artifacts are associated with appropriate runs and tests. | PARTIAL | Attachment storage and retention. |
| AC-011F.041 | Managed storage uses controlled paths. | PASS | Attachment storage and retention. |
| AC-011F.042 | Screenshots can be registered and retrieved. | PASS | Attachment storage and retention. |
| AC-011F.043 | Playwright traces can be registered and retrieved. | PARTIAL | Attachment storage and retention. |
| AC-011F.044 | Videos can be registered and retrieved where supported. | PARTIAL | Attachment storage and retention. |
| AC-011F.045 | Downloaded PDFs can be registered. | PARTIAL | Attachment storage and retention. |
| AC-011F.046 | Downloaded XLSX files can be registered. | PARTIAL | Attachment storage and retention. |
| AC-011F.047 | Finalized artifacts have integrity metadata. | PASS | Attachment storage and retention. |
| AC-011F.048 | Incomplete artifacts are not represented as finalized. | PARTIAL | Attachment storage and retention. |
| AC-011F.049 | Missing artifacts are detected. | PASS | Attachment storage and retention. |
| AC-011F.050 | Historical metadata survives artifact expiration. | PASS | Attachment storage and retention. |
| AC-011F.051 | Retention policies are configurable. | PARTIAL | Attachment storage and retention. |
| AC-011F.052 | Cleanup candidates can be previewed. | PASS | Attachment storage and retention. |
| AC-011F.053 | Protected artifacts are preserved. | PASS | Attachment storage and retention. |
| AC-011F.054 | Active run artifacts are preserved. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.055 | User-owned original files are preserved. | PASS | Attachment storage and retention. |
| AC-011F.056 | Storage usage is reported accurately. | PASS | Attachment storage and retention. |
| AC-011F.057 | Cleanup failures produce actionable diagnostics. | PARTIAL | Attachment storage and retention. |
| AC-011F.058 | Historical test identity distinguishes unrelated projects. | PARTIAL | Explicit labels scope comparisons. Unlabeled imports have no project identity. |
| AC-011F.059 | Compatible runs can be compared. | PASS | Baseline comparison. |
| AC-011F.060 | Newly failing tests are identified. | PASS | Baseline comparison. |
| AC-011F.061 | Newly passing tests are identified. | PASS | Baseline comparison. |
| AC-011F.062 | Persistent failures are identified. | PASS | Baseline comparison. |
| AC-011F.063 | Tests absent from a run are not automatically classified as deleted. | PASS | Baseline comparison. |
| AC-011F.064 | Duration changes are calculated accurately. | PASS | Baseline comparison. |
| AC-011F.065 | Wall-clock and cumulative test durations remain distinguishable. | OPEN | Baseline comparison. |
| AC-011F.066 | Suspected flaky tests include supporting evidence. | PASS | Shows pass and fail observation counts within the labeled project. |
| AC-011F.067 | Historical metric definitions are documented. | PASS | Baseline comparison. |
| AC-011F.068 | Failed-test reruns use authorized execution plans. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.069 | Original failures remain preserved after reruns. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.070 | Reruns retain parent run relationships. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.071 | Valid JUnit XML can be imported. | PASS | JUnit and export checks. |
| AC-011F.072 | Imported result provenance is preserved. | PASS | JUnit and export checks. |
| AC-011F.073 | Missing imported evidence is identified. | PASS | JUnit and export checks. |
| AC-011F.074 | Duplicate imports are handled safely. | PASS | JUnit and export checks. |
| AC-011F.075 | Malformed XML is rejected safely. | PASS | JUnit and export checks. |
| AC-011F.076 | External entity processing is prevented. | PASS | JUnit and export checks. |
| AC-011F.077 | Import resource limits are enforced. | PASS | JUnit and export checks. |
| AC-011F.078 | JUnit XML export is supported. | PASS | JUnit and export checks. |
| AC-011F.079 | Versioned JSON export is supported. | PASS | JUnit and export checks. |
| AC-011F.080 | Human-readable report export is supported. | PASS | JUnit and export checks. |
| AC-011F.081 | Untrusted report content is escaped. | PASS | JUnit and export checks. |
| AC-011F.082 | Selected artifacts can be exported. | PASS | JUnit and export checks. |
| AC-011F.083 | Export archive paths are safe. | PASS | The bundle allowlists report files and digest-based attachment paths. |
| AC-011F.084 | Incomplete runs are not exported as successful complete runs. | PASS | JUnit and export checks. |
| AC-011F.085 | Reporting endpoints require authorization. | BLOCKED | Requires the POM-011E lifecycle. |
| AC-011F.086 | Artifact retrieval requires authorization. | PASS | Threat model and limits. |
| AC-011F.087 | Arbitrary filesystem retrieval is prevented. | PASS | Threat model and limits. |
| AC-011F.088 | Path traversal is prevented. | PASS | Threat model and limits. |
| AC-011F.089 | Symlink traversal outside approved boundaries is prevented. | PASS | Threat model and limits. |
| AC-011F.090 | Unauthorized cleanup is prevented. | PASS | Threat model and limits. |
| AC-011F.091 | Sensitive metadata handling is documented. | PASS | Threat model and limits. |
| AC-011F.092 | Ordinary exports exclude resolved secrets. | PARTIAL | Threat model and limits. |
| AC-011F.093 | Sensitive artifact exports provide appropriate warnings. | PASS | Threat model and limits. |
| AC-011F.094 | Reporting resource limits are enforced. | PASS | Threat model and limits. |
| AC-011F.095 | Persistence failures are recoverable where supported. | PARTIAL | Threat model and limits. |
| AC-011F.096 | Reporting interruption preserves available results. | PARTIAL | Threat model and limits. |
| AC-011F.097 | Resource cleanup is verified. | PARTIAL | Threat model and limits. |
| AC-011F.098 | Large result histories use bounded queries. | PARTIAL | Threat model and limits. |
| AC-011F.099 | Performance measurements are recorded. | PASS | Chromium measurements are recorded above. |
| AC-011F.100 | Reporting does not introduce unrestricted execution capabilities. | PASS | Threat model and limits. |
| AC-011F.101 | Generated pytest projects produce supported reporting evidence. | PARTIAL | Integration and candidate evidence. |
| AC-011F.102 | Existing trusted pytest frameworks produce supported reporting evidence. | PARTIAL | Integration and candidate evidence. |
| AC-011F.103 | Supported synchronous test execution is verified. | PASS | Integration and candidate evidence. |
| AC-011F.104 | Supported asynchronous test execution is verified or accurately classified. | PASS | Integration and candidate evidence. |
| AC-011F.105 | Supported parallel execution reporting is verified or accurately classified. | PARTIAL | Integration and candidate evidence. |
| AC-011F.106 | Production extension startup remains functional without the companion. | PASS | Integration and candidate evidence. |
| AC-011F.107 | DEF-001 regression tests pass. | PASS | Integration and candidate evidence. |
| AC-011F.108 | Existing accepted functionality remains operational. | PASS | Integration and candidate evidence. |
| AC-011F.109 | TypeScript tests pass. | PASS | Integration and candidate evidence. |
| AC-011F.110 | Python tests pass. | PASS | Integration and candidate evidence. |
| AC-011F.111 | Production extension build succeeds. | PASS | Integration and candidate evidence. |
| AC-011F.112 | Companion packaging succeeds. | PASS | Hosted candidate built the sdist and installed the wheel. |
| AC-011F.113 | Actual pytest reporting integration tests pass. | PASS | Integration and candidate evidence. |
| AC-011F.114 | Actual Playwright artifact tests pass. | PASS | Integration and candidate evidence. |
| AC-011F.115 | Security regression tests pass. | PASS | Chromium importer and attachment regressions and existing companion suite passed. |
| AC-011F.116 | Existing CI workflows include applicable reporting verification. | PASS | Hosted Windows and Linux regressions ran the reporting tests. |
| AC-011F.117 | Release candidate packaging remains operational. | PASS | Hosted candidate verified and retained the exact tested bundle. |
| AC-011F.118 | Persistent documentation reflects actual implementation. | PASS | README, roadmap, current state and reporting decision updated. |
| AC-011F.119 | Threat model and privacy documentation are updated. | PASS | Reporting decision and release security document describe the new data boundaries. |
| AC-011F.120 | Remaining limitations and release blockers are documented. | PASS | Reporting and release readiness reports list prerequisites. |
