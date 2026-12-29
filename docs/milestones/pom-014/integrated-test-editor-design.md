# Integrated test editor

Stage record covering editor design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

Tests opens the saved-case library and integrated editor in the same workspace. Select a saved case to inspect its committed sequence. **Edit selected test** opens an explicit checkpoint. **New test** creates a proposed case and test ID independently of the workflow library. The generated name, supported pytest markers, dataset, actions, workflow references and checks are edited together.

Use the entry form to choose a saved target or enter a same-origin navigation path. Input actions accept a parameter identifier. The editor lists the existing environment references for the selected dataset. A new test can derive a default environment-backed dataset or use a compatible shared one. Existing datasets retain their variants and references. Use the existing compatibility controls for shared variant definition and advanced document assertion editing.

The sequence shows stable entry identities through selection and editing. Workflow entries reference the reusable definition, with action count and transitive page dependencies. Tests and Pages share the project scope. Selecting a dependency opens the saved page; returning to Tests preserves the mounted editor. Metadata and sequence changes enter the same reviewed candidate.

**Save checkpoint** validates the pending edits before persisting the draft. A failed validation leaves the previous checkpoint and the editor's pending changes available. **Commit test draft** checks readiness and commits the saved draft in one transaction. Draft discard requires confirmation. Exports use committed project definitions. See [lifecycle](test-editor-draft-lifecycle.md) and [binding review](sequence-editing-and-rebinding.md).
