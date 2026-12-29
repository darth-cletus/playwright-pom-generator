# Presentation component inventory

| Surface | Before D | Implemented owner |
| --- | --- | --- |
| Projects catalog and flat editor | One disclosure under App with project, page, recording and test controls | `Projects` builds the shell and owns workspace selection. `ProjectEditor` places retained controls in the matching workspace. |
| Application snapshot and feedback | Catalog-only loader in Projects | `useProjectWorkspace` subscribes and loads the C workspace snapshot, tracks request identity, and projects structured feedback. |
| Recording lifecycle | `useWorkflow` in App and project controls in ProjectEditor | `useWorkflow` stays in App. `RecordingContext` provides persistent project-owned controls and opens `WorkflowControls` for review. |
| Browser inspection and previews | Sibling controls in App | Mounted in Pages, with no change in document authority, locator engine, generation or companion APIs. |
| Recovery | Application queries without presentation | `DraftRecovery` displays scope, checkpoint version and diagnostics with explicit validation and discard. |
| Advanced and compatibility tools | Disclosures mixed beside the catalog | Tests retains portable pytest and workflow review. Pages retains source review, generation and companion controls. Project hosts report history, backup and advanced project JSON, with links to the other tools. |

The application service remains the sole authoring authority. The legacy editor and suite draft remain until their workflows have verified parity in E through L.
