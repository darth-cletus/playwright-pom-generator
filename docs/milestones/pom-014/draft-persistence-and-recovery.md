# Draft persistence and recovery

Stage record covering the early draft model. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

Draft schema v1 is independent of the project library. It stores the draft and owning project UUIDs, target, revision, operation and anchor IDs, status, ordered steps, staged discoveries and target review records. Those identifiers and status are sufficient for the domain recovery contract. Time-to-live, checkpoint scheduling and durable storage keys belong to the application.

The serializer rebuilds an allowlisted object. Input steps carry parameter identifiers and dataset values remain environment references in the catalog. Retained structural locators use the existing recorder grammar. URL queries, fragments and transient fields are removed by the route and observation readers. Draft titles and reviewed URL paths are author-supplied configuration and should follow the existing capture data policy. Browser node handles, raw input values and cookies have no serialized fields.

`recoverTestDraft` returns the original draft semantics and current ownership/revision diagnostics. Open it in review or editing after examining the result. Reselect any missing references and legacy positional anchors, explicitly rebase, then run review and preparation again. Discard closes the draft without a project write. Unsupported versions and malformed data return structured errors.

The project library v1 envelope and portable TestSuite v1 format are retained. The project reader accepts the legacy shape unchanged, and accepts the additive `sequence` field on a converted test. Conversion occurs in the prepared candidate for the edited test only. There is no bulk migration, background rewrite or ID remapping. Current readers round-trip both shapes. Older project readers reject tests with only the sequence representation, so users who need downgrade access should retain their pre-conversion backup. The draft envelope can evolve independently using explicit version handling.

Synthetic fixtures are in `tests/test-drafts/`. The legacy catalog covers pages, shared elements, workflows, variants, parameters and assertions. The unfinished draft fixture covers ownership, base revision, a legacy anchor and ambiguous target evidence. Existing project and document fixtures exercise portable snapshots and download/validation paths. Production checkpoint writes and restart recovery are application work.

## POM-014C durable checkpoints

`createDraft` and each accepted update write the B serializer’s allowlisted payload and checkpoint version to the optional `authoring` field of the same Chrome local record. The existing project projection and project backup format omit that metadata. The catalog revision remains stable during checkpointing. The service bounds pending checkpoints to 32, and the serializer and browser storage quota also apply. There are no debounce or unload writes. Edits become recoverable after each acknowledged checkpoint. Capture data not yet submitted and acknowledged can be lost on interruption.

Read `workspace` and `draft` to discover, inspect and reopen unfinished drafts after restart. Revision or ownership diagnostics preserve the checkpoint for reassignment or explicit discard. A corrupt or unsupported checkpoint is listed separately and does not block healthy checkpoints or the catalog. A malformed checkpoint with an intact ID can be removed explicitly. Unaddressable corruption is surfaced for manual recovery. An unsupported authoring envelope blocks mutations to preserve unknown data while `catalog()` remains available.

A committed checkpoint is replaced by a bounded receipt in the same write as the new catalog revision. The receipt enables retry after a lost response, even after context restart. Back up user data before using an older extension version that cannot preserve the new local metadata. [Commit protocol](atomic-commit-design.md)

## POM-014E editor checkpoints

Save checkpoint persists an editor update through the C store; Validate is read-only and Review records readiness. Project recovery can open the same editor without writing the draft. Local form buffers are session-scoped; restart recovers the last acknowledged checkpoint. Test or referenced workflow changes block editor rebase with a retained checkpoint. [Editor lifecycle](test-editor-draft-lifecycle.md)

## Test capture recovery

The test-owned checkpoint persists recording evidence through the same editor storage and lock. It coalesces transient events and acknowledges versions independently of committed catalog revision. Open captures recover only the acknowledged prefix and can enter review once the original transport has stopped. [Capture checkpoint and recovery](capture-checkpoint-and-recovery.md)

## Schema v3 authoring checkpoints

Test draft payloads use schema v3 within the existing checkpoint, lock and receipt envelope. Dataset columns and variants keep their UUIDs across checkpoint recovery. Parameter and input-slot column bindings, environment references and document settings persist with sequence changes on checkpoint acknowledgement. Review checks ownership and value coverage before the catalog transaction can commit. An unsupported payload is listed as unreadable. An unsupported catalog blocks mutation and preserves its stored record. Project exports contain committed definitions only.

The checkpoint records a digest of the selected dataset when variant overrides are staged. Rebase compares it against the current catalog. Review validates every test consuming the edited dataset, and commit applies the new dataset and test definitions in the same catalog revision. Uncheckpointed editor changes remain volatile. [ADR-014-016](architecture-decisions.md#adr-014-016-clean-break-canonical-project-schema)
