# Project contracts

This is the maintained overview for changes that cross the editor, application, storage and generated runtime. The [extension architecture](architecture.md) covers scanning, permissions, locator generation and standalone tools. The [decision log](milestones/pom-014/architecture-decisions.md) preserves the rationale. This page describes the schema 3 product. The redesign replaces it at switch-over under [decision 0016](decisions/0016-redesign-project-library.md).

## Definitions and references

The schema-v3 library owns projects. A project owns pages, elements, tests, reusable workflows, datasets and suites. Nested IDs are meaningful inside that project. Backup import creates a new owner and preserves valid nested references. Validate using readLibrary and readProject in [project.ts](../src/core/project.ts). Reject unsupported versions without writing replacements.

Tests own ordered sequences. A direct action does not require a reusable workflow. An invocation's sequence entry distinguishes it from another use of the same workflow. A producer reference must identify a preceding occurrence inside the correct case. Renaming a display label must leave the binding intact. Dataset columns, variants and parameters have stable identities. Store environment references and resolve their values externally. [Dependency rules](milestones/pom-014/x2d-dependency-contract.md)

## Editing, capture and shared Pages

The [test editor](../src/sidepanel/test-editor.tsx) stages edits in a test-owned draft. Use [draft operations](../src/core/test-draft.ts) to insert, move, remove or explicitly rebind steps. Review dependent checks before replacing a source. A proposed test, page or element stays unpublished until commit. The shared Pages workspace maintains existing targets. Use affectedTests to identify consumers. Block dependent deletion or require explicit repair. A missing reference must never silently bind by position or name.

Capture is user-initiated and value-blind. The content script observes authorized documents. The panel owns the recording interaction. Review ambiguous discoveries against route, scope and target evidence. The checkpoint stores validated accepted steps. Live ports, document handles and input values do not belong in backups. A separate session-scoped recorder checkpoint does not guarantee browser-restart recovery. [Discovery](milestones/pom-014/discovery-and-reuse-design.md) and [capture decisions](decisions/0015-project-recording.md)

## Recovery and conflicts

[Project commands](../src/application/projects.ts) use the [storage adapter](../src/infrastructure/projects.ts). The local key pom.projects.v1 predates schema v3. An origin Web Lock serializes participating writers. Each command rereads current state and validates ownership and revision or checkpoint version before writing. The catalog revision is global, so independent concurrent changes can conflict. [Workspace refresh](../src/sidepanel/project-workspace.ts) rereads on invalidation and drops superseded reads.

| Boundary | Supported response |
|---|---|
| Acknowledged draft | Recover by project, test and draft ID. Keep the last accepted version. Unsaved form text can be lost. |
| Stale edit | Inspect current dependencies. Rebase only where supported. Test, workflow and dataset changes can require review. |
| Ready commit | One envelope publishes definitions, removes the checkpoint and adds a receipt. An identical retry can reconcile a retained receipt. |
| Missing acknowledgement | Refresh first. Up to 64 receipts and 32 checkpoints are retained. Ordinary import has no commit receipt. |
| Invalid history or unsupported payload | Preserve the record. Ambiguous checkpoint identities block writes. No automatic migration. |
| Quota rejection | Reduce the change or free space before retrying. Preserve the acknowledged state. |

The [X.5 guarantee matrix](milestones/pom-014/x5-recovery.md#scenario-results-and-guarantee-matrix) distinguishes real browser restarts, fault injection and application checks. It does not establish power-loss durability or cross-device synchronization.

## Generation and execution

Recompute dependency membership, previews, names and packages from the validated definitions. In project.ts, lowerOrderedSuite produces the canonical operations and generateProject renders them for the selected profile. Both Python modes use the same ordered semantics. The standalone portable suite has a separate compatibility contract. Avoid reconstructing project execution through a terminal-only conversion.

- **Page ownership.** Collect referenced page IDs for the export scope. Emit one class per identity with consistent imports and member names across tests. [Shared-page qualification](milestones/pom-014/x4d1-shared-page-generation.md)
- **Runtime values.** Each dataset invocation resolves its own typed inputs and owns outputs. Preserve legitimate falsy values. Verify missing or incompatible bindings before use. [Value contract](milestones/pom-014/x4d-value-contract.md)
- **Artifacts.** [Invocation](../src/core/invocation_runtime.py) acquires downloads against the active page. Later operations validate or compare the intended artifacts at their ordered boundaries. Stop subsequent actions on failure and clean temporary resources. [Consumer contract](milestones/pom-014/x4c-consumer-contract.md)
- **External execution.** Generate through the shared renderer and [package writer](../src/core/python-package.ts). Keep resolved values, paths, execution results and run history outside authoring storage. [Execution boundary](milestones/pom-014/authoring-execution-boundary.md)

Protect these contracts with project and draft tests, [recovery integration](../tests/browser/recovery.browser.ts), [shared-page integration](../tests/browser/shared-pages.browser.ts), Python runtime checks and intact sync and async archive executions.
