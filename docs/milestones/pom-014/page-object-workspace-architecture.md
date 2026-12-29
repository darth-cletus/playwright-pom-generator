# Page object workspace architecture

Stage record covering Pages workspace design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

The project shell owns the active project, current workspace, saved test selection and page/element selection. `PageWorkspace` owns the maintenance forms and local scan proposal. `ElementMaintenance` owns a structured locator edit and current live-match feedback. Tests and Pages exchange stable IDs, and test draft buffers remain in the existing editor lifecycle.

The workspace uses the canonical catalog snapshot and `save-page`, `repair-locator`, `remove-element`, and `delete-page`. The maintenance variant of `save-page` checks new URL, generated class, readable name and primary-locator conflicts before writing. Valid legacy fields remain readable. Existing references are protected by the application's validated project replacement. Invalidation and revision checks use the existing project adapter, lock and storage key.

Workspace scan review shares the G page association and candidate lookup. A validated saved primary locator can match a scanned alternative. The scan review lists reuse, additions and conflicts. Its selected proposal is tied to the project snapshot, and only approval issues a single catalog command.

The browser check reuses the installed content matcher and its document key. It evaluates the requested candidate in the authorized scan context and can highlight up to 30 matches. The editor displays current match counts independently of structural validity or historical candidate quality. No committed element changes during live evaluation.

POM-014F.1 still governs reporting. Generated tests can emit external JUnit and the extension has no results importer.
