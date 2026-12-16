# State ownership and synchronization

Stage record covering the original state design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

| State | Owner and lifetime | Commit, synchronization and recovery |
| --- | --- | --- |
| Project catalog and revision | Catalog adapter, persistent local | Read/validate, acquire Web Lock, compare base revision, write once and publish. Subscribe to storage changes. A failed write leaves the last accepted state readable. |
| Active project and selected test | Shell owns UI selection; catalog continues to own active project | Route by IDs. Clear invalid selection after change. Keep a draft tied to its original owner even when viewing another project. |
| Test draft and proposals | Test command state keyed by project/test and base revision | Apply or discard explicitly. Commit proposals and test together. On external change rebase only after review or report conflict. |
| Recorder and current browser context | Existing capture controller above views, window lease and document port | Preserve per-document ordering and capture generation ID. Reject delayed responses from previous owners. Restore a session checkpoint to interrupted review. |
| Scan, locator and runtime evidence | Content document plus panel observation cache | Correlate document and target; invalidate on lifecycle revisions. Keep runtime and DOM status distinct. Resolve stale results explicitly. |
| Generation | Request-scoped snapshot | Bind preview to revision and scope. Invalidate when definitions change. Keep output ownership info in manifest. |
| Legacy drafts and reports | Existing stores | Continue separate recovery and import paths until compatibility evidence warrants removal. |

Display loading, dirty, validating, saving, saved, interrupted and conflict where meaningful. Prevent unrelated actions from resetting another operation's status. Double submissions must reuse or reject the same commit intent. A lost document invalidates browser authority without deleting an already validated draft. A failed recorder checkpoint should show what can be recovered before offering discard.

## Current storage and temporary state

| Current source of truth | Data | Classification |
| --- | --- | --- |
| Chrome local pom.projects.v1 | Active project, revision, page/element graph, workflows, tests, suites, datasets and project generation configuration | Persisted canonical catalog. Projects subscribes to change events. |
| Chrome local workflowDraft and pom.pytest.draft.v1 | Legacy workflow and portable suite drafts | Persisted and independently mutable. Neither is the active project's authoritative test graph. |
| Chrome local locatorSettings and generationProfiles | Scan settings and standalone editor preferences | Persisted configuration. Project generation profile lives on the project separately. |
| Chrome session pom.projectRecording.v1 per window | Sanitized recording checkpoint | Recoverable temporary state. Window lease and active document ports remain in memory. |
| IndexedDB pom-run-history v1 | runs and artifacts stores | Persisted report records separate from the authoring catalog. |
| App and content document | active browser tab, scan, overlay, route revision and element evidence | Temporary or cached. Document evidence is invalidated on lifecycle changes. |
| ProjectEditor | active test, page, element, workflow and suite selectors, JSON edit draft and proposal | Temporary. Switching project remounts the editor. Proposed catalog changes depend on reviewed identity and current revision. |
| Preview and downloaded files | Derived generation, optional patch and ZIP with owned output paths | Preview is a cache. External artifacts are independent snapshots. |

## POM-014C state transitions

Initialize by subscribing and reading the catalog. A snapshot has either no selection or a validated active project. Switch through a revision-bound selection command. Catalog mutation starts from an authoritative read under lock, then either persists and returns the next revision or returns a structured failure. A conflict keeps local edits available for review and directs the consumer to reload.

Draft creation establishes the base revision and writes a version-zero checkpoint. Edit/review/rebase commands update only that checkpoint. Validate reads without a write. Commit replaces the catalog and checkpoint with the next revision and a receipt. Failure leaves the old snapshot or a discoverable receipt if the response was lost. Recovery reads and reports stale or invalid state. Discard removes only the selected checkpoint. Recorder session state remains in the existing hook and session storage. [Query lifecycle](application-query-contract.md)

## POM-014D presentation projection

`useProjectWorkspace` owns the rendering snapshot and rejects older asynchronous reads with a request ticket. The catalog object is preserved when only the draft inventory changes. The shell owns view selection; C owns the active-project ID and revision. Selected pages, elements, workflows and tests remain local IDs resolved from the active project. Unsaved JSON and dataset buffers are scoped by project in memory. Revision changes protect stale candidates from applying over newer authoritative state. Pending feedback tracks the issued request and its actual result. Recorder ownership remains independent of selection.

## POM-014E ownership

An editor buffer contains staged sequence entries, metadata and binding choices for one checkpoint version. It remains presentation state until an explicit save. Project-scoped selection and draft-ID buffers survive workspace navigation, and authoritative checkpoints refresh independently of the catalog revision. A newer version or stale base blocks checkpoint writes while preserving local edits.

## Recording ownership in F

`useWorkflow` owns the authorized browser transport and its live events. A transient checkpoint queue tracks what the project application has acknowledged. The canonical test draft owns the durable capture and saved review choices. The editor owns transient form and selection state. Project or workspace changes do not mutate the pinned owner. [State boundaries](capture-session-contract.md)

F.1 retires the separately mounted execution-history state. The project store still owns the catalog, checkpoints and receipts. External execution systems own result state. [Storage disposition](execution-history-migration-design.md)
