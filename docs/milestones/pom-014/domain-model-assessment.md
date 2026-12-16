# Domain model assessment

Stage record covering the initial domain review. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

**Current persisted graph** in src/core/project.ts uses ProjectLibrary v1, Project, SavedPage with PageModel, SavedWorkflow with ProjectStep references, SavedDataset containing TestVariant, SavedTest, and SavedSuite. Tests reference workflow and dataset IDs, can include additional workflow IDs and actions, and hold assertions plus existing pytest definition fields. Project steps and assertions identify shared targets by page and element IDs. At generation time resolveSuite creates a value snapshot of TestSuite and Workflow. Recorder output is a portable capture draft, not the persisted project graph.

**POM-014B canonical graph** retains those artifact IDs and adds a versioned test draft in `src/core/test-draft.ts`. A reviewed draft prepares one project candidate with a stable ordered `SavedTest.sequence` and associated discoveries. Entries reuse `ProjectStep`, `SavedAssertion` and workflow IDs. `testSequence` projects legacy entries deterministically. Named environment references and typed document profiles retain their existing validation. Generated filenames derive from bounded names, while UUIDs identify persisted relationships.

| Representation | Owner and purpose | Persistence and validation |
| --- | --- | --- |
| ProjectLibrary / Project / revision | Catalog envelope, project artifact scope and concurrency token | Chrome local and project JSON via `readLibrary` / `readProject`. |
| SavedPage and element / locator | Project IDs link logical elements to selectable locator definitions | Saved model via `readPageModel`. `resolveWorkflow` verifies a unique selected target. |
| SavedWorkflow, ProjectStep and SavedSuite | Shared workflow references, project actions and suite membership | Project v1. Readers resolve every reference inside its project. |
| SavedTest, sequence, dataset and variant | Test owns step order. Dataset owns environment bindings. | Stable step IDs on converted tests. Existing case, assertion and variant validity via the suite reader. |
| Recorder session, RecordedStep, Workflow | Live transport and reviewed portable recording | `useWorkflow` owns capture. `readRecordedStep` validates recorder language. `readWorkflow` handles portable workflow snapshots. |
| TestAuthoringDraft, observation and review state | One test owner, tentative step changes and discoverable targets | Independent draft v1 envelope. Review prepares a validated candidate against its owning revision. |
| TestCase and TestSuite | Resolved executable snapshot, including document checks and variants | Portable suite v1 via `readTestSuite` and `resolveSuite`. |
| Python source, ZIP and manifest | Generated output with file ownership | Derived through `generateProject` and `generatePytest`. |

| Artifact | Lifecycle | Integrity rule |
| --- | --- | --- |
| Project and pages | Create/import, edit, save, backup, reopen, delete | Imports are independent copies. Reject duplicate or foreign references. |
| Elements | Discover, propose, approve, repair, retire | Preserve ID on repair. Refuse referenced deletion or require explicit remap. |
| Workflow/test/suite | Draft, review, commit, duplicate, generate | Resolve references in owning project and validate entire staged closure. |
| Dataset/assertion | Attach, edit, validate | Validate parameter shape and secret reference contract. Review cascade impact. |
| Recording | Start, capture, pause, interrupt, review, discard/commit | Ownership does not follow UI selection. Recovery cannot grant target authority. |
| Output | Resolve, preview, export, compare | Bind to immutable revision and stable scope. Generated files do not own authoring identities. |

See [draft ownership](test-owned-draft-design.md), [sequence semantics](test-sequence-contract.md) and [compatibility](draft-persistence-and-recovery.md) for the implemented boundaries.

## Current authoring schema

The schema v2 project owns one sequence per saved test. Workflow actions carry IDs within the workflow, and every invocation carries its own sequence entry ID. The combination identifies one expanded action. Saved checks and document producers refer to those occurrences. Shared targets retain their page and element IDs. The portable pytest suite derives action positions from the committed sequence.

A test may define typed parameters with an ID, display name, type and dataset column key. The parameter ID survives display-name changes. Variant rows store environment references by column key. The generated runner resolves and validates those values at execution. The draft carries parameter, variant and document changes until the existing review and atomic commit transaction succeeds. [I capability and verification status](pom-014i-completion-report.md)
