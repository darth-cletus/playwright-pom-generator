# Test-owned draft design

Stage record covering the original draft design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

`TestAuthoringDraft` in `src/core/test-draft.ts` owns one catalog project, test ID, base catalog revision and sequence operation. It holds ordered entries, staged discoveries and target review evidence. Creating a new test reserves a UUID inside the draft. Preparation checks for a collision against the current project. A new test has a title and dataset ID. It may use an existing compatible dataset or derive a new default dataset of environment references. An existing test keeps its dataset by default and may explicitly select a compatible replacement.

The sequence belongs to the test and runs for each of its dataset variants. Variants own values, including document expectation overrides. They have no independent step list. Preparation validates all variants with the same suite reader. Selecting a different dataset updates the test's reference and preserves both datasets and other tests.

| State | Allowed next states |
| --- | --- |
| Created | Editing, discarded |
| Editing | Review, discarded |
| Review | Editing, ready after successful validation, discarded |
| Ready | Editing, committed after durable acknowledgement, discarded |
| Committed or discarded | Terminal |

`editTestDraft` accepts edits only while editing and returns a detached snapshot. Rebase is an explicit return to editing against the current catalog revision. Review and preparation leave the input draft available on any failure. `acknowledgeTestCommit` checks the draft, project, test and revision against the prepared commit. The application supplies durable success before acknowledgement.

A draft can stage a new page with a reviewed route, add a structural element to a saved or staged page, or propose a locator repair for an existing element. Page and element UUIDs are provided by the caller. Repairs preserve the existing element identity, label semantics and action. Duplicate changes to a page/element pair, missing parent pages and identity collisions fail as a unit. A prepared candidate contains the test and all discoveries together.

Review evidence distinguishes confirmed or explicitly assigned targets, proposals awaiting confirmation, ambiguous candidates and unresolved interactions. Available evidence includes project target IDs, structural observation and a sanitized source route. Confirmed and assigned records must agree with the selected sequence target. A manually authored entry can supply a direct project reference. The recorder adapter will supply review evidence for captured interactions. This domain layer checks structural shape and project resolution. Live uniqueness and matching provenance belong to capture and discovery integration.

See [sequence operations](test-sequence-contract.md), [validation](draft-validation-contract.md) and [recovery](draft-persistence-and-recovery.md).

## POM-014E additions

The v1 draft has optional test metadata, positional check decisions and editor-base digest. A new editor test keeps its reserved ID before a case exists. Existing tests checkpoint an explicitly edited range and retain shared workflow definitions. [Editor contract](test-editor-integration-contract.md)

## Capture checkpoint extension

The schema-v1 checkpoint can carry optional `capture` and `lastCapture` fields. The first stores bounded raw evidence, insertion and choices. The second prevents duplicate application of the last reviewed capture. Existing checkpoints decode without either field. Only an explicit test commit writes the resulting sequence and discoveries into the catalog. [Capture checkpoint](capture-checkpoint-and-recovery.md)
