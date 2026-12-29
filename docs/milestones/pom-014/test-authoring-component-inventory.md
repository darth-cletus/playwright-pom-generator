# Test authoring component inventory

| Component | Responsibility |
| --- | --- |
| `IntegratedTestEditor` in `src/sidepanel/test-editor.tsx` | Checkpoint selection, metadata, sequence commands, bindings, dependency links and review status. |
| `TestStepForm` in `src/sidepanel/test-step-form.tsx` | Temporary action, reusable workflow or assertion form. Apply uses the entry ID, while cancel preserves the sequence. |
| `Projects` and `ProjectEditor` | Project-scoped selection and local buffers, navigation, existing artifact controls, compatibility actions and output. |
| `DraftRecovery` | Cross-workspace checkpoint discovery and explicit resume, including read-only inspection and existing discard paths. |
| `projectApplication` and `TestAuthoringDraft` | Canonical locks, IDs, checkpoint version, base revision, validation and atomic commit. |
| Workflow recorder and portable pytest editor | Existing capture and standalone imports, report integration and advanced document assertions. |

There is one integrated case editor. Compatibility test controls are visible outside its active draft. The native entry form does not persist a separate editor model.
