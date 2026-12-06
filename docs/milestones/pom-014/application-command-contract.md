# Application command contract

The factory `projectApplication(store)` in `src/application/projects.ts` consumes a four-operation `ProjectStore` port. The production singleton `projectsApplication` in `src/infrastructure/projects.ts` uses Chrome local storage, Web Locks and storage invalidations. The existing panel and future shell can call the singleton from a trusted extension document.

| Operation | Scope |
| --- | --- |
| `execute` project commands | `create-project`, `select-project` (open/switch/close), `configure-project`, `import-project`, `duplicate-project`, `delete-project` |
| `execute` test commands | `create-test` from an existing workflow, `update-test` definition or dataset, `duplicate-test`, `delete-test` |
| `execute` library commands | `save-page`, `delete-page`, `save-workflow`, `delete-workflow`, `remove-element`, `repair-locator`. Page model updates can add or edit elements. |
| `execute` compatibility command | `replace-project` validates the proposed graph with the exact displayed revision and immutable project ID. Used by the existing multi-artifact recording review, advanced JSON, assertions, suites and datasets. |
| `createDraft` | Explicit project, new/existing target, initial sequence operation and expected catalog revision. Allocates an ID and immediately checkpoints. |
| `updateDraft` | Explicit project, draft and checkpoint version. `begin-editing`, `edit`, `review`, `rebase` use the B domain functions. Supply ordered staged entries, evidence and discovery changes through `edit`. |
| `commitDraft` | Explicit project, draft, checkpoint version and expected catalog revision. Prepares current authoritative input under lock. Returns receipt and duplicate status. |
| `discardDraft`, `removeUnreadableDraft` | Delete one checkpoint. Regular discard checks ownership and version; repeated discard returns false. For a malformed checkpoint with a valid ID, explicit removal validates that the item is unreadable. |

All writes return `ApplicationResult<T>`. Callers can switch on stable error codes without parsing the message. `revision-conflict` and `draft-conflict` include expected and current revisions. `missing-project` and `missing-artifact` indicate unavailable scope. `invalid` includes preserved domain diagnostics where supplied by the draft validator. `unsupported-schema`, `recovery-required`, `read-failed`, `persistence-failed`, `capacity`, `lock-unavailable` and `canceled` distinguish infrastructure and recovery conditions. Lock, cancellation and storage failures carry retry guidance. Re-read authoritative state before retrying an unacknowledged write.

Draft creation and catalog edits use domain validators. Sequence edits flow through test-owned drafts and the existing suite validator, preserving workflow references and dataset variants. Application errors omit unexpected exception details and storage payloads. Project, test and draft identifiers in results are selection handles, and all command inputs are scoped with explicit IDs.

## POM-014H Pages commands

The existing `save-page` command accepts an explicit maintenance flag for new form and reviewed scan writes. The application validates class, route, element name and primary locator conflicts under the standard transaction. Existing repair and deletion commands remain canonical. Referenced deletion is rejected by project validation, and no write occurs for a failed candidate. [Pages architecture](page-object-workspace-architecture.md)
