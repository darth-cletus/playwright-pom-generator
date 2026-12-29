# Test editor integration contract

- `IntegratedTestEditor` receives the owning project, committed selection and revision, authoritative checkpoint inventory, and project-scoped local buffer callbacks.
- `ProjectApplication.createDraft` accepts the existing target and operation with an optional editor flag, while `updateDraft` accepts `save-editor` for a compound editing checkpoint. Existing recorder-facing draft commands retain their contracts.
- `TestAuthoringDraft` retains schema version 1 and adds optional metadata, explicit check rebindings and an editor-base digest. Legacy checkpoints do not require these fields.
- `testBindingImpact` provides structured impact before commit. `expandTestSequence` returns shared action projections with stable sequence ID and offset.
- `commitDraft` still returns the canonical receipt, and `generateProject` still consumes committed project data.

## POM-014F capture integration

`IntegratedTestEditor` starts capture from a saved checkpoint and a stable insertion. During a pending capture it displays the focused review and blocks same-draft sequence changes. After applying, the existing sequence form sees a pure projection of any staged discoveries. The owning draft remains the only editor and commit input. [Test-owned recording](test-owned-recording-design.md)
