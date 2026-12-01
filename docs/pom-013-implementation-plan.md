# POM-013 implementation sequence

1. Audit the active POM-011C checkout and establish the prerequisites. Portable page JSON uses `readPageModel` and `serializePage`. Recording uses the `useWorkflow` draft, pytest uses `PytestControls`, generation profiles are persisted by `useGeneration`, and offline reporting uses its own IndexedDB history. These capabilities are accessible independently. Saved page identities, a project catalog, reusable references and automatic project generation were absent.
2. Reuse the existing readers and renderers. Introduce one versioned local project library for project-backed artifacts. Leave the earlier independent drafts available as entry points so upgrades preserve their meaning.
3. Save portable page snapshots and assign stable project-scoped IDs. Require an explicit choice to add a scanned element or replace a saved locator.
4. Resolve workflow references against the owning project. Keep recording capture value-blind and allow reviewed manual corrections to target assignments.
5. Adapt project tests, assertions and datasets into the existing pytest suite pipeline. Retain its document workers, framework bindings and archive paths.
6. Reuse stable references to surface affected tests and select a generation scope. Add project identifiers to the existing generated manifest. Export ZIPs without writing into a user source tree.
7. Run the two-page user journey, regressions and packaging. Record the evidence and remaining release gates in the [verification report](pom-013-verification.md).

The [requirements](pom-013-requirements.md) describe the acceptance gates. The [architecture decision](decisions/0014-project-automation-authoring.md) owns the data and persistence contract.
