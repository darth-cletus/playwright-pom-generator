# Workspace integration contract

- `src/sidepanel/project-workspace.ts` provides the readonly application snapshot, projected feedback, request-local pending command, `execute`, `refresh` and subscription lifecycle.
- `src/sidepanel/projects.tsx` hosts Tests, Pages and Project. Project selection comes from the catalog. View selection is local and can be changed without writing the project. Each selected artifact is resolved against the current project snapshot.
- `src/sidepanel/recording-context.tsx` renders existing recorder phase and ownership and delegates controls to `useWorkflow`. It is mounted independently of workspace visibility.
- `src/sidepanel/draft-recovery.tsx` integrates the C checkpoint inventory, read-only inspection and validation, confirmed discard, and explicit removal of unreadable checkpoints with a valid ID. Dedicated editing/rebase belongs to the subsequent authoring and recovery milestones.

For E, extend the Tests workspace after selecting a case ID. Use the existing test and draft commands and version checks. Keep project ownership and base revision with editor state. For F, pass the test ID, draft ID and capture session identity to an extension of the recording context. Include checkpoint progress, review and unresolved targets using actual application results. Keep the transport owner above all workspace mounts.

Compatibility controls remain in the three workspaces until test-first capture, portable suite/document authoring, variants, and safe output have parity. Replace project-candidate and legacy editor flows as those scenarios become verified.

## POM-014E editor

The Tests section now hosts `IntegratedTestEditor`. It receives project/test scope and canonical checkpoint inventory. A dependency link selects a saved page and navigates to Pages. The project shell owns buffers keyed by draft and keeps the persistent recorder independent. See [the editor contract](test-editor-integration-contract.md) for F.

## Test-owned recording context

Project selection and workspace navigation remain available during capture. The persistent strip identifies the owning project and test and reports checkpoint progress. **Return to recording test** selects that project's existing draft and opens Tests. Recording scope remains pinned to the original capture owner. [Session contract](capture-session-contract.md)
