# POM-011A structured PDF validation

POM-011A is partial. It adds optional structured validation to the existing terminal download and supports explicitly selected local PDFs from the exported helper. The baseline is the POM-011F branch at `67e7be4`, with 67 Vitest, 41 Chromium and 23 companion tests. The companion keeps its existing runtime protocol and dependency set. [PDF architecture decision](decisions/0011-structured-pdf-validation.md)

## Use a PDF profile

Add a workflow with a reviewed terminal download to a suite. Open **Configure PDF download validation** to edit, import or export the profile JSON and apply it to a case. The suite draft retains applied profiles. Export the project and install its requirements. If integrating with an existing pytest project, copy `pom_support/` and install `requirements-pdf.txt`.

```json
{
  "schemaVersion": 1,
  "pageCount": 1,
  "requiredText": ["Recommended Plans"],
  "fields": [
    {"id": "plan_id", "strategy": "label", "match": "Plan ID", "type": "string"},
    {"id": "premium", "strategy": "label", "match": "Monthly Premium", "type": "currency"}
  ],
  "checks": [
    {"target": {"field": "plan_id"}, "operator": "equals", "variable": "POM_PLAN"},
    {"target": {"field": "premium"}, "operator": "equals", "variable": "POM_PREMIUM", "tolerance": "0.01"}
  ]
}
```

Use `pages` for one-based selection. Label rules extract text after a colon on the same line. Set `nextLine: true` to use the following extracted line when the label itself has no value. Regex rules accept exactly one capture group, including named groups. Region rules use a page and `box: [left, bottom, right, top]` in PDF points, matching text-fragment origins on an unrotated page. Forms support named string values in AcroForms. Required fields default to true and duplicate matches fail.

Tables use exact headers and literal pipe-separated columns, with one declared record key. Include a repeated header on each continuation page, and separate the table from unrelated text using a non-delimited line. Record assertions select the key through `keyVariable` and name a target `column`. Table definitions can specify a row count. Duplicate keys fail. Numeric types use base-10 Decimal arithmetic, currency is USD with optional comma grouping, percentages use percentage points, and dates use ISO `YYYY-MM-DD`.

Generated sync and async projects follow the same validation flow. For named case variants, use `pdfVariables` to map a profile reference such as `POM_PLAN` to an alternate environment variable. This does not embed any expected values in the generated code.

```python
profile = json.loads(profile_json)
expected = {"POM_PLAN": os.environ["POM_PLAN"]}
validate_pdf(download_path, profile, expected)
```

After exporting the helper and profile, users can run `python pom_support/pdf_validation.py statement.pdf pdf-profile.json` on an explicitly chosen file. The command emits a versioned summary with page, field and record counts, or a redacted diagnostic on failure. It preserves the source file.

## Security and limitations

The parser worker accepts up to 10 MiB of PDF bytes, 50 pages, 40,000 extracted characters per page, 450,000 total characters and 250 records per configured table. The processing timeout is eight seconds, including regex work. The Linux worker has a 512 MiB address-space limit. Other platforms lack the same memory limit. The timeout begins when parsing starts, after the Playwright transfer.

The worker treats data as PDF input and does not invoke a renderer, run embedded scripts, resolve external resources or return raw document values. Page count, profile IDs and page references can appear in summaries and errors. Keep private values out of profile labels, regex patterns, required text and other literal rules. The optional parser is installed only for generated PDF projects and in repository development environments.

Image-only and empty pages without extractable text produce a diagnostic when text extraction is requested. OCR, encrypted PDF passwords, general visual table discovery, arbitrary column layouts and composite keys remain open. Browser-side document previews, graphical regions, companion inspection authorization and structured POM-011F ingestion are also open.

## Verification and release readiness

Unit fixtures generate PDFs with actual selectable text, independently exercise the parser, and cover malformed, encrypted and no-text input, missing and duplicate fields and timeout. Chromium executes generated sync, async and existing-fixture tests against a PDF served from loopback. It also exercises the production profile editor. The release candidate version is unchanged and public release remains no-go.

Local verification passed the production build, 70 Vitest tests, 43 Chromium tests, 37 Python tests and Ruff. That adds three Vitest cases, two Chromium scenarios and 14 Python cases to the baseline. All six generated PDF test instances passed for correct values. Each generated project failed against an incorrect premium without printing the actual or expected amounts. Both the success and failure runs removed the test-owned PDF copy.

Hosted Windows and Linux regression jobs passed for `fab9a30`. The candidate workflow built and installed the companion wheel and ran Chromium against the exact extracted ZIP from PR merge revision `29a4b21`. [Hosted regression results](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46330561220) [Tested candidate bundle](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46330561272/artifacts/15337358296)

On Windows, five runs per size produced median wall-clock validation times of 223 ms for one page, 236 ms for 20 pages and 260 ms for 50 pages. The largest synthetic file was 23,554 bytes. The measurement includes interpreter startup, parsing and extraction, and excludes browser transfer. The pinned dependency scan reported no known vulnerabilities.

| Workstream | Scope |
| --- | --- |
| A–C | Versioned PDF profiles, bounded acquisition, page selection and normalized page text. Rich metadata export remains open. |
| D–F | Same-line and next-line labels, regex, supported AcroForms and fragment regions. Configured pipe-delimited tables and typed conversion. General geometric tables and composite keys remain open. |
| G–I | Document, text, field and keyed record assertions. Portable JSON editor and generation for sync, async and existing sync fixtures. Live previews remain open. |
| J–K | Local worker and safe diagnostics. Companion API, live reporting and automatic artifact linkage remain open. |
| L–M | Benchmarks, parser and browser regression coverage, and release evidence. Cancellation for active companion runs remains dependent on the runner. |

### Manual acceptance

- Record a synthetic download workflow, apply a PDF profile, save the suite draft, reopen the panel and reload the profile.
- Export and run the generated project with synthetic expected values. Change one expectation to confirm pytest fails without printing either value.
- Select a local synthetic PDF for the exported helper and confirm that the file stays intact. Try an image-only or encrypted file to check the diagnostic.
- Inspect a PDF from each intended source template before calling the layout supported. Installed-browser native prompts and PDF visual preview remain manual or unfinished checks.

## Acceptance matrix

PASS records behavior supported and verified in this scope. PARTIAL records narrower behavior. OPEN marks unfinished work or checks still awaiting evidence.

| ID | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| AC-011A.001 | Existing download infrastructure is reused. | PASS | Profile schema and architecture decision. |
| AC-011A.002 | A shared document validation model exists. | PARTIAL | Profile schema and architecture decision. |
| AC-011A.003 | PDF extraction is isolated behind a format adapter. | PASS | Profile schema and architecture decision. |
| AC-011A.004 | The assertion engine is independent of PDF parsing. | PASS | Profile schema and architecture decision. |
| AC-011A.005 | Typed values are represented consistently. | PASS | Profile schema and architecture decision. |
| AC-011A.006 | Missing and invalid values remain distinguishable. | PASS | Profile schema and architecture decision. |
| AC-011A.007 | Source references are preserved. | PARTIAL | Profile schema and architecture decision. |
| AC-011A.008 | Extraction profiles are versioned. | PASS | Profile schema and architecture decision. |
| AC-011A.009 | Extraction profiles are declarative. | PASS | Profile schema and architecture decision. |
| AC-011A.010 | POM-011B integration points are documented. | PASS | Profile schema and architecture decision. |
| AC-011A.011 | POM-011C integration points are documented. | PASS | Profile schema and architecture decision. |
| AC-011A.012 | PDF library selection is documented. | PASS | Profile schema and architecture decision. |
| AC-011A.013 | Actual Playwright PDF downloads can be validated. | PASS | Parser and acquisition checks. |
| AC-011A.014 | Existing file integrity assertions remain functional. | PASS | Parser and acquisition checks. |
| AC-011A.015 | Users can explicitly import a local PDF. | PASS | Parser and acquisition checks. |
| AC-011A.016 | PDF format is verified. | PASS | Parser and acquisition checks. |
| AC-011A.017 | Invalid files are rejected safely. | PASS | Parser and acquisition checks. |
| AC-011A.018 | Page counts are extracted. | PASS | Parser and acquisition checks. |
| AC-011A.019 | Available metadata is extracted. | PARTIAL | Parser and acquisition checks. |
| AC-011A.020 | Encryption is detected. | PASS | Parser and acquisition checks. |
| AC-011A.021 | Page selection is supported. | PASS | Parser and acquisition checks. |
| AC-011A.022 | Out-of-range page selections are rejected. | PASS | Parser and acquisition checks. |
| AC-011A.023 | Page-level text extraction works. | PASS | Parser and acquisition checks. |
| AC-011A.024 | Multi-page text extraction preserves page provenance. | PASS | Parser and acquisition checks. |
| AC-011A.025 | Text normalization is configurable. | PARTIAL | Parser and acquisition checks. |
| AC-011A.026 | Available word coordinates are preserved. | PARTIAL | Parser and acquisition checks. |
| AC-011A.027 | Available text block information is preserved. | PARTIAL | Parser and acquisition checks. |
| AC-011A.028 | Image-only pages are identified appropriately. | PARTIAL | Parser and acquisition checks. |
| AC-011A.029 | Extraction limitations produce diagnostics. | PASS | Parser and acquisition checks. |
| AC-011A.030 | Label-based extraction works. | PASS | Field extraction runtime and tests. |
| AC-011A.031 | Regular expression extraction works. | PASS | Field extraction runtime and tests. |
| AC-011A.032 | Named capture groups are supported. | PASS | Field extraction runtime and tests. |
| AC-011A.033 | Region-based extraction works. | PASS | Field extraction runtime and tests. |
| AC-011A.034 | Anchor-relative extraction works. | PASS | Field extraction runtime and tests. |
| AC-011A.035 | Page rotation is handled or diagnosed accurately. | PASS | Field extraction runtime and tests. |
| AC-011A.036 | Required fields are supported. | PASS | Field extraction runtime and tests. |
| AC-011A.037 | Optional fields are supported. | PASS | Field extraction runtime and tests. |
| AC-011A.038 | Field cardinality is enforced. | PARTIAL | Field extraction runtime and tests. |
| AC-011A.039 | Missing fields are detected. | PASS | Field extraction runtime and tests. |
| AC-011A.040 | Duplicate matches are detected. | PASS | Field extraction runtime and tests. |
| AC-011A.041 | Ambiguous matches are not silently selected. | PASS | Field extraction runtime and tests. |
| AC-011A.042 | Field extraction evidence includes source references. | PARTIAL | Field extraction runtime and tests. |
| AC-011A.043 | Supported form field extraction is verified or accurately classified. | PASS | Field extraction runtime and tests. |
| AC-011A.044 | Candidate tables can be discovered. | OPEN | Configured delimited-table coverage. |
| AC-011A.045 | Bordered tables can be extracted. | OPEN | Configured delimited-table coverage. |
| AC-011A.046 | Supported borderless tables can be extracted. | PARTIAL | Configured delimited-table coverage. |
| AC-011A.047 | Multiple tables can be distinguished. | PARTIAL | Configured delimited-table coverage. |
| AC-011A.048 | Table extraction settings are configurable. | PARTIAL | Configured delimited-table coverage. |
| AC-011A.049 | Header mapping is supported. | PASS | Configured delimited-table coverage. |
| AC-011A.050 | Missing headers are detected. | PASS | Configured delimited-table coverage. |
| AC-011A.051 | Duplicate headers are detected. | PASS | Configured delimited-table coverage. |
| AC-011A.052 | Configured multi-page tables are supported. | PASS | Configured delimited-table coverage. |
| AC-011A.053 | Repeated headers are handled. | PASS | Configured delimited-table coverage. |
| AC-011A.054 | Table cells preserve available source references. | PARTIAL | Configured delimited-table coverage. |
| AC-011A.055 | Missing cells remain distinguishable from empty cells. | PARTIAL | Configured delimited-table coverage. |
| AC-011A.056 | Table rows can be filtered declaratively. | OPEN | Configured delimited-table coverage. |
| AC-011A.057 | Table rows can become normalized records. | PASS | Configured delimited-table coverage. |
| AC-011A.058 | Single-field record keys are supported. | PASS | Configured delimited-table coverage. |
| AC-011A.059 | Composite record keys are supported. | OPEN | Configured delimited-table coverage. |
| AC-011A.060 | Duplicate record keys are detected. | PASS | Configured delimited-table coverage. |
| AC-011A.061 | String normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.062 | Integer normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.063 | Decimal normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.064 | Currency normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.065 | Percentage normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.066 | Date normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.067 | Boolean normalization is supported. | PASS | Typed conversion and diagnostics. |
| AC-011A.068 | Special value mappings are supported. | OPEN | Typed conversion and diagnostics. |
| AC-011A.069 | Precision-sensitive values avoid binary floating-point errors. | PASS | Typed conversion and diagnostics. |
| AC-011A.070 | Ambiguous numeric formats are not silently guessed. | PASS | Typed conversion and diagnostics. |
| AC-011A.071 | Ambiguous dates are not silently guessed. | PASS | Typed conversion and diagnostics. |
| AC-011A.072 | Failed conversions produce structured diagnostics. | PASS | Typed conversion and diagnostics. |
| AC-011A.073 | Document structure assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.074 | Page count assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.075 | Required text assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.076 | Prohibited text assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.077 | Field equality assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.078 | Field inequality assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.079 | Text containment assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.080 | Pattern assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.081 | Numeric range assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.082 | Numeric tolerance assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.083 | Date comparisons are supported. | PASS | Document/profile assertion scope. |
| AC-011A.084 | Presence assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.085 | Cardinality assertions are supported. | PARTIAL | Document/profile assertion scope. |
| AC-011A.086 | Table existence assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.087 | Table row count assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.088 | Required column assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.089 | Record uniqueness assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.090 | Record-level assertions are supported. | PASS | Document/profile assertion scope. |
| AC-011A.091 | Collection assertions are supported. | PARTIAL | Document/profile assertion scope. |
| AC-011A.092 | Parameterized expected values are supported. | PASS | Document/profile assertion scope. |
| AC-011A.093 | Sample extracted values are not automatically treated as correct expectations. | PASS | Document/profile assertion scope. |
| AC-011A.094 | Extraction failures remain distinguishable from assertion failures. | PASS | Document/profile assertion scope. |
| AC-011A.095 | Structured assertion results include expected and actual values where permitted. | PARTIAL | Document/profile assertion scope. |
| AC-011A.096 | Numeric failures include actual differences. | OPEN | Document/profile assertion scope. |
| AC-011A.097 | Unevaluated assertions are not reported as passed. | PASS | Document/profile assertion scope. |
| AC-011A.098 | PDF inspection is available through the existing UI. | OPEN | Profile editor and local helper. |
| AC-011A.099 | Page text can be inspected. | OPEN | Profile editor and local helper. |
| AC-011A.100 | Field extraction rules can be configured. | PASS | Profile editor and local helper. |
| AC-011A.101 | Field extraction can be previewed. | OPEN | Profile editor and local helper. |
| AC-011A.102 | Ambiguous matches are visible. | PASS | Profile editor and local helper. |
| AC-011A.103 | Table extraction can be configured. | PASS | Profile editor and local helper. |
| AC-011A.104 | Header mappings can be configured. | PASS | Profile editor and local helper. |
| AC-011A.105 | Record keys can be configured. | PASS | Profile editor and local helper. |
| AC-011A.106 | Assertions can be configured. | PASS | Profile editor and local helper. |
| AC-011A.107 | Validation can be previewed. | OPEN | Profile editor and local helper. |
| AC-011A.108 | Extraction profiles can be saved. | PASS | Profile editor and local helper. |
| AC-011A.109 | Extraction profiles can be imported. | PASS | Profile editor and local helper. |
| AC-011A.110 | Extraction profiles can be exported. | PASS | Profile editor and local helper. |
| AC-011A.111 | Region configuration is supported. | PASS | Profile editor and local helper. |
| AC-011A.112 | Graphical region selection is verified or documented as a limitation. | PASS | Profile editor and local helper. |
| AC-011A.113 | Sensitive field configuration is supported. | PARTIAL | Profile editor and local helper. |
| AC-011A.114 | PDF validation uses the existing generation pipeline. | PASS | Production generator and real pytest projects. |
| AC-011A.115 | Generated tests reuse a shared validation runtime. | PASS | Production generator and real pytest projects. |
| AC-011A.116 | Generated synchronous tests execute successfully. | PASS | Production generator and real pytest projects. |
| AC-011A.117 | Supported asynchronous tests execute successfully. | PASS | Production generator and real pytest projects. |
| AC-011A.118 | Generated parameterized tests execute successfully. | PASS | Production generator and real pytest projects. |
| AC-011A.119 | Generated tests fail when PDF assertions fail. | PASS | Production generator and real pytest projects. |
| AC-011A.120 | Generated tests execute independently of the extension. | PASS | Production generator and real pytest projects. |
| AC-011A.121 | Generated tests execute independently of the companion. | PASS | Production generator and real pytest projects. |
| AC-011A.122 | Required dependencies are declared. | PASS | Production generator and real pytest projects. |
| AC-011A.123 | Existing generation profiles remain supported. | PASS | Production generator and real pytest projects. |
| AC-011A.124 | Generated source is deterministic. | PASS | Production generator and real pytest projects. |
| AC-011A.125 | Generated source literals are escaped safely. | PASS | Production generator and real pytest projects. |
| AC-011A.126 | Companion PDF operations require authorization. | OPEN | Parser worker boundaries and security review. |
| AC-011A.127 | Communication contracts are versioned. | PARTIAL | Parser worker boundaries and security review. |
| AC-011A.128 | Structured validation evidence is available for POM-011F. | PARTIAL | Parser worker boundaries and security review. |
| AC-011A.129 | Validation results can reference existing artifact metadata. | OPEN | Parser worker boundaries and security review. |
| AC-011A.130 | Embedded PDF scripts are not executed. | PASS | Parser worker boundaries and security review. |
| AC-011A.131 | External PDF resource references are not retrieved automatically. | PASS | Parser worker boundaries and security review. |
| AC-011A.132 | Filesystem traversal is prevented. | PASS | Parser worker boundaries and security review. |
| AC-011A.133 | Unauthorized document retrieval is prevented. | PARTIAL | Parser worker boundaries and security review. |
| AC-011A.134 | Input resource limits are enforced. | PASS | Parser worker boundaries and security review. |
| AC-011A.135 | Regular expression processing is bounded. | PASS | Parser worker boundaries and security review. |
| AC-011A.136 | Processing timeouts are handled. | PASS | Parser worker boundaries and security review. |
| AC-011A.137 | Temporary resources are cleaned up. | PASS | Parser worker boundaries and security review. |
| AC-011A.138 | User-owned source files are preserved. | PASS | Parser worker boundaries and security review. |
| AC-011A.139 | Sensitive document handling is documented. | PASS | Parser worker boundaries and security review. |
| AC-011A.140 | Ordinary processing does not transmit PDFs externally. | PASS | Parser worker boundaries and security review. |
| AC-011A.141 | Untrusted extracted content is rendered safely. | PASS | Parser worker boundaries and security review. |
| AC-011A.142 | Threat model documentation is updated. | PASS | Parser worker boundaries and security review. |
| AC-011A.143 | Synthetic PDF fixtures are reproducible. | PASS | Verification and release evidence. |
| AC-011A.144 | Actual PDF parser integration tests pass. | PASS | Verification and release evidence. |
| AC-011A.145 | Actual Playwright download tests pass. | PASS | Verification and release evidence. |
| AC-011A.146 | Actual generated pytest execution tests pass. | PASS | Verification and release evidence. |
| AC-011A.147 | Security regression tests pass. | PASS | Verification and release evidence. |
| AC-011A.148 | Performance measurements are recorded. | PASS | Verification and release evidence. |
| AC-011A.149 | Cancellation and recovery are verified. | PARTIAL | Verification and release evidence. |
| AC-011A.150 | TypeScript tests pass. | PASS | Verification and release evidence. |
| AC-011A.151 | Python tests pass. | PASS | Verification and release evidence. |
| AC-011A.152 | Type checking passes. | PASS | Verification and release evidence. |
| AC-011A.153 | Linting passes. | PASS | Verification and release evidence. |
| AC-011A.154 | Production extension build succeeds. | PASS | Verification and release evidence. |
| AC-011A.155 | Production side panel startup remains functional. | PASS | Verification and release evidence. |
| AC-011A.156 | DEF-001 regression tests pass. | PASS | Verification and release evidence. |
| AC-011A.157 | Existing accepted functionality remains operational. | PASS | Verification and release evidence. |
| AC-011A.158 | Companion packaging succeeds. | PASS | Hosted candidate built the source distribution and clean-installed the wheel. |
| AC-011A.159 | Release candidate packaging remains operational. | PASS | Hosted candidate verified and uploaded the exact tested release bundle. |
| AC-011A.160 | Applicable CI workflows include PDF validation verification. | PASS | Verification and release evidence. |
| AC-011A.161 | Dependency and licensing inventories are updated. | PARTIAL | Verification and release evidence. |
| AC-011A.162 | Persistent documentation reflects actual implementation. | PASS | Verification and release evidence. |
| AC-011A.163 | Known limitations are documented. | PASS | Verification and release evidence. |
| AC-011A.164 | Remaining POM-011 dependencies are documented. | PASS | Verification and release evidence. |
