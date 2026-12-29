# Browser execution contexts

Stage record covering the initial browser integration. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

The side panel uses `projectsApplication` in `src/infrastructure/projects.ts`. Any future trusted extension document using this adapter participates in the same extension-origin lock. No project mutation message endpoint was added in the background worker or content scripts. The worker continues to support the existing toolbar path. Worker eviction loses no application-owned in-memory state because all checkpoints, receipts and catalog revisions are storage-backed.

App and its existing recording hook still own active tab, lease, session and reviewed workflow transport. Current project-scoped recording keeps its recorded project ID and commits the legacy reviewed proposal through a revision-bound `replace-project` command. POM-014F can adapt normalized and value-blind capture into `createDraft` and versioned `updateDraft` calls. It should bind ownership when capture starts and keep recorder transport lifetime independent of workspace navigation.

Mount consumers by subscribing and querying. Unsubscribe, discard stale async query results, and retain request ownership when a selection changes. Browser close releases the extension context’s outstanding locks. Reopening a context queries durable state and can reconcile a lost acknowledgement through the receipt. There is no new webpage-controlled path into authoring storage.
