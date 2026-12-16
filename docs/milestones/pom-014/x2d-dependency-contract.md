# X.2D dependency and lifecycle contract

Project reads enforce containment and category-specific UUID uniqueness. Page element UUIDs belong to a page, workflow action UUIDs belong to a workflow, and sequence, parameter and supplemental check UUIDs belong to a test. Columns, variants, runtime artifacts and consumers are unique by category within the project and resolve through their owning dataset or test. An owning project is always part of the query context.

## Dependency inventory

| Source and owner | Target and owner | Canonical reference and forward query | Reverse usage and validation |
| --- | --- | --- | --- |
| Library catalog | Active project in the same library | Project UUID in the catalog | Library reader checks ownership. Catalog operations set or clear the selection. |
| Workflow action in a project workflow | Element contained by its page | Page and element UUIDs in `workflowTargetsFor` | `pageUsage` reports workflow-local action IDs. The project reader and workflow resolver enforce the pair. |
| Direct action or assertion in a test | Element contained by its page | Page and element UUIDs in `sequenceReferences` | `pageUsage` preserves distinct entries and returns each owning test once. Draft review checks the target, including staged discoveries. |
| Invocation in a test | Shared workflow in its project | Workflow UUID plus invocation UUID in `sequenceReferences` | `workflowUsage` reports each invocation. `expandTestSequence` resolves immutable occurrences from invocation and local action UUIDs. |
| Test action, assertion, or input | Test parameter, or named workflow input in the test | Parameter UUID for typed bindings. Input slot and occurrence in `testReferences`. | Test queries retain both sides of input bindings. Review and suite lowering enforce valid parameter and slot ownership. Implicit names are derived and positional edits are guarded. |
| Test or parameter | Project dataset and its columns | Test dataset UUID and named input or parameter-to-column UUID bindings in `datasetReferences` | `datasetUsage` checks all consumers, including tests sharing one dataset. Required values must exist in every executable variant. |
| Dataset variant | Columns in that variant's dataset | Value map keyed by column UUID | `datasetUsage` yields the variant UUID and column field. Readers enforce owner and environment-reference shape. Tests execute all dataset variants. |
| Supplemental check in a test | One expanded action in that test | Stable occurrence in `testReferences` | Binding impact reports the check UUID and occurrence. Reviewed reassignment or removal repairs invalidated bindings. |
| Artifact in a test | One download occurrence in its test | Artifact UUID and producer occurrence in `artifactReferences` | Shared producer resolver and dependency impact enforce existence, action kind and one artifact per producer. |
| Runtime consumer in a test | Artifacts and a boundary in its test | Consumer UUID, artifact UUIDs and `after` occurrence in `artifactReferences` | `artifactUsage` identifies consumers. Review checks placement after all producers. Comparison fields resolve against the named profile extractions. |
| Suite | Tests within the same project | Test UUIDs in authored suite order | `testReferences` reports suite IDs. Catalog validation and deletion guards enforce intact membership. |

The domain queries provide facts over canonical records. `projectApplication.dependencies` can select a single checkpoint and project its sequence, runtime, dataset and parameters. Missing targets remain visible by ID. Committed facts remain unchanged until a successful application transaction. The occurrence resolver and `resolveSuite` supply numeric execution positions and renderer inputs only at lowering.

## Lifecycle matrix

| Entity | Create, edit, and reorder | Copy, delete, and recovery |
| --- | --- | --- |
| Project | Create or import under a new UUID. Configuration and project definition edits preserve the project UUID. | Project duplication gets a fresh project UUID and an independent catalog record with the same scoped internal IDs. Project deletion removes its owned definitions. Backups and catalog reads use v3. |
| Pages and elements | Reviewed discovery allocates IDs. Rename and compatible locator repair preserve IDs. | Deletion is blocked by workflow or test references. Elements have no independent duplicate command. |
| Workflows and actions | New workflows and actions receive IDs. Surviving actions and invocations keep their occurrence identities after reorder. | Workflows are shared on test duplication. Deletion requires removal of references. Workflow saves identify affected bindings across all invocations. |
| Tests, entries, parameters, supplemental checks | Creation allocates IDs. Editing or reordering a surviving logical entity preserves its identity. Explicit replacement uses a new entry ID. | Test duplication refreshes test-owned IDs and remaps typed bindings, check sources and runtime occurrence references. Suites must release a test before deletion. |
| Datasets, columns, variants | Projects own datasets, so copied tests share the dataset. Renaming and reordering preserve UUIDs and column maps. | A variant copy receives a fresh UUID and independent maps. Column or dataset removal requires resolving applicable references. Tests have no independent variant selection. |
| Artifacts and consumers | Configuration, name and placement edits preserve UUIDs. Consumer list order resolves ties. | A copied artifact has a fresh UUID and explicitly selected producer. A test copy remaps the complete artifact record. Consumers protect referenced artifact removal. |
| Drafts | Checkpoint writes are independent of executable review. Explicit rebase compares test content and referenced workflow steps. | Drafts can recover incomplete or unsupported shapes. Commit validates the complete candidate and records a receipt in the existing transaction. |

There are no standalone duplication commands for sequence entries, parameters, workflows, or dataset columns. Dataset deletion through project replacement uses the existing project reader. Tests have no authored per-variant selection, and comparison extraction and field names are profile-local symbols.
