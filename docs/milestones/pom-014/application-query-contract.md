# Application query contract

| Query | Result |
| --- | --- |
| `catalog()` | Validated catalog snapshot, revision, available projects and active project ID. Derive summary, test count, page count, workflow library and project validation state from this snapshot. Also reads catalogs whose authoring metadata cannot be interpreted. |
| `workspace(project?)` | Catalog and draft inventory from the same storage item. Optional project ID filters intact checkpoints and receipts. Unreadable items may lack enough ownership metadata to filter. |
| `test(project, test)` | Test metadata, dataset and variants, test sequence, expanded executable steps, workflow IDs and suite dependencies with the catalog revision. |
| `page(project, page, element?)` | Saved page and optionally an element, with the connected workflows and tests and catalog revision. |
| `draft(project, draft)` | One recoverable checkpoint with draft version, base catalog revision and current recovery diagnostics. A committed draft is represented by its receipt in the inventory. |
| `validateDraft(project, draft, version)` | Read-only preparation/validation against one authoritative snapshot. A successful query leaves the checkpoint status and version untouched. Use the review command to persist readiness. |

Chrome local `onChanged` invalidates derived state. Subscribe before the initial query, and call the returned cleanup function when the consumer unmounts. On notification, re-query the relevant scope. Coalesce repeated notifications and ignore responses older than the current request or revision. A draft-only change leaves the catalog revision stable. Use the draft checkpoint version for that view. Missing notifications are recoverable through initialization or a direct query.

The shell can derive loading and saving from its outstanding command/query promises. Maintain selected project and test IDs and refresh on conflicts. A successful command acknowledges persistence. Command errors and duplicate results are local to the issued request. There is no independently persisted cache, event log or global indicator for the pending operations of other windows.

## POM-014H shared usage

The workspace derives page, workflow and test usage from the loaded canonical project. Element details use expanded action positions and direct assertion references. The browser matcher separately supplies current locator counts and optional highlights for the authorized scanned document. [Page and element lifecycle](page-element-lifecycle.md)
