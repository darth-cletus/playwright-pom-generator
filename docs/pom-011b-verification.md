# POM-011B structured XLSX validation

POM-011B adds workbook validation for selected cells and defined table ranges. The baseline is POM-011A at `bb77673` with 70 Vitest, 43 Chromium and 37 Python tests. The milestone is partial. The companion runtime and release candidate version are unchanged. [Architecture and dependencies](decisions/0012-structured-xlsx-validation.md)

## Use an XLSX profile

Add a reviewed terminal download case, open **Configure XLSX download validation**, and apply a version 1 profile. Save it within the suite draft or export the profile JSON separately. The generated project declares dependencies and expected environment variable names. To validate an explicitly chosen workbook, run `python pom_support/xlsx_validation.py workbook.xlsx xlsx-profile.json` after installing its requirements.

```json
{
  "schemaVersion": 1,
  "worksheets": ["Plans"],
  "formulas": "reject",
  "fields": [{"id": "date", "sheet": "Plans", "cell": "E2", "type": "date"}],
  "tables": [{
    "id": "plans", "sheet": "Plans", "range": "A1:C20", "key": ["plan", "region"],
    "columns": [
      {"id": "plan", "header": "Plan", "type": "string"},
      {"id": "region", "header": "Region", "type": "string"},
      {"id": "premium", "header": "Premium", "type": "currency"}
    ]
  }],
  "checks": [{
    "target": {"table": "plans", "column": "premium", "keyVariables": ["POM_PLAN", "POM_REGION"]},
    "operator": "equals", "variable": "POM_PREMIUM", "tolerance": "0.01"
  }]
}
```

The first row of a range is its header. Remaining entirely blank mapped rows are skipped, and duplicate or missing record keys fail. Rules default to required, and `required: false` allows blank cells. Numeric zero, Boolean false and text identifiers such as `001` are retained. Excel numeric display formatting does not reconstruct leading zeros. Native percentages are converted from fractions to percentage points. Expected percentages can use `12.5%` for an Excel cell storing `0.125`.

Formula policy defaults to `reject` for inspected formula cells. Choose `text` to compare a formula string, or `cached` to check the value saved by the workbook producer. Missing or error caches fail with separate diagnostics. Cache freshness is unknown. A run can override expected workbook references through its variant's `xlsxVariables` map. The PDF schema and `pdfVariables` remain usable.

## Boundaries and remaining work

The parser caps input at 10 MiB, 200 archive entries, 12 MiB per entry and 40 MiB inflated overall, plus a compression ratio limit of 150. XML depth is limited to 64. Worksheets have limits of 1,000 rows, 64 columns, 16 worksheet names and 80,000 cell entries across the archive. Each configured table can include up to 500 data rows. The shared worker uses an eight-second timeout and a 512 MiB Linux address-space limit. The size check applies after Playwright saves the download.

The worker opens bytes locally, never extracts ZIP members to disk, and rejects macro-enabled or externally linked packages. It preserves explicitly selected user files. Workbook diagnostics suppress formula contents, file paths and actual or expected values. Profile labels and sheet names are user-provided and should be reviewed before sharing.

Native table discovery, named ranges, graphical workbook preview, configurable hidden and merged cell policies, aggregation and section continuation remain open. Hidden cells in configured ranges are included. A merged cell's non-anchor coordinates are blank. Companion APIs, live reporting integration and PDF/XLSX reconciliation remain open. The verified scope does not require Excel or LibreOffice.

## Verification

Synthetic tests exercise native dates, time, booleans and numbers, composite keys, formula policies, invalid XML, external relationships and ZIP containment. The production browser tests exercise the profile editor and execute generated pytest projects against actual Playwright downloads. [Related PDF verification](pom-011a-verification.md)

The production build passed locally with 72 Vitest, 45 Chromium and 52 Python tests. POM-011B adds two unit cases, two Chromium scenarios and 15 Python cases. Generated standalone sync, standalone async and existing-fixture projects ran both named variants successfully. Introducing a wrong value for one variant produced one failure and one pass in each mode. The failure omitted both the actual and expected premium and left no test-owned workbook copy. The PDF download tests passed against the shared runtime.

Hosted Windows and Linux regressions passed for `276d075`. The hosted candidate workflow installed the companion wheel, verified the bundle and tested the exact extracted Chromium ZIP for PR merge revision `b0c4b00`. [CI results](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46457268930) [Tested candidate artifact](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46457268783/artifacts/15396418056)

On local Windows, the median of five worker runs was 329 ms for 10 synthetic table rows, 347 ms for 200 and 378 ms for 500. The largest workbook was 11,435 bytes. The measurement includes worker startup and archive preflight, and excludes download time. The pinned dependency audit reported no known vulnerabilities.

### Manual acceptance

- Apply a profile to an authorized synthetic XLSX download, export the pytest project, and run it with matching expected values.
- Change an expectation for one variant. Confirm it fails without printing the actual or expected cell value.
- Use cached-value mode on a workbook saved by a spreadsheet producer. Verify the cache with a known source before treating it as current.
- Run the local helper on an explicit synthetic file and confirm the source remains intact.

## Acceptance matrix

PASS applies to the supported and verified scope. PARTIAL indicates narrower support. OPEN marks missing features or evidence.

| ID | Criterion | Status | Evidence |
| --- | --- | --- | --- |
| AC-011B.001 | Existing POM-011A infrastructure is assessed. | PASS | Shared runtime and decision. |
| AC-011B.002 | Existing download infrastructure is reused. | PASS | Shared runtime and decision. |
| AC-011B.003 | XLSX processing uses the shared document adapter interface. | PASS | Shared runtime and decision. |
| AC-011B.004 | PDF and XLSX share the document model. | PARTIAL | Shared runtime and decision. |
| AC-011B.005 | PDF and XLSX share normalization. | PASS | Shared runtime and decision. |
| AC-011B.006 | PDF and XLSX share assertion evaluation. | PASS | Shared runtime and decision. |
| AC-011B.007 | Spreadsheet source references are supported. | PARTIAL | Shared runtime and decision. |
| AC-011B.008 | Extraction profiles remain declarative. | PASS | Shared runtime and decision. |
| AC-011B.009 | Required schema migrations are verified. | OPEN | Shared runtime and decision. |
| AC-011B.010 | Existing PDF profiles remain usable. | PASS | Shared runtime and decision. |
| AC-011B.011 | Library selection is documented. | PASS | Shared runtime and decision. |
| AC-011B.012 | POM-011C integration contracts are documented. | PASS | Shared runtime and decision. |
| AC-011B.013 | Actual Playwright XLSX downloads can be validated. | PASS | Workbook acquisition and bounds. |
| AC-011B.014 | Existing file integrity assertions remain functional. | PASS | Workbook acquisition and bounds. |
| AC-011B.015 | Explicit local workbook import is supported. | PASS | Workbook acquisition and bounds. |
| AC-011B.016 | Actual XLSX format is verified. | PASS | Workbook acquisition and bounds. |
| AC-011B.017 | Invalid workbooks are rejected safely. | PASS | Workbook acquisition and bounds. |
| AC-011B.018 | Workbook metadata is extracted. | PARTIAL | Workbook acquisition and bounds. |
| AC-011B.019 | Worksheet discovery works. | PARTIAL | Workbook acquisition and bounds. |
| AC-011B.020 | Worksheet visibility is reported. | OPEN | Workbook acquisition and bounds. |
| AC-011B.021 | Workbook date system is identified. | PARTIAL | Workbook acquisition and bounds. |
| AC-011B.022 | Worksheet selection supports configured names. | PASS | Workbook acquisition and bounds. |
| AC-011B.023 | Missing worksheets are detected. | PASS | Workbook acquisition and bounds. |
| AC-011B.024 | Ambiguous worksheet selections are detected. | OPEN | Workbook acquisition and bounds. |
| AC-011B.025 | Worksheet dimensions are handled safely. | PASS | Workbook acquisition and bounds. |
| AC-011B.026 | Worksheet inspection is bounded. | PASS | Workbook acquisition and bounds. |
| AC-011B.027 | Direct cell extraction works. | PASS | Configured cell and extraction rules. |
| AC-011B.028 | Range extraction works. | PASS | Configured cell and extraction rules. |
| AC-011B.029 | Supported named ranges can be extracted. | OPEN | Configured cell and extraction rules. |
| AC-011B.030 | Named range scope is respected. | OPEN | Configured cell and extraction rules. |
| AC-011B.031 | Label-based extraction works. | OPEN | Configured cell and extraction rules. |
| AC-011B.032 | Relative cell extraction works. | OPEN | Configured cell and extraction rules. |
| AC-011B.033 | Invalid cell addresses are rejected. | PASS | Configured cell and extraction rules. |
| AC-011B.034 | Invalid ranges are rejected. | PASS | Configured cell and extraction rules. |
| AC-011B.035 | Oversized ranges are rejected. | PASS | Configured cell and extraction rules. |
| AC-011B.036 | Cell source references are preserved. | PARTIAL | Configured cell and extraction rules. |
| AC-011B.037 | Missing and blank values are distinguished where supported. | PARTIAL | Configured cell and extraction rules. |
| AC-011B.038 | Numeric zero is preserved. | PASS | Configured cell and extraction rules. |
| AC-011B.039 | Boolean false is preserved. | PASS | Configured cell and extraction rules. |
| AC-011B.040 | Merged cell policies are supported. | PARTIAL | Configured cell and extraction rules. |
| AC-011B.041 | Hidden row policies are supported. | PARTIAL | Configured cell and extraction rules. |
| AC-011B.042 | Hidden column policies are supported. | PARTIAL | Configured cell and extraction rules. |
| AC-011B.043 | Excel error values are detected. | PASS | Configured cell and extraction rules. |
| AC-011B.044 | Native Excel tables can be discovered. | OPEN | Configured table and record tests. |
| AC-011B.045 | Native Excel tables can be extracted. | OPEN | Configured table and record tests. |
| AC-011B.046 | Configured range tables can be extracted. | PASS | Configured table and record tests. |
| AC-011B.047 | Header-based candidate discovery works. | OPEN | Configured table and record tests. |
| AC-011B.048 | Header row selection works. | PASS | Configured table and record tests. |
| AC-011B.049 | Header aliases are supported. | OPEN | Configured table and record tests. |
| AC-011B.050 | Missing headers are detected. | PASS | Configured table and record tests. |
| AC-011B.051 | Duplicate headers are detected. | PASS | Configured table and record tests. |
| AC-011B.052 | Reordered columns remain correctly mapped. | PASS | Configured table and record tests. |
| AC-011B.053 | Data range termination is configurable. | PASS | Configured table and record tests. |
| AC-011B.054 | Row filtering is declarative. | OPEN | Configured table and record tests. |
| AC-011B.055 | Applied filters are recorded. | OPEN | Configured table and record tests. |
| AC-011B.056 | Table cells preserve source references. | PARTIAL | Configured table and record tests. |
| AC-011B.057 | Rows can become normalized records. | PASS | Configured table and record tests. |
| AC-011B.058 | Single-field record keys are supported. | PASS | Configured table and record tests. |
| AC-011B.059 | Composite record keys are supported. | PASS | Configured table and record tests. |
| AC-011B.060 | Missing key fields are detected. | PASS | Configured table and record tests. |
| AC-011B.061 | Duplicate record keys are detected. | PASS | Configured table and record tests. |
| AC-011B.062 | Record assertions are independent of row ordering. | PASS | Configured table and record tests. |
| AC-011B.063 | Multiple tables are supported. | PASS | Configured table and record tests. |
| AC-011B.064 | Multiple worksheets are supported. | PASS | Configured table and record tests. |
| AC-011B.065 | Configured continuation tables are supported or accurately classified. | PASS | Configured table and record tests. |
| AC-011B.066 | Formula expressions can be inspected. | PASS | Formula policies and workbook limits. |
| AC-011B.067 | Formula expressions are not executed. | PASS | Formula policies and workbook limits. |
| AC-011B.068 | Formula extraction policies are configurable. | PASS | Formula policies and workbook limits. |
| AC-011B.069 | Available cached values can be extracted. | PASS | Formula policies and workbook limits. |
| AC-011B.070 | Missing cached values are detected. | PASS | Formula policies and workbook limits. |
| AC-011B.071 | Cached formula errors are detected. | PASS | Formula policies and workbook limits. |
| AC-011B.072 | Cached value freshness is not falsely claimed. | PASS | Formula policies and workbook limits. |
| AC-011B.073 | Formula assertions are supported. | PASS | Formula policies and workbook limits. |
| AC-011B.074 | Number formats can be inspected. | OPEN | Formula policies and workbook limits. |
| AC-011B.075 | Stored values remain distinguishable from formatting. | PASS | Formula policies and workbook limits. |
| AC-011B.076 | Supported formatting assertions work. | OPEN | Formula policies and workbook limits. |
| AC-011B.077 | External reference indicators are reported where available. | PARTIAL | Formula policies and workbook limits. |
| AC-011B.078 | Unsupported formula features produce accurate diagnostics. | PARTIAL | Formula policies and workbook limits. |
| AC-011B.079 | Existing normalization infrastructure is reused. | PASS | Native types and shared normalizers. |
| AC-011B.080 | Native cell types are handled. | PASS | Native types and shared normalizers. |
| AC-011B.081 | Leading-zero text identifiers are preserved. | PASS | Native types and shared normalizers. |
| AC-011B.082 | Supported formatted identifiers are handled explicitly. | PARTIAL | Native types and shared normalizers. |
| AC-011B.083 | Decimal normalization avoids unintended binary artifacts. | PASS | Native types and shared normalizers. |
| AC-011B.084 | Currency normalization is supported. | PASS | Native types and shared normalizers. |
| AC-011B.085 | Percentage normalization is supported. | PASS | Native types and shared normalizers. |
| AC-011B.086 | Percentage scaling is correct. | PASS | Native types and shared normalizers. |
| AC-011B.087 | Native Excel dates are normalized. | PASS | Native types and shared normalizers. |
| AC-011B.088 | The 1900 date system is handled. | PARTIAL | Native types and shared normalizers. |
| AC-011B.089 | The 1904 date system is handled. | PARTIAL | Native types and shared normalizers. |
| AC-011B.090 | Ambiguous dates are not silently guessed. | PASS | Native types and shared normalizers. |
| AC-011B.091 | Boolean normalization is supported. | PASS | Native types and shared normalizers. |
| AC-011B.092 | Special business values are supported. | OPEN | Native types and shared normalizers. |
| AC-011B.093 | Invalid conversions produce diagnostics. | PASS | Native types and shared normalizers. |
| AC-011B.094 | Equivalent PDF and XLSX currency inputs normalize consistently. | PASS | Native types and shared normalizers. |
| AC-011B.095 | Equivalent PDF and XLSX percentages normalize consistently. | PASS | Native types and shared normalizers. |
| AC-011B.096 | Equivalent PDF and XLSX dates normalize consistently. | PASS | Native types and shared normalizers. |
| AC-011B.097 | Workbook structure assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.098 | Required worksheet assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.099 | Worksheet visibility assertions are supported. | OPEN | Assertion and generated result coverage. |
| AC-011B.100 | Required named range assertions are supported. | OPEN | Assertion and generated result coverage. |
| AC-011B.101 | Cell equality assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.102 | Cell type assertions are supported. | PARTIAL | Assertion and generated result coverage. |
| AC-011B.103 | Cell presence assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.104 | Text assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.105 | Numeric range assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.106 | Numeric tolerance assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.107 | Date comparisons are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.108 | Range assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.109 | Error-cell assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.110 | Table existence assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.111 | Record count assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.112 | Required column assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.113 | Record uniqueness assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.114 | Record-level assertions are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.115 | Collection assertions are supported. | PARTIAL | Assertion and generated result coverage. |
| AC-011B.116 | Supported aggregate assertions are verified. | OPEN | Assertion and generated result coverage. |
| AC-011B.117 | Parameterized expected values are supported. | PASS | Assertion and generated result coverage. |
| AC-011B.118 | Sample values are not silently accepted as correct expectations. | PASS | Assertion and generated result coverage. |
| AC-011B.119 | Extraction errors remain distinguishable from assertion failures. | PASS | Assertion and generated result coverage. |
| AC-011B.120 | Missing formula caches remain distinguishable from blank values. | PASS | Assertion and generated result coverage. |
| AC-011B.121 | Failure evidence includes worksheet and cell references. | PARTIAL | Assertion and generated result coverage. |
| AC-011B.122 | Numeric failures include actual differences. | OPEN | Assertion and generated result coverage. |
| AC-011B.123 | Unevaluated assertions are not reported as passed. | PASS | Assertion and generated result coverage. |
| AC-011B.124 | XLSX inspection uses the shared document workspace. | PARTIAL | Shared profile editor and local helper. |
| AC-011B.125 | Workbook metadata can be inspected. | PARTIAL | Shared profile editor and local helper. |
| AC-011B.126 | Worksheets can be selected. | PASS | Shared profile editor and local helper. |
| AC-011B.127 | Spreadsheet preview is bounded. | OPEN | Shared profile editor and local helper. |
| AC-011B.128 | Individual cell details can be inspected. | OPEN | Shared profile editor and local helper. |
| AC-011B.129 | Formula expressions can be inspected. | PARTIAL | Shared profile editor and local helper. |
| AC-011B.130 | Cached value availability is visible. | PARTIAL | Shared profile editor and local helper. |
| AC-011B.131 | Ranges can be configured. | PASS | Shared profile editor and local helper. |
| AC-011B.132 | Field extraction rules can be configured. | PASS | Shared profile editor and local helper. |
| AC-011B.133 | Table extraction can be configured. | PASS | Shared profile editor and local helper. |
| AC-011B.134 | Header mappings can be configured. | PASS | Shared profile editor and local helper. |
| AC-011B.135 | Record keys can be configured. | PASS | Shared profile editor and local helper. |
| AC-011B.136 | Assertions can be configured. | PASS | Shared profile editor and local helper. |
| AC-011B.137 | Validation can be previewed. | OPEN | Shared profile editor and local helper. |
| AC-011B.138 | Profiles can be saved. | PASS | Shared profile editor and local helper. |
| AC-011B.139 | Profiles can be imported. | PASS | Shared profile editor and local helper. |
| AC-011B.140 | Profiles can be exported. | PASS | Shared profile editor and local helper. |
| AC-011B.141 | Sensitive field controls are supported. | PARTIAL | Shared profile editor and local helper. |
| AC-011B.142 | PDF inspection remains functional. | PARTIAL | Shared profile editor and local helper. |
| AC-011B.143 | XLSX validation uses the existing generation pipeline. | PASS | Generated pytest execution. |
| AC-011B.144 | PDF and XLSX share a Python validation runtime. | PASS | Generated pytest execution. |
| AC-011B.145 | Generated synchronous tests execute successfully. | PASS | Generated pytest execution. |
| AC-011B.146 | Supported asynchronous tests execute successfully. | PASS | Generated pytest execution. |
| AC-011B.147 | Generated parameterized tests execute successfully. | PASS | Generated pytest execution. |
| AC-011B.148 | Generated tests fail when XLSX assertions fail. | PASS | Generated pytest execution. |
| AC-011B.149 | Generated tests execute independently of the extension. | PASS | Generated pytest execution. |
| AC-011B.150 | Generated tests execute independently of the companion. | PASS | Generated pytest execution. |
| AC-011B.151 | Generated tests do not require Excel or LibreOffice. | PASS | Generated pytest execution. |
| AC-011B.152 | Required dependencies are declared. | PASS | Generated pytest execution. |
| AC-011B.153 | Existing framework conventions remain supported. | PASS | Generated pytest execution. |
| AC-011B.154 | Mixed PDF and XLSX generated projects execute. | PARTIAL | Generated pytest execution. |
| AC-011B.155 | Generated source is deterministic. | PASS | Generated pytest execution. |
| AC-011B.156 | Generated source literals are escaped safely. | PASS | Generated pytest execution. |
| AC-011B.157 | Companion workbook operations require authorization. | OPEN | Archive preflight and security review. |
| AC-011B.158 | Communication contracts are versioned. | OPEN | Archive preflight and security review. |
| AC-011B.159 | Structured results integrate with existing reporting contracts. | OPEN | Archive preflight and security review. |
| AC-011B.160 | Results reference existing artifact metadata. | OPEN | Archive preflight and security review. |
| AC-011B.161 | Macros are not executed. | PASS | Archive preflight and security review. |
| AC-011B.162 | Formulas are not executed. | PASS | Archive preflight and security review. |
| AC-011B.163 | External resources are not retrieved automatically. | PASS | Archive preflight and security review. |
| AC-011B.164 | ZIP resource limits are enforced. | PASS | Archive preflight and security review. |
| AC-011B.165 | XML security controls are verified. | PASS | Archive preflight and security review. |
| AC-011B.166 | Oversized worksheet ranges are bounded. | PASS | Archive preflight and security review. |
| AC-011B.167 | Filesystem traversal is prevented. | PASS | Archive preflight and security review. |
| AC-011B.168 | Unauthorized document retrieval is prevented. | PARTIAL | Archive preflight and security review. |
| AC-011B.169 | Processing timeouts are handled. | PASS | Archive preflight and security review. |
| AC-011B.170 | Cancellation is supported or bounded termination is verified. | PASS | Archive preflight and security review. |
| AC-011B.171 | Temporary resources are cleaned up. | PASS | Archive preflight and security review. |
| AC-011B.172 | User-owned workbooks are preserved. | PASS | Archive preflight and security review. |
| AC-011B.173 | Sensitive workbook handling is documented. | PASS | Archive preflight and security review. |
| AC-011B.174 | Workbooks are not transmitted externally during ordinary processing. | PASS | Archive preflight and security review. |
| AC-011B.175 | Untrusted cell values are rendered safely. | PASS | Archive preflight and security review. |
| AC-011B.176 | Threat model documentation is updated. | PASS | Archive preflight and security review. |
| AC-011B.177 | Synthetic workbook fixtures are reproducible. | PASS | Verification and release evidence. |
| AC-011B.178 | Paired PDF and XLSX fixtures exist. | PARTIAL | Verification and release evidence. |
| AC-011B.179 | Actual workbook parser integration tests pass. | PASS | Verification and release evidence. |
| AC-011B.180 | Actual Playwright download tests pass. | PASS | Verification and release evidence. |
| AC-011B.181 | Actual generated pytest execution tests pass. | PASS | Verification and release evidence. |
| AC-011B.182 | PDF regression tests pass. | PASS | Verification and release evidence. |
| AC-011B.183 | Shared document contract tests pass. | PASS | Verification and release evidence. |
| AC-011B.184 | Security regression tests pass. | PASS | Verification and release evidence. |
| AC-011B.185 | Performance measurements are recorded. | PASS | Verification and release evidence. |
| AC-011B.186 | Repeated processing and cleanup are verified. | PASS | Verification and release evidence. |
| AC-011B.187 | TypeScript tests pass. | PASS | Verification and release evidence. |
| AC-011B.188 | Python tests pass. | PASS | Verification and release evidence. |
| AC-011B.189 | Type checking passes. | PASS | Verification and release evidence. |
| AC-011B.190 | Linting passes. | PASS | Verification and release evidence. |
| AC-011B.191 | Production extension build succeeds. | PASS | Verification and release evidence. |
| AC-011B.192 | Production side panel startup remains functional. | PASS | Verification and release evidence. |
| AC-011B.193 | DEF-001 regression tests pass. | PASS | Verification and release evidence. |
| AC-011B.194 | Existing accepted functionality remains operational. | PASS | Verification and release evidence. |
| AC-011B.195 | Companion packaging succeeds. | PASS | Hosted build produced the source distribution and clean-installed its wheel. |
| AC-011B.196 | Release candidate packaging remains operational. | PASS | Hosted candidate tested and retained the exact bundle. |
| AC-011B.197 | Applicable CI workflows include XLSX verification. | PASS | Verification and release evidence. |
| AC-011B.198 | Dependency and licensing inventories are updated. | PASS | Verification and release evidence. |
| AC-011B.199 | Persistent documentation reflects actual implementation. | PASS | Verification and release evidence. |
| AC-011B.200 | Known limitations are documented. | PASS | Verification and release evidence. |
| AC-011B.201 | POM-011C handoff is documented. | PASS | Verification and release evidence. |
| AC-011B.202 | Remaining POM-011 dependencies are documented. | PASS | Verification and release evidence. |
