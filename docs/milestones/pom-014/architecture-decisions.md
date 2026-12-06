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

## ADR-014-016 Bounded discovery during test capture review

Resolve authorized observations in the existing test draft review using explicit compatible page evidence and actually matched locator evidence. Batch review accepts deterministic proposals. Exceptions remain individually assignable. Shared locator repair remains an explicit Pages action, and the existing atomic commit owns new artifacts. [Discovery and reuse design](discovery-and-reuse-design.md)
