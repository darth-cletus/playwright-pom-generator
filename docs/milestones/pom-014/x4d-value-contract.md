# X.4D typed value and binding contract

## Source inventory and phases

| Source | Authoring and lowering | Runtime |
| --- | --- | --- |
| Literal | Ordered v1 carries the declared scalar or null. Authoring currently emits count literals. | Preserve false, zero, empty or whitespace-only strings, and explicit untyped null. Reject an incompatible requested type. |
| Parameter | The test parameter UUID selects its declaration, typed slot and dataset column UUID. | The selected variant supplies the column reference. No lookup uses the parameter's display name. |
| Workflow input | An expanded action carries its existing named or implicit input binding. The plan contains the resolved slot and occurrence. | Resolve against the invocation's selected case and variant. Repeated occurrences use their own operation references, even when authored to share a slot. |
| Environment | Authoring and portable records carry variable names. | Validate the name and read that variable only. Missing and empty are distinct. No values are persisted or exported. |
| Runtime output | The plan declares the producer operation, occurrence, output name and type. | Publish once from the declared occurrence, validate the type, then permit repeated lookup until invocation exit. |
| Document extraction | Existing profiles specify worker-local fields, records and comparisons. | Extraction remains inside the existing worker contract. It produces no automatically published runtime output. |

`Invocation.from_plan` configures `RuntimeValues` using case identity, variant identity, slots and output declarations. It copies binding metadata without changing the input. Environment references resolve when the consuming operation requests them. Legacy generated inputs still resolve once per test before the workflow starts. There is no authoring-level optional-value or default expansion. The existing default type for an undeclared legacy input is string. A base URL remains pytest fixture configuration.

## Types and browser operands

Strings are exact. Boolean literals require a Boolean. Integers reject Boolean and floating-point values. Decimal accepts exact integral inputs and finite numeric values and uses Python `Decimal`. Environment conversion accepts the existing lexical formats for signed integers, plain decimals and lowercase `true` or `false`. Whitespace, exponent notation, numeric-looking literal strings and Boolean-looking literal strings are never implicitly converted. Explicit null is available as an untyped literal and cannot satisfy a required Boolean, number or browser operand. Collections are outside this scalar contract.

The ordered browser operand adapter checks fill, select and upload values and the existing title, URL, text, contains-text, value, attribute and count expectations. Scalar values become text only at that boundary. Count requires a nonnegative integer. State checks and navigation keep their existing distinct semantics. Browser callers continue to use Playwright expectations, including their waiting behavior. Current generated pytest validates environment-backed inputs through the shared module and passes their original spelling to the legacy renderer for parity.

## Document binding completeness

The existing bounded profile selectors enumerate PDF and XLSX field values and table keys. PDF `keyVariable` and XLSX `keyVariables` count even when the operator is presence. Ordinary `variable` expectations and their format-specific variant overrides are applied only to named slots. Checksum uses its separately declared environment reference. The ordered TypeScript validation checks exact reference coverage against the artifact profile. The Python worker handoff independently checks that it receives that same complete slot set and resolves only those names. Neither side recursively substitutes structural strings or accepts extra slot declarations.

The real ordered fixture exercises both key shapes and overrides alongside a typed browser fill and assertion in both modes. The same JSON fixture passes the TypeScript reader. Omitting the XLSX table key fails at both boundaries. Workers keep their existing normalization, tolerance and comparison behavior. Their PDF and XLSX date, currency, decimal and other extraction types remain worker-local. Comparisons use named extraction and operator configuration, without new environment operands.

## Publication and failure

Runtime outputs are scoped to the invocation and addressed by operation ID plus output name. The producer occurrence must match. A failed or ill-typed publication leaves the output failed, and earlier missing output is distinct from failure and from an available false or zero. Duplicate publication is rejected. Closing the invocation clears output state. Runtime failures identify the operation or binding with safe diagnostic metadata. Runtime values and secret text are excluded from messages and authoring data.

X.4E can use the ordered resolver, browser operand adapter and consumer boundary directly. It must retain the capability gate for shapes it does not execute and preserve sync/async and external pytest behavior. No new authored runtime producer, document-to-output mapping or generalized evaluator is introduced. X.4F owns retirement of the terminal projection after production parity.

## Slot coverage and X.4E migration

The following inventory applies to schema v3 and ordered pytest v1. Project validation and `project.ts` resolve authored identities. `readOrderedSuite` checks the portable references and prior producers. Python resolves live values. A dataset variant is the executable row in this model. There is no separate row selector, arbitrary collection expression, capture expression or authored output mapping.

| Slot and source | Resolution, conversion and failure | Evidence and remaining renderer work |
| --- | --- | --- |
| Test parameter UUID or expanded workflow input slot | `RuntimeValues.configure` snapshots the column UUID and variant environment reference. Duplicate identities fail. `resolve` checks the declared scalar type and reports missing slots, missing columns and missing environment entries separately. | Project identity tests, `cross-document.test.ts`, `test_runtime_values.py`. Replace the projected variant-name join and eager `legacy_inputs` in `pytest.ts` with direct case and variant UUIDs. Retest renamed and reordered exports. |
| Fill, select, upload | `operation_operand` converts a resolved scalar to browser text at dispatch. Null and collections fail. Upload paths stay opaque. Navigation and key names remain static. | Ordered fixture and generated pytest tests. Replace positional workflow arguments in both modes while preserving the existing spelling of legacy environment text. |
| Title, URL, text, containsText, value, attribute expectation | Parameter, environment or reviewed ordered reference through the same adapter. Playwright reads the actual value and waits. Attribute name, locator and state checks are static. Count takes a nonnegative integer. Absence uses zero. | Replace `testModule` check callbacks, inline count and `_workflow_env` reads when dispatching ordered checks. Retain waiting, page selection and privacy tests. |
| Declared output | An action publishes a successful result under its operation ID and output name with matching occurrence. Forward references fail in the reader. Wrong producer, unavailable, failed and duplicate publication are distinct. | Shared JSON, sync and async page readback and repeated fill tests. Keep publication explicit. Do not infer outputs from a locator or extraction name. |
| Download, validation and comparison operands | Artifact UUID and source occurrence select an invocation-owned file. Comparison sides and field pairs are static. Missing acquisition fails before dispatch. SHA-256 is a required environment string when declared, validated as 64 hexadecimal digits. | Invocation and consumer fault suites. Replace terminal alias projection with ordered acquire and execute calls. Retest cancellation and cleanup. |
| PDF and XLSX `checks[i].variable`, PDF `checks[i].target.keyVariable`, XLSX `checks[i].target.keyVariables[j]` | Lowering enumerates each distinct name, including presence keys. Ordered execution verifies the variant UUID and copied override map. `document_values` requires exact slots and resolves only the listed names to original strings. Missing or malformed bindings identify the first affected path. | Nested slot, override, missing-key and worker tests. Retire terminal `_document_vars` and slot projection only after parity. |
| Worker configuration | Worksheet, cell, range, selectors, table columns, extraction types, required text, operators, tolerances, comparison keys and limits remain structured static data. Workers parse date, numeric and other expected strings according to the reviewed profile. The consumer checks the result status. | PDF, XLSX and cross-document suites. Keep parser isolation and the portable input shape. No recursive string substitution. |
| Base URL | Standalone fixture configuration validates the required HTTP(S) URL independently of the test invocation. No credentials, query or fragment. | Generated pytest integration. Preserve fixture validation in both modes. |

Nested failures expose only a structural path, code and binding metadata. Browser failures carry the operation, occurrence or assertion boundary, invocation, test, variant and phase. The actual type is recorded when conversion supplied it. Raw operands are excluded. The caller must pass a validated plan. Direct Python callers cannot use a variant with the same UUID and changed overrides to replace the configured bindings.
