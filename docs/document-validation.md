# Document validation guide

Download and document checks are hidden since the redesign switch-over, until the project format describes them ([project contracts](project-contracts.md#export)). The controls below belonged to the removed standalone pytest suite. The profiles and Python runtimes they describe are kept, and the runtimes can still check an explicitly selected local file. Keep actual expected values in the external runner.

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

Use selectable text. Image-only content requires OCR outside the helper. Keep private values out of profile names, patterns and literal rules. [PDF limits and design](decisions/0011-structured-pdf-validation.md)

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

Review sheet names and labels before sharing. Hidden cells in configured ranges are included. Merged cells outside their anchor are blank. [Workbook boundaries](decisions/0012-structured-xlsx-validation.md)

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
