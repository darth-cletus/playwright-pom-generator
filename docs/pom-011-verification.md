# POM-011 verification

Extension v0.11.0 adds pytest authoring and export from reviewed workflow snapshots. This is a partial milestone. The acceptance matrix tracks all 234 criteria, including missing capabilities and unverified release checks.

## Implementation status

| POM-011 tasks | Delivered and outstanding work |
| --- | --- |
| .01–.09 | Architecture decision, suite schema, case names, variants and reviewed workflow conversion. Cross-suite catalogs and combining workflows remain open. |
| .10–.18 | Function-scoped standalone browser contexts and manual sync fixture integration. Fixture graph, scope validation and authentication fixture modeling remain open. |
| .19–.29 | Named native parameters, environment references, explicit Playwright checks and markers. Dataset files, environment profile catalogs and broader assertions remain open. |
| .30–.38 | Terminal download size and optional digest, with a test-owned copy and cleanup. Structured PDF and spreadsheet extraction and reconciliation remain open. |
| .39–.49 | Explicit existing sync fixture contract, standalone sync and async generation, requirements and pytest configuration. Static framework discovery and async external fixtures remain open. |
| .50–.67 | Exported tests run through normal pytest commands and may emit local JUnit XML. Companion authorization, process management, cancellation, parallel runs, normalized results, history and browser artifact recording remain open. |
| .68–.77 | Workflow provenance, strict schema checks, local draft storage and import/export. Static syntax checks in the panel, dependency impact and migrations remain open. |
| .78–.82 | Optional manual GitHub Actions collection workflow, deterministic ZIP, bounded suite inputs, generated test execution coverage and persistent documentation. Hosted release acceptance remains separate. |

## Architecture and files

- `src/core/pytest.ts` validates suite schema v1 and generates tests, fixtures, documentation, CI and a manifest. It delegates workflow actions to the same renderer as POM-010.
- `src/sidepanel/pytest.tsx` provides draft storage, suite import/export and preview. `src/core/python-package.ts` validates generated ZIP paths.
- `tests/pytest-generation.test.ts` covers normalization, deterministic ZIPs, integration mode, download checks and a large suite. Chromium coverage exercises the unpacked panel and executes trusted generated projects against a local synthetic HTTP server.
- [ADR 0008](decisions/0008-pytest-generation.md) records the alternatives and execution boundaries.

Suite schema v1 embeds workflow schema v1. The extension uses its existing generation profile contract. The companion stays at v0.9.0 and protocol v1.

## Generated projects and expected results

Standalone exports contain `tests/test_<case>.py`, `tests/conftest.py`, `pom_pages/`, `pytest.ini`, `requirements.txt`, a variable reference list and a manifest. Install requirements, install Chromium, and run `python -m pytest --collect-only` to check discovery. Use `python -m pytest -m smoke` to select a marker or `python -m pytest --junitxml=results.xml` to write a local report. Collection and execution are distinct checks.

For a reviewed workflow with an `email` parameter, variants can select different environment references. Checks use one-based workflow step numbers or a page level title expectation.

```json
{
  "markers": ["smoke"],
  "variants": [
    {"id": "primary", "variables": {"email": "POM_PRIMARY_EMAIL"}},
    {"id": "alternate", "variables": {"email": "POM_ALTERNATE_EMAIL"}}
  ],
  "checks": [
    {"kind": "title", "variable": "POM_EXPECTED_TITLE"},
    {"kind": "visible", "step": 2}
  ]
}
```

Existing framework mode exports test modules for an explicitly named synchronous fixture. Provide the corresponding workflow method and register the generated markers in your own pytest configuration. Checks and download rules also require the fixture object to expose its Playwright page as `page`.

For downloads, opt in when adding a workflow with a terminal download marker. A rule such as `{"maxBytes": 1048576, "sha256Variable": "POM_EXPECTED_SHA256"}` checks the saved file after transfer. The copy has a fixed name, lives in pytest's test-specific temporary directory and is deleted in a `finally` block. PDF or XLSX files can be checked as opaque bytes. The export provides no document parsing or cross-file field comparison.

## Security and performance

The extension exports environment names and never resolves their values. Keep sensitive identifiers and literals out of workflow and suite labels. Generated workflow failures use fixed messages. Third-party fixtures, reports, screenshots or traces may expose application data. Review exported files and run them only in a trusted environment. Drafts use existing extension storage and can be deleted. Generation changes add no browser host permissions or companion endpoint.

Suite input is bounded to 30 cases, 20 variants per case, 20 postconditions per case and 6,000 expanded workflow steps. The editor limits imported JSON to 750 KB. The local benchmark generated a 30-case, 600-variant async project in about 9 ms. That measures generation only.

## Representative acceptance and release readiness

The production build, 63 Vitest tests, 23 companion pytest tests and both Ruff checks passed locally.

Automated synthetic coverage exercises recorded workflow conversion, portability through local drafts, native variants, sync and async execution, and download integrity success and failure. Manual checks remain open for live specialty plans, production authentication, installed Chrome and Edge, and the complete PDF and spreadsheet scenarios. POM-012 release packaging should use the acceptance matrix to establish what qualifies for release and record support for the actual installed browsers.

Companion process authorization, reporting and artifact retention require design and verification before advertising controlled local execution. A follow-up should also verify static fixture discovery and sync and async integration using an existing project's fixtures, then measure real document extraction workloads and malformed input limits.

## Acceptance criteria

**Pass** means the capability is implemented or a boundary is enforced. **Partial** means the criterion is only supported within the scope documented above. **Open** means implementation is outstanding. **Unverified** marks checks requiring more evidence. Passing one criterion does not imply completion of the related implementation task.

| ID | Criterion | Status |
| --- | --- | --- |
| AC-011.01 | Existing architecture is reviewed. | Pass |
| AC-011.02 | Test generation alternatives are evaluated. | Pass |
| AC-011.03 | Significant architecture decisions are documented. | Pass |
| AC-011.04 | Existing workflow models are reused. | Pass |
| AC-011.05 | Existing generation infrastructure is reused. | Pass |
| AC-011.06 | Existing assertion models are reused. | Pass |
| AC-011.07 | A versioned test domain model exists. | Pass |
| AC-011.08 | Test cases have stable identifiers. | Partial |
| AC-011.09 | Test suites are supported. | Pass |
| AC-011.10 | Test cases can belong to multiple suites. | Open |
| AC-011.11 | Recorded workflows can become test cases. | Pass |
| AC-011.12 | Manual test case authoring is supported. | Pass |
| AC-011.13 | Multiple workflows can be combined. | Open |
| AC-011.14 | Explicit positive scenarios are supported. | Partial |
| AC-011.15 | Explicit negative scenarios are supported. | Partial |
| AC-011.16 | Test naming follows generation profiles. | Partial |
| AC-011.17 | Naming collisions are detected. | Pass |
| AC-011.18 | Test intent remains independent of Python source. | Pass |
| AC-011.19 | A structured fixture model exists. | Partial |
| AC-011.20 | Fixture dependencies are resolved. | Open |
| AC-011.21 | Missing fixtures are detected. | Open |
| AC-011.22 | Circular dependencies are detected. | Open |
| AC-011.23 | Invalid fixture scope relationships are detected. | Open |
| AC-011.24 | Duplicate fixtures are avoided. | Open |
| AC-011.25 | Existing fixtures can be reused. | Pass |
| AC-011.26 | Browser fixtures are supported. | Pass |
| AC-011.27 | Browser context fixtures are supported. | Pass |
| AC-011.28 | Page object fixtures are generated. | Partial |
| AC-011.29 | Workflow fixtures are supported. | Open |
| AC-011.30 | Explicit authentication fixtures are supported. | Open |
| AC-011.31 | Setup requirements are modeled. | Partial |
| AC-011.32 | Teardown requirements are modeled. | Partial |
| AC-011.33 | Cleanup is verified after representative failures. | Pass |
| AC-011.34 | Independent browser contexts are the default. | Pass |
| AC-011.35 | Tests can execute independently. | Pass |
| AC-011.36 | Temporary directories are isolated. | Pass |
| AC-011.37 | Mutable test data is isolated. | Pass |
| AC-011.38 | Externally owned browsers are not closed. | Pass |
| AC-011.39 | Native pytest parameterization is generated. | Pass |
| AC-011.40 | Multiple parameters are supported. | Pass |
| AC-011.41 | Named parameter sets are supported. | Pass |
| AC-011.42 | Stable parameterized test IDs are generated. | Pass |
| AC-011.43 | Parameterized expected results are supported. | Partial |
| AC-011.44 | Accidental combinatorial expansion is avoided. | Pass |
| AC-011.45 | Structured test data sets are supported. | Partial |
| AC-011.46 | JSON test data is supported. | Partial |
| AC-011.47 | CSV test data is supported. | Open |
| AC-011.48 | Test data schemas are validated. | Pass |
| AC-011.49 | Missing required values are detected. | Pass |
| AC-011.50 | Duplicate test identifiers are detected. | Pass |
| AC-011.51 | Environment profiles are supported. | Open |
| AC-011.52 | Base URLs are configurable. | Pass |
| AC-011.53 | Required environment variables are validated. | Pass |
| AC-011.54 | Secret references are supported. | Pass |
| AC-011.55 | Resolved secrets are not embedded in generated source. | Pass |
| AC-011.56 | Production execution is not implicitly authorized. | Pass |
| AC-011.57 | Native Playwright assertions are generated. | Pass |
| AC-011.58 | Browser visibility assertions are supported. | Pass |
| AC-011.59 | Browser text assertions are supported. | Pass |
| AC-011.60 | Browser state assertions are supported. | Partial |
| AC-011.61 | Locator count assertions are supported. | Pass |
| AC-011.62 | Page URL assertions are supported. | Open |
| AC-011.63 | Page title assertions are supported. | Pass |
| AC-011.64 | Non-browser Python assertions are supported. | Open |
| AC-011.65 | Expected results can reference test data. | Partial |
| AC-011.66 | Expected business outcomes require explicit input. | Pass |
| AC-011.67 | Tautological assertions are not generated automatically. | Pass |
| AC-011.68 | Negative tests distinguish rejection from automation failure. | Open |
| AC-011.69 | Assertion failures provide useful diagnostics. | Partial |
| AC-011.70 | Custom pytest markers are supported. | Pass |
| AC-011.71 | Custom markers are registered. | Partial |
| AC-011.72 | Test selection by marker is supported. | Pass |
| AC-011.73 | Test selection by suite is supported. | Partial |
| AC-011.74 | Test selection by identifier is supported. | Pass |
| AC-011.75 | Downloaded artifacts have structured references. | Pass |
| AC-011.76 | Downloads use isolated temporary directories. | Pass |
| AC-011.77 | Unsafe filenames are rejected or sanitized. | Pass |
| AC-011.78 | Download existence can be asserted. | Pass |
| AC-011.79 | Download file type can be asserted. | Open |
| AC-011.80 | Nonempty file content can be asserted. | Pass |
| AC-011.81 | An extensible artifact validation interface exists. | Open |
| AC-011.82 | Text-based PDF validation is supported. | Open |
| AC-011.83 | PDF page counts can be asserted. | Open |
| AC-011.84 | Required PDF text can be asserted. | Open |
| AC-011.85 | PDF label-value extraction is supported through configured rules. | Open |
| AC-011.86 | PDF extraction failures are distinguished from assertion failures. | Open |
| AC-011.87 | Image-only PDF limitations are reported. | Open |
| AC-011.88 | XLSX validation is supported. | Open |
| AC-011.89 | Worksheet existence can be asserted. | Open |
| AC-011.90 | Spreadsheet headers can be asserted. | Open |
| AC-011.91 | Spreadsheet cell values can be asserted. | Open |
| AC-011.92 | Spreadsheet records can be validated. | Open |
| AC-011.93 | Spreadsheet dates and numeric values can be compared. | Open |
| AC-011.94 | Formula and cached value limitations are documented. | Open |
| AC-011.95 | Structured document extraction rules are supported. | Open |
| AC-011.96 | PDF and spreadsheet field mappings are supported. | Open |
| AC-011.97 | Cross-artifact comparisons are supported. | Open |
| AC-011.98 | Monetary comparisons use appropriate decimal handling. | Open |
| AC-011.99 | Missing and unmatched records are reported. | Open |
| AC-011.100 | Artifact validation failures provide field-level diagnostics. | Open |
| AC-011.101 | Malformed documents are handled safely. | Open |
| AC-011.102 | Embedded document content is not executed. | Pass |
| AC-011.103 | Artifact validation resource limits are enforced. | Partial |
| AC-011.104 | Generated validation helpers execute successfully. | Pass |
| AC-011.105 | Existing pytest framework structure can be analyzed. | Open |
| AC-011.106 | Existing fixture definitions can be identified where statically supported. | Open |
| AC-011.107 | Existing fixture mappings are supported. | Pass |
| AC-011.108 | Existing conftest.py files are preserved. | Pass |
| AC-011.109 | Existing tests are preserved. | Pass |
| AC-011.110 | Existing configuration is preserved. | Pass |
| AC-011.111 | Proposed source changes are reviewable. | Pass |
| AC-011.112 | Existing source modifications require approval. | Pass |
| AC-011.113 | Existing generation profiles are extended. | Partial |
| AC-011.114 | Synchronous pytest generation is supported. | Pass |
| AC-011.115 | Asynchronous pytest generation is supported. | Pass |
| AC-011.116 | Sync and async fixture compatibility is validated. | Partial |
| AC-011.117 | Correct Playwright imports are generated. | Pass |
| AC-011.118 | Correct async await behavior is generated. | Pass |
| AC-011.119 | Standalone test projects can be generated. | Pass |
| AC-011.120 | Existing framework generation mode is supported. | Pass |
| AC-011.121 | Required dependencies are declared. | Pass |
| AC-011.122 | Unnecessary optional dependencies are excluded. | Pass |
| AC-011.123 | Pytest configuration can be generated. | Pass |
| AC-011.124 | Generated Python syntax is validated. | Partial |
| AC-011.125 | Generated package structure is validated. | Pass |
| AC-011.126 | Generated artifacts are deterministic. | Pass |
| AC-011.127 | Preview and export use the same artifacts. | Pass |
| AC-011.128 | Unresolved test requirements are not silently omitted. | Partial |
| AC-011.129 | Execution profiles are supported. | Open |
| AC-011.130 | Execution requires explicit authorization. | Partial |
| AC-011.131 | Trusted project restrictions are enforced. | Open |
| AC-011.132 | Execution plans are reviewable. | Open |
| AC-011.133 | Execution arguments are structured. | Open |
| AC-011.134 | Arbitrary shell commands are rejected. | Pass |
| AC-011.135 | Unauthorized working directories are rejected. | Open |
| AC-011.136 | Untrusted imported source is not automatically executed. | Pass |
| AC-011.137 | Execution lifecycle states are explicit. | Open |
| AC-011.138 | Execution can be started when authorized. | Open |
| AC-011.139 | Execution can be cancelled. | Open |
| AC-011.140 | Execution timeouts are supported. | Open |
| AC-011.141 | Execution output is bounded. | Open |
| AC-011.142 | Relevant process trees are cleaned up. | Open |
| AC-011.143 | Unrelated processes are not terminated. | Partial |
| AC-011.144 | Browser resources are cleaned up. | Pass |
| AC-011.145 | Execution isolation limitations are documented. | Pass |
| AC-011.146 | Optional parallel execution is supported. | Open |
| AC-011.147 | Parallel worker counts are bounded. | Open |
| AC-011.148 | Parallel artifact paths remain isolated. | Open |
| AC-011.149 | Pytest collection requires appropriate authorization. | Partial |
| AC-011.150 | Collection success is distinguished from execution success. | Pass |
| AC-011.151 | Structured execution results are supported. | Open |
| AC-011.152 | Passing tests are represented accurately. | Open |
| AC-011.153 | Failing tests are represented accurately. | Open |
| AC-011.154 | Skipped tests are represented accurately. | Open |
| AC-011.155 | Expected failures are represented accurately. | Open |
| AC-011.156 | Unexpected passes are represented accurately. | Open |
| AC-011.157 | Collection failures are represented accurately. | Open |
| AC-011.158 | Setup failures are represented accurately. | Open |
| AC-011.159 | Teardown failures are represented accurately. | Open |
| AC-011.160 | Cancelled runs are represented accurately. | Open |
| AC-011.161 | Interrupted runs are represented accurately. | Open |
| AC-011.162 | JUnit XML reporting is supported. | Pass |
| AC-011.163 | Execution progress is available. | Open |
| AC-011.164 | Failure diagnostics are available. | Partial |
| AC-011.165 | Configurable screenshot capture is supported. | Open |
| AC-011.166 | Configurable trace capture is supported. | Open |
| AC-011.167 | Configurable video capture is supported where available. | Open |
| AC-011.168 | Artifacts are associated with the correct test. | Open |
| AC-011.169 | Artifact retention is configurable and bounded. | Open |
| AC-011.170 | Test execution history is supported. | Open |
| AC-011.171 | Execution history can be deleted. | Open |
| AC-011.172 | Test-to-workflow traceability is maintained. | Pass |
| AC-011.173 | Test-to-page-object traceability is maintained. | Partial |
| AC-011.174 | Test-to-component traceability is maintained. | Open |
| AC-011.175 | Changed model dependencies identify affected tests. | Open |
| AC-011.176 | Regeneration proposals require review. | Open |
| AC-011.177 | Test cases can be authored through the user interface. | Pass |
| AC-011.178 | Test suites can be managed. | Partial |
| AC-011.179 | Fixture requirements can be reviewed. | Partial |
| AC-011.180 | Test parameters can be edited. | Pass |
| AC-011.181 | Test data can be associated with tests. | Partial |
| AC-011.182 | Assertions can be reviewed and edited. | Pass |
| AC-011.183 | Artifact validation rules can be configured. | Partial |
| AC-011.184 | Generated test previews are available. | Pass |
| AC-011.185 | Execution plans can be reviewed. | Open |
| AC-011.186 | Test results can be filtered. | Open |
| AC-011.187 | Versioned test suite serialization is supported. | Pass |
| AC-011.188 | Test suite JSON export is supported. | Pass |
| AC-011.189 | Test suite JSON import is supported. | Pass |
| AC-011.190 | Generated project export is supported. | Pass |
| AC-011.191 | Missing model dependencies are reported. | Open |
| AC-011.192 | Supported schema migrations are tested. | Open |
| AC-011.193 | Malformed imports are rejected safely. | Pass |
| AC-011.194 | GitHub Actions configuration can be generated. | Pass |
| AC-011.195 | Generated CI uses secret references. | Partial |
| AC-011.196 | Generated CI uses appropriate permissions. | Pass |
| AC-011.197 | Generated CI supports test result artifacts. | Open |
| AC-011.198 | Existing CI configuration is preserved unless changes are approved. | Pass |
| AC-011.199 | Companion security boundaries remain enforced. | Pass |
| AC-011.200 | No unrestricted command execution endpoint exists. | Pass |
| AC-011.201 | Unauthorized execution requests are rejected. | Open |
| AC-011.202 | Unsafe filesystem paths are rejected. | Pass |
| AC-011.203 | Secrets are excluded from generated test data. | Pass |
| AC-011.204 | Secrets are excluded from configuration exports. | Pass |
| AC-011.205 | Structured diagnostics redact sensitive values. | Partial |
| AC-011.206 | Artifact privacy limitations are documented. | Pass |
| AC-011.207 | No unnecessary external data transmission occurs. | Pass |
| AC-011.208 | No unjustified browser permissions are introduced. | Pass |
| AC-011.209 | Execution resource limits are enforced. | Partial |
| AC-011.210 | Artifact storage is bounded. | Partial |
| AC-011.211 | Representative generation performance is measured. | Pass |
| AC-011.212 | Large test suite behavior is measured. | Pass |
| AC-011.213 | Offline test authoring works. | Unverified |
| AC-011.214 | Offline test generation works. | Unverified |
| AC-011.215 | Companion unavailability does not cause a blank side panel. | Unverified |
| AC-011.216 | Actual generated synchronous tests execute successfully. | Pass |
| AC-011.217 | Actual generated asynchronous tests execute successfully. | Pass |
| AC-011.218 | Actual generated parameterized tests execute successfully. | Pass |
| AC-011.219 | Actual generated PDF validation tests execute successfully. | Open |
| AC-011.220 | Actual generated spreadsheet validation tests execute successfully. | Open |
| AC-011.221 | Deliberately incorrect expectations produce test failures. | Pass |
| AC-011.222 | Existing framework integration tests execute successfully. | Open |
| AC-011.223 | Execution authorization tests pass. | Open |
| AC-011.224 | Execution cancellation tests pass. | Open |
| AC-011.225 | Execution result normalization tests pass. | Open |
| AC-011.226 | Production-built browser extension tests pass. | Unverified |
| AC-011.227 | Existing TypeScript tests continue to pass. | Pass |
| AC-011.228 | Existing Python tests continue to pass where applicable. | Pass |
| AC-011.229 | Existing POM-002 through POM-010 functionality remains operational. | Unverified |
| AC-011.230 | DEF-001 regression tests continue to pass. | Unverified |
| AC-011.231 | The production extension builds successfully. | Pass |
| AC-011.232 | GitHub Actions workflows remain functional. | Unverified |
| AC-011.233 | Documentation reflects actual supported functionality. | Pass |
| AC-011.234 | Remaining POM-012 release prerequisites are documented. | Pass |
