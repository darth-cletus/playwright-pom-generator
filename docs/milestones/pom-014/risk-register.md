# Risk register

[Structured records](risk-register.json) preserve the assessment at each stage. Use the [current scope](pom-014i-resumption.md) for outstanding work. Schema v3 rejects unsupported records without migration. Stable bindings and ordered execution supersede the earlier positional and terminal constraints. Run history is external.

| ID | Severity | Risk | Mitigation and verification | Owner stage |
| --- | --- | --- | --- | --- |
| R01 | High | Catalog v1 backups and independent drafts become unreadable | Keep readers and fixture copies. Validate migration before one write and preserve original backup. | 014B/J |
| R02 | Critical | Review commits into wrong project/test or uses stale revision | Pin immutable owner and use optimistic catalog transactions, explicit conflict and scoped retry. | 014C/F |
| R03 | Critical | Capture or probe unauthorized tab/frame or persist sensitive data | Retain bounded capture and explicit origin/document authorization. Verify redaction and containment. | 014F/G/M |
| R04 | High | Two logical states reuse incorrect target | Conservative evidence, narrow exact/template/state predicates, alternate-locator consent, fixture for ambiguity. | 014G |
| R05 | High | Temporary popup or worker loss breaks timeline ordering | Keep document sequence and checkpoints. Recover explicitly and test extension lifecycle without implicit reconnect. | 014F/M |
| R06 | High | Generated source overwrites maintained files | Keep ZIP default, compare manifest hashes, produce reviewed conflict report. Direct writes separate approval. | 014K |
| R07 | Medium | Hidden controls or switching workspace discard edits | Accessible workflows, local dirty indication, context preserved above view routes. | 014D/E |
| R08 | High | Standalone fixture or document exports regress during consolidation | Keep existing renderers and fixture contracts. Execute sync, async, existing fixture and format matrix per stage. | 014B/I/K/M |
| R09 | Medium | Whole catalog revalidation stalls panel at scale | Measure supported-size imports and transaction costs, then optimize derived indexes before storage changes. | 014C/J |
| R10 | High | Candidate tests treated as store approval | Separate exact archive, native installed Chrome/Edge, hosted and licensing gates. | 014N |

Before migration, retain a representative baseline backup and verify it can reopen. An unexpected schema, authorization or integrity failure stops the operation and preserves the existing data. [Machine-readable risks](risk-register.json)

## POM-014C persistence risks

The lock serializes unrelated project writes because they share one storage record. The application bounds acquisition and returns structured conflicts for stale revisions. A rogue caller outside the shared adapter could bypass the cooperative lock, so production writes to the catalog key are centralized. Finite Chrome quota can reject a large checkpoint without half-publishing the catalog. Restart recovery is for acknowledged local storage, with a receipt for an unacknowledged commit that actually published. Profile data deletion, older writers and media failure lie beyond that guarantee. Keep POM-014J responsible for long-session checkpoint cadence, capacity behavior and recovery UI hardening.

## POM-014D presentation risks

Workspace migration can hide a supported action or move it away from its dependent controls. The parity matrix and browser routes exercise migrated entry points. Browser authority and recording lifetime stay above the shell. Narrow keyboard navigation uses native controls and avoids overlays that intercept focus. Local editor buffers remain available within the panel session; durable application checkpoints provide the separate restart guarantee.

## POM-014E editor risks

Full-range replacement is constrained by the owning case and checkpoint revisions. The stored editor-base digest prevents stale rebases across changed test or workflow definitions. The user can explicitly rebind affected positional checks. Unsupported positional input or download changes still fail review. Session-only buffers can be lost before checkpoint acknowledgement.

## POM-014F update

R02 now includes capture ownership and checkpoint-version checks. Version conflicts preserve the last acknowledged checkpoint, and a stopped panel can explicitly recover that version after a failed write. The volatile suffix can be lost on abrupt termination. J owns deeper concurrent-context recovery and fault coverage. [Capture recovery](capture-checkpoint-and-recovery.md)

R-F1-01 tracks loss of legacy reports during scope consolidation. The retired IndexedDB stores remain untouched and external files stay at their original locations. The packaged browser test verifies legacy rows and authored backup contents. [Migration design](execution-history-migration-design.md)

R-G-01 tracks mistaken target reuse after application changes. G requires compatible page evidence and an actually matched stable test ID for automatic shared reuse. Repeated IDs and conflicting evidence require explicit review. Shared locator repair stays user-initiated. [Discovery rules](discovery-and-reuse-design.md)

Schema v2 retains unsupported stored records and requires a compatible extension version to reopen them. Shared dataset edits can affect several tests. Checkpoints record the edited dataset's digest, and commit validates the complete catalog. Pending runtime work includes interleaved download dependencies and multiple independently validated artifacts. [I milestone report](pom-014i-completion-report.md)

## Additional recorded risks

| ID | Risk |
|---|---|
| R-D-01 | Workspace routing can obscure retained authoring actions or context. |
| R-E-01 | Sequence edits silently change positional bindings or overwrite a newer test. |
| R-F-01 | Browser termination can lose the captured suffix that storage has not acknowledged. |
