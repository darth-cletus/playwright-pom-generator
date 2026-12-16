# Test editor draft lifecycle

Stage record covering the early editor lifecycle. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

Opening a saved test for inspection is read-only. New test or Edit selected test creates an application checkpoint with a stable draft ID. Existing checkpoints can be resumed in Tests or from Project recovery. The app checks for an existing checkpoint before creating another editor draft for the same stored test.

Applying an entry updates the local form buffer. Save checkpoint checks the draft version and catalog revision, validates the proposed sequence and bindings, and writes the sequence, metadata and bindings together. If validation fails, the buffer stays open and the last saved checkpoint is preserved. Input actions reference parameter names and variants reference environment variables.

The unsaved window is the time between local edits and acknowledged checkpoint storage. Workspace navigation preserves mounted form state. Local buffers are scoped to the test draft and persist within the panel session, while restart recovery restores the last acknowledged checkpoint. Project selection cannot silently route a pending command to a different project. An unapplied entry form blocks explicit project changes until the user applies or cancels the entry.

A stale editor checkpoint can be explicitly rebased when the saved test and its referenced workflows still match the base digest. Changes to either produce a recoverable conflict and preserve the checkpoint. If a different checkpoint version arrives, the local buffer stays visible and saving is blocked until the user explicitly reloads. Existing referenced pages and datasets are validated again against the current catalog.

Commit checks the base revision and draft version, runs the readiness checks and writes the committed test under the existing lock. Receipts reconcile interrupted responses. Discard is explicit and confirmed. See [the C commit contract](atomic-commit-design.md).
