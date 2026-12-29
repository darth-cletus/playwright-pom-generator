# Architecture decisions

| ID | Decision | Considered alternatives and rationale | Revisit when |
| --- | --- | --- | --- |
| D01 | Retain ProjectLibrary as authoring source and TestSuite as output projection | An all-new graph or two writable sources would duplicate validation and endanger backup fidelity. | Compatibility proves a required invariant cannot be expressed additively. |
| D02 | Test draft owns recording and remains out of the catalog until reviewed | Writing every captured step into the saved test would leak unfinished or unresolved changes. | Durable drafts across browser restart are explicitly approved. |
| D03 | React project shell, recording as a test mode | A separate capture workspace as sole entry reintroduces the workflow-to-test handoff. | User research shows review requires persistent side-by-side views. |
| D04 | Conservative resolver and explicit ambiguity | Semantic similarity or route equality alone can bind the wrong logical page. | Differential evidence supports a new rule with regression tests. |
| D05 | Existing storage, lease and revision-checked atomic proposal | Moving stores prematurely adds migration risk before size or latency warrants it. | Measured pressure at the supported catalog limit justifies schema/storage work. |
| D06 | Existing renderer and safe ZIP, optional conflict comparison | Replacing generation and adding filesystem writes expands the trust boundary. | Separate authorization and a reviewed exact-revision apply design exist. |

The D-series rows preserve the assessment rationale. The maintainer approved the following implementation direction in the POM-014B brief.

| ID | Approved decision |
| --- | --- |
| ADR-014-001 | Adopt project-centric, test-first authoring. |
| ADR-014-002 | Introduce test-owned recording drafts. |
| ADR-014-003 | Preserve existing page and element identities. |
| ADR-014-004 | Commit tests and their discoveries atomically. |
| ADR-014-005 | Support durable recovery of unfinished recordings. |
| ADR-014-006 | Allow schema versioning and migration where necessary. |
| ADR-014-007 | Preserve user-created project data. |
| ADR-014-008 | Allow replacement of internal interfaces where useful. |
| ADR-014-009 | Retire legacy UI after functional parity. |
| ADR-014-010 | Defer direct external filesystem writes. |
| ADR-014-011 | Retain existing code generation and lowering. |
| ADR-014-012 | Investigate the recording-limit failure before changing the recorder. |
| ADR-014-013 | Prioritize consolidation within milestone scope. |

[Decision 0016](../../decisions/0016-redesign-project-library.md) supersedes ADR-014-002, ADR-014-004, ADR-014-006, ADR-014-007 and ADR-014-011 for the redesign: recordings autosave into draft versions, old projects are not migrated or supported, and one new exporter replaces the existing generation. These rows still describe the schema 3 product until switch-over.

POM-014B keeps catalog v1 and extends the individual test shape on edit. Drafts have their own versioned envelope. Shared dataset variants use one test sequence. Legacy positional references are protected at commit preparation and revision mismatches require explicit rebase. POM-014C owns durable locking and the storage/checkpoint contract. Legacy UI retirement remains subject to functional parity.

## POM-014C decisions

- Keep the extension-origin catalog Web Lock and the existing Chrome local key. The protected write replaces the catalog revision and authoring metadata together.
- Keep catalog v1 import/export independent of local checkpoint and receipt metadata. The local item adds an optional, independently versioned authoring field and lazily writes it on the first mutation.
- Reuse storage invalidations and authoritative read queries. Side panel selection and busy status are derived or request-local. No service worker routing, database, or extra mutation bus is required.
- Retain a bounded receipt in the same record as the committed project. Finalize the checkpoint in that write and deduplicate directly against the receipt.

See [the commit protocol](atomic-commit-design.md) and [concurrency design](project-concurrency-design.md).

## POM-014D presentation decisions

- Use one three-workspace shell over the existing C application instance. Navigation changes presentation only and uses native controls.
- Place recorder ownership and permission feedback above workspace visibility. Keep existing review and transport until F.
- Keep local JSON and dataset buffers scoped by project. Present conflicts and preserve edits without silently rebasing.
- Keep the advanced project-candidate editor and portable suite controls until scenario parity. [Shell design](extension-shell-design.md)

## POM-014E decisions

- Reuse the canonical draft and commit paths for test metadata and ordered sequence editing. Keep the existing v1 catalog, suite and draft readers compatible.
- Bind explicit positional check decisions to entry IDs plus workflow offsets during review. Resolve to the existing executable check representation at commit.
- Rebase existing case edits only against a matching base test and referenced workflow digest. Retain conflicts without overwriting the newer version.
- Keep shared variant administration and advanced document checks on the verified compatibility paths. Do not mutate the recorder to address the historical limit symptom.

## ADR-014-014 Test-first recording with optional workflows

Approved in F. The test-owned draft captures and reviews actions directly. Workflows remain explicitly created shared artifacts. The existing recorder, canonical project transaction, sequence representation and generator serve both experiences. [Decision and compatibility](workflow-secondary-capability-design.md)

## ADR-014-015 Test authoring and execution history separation

Approved product direction. The extension owns authored automation definitions, dependencies and recovery state. External execution environments own test results, history, reporting and artifact retention. Historical reporting is retired from every workspace, and generated pytest retains its standard JUnit interface. [Authoring and execution boundary](authoring-execution-boundary.md)

## ADR-014-016 Clean-break canonical project schema

Accepted. Authoring uses project library, project export and serialized test draft schema v3 as of X.2B. The existing store key and authoring envelope remain in use. Dataset columns and variants each have project-scoped UUIDs and are owned by the dataset that contains them. Test input slots and typed parameters bind to those column UUIDs. Variants store environment references by column UUID. Variant names become portable pytest case IDs at lowering, and tests execute the complete dataset in authored order. X.2C continues the in-development v3 contract. Projects store a single sequence for each test. Workflow actions have stable IDs, and an expanded occurrence combines the invocation ID with its local action ID. Assertion and document source positions are derived when building the portable pytest suite. Unsupported authoring schemas produce a compatibility error while their stored records remain available to their original extension version. Historical migration and downgrade compatibility are outside the authoring roadmap.

## ADR-014-018 Bounded discovery during test capture review

Resolve authorized observations in the existing test draft review using explicit compatible page evidence and actually matched locator evidence. Batch review accepts deterministic proposals. Exceptions remain individually assignable. Shared locator repair remains an explicit Pages action, and the existing atomic commit owns new artifacts. [Discovery and reuse design](discovery-and-reuse-design.md)

## ADR-014-019 Canonical runtime artifact bindings

X.2C stores artifacts and their consumers in one test-owned v3 runtime record. A producer uses a stable download occurrence. A consumer references its artifacts by UUID and runs after an explicit occurrence, with authored list order resolving ties. Review validates scope and producer order before commit. Existing terminal renderer inputs are derived at suite lowering, and unsupported execution arrangements remain recoverable in drafts. [X.2C artifact and runtime contract](x2c-runtime-artifacts.md)

## ADR-014-017 Shared maintenance in Pages

Pages owns manual and scan-assisted maintenance of committed page objects. Both flows use the existing project transaction and stable references. Workspace scans reuse the G matching primitives and remain local until reviewed. Live counts and highlights are tied to an authorized scanned document. [Pages architecture](page-object-workspace-architecture.md)

## ADR-014-020 Dependency facts and test duplication

Read queries compose facts from canonical records or one explicitly selected draft. Tests own sequence entries, parameter identities, supplemental checks and runtime records. A test copy remaps those identities and preserves references to project-owned datasets, workflows and targets. Shared deletion and workflow edits use derived dependency facts and the existing project transaction. [X.2D dependency contract](x2d-dependency-contract.md)

## ADR-014-021 Ordered pytest plan and terminal projection

`resolveSuite` lowers schema v3 into ordered pytest v1. The plan describes logical operations, value inputs and artifact dependencies. The legacy pytest renderer receives its existing inputs through a terminal projection. Draft review and generation still reject unsupported execution. Invocation-specific state belongs to X.4B, and renderer parity gates projection retirement. [Ordered execution contract](x4a-execution-contract.md)

## ADR-014-022 Invocation-owned download resources

Generated pytest supplies logical plan identities to a Python invocation runtime. Each invocation owns its artifact state and temporary storage. Synchronous and asynchronous download adapters share publication, lookup and cleanup policy. Existing PDF, XLSX and comparison workers consume checked paths within the invocation lifetime. The ordered plan and authoring catalog remain independent of runtime state. [Invocation and worker handoff](x4b-invocation-contract.md)

## ADR-014-023 Shared artifact consumer execution

Ordered operations and terminal pytest use the same Python consumer module. It binds logical artifacts through the invocation, adapts the existing worker inputs, and reports failures without releasing files early. The ordered runtime fixtures qualify interleaving. Production generation retains its capability gate until renderer parity. [Operation and capability contract](x4c-consumer-contract.md)

## ADR-014-024 Invocation-owned typed values

The ordered runtime resolves stable parameter and workflow input references against the selected case and variant. Explicit producer declarations authorize publication within that invocation. The same module validates terminal inputs while preserving the text passed to existing Playwright calls. Document slot completeness is checked before dispatch to the workers. [Typed value and binding contract](x4d-value-contract.md)

## ADR-014-025 Canonical project Page Objects

Each project export maps every required saved page UUID to one module and one Page Object class. Allocate collision-safe names against the full catalog and emit only selected dependencies. Bind actions, assertions and downloads to the generated members through the same mapping. Instances belong to the live browser page. Every future renderer must preserve the manifest, AST and extracted pytest checks in the [shared generation contract](x4d1-shared-page-generation.md#canonical-generation-contract).
