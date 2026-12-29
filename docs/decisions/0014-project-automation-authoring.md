# Local automation projects

> Superseded for the redesign by [decision 0016](0016-redesign-project-library.md): the new library uses its own storage key, never reads pom.projects.v1 and supports no old projects. This record still describes the schema 3 catalog until switch-over.

The extension keeps a versioned project catalog in `chrome.storage.local` under `pom.projects.v1`. A revision check under a browser lock protects writes from overlapping panels. Validation completes before one catalog write. Legacy workflow drafts, standalone suites, profiles and IndexedDB run history keep their existing storage contracts.

Project and artifact UUIDs are scoped to the catalog and owning project. The project export uses a version 1 envelope. Imports and duplicates receive new project identifiers and retain their internal reference graphs. A saved page holds an existing portable page model. Saving gives elements durable IDs and omits transient browser evidence. URL hints use origin and pathname. Explicit scan-to-library replacement preserves the chosen element ID.

A saved workflow references page and element IDs. The value-blind recorder keeps its v1 structural selector contract. At generation time, resolved workflows use the same workflow model and action renderer with validated portable locators. Project tests reference workflows and environment-backed datasets. Supported terminal document assertions use existing pytest definitions and the same validation workers. Existing-framework project generation bundles the workflow module and accepts a named sync Playwright Page fixture.

The project is the authoring source of truth. Generation resolves references into portable pytest files. Selection and affected-test export use the same generator. The manifest maps stable project and test identity to generated outputs. ZIP export does not patch or overwrite an existing source tree. JUnit import remains in the existing reporting interface. A future authorized runner can correlate the generated manifest and completed reports.
