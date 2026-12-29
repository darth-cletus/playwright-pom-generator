# Extension shell design

`App` still owns browser tab authority, the scan model, locator inspection, live discovery and the existing recorder. It passes mounted tool slots to `Projects`. `Projects` renders the persistent header, navigation, recording strip, onboarding, shared feedback and three workspace areas. A browser permission request can be acted on from any workspace.

Tests is the initial view. Selecting a project through the header opens Tests. Workspace navigation changes local presentation state only. Each tool remains mounted and inactive workspaces use the native hidden state. This keeps active recorder and inspection dependencies alive and removes hidden controls from the keyboard path. Project-specific selections use saved IDs and have no committed side effects. An external project change refreshes the catalog through the shared C subscription.

The header shows save state and revision, and provides recovery discovery. The strip displays the recorded project separately when it differs from the active project. Recording review opens the existing disclosure in Tests and moves focus to the summary. The scoped review refuses to save against a different project.

`useProjectWorkspace` loads one coherent catalog and draft inventory and rejects updates from obsolete request tickets. Same-revision invalidations retain the displayed catalog instance while updating draft inventory. Existing project candidates still go through the C command boundary.
