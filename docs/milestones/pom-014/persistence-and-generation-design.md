# Persistence and generation recommendations

Stage record covering the proposed persistence model. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

## Persistence

Keep the catalog in Chrome local storage and reports in their existing IndexedDB. Take a typed immutable snapshot at the start of a save. Compare the predecessor revision under the existing Web Lock, validate references and limits, then commit once. Failed storage calls must leave the last committed state readable and keep the draft recoverable in its documented lifetime.

Export the existing project envelope with durable references. Import as an isolated copy. Test current and historical envelopes, bad schema, foreign IDs, size boundaries, conflicting writers, quota failure and unzip/import cases. An additive schema should preserve legacy keys. For a required migration, retain the old envelope until validation and write succeed. Whole-catalog performance should be measured before a storage replacement is considered.

Panel recovery uses the existing session checkpoint. Separate durable drafts across browser restart or worker-owned capture require a design and explicit user decision. Keep saving, autosaving review state and runtime recovery distinct.

## Generation

Use resolveSuite and generatePytest with the existing Python renderer and document workers. Lower the ordered authoring graph to a validated snapshot pinned to the catalog revision and selected output scope. Reuse current fixture integration, path allowlists, metadata and ZIPs. Isolate profile ownership from legacy defaults. Treat dependency sharing in Python output as an optional optimization after behavior parity.

For regeneration, compare proposed output, prior manifest hashes, and user-supplied current files. Report added, unchanged, managed changed, manual changed and unowned collisions. ZIP remains the default. Reuse static source review's exact-revision proposal approach for an explicitly reviewed apply path if later authorized. No generated file paths can escape their approved root. Execution continues outside the extension or through a separately approved POM-011E integration.

Tests must execute selected and full outputs with sync, async and supported sync fixtures. Include no-overwrite, conflict and repeatable packaging checks. [Risk register](risk-register.md)
