# POM-014C completion report

## Executive summary

The extension now has one application boundary for project reads and writes, test and library commands, versioned test draft checkpoints, and reviewed draft commits. The existing panel delegates catalog storage, locking, validation, revision checks and invalidation to that boundary. A reviewed test and its discoveries become visible with their new revision and receipt in one Chrome local item replacement.

The shell can use the new command, query and subscription interfaces without taking ownership of persistence. Live test-owned capture and the recovery UI remain later milestone work.

## Repository and baseline

Started on `refactor/project-centric-workflow` at `3f49c9ee3874cd952f47a987d323c83b6ee1a551` with the POM-014B implementation and its verification artifacts in the working tree. The branch and commit are unchanged. Existing staged documentation and the user’s browser graph ignore file were preserved.

The baseline had 92 unit tests, 52 Chromium tests, a passing production build, and 76 Python tests with one Windows symlink skip. The existing POM-014B domain tests verify draft ownership, stable sequences and references, diagnostics, revision conflicts, combined candidate preparation and serialization. Those contracts were reused. The historical recording-limit failure did not occur in the POM-014B browser baseline. Its original cause remains open.

## Application architecture

- `src/application/projects.ts` owns application commands, queries, structured results, revision and checkpoint checks, and orchestration using the B domain validators.
- `src/infrastructure/projects.ts` owns the production Chrome local storage key, Web Lock acquisition, and storage invalidations. It exposes `projectsApplication`.
- `src/sidepanel/projects.tsx` renders local state, uses typed commands, and passes reviewed legacy candidates through the same service. It has no independent catalog writer.
- The core project, recording and pytest contracts are retained. Existing workflow, portable suite and recorder session drafts keep their own purpose and storage scope.

## Command and query coverage

`execute` handles project lifecycle, configuration, test lifecycle, page and workflow writes, element removal and locator repair. Draft commands handle create, edit, review, rebase, discard and commit. Catalog, workspace, test, page, draft and validation queries return authoritative snapshots or structured errors. The compatibility operation `replace-project` remains for reviewed recording, advanced JSON, suites, datasets and assertions. It shares the protected commit path. [Commands](application-command-contract.md) · [Queries](application-query-contract.md)

## Concurrency and persistence guarantees

The application uses one extension-origin lock for the one shared record. Inside the lock it reads authoritative state, compares the expected revision, validates and writes. Catalog changes advance the revision once. Draft-only writes have an independent version and no catalog revision change. The adapter tests acquisition timeout and release when a lock-holding context closes.

The record keeps catalog v1 keys and accepts optional independently versioned authoring metadata. A reviewed draft write replaces its checkpoint with a bounded receipt in the same item as the updated catalog. A completed write followed by response loss reconciles via the receipt and cannot duplicate artifacts. The verified guarantee is logical atomicity for cooperative clients and recoverability after browser context restart. It does not imply multi-key transactions or crash-level media durability. [Atomic commit](atomic-commit-design.md) · [Concurrency](project-concurrency-design.md)

## Draft recovery

Acknowledged checkpoints restore across a Chromium restart. Draft queries preserve the original project and test ownership and report stale revisions, missing owners and unreadable drafts. Explicit rebase and review are required for a stale draft before committing. The app isolates malformed checkpoints, preserves valid ones, and exposes explicit removal when an unreadable draft retains its ID. Capture not yet checkpointed can be lost. The recorder still uses its existing project-owned review flow until F. [Recovery](draft-persistence-and-recovery.md)

## Requirements coverage

The [POM-014C traceability section](requirements-traceability.md#pom-014c-application-and-architecture-requirements) lists the 35 C requirements and 12 architecture checks. It records evidence and limits for each. Wider end-to-end requirements for capture and project-centric navigation keep their product-level status.

## Architectural comparison

Graphify 0.9.127 queried the existing graph, preserved it as baseline evidence, and generated comparable code-only before and after graphs. A source import pass found 57 modules and 222 edges before, and 59 modules and 229 edges afterward. Eight observed DFS back-edges were unchanged. The application service removes the direct UI-to-catalog persistence path and adds no domain dependency on infrastructure. [Commands, scope and results](graph-analysis/milestone-comparisons/pom-014c.md)

## Verification results

| Check | Result |
| --- | --- |
| Unit tests | 103 passed, including 11 new application tests. Command used `npm.cmd test -- --exclude '**/.venv/**'`. |
| Build and TypeScript | `npm.cmd run build` and `node_modules/.bin/tsc.cmd --noEmit` passed. |
| Chromium restart and lock contention | Focused run passed. The test restores a ready draft after full context restart, times out behind an unrelated lock holder, and deduplicates simultaneous delivery after releasing the holder. |
| Chromium full regression | All 53 passed against the final extracted extension archive, including the historical recording-limit scenario. |
| Python regression | 76 passed, 1 Windows symlink skip, using `.venv/Scripts/python.exe -m pytest -q companion tests/pdf tests/xlsx tests/cross-document`. |
| Python static checks | Ruff lint and format checks passed for 27 CI-covered files. |
| Local extension archive | Existing production release helpers verified the exact extension allowlist and manifest. SHA-256 `4f51d95a21208586feef09db3bb8aee18ab87454b6fab1cad5f2cfca064a0a39`. The retained POM-014A commit-bound release also passed full artifact verification. |
| Traceability and links | Machine-readable coverage, source paths, milestone links and `git diff --check` verified. |

The first browser attempts exposed a missing Python text loader in the new test harness and a legacy fault-injection assertion expecting the raw storage exception. The legacy test now verifies the sanitized message, absence of raw exception text, unchanged catalog, and retry success. The browser harness uses the extracted production JavaScript with loopback permissions in its disposable copy. The restart scenario adds a test-only extension page that imports the same production storage adapter. POM-012 remains no-go.

## Technical debt and risks

Legacy editors still build project candidates. Keep that adapter until purpose-specific UI paths pass parity. Chrome quota and whole-catalog replacement can constrain large or concurrent edits. The browser lock is cooperative and covers contexts sharing the storage bucket. Profile deletion, older writers, and media failure are beyond the tested recovery model. Keep a pre-conversion backup for downgrade. [Technical debt](technical-debt-register.md) · [Risk register](risk-register.md)

## POM-014D handoff

- Import `projectsApplication` from `src/infrastructure/projects.ts` and use `ProjectApplication`, `ProjectCommand`, `ApplicationResult`, `DraftCheckpoint` and `DraftInventory` from `src/application/projects.ts`.
- Subscribe before loading. Query `workspace()` for one catalog/draft snapshot or `catalog()` when only project state is needed. Derive active project, counts, availability and revision from the result. Use `page`, `test`, `draft` and `validateDraft` for selected detail.
- Scope commands by ID and last displayed revision or draft version. Keep pending status request-local and handle errors by code. On conflict load the latest state and preserve local edits for review.
- Dispose subscriptions on unmount and ignore responses belonging to old views. Keep recorder scope independent of project navigation. F will route normalized capture through draft creation and checkpoint updates.

## Deliverables

| Files | Purpose |
| --- | --- |
| `src/application/projects.ts`, `src/infrastructure/projects.ts` | Canonical commands, queries and authoritative Chrome adapter. |
| `src/sidepanel/projects.tsx` | Existing panel command and query adoption. |
| `tests/project-application.test.ts`, `tests/browser/inspector.browser.ts` | Application fault-injection tests and packaged Chromium restart, lock and recovery coverage. |
| [Command](application-command-contract.md), [query](application-query-contract.md), [concurrency](project-concurrency-design.md), [atomic commit](atomic-commit-design.md), [browser context](browser-context-integration.md) | Application contracts and persistence boundaries. |
| [Decisions](architecture-decisions.md), [target architecture](target-architecture.md), [state](state-management-design.md), [recovery](draft-persistence-and-recovery.md), [consolidation](consolidation-analysis.md) | Updated canonical architecture. |
| [Traceability](requirements-traceability.md), [debt](technical-debt-register.md), [risk](risk-register.md), [roadmap](implementation-roadmap.md), [acceptance](acceptance-test-strategy.md), [index](README.md) | Updated evidence, machine-readable companions, acceptance and handoff. |
| [Graph comparison](graph-analysis/milestone-comparisons/pom-014c.md) | Before/after technical evidence. |

## Final status

Complete with documented nonblocking limitations. The application contracts are ready for POM-014D.
