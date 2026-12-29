# Project concurrency design

Stage record covering application concurrency design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

The Chrome adapter uses the existing `pom.projects.v1` Web Lock. The protected resource is one local storage record for the catalog and authoring metadata. Use one lock across projects and drafts because all writers replace that record. Unrelated projects can contend and a later command can see a stale catalog revision even if it targets a different project. A per-project lock would allow two writers to overwrite each other’s catalog snapshot.

The adapter bounds lock acquisition at five seconds. An optional abort signal applies only before acquisition. Once acquired, a command awaits the authoritative read, validation and storage result, then releases the lock through the Web Locks callback lifecycle. The service has no reentrant lock path or local mutex. Absence or failure of the lock fails the command. Separate browser profiles have separate state. [Web Locks scope and lifecycle](https://w3c.github.io/web-locks/)

The initial catalog revision is zero. A changed catalog increments it once, including a change to active project. A no-op, failure or checkpoint-only change preserves it. Each checkpoint starts at version zero, and each accepted update advances its own version. The active project is view context and never controls the scope of an in-flight operation. Draft commit checks both the expected catalog revision and the draft’s domain base revision. An explicit rebase returns the draft to editing for review before retrying.

Current readers use the catalog revision for every persisted project. Checkpoints remain scoped by UUID after switching projects. Delete/replace and change conflicts remain recoverable through revision, ownership, anchor and reference diagnostics. Never resubmit a stale mutation by replacing its expected revision without reviewing the authoritative state.
