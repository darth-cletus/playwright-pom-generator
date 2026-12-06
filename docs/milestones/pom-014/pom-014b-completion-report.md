# POM-014B completion report

## Executive summary

New and existing tests can own versioned recording drafts directly in the domain model. The draft stores a test target, catalog revision, sequence edit, staged discoveries and target evidence. Review and commit preparation validate them together and return a detached project candidate. Tests can hold their own actions or use shared workflows, pages, elements and datasets. The existing Python and pytest lowering accepts both shapes.

**Ready for POM-014C.** The application can consume the reviewed candidate through the catalog lock and write boundary. Recorder routing, durable checkpoints and restart UI remain milestones C, F and J work.

## Repository and baseline

Started from and remain on `refactor/project-centric-workflow` at `3f49c9ee3874cd952f47a987d323c83b6ee1a551`, with POM-014B changes in the working tree. This matches the POM-014A assessment commit. Existing staged documentation, assessment files and the original graph were preserved. The first browser run used the system Python selected by the harness, which lacked Playwright and caused 16 dependent cases to fail. The corrected baseline used `POM_PYTHON` from the repository's virtual environment. It passed 51 browser tests, including the recording bound. The focused recording-bound test passed independently. The root cause of the historical intermittent terminal-status failure remains unknown, and recorder lifecycle code was left intact.

## Implementation summary

- `src/core/test-draft.ts` implements the draft envelope, explicit lifecycle, deterministic sequence edits, target review evidence, staging, structured diagnostics, stale revision handling, serialization, recovery and pure preparation.
- `src/core/project.ts` extends `SavedTest` with `TestSequenceStep`. `testSequence` projects legacy authoring data. `resolveSuite` expands workflows and resolves shared targets into the existing `readTestSuite` boundary. `readLibrary` retains catalog-wide limits and integrity checks. Both recording paths reuse `reviewedRecordedElement`. Export ownership and dependency queries use the same sequence.
- `src/sidepanel/projects.tsx` reads sequence references for workflow deletion guards and the existing assertion controls. The project-first recorder continues to use its existing entry points.
- `src/core/workflow.ts` and `src/core/pytest.ts` retain their existing recording validation and generation responsibilities. No obsolete authoring paths were removed.

## Requirements coverage

The [traceability matrix](requirements-traceability.md#pom-014b-domain-and-architecture-requirements) lists each B-001 through B-020 and ARCH-001 through ARCH-012 requirement, source and test evidence, and remaining scope. POM-014B verifies all 20 domain requirements and 12 architecture checks. The overall 85 product requirements now include 48 verified, 2 implemented but unverified, 28 partial, 3 disconnected, 3 missing and 1 defective. Three recording requirements moved to partial on verified domain evidence. Live capture integration and durable recovery remain separate product gates.

## Architectural comparison

Graphify 0.9.127 queried the prior semantic graph before changes and extracted two comparable code-only graphs from `src`, `tests`, `companion` and `scripts`. A TypeScript import pass confirmed four new outward core dependencies for the draft module and no new production cycle or dependency on UI, persistence or browser contexts. Existing locator-cluster cycles were present in both trees. The code-only extraction tracks structural relationships and approximate call edges. It does not provide runtime or persistence guarantees. [Baseline and commands](graph-analysis/baseline-analysis.md) · [Post-implementation comparison](graph-analysis/milestone-comparisons/pom-014b.md)

## Verification results

| Check | Result |
| --- | --- |
| `npm.cmd test -- --exclude '**/.venv/**'` | 82 existing tests passed at baseline. 92 passed after implementation, including 10 new domain and fixture tests. |
| `node_modules/.bin/tsc.cmd --noEmit`, `npm.cmd run build` | Passed. Production esbuild required access to workspace ancestors outside the sandbox. |
| `npm.cmd run test:browser` | 51 baseline tests passed with the Playwright-enabled Python. All 52 passed on the final extracted extension ZIP. The new integration executes generated sync and async pytest. Its focused rerun passed after the last draft serialization change. |
| `.venv/Scripts/python.exe -m pytest -q companion tests/pdf tests/xlsx tests/cross-document` | 76 passed and 1 Windows symlink case skipped. |
| Ruff check and format check | Passed across the 27 Python files covered by CI. |
| Release packaging helpers | Retained POM-014A release passed full archive verification. The working-tree extension ZIP passed its release allowlist and manifest checks. Exact archive SHA-256 `e74bc6d11ae16dfa9c90d094acd774c6f3e3e3c934e2886fefd9a1f8824df09c`. The final production ZIP rebuilt byte for byte. |
| Source and docs | `git diff --check` and milestone traceability/link checks passed. |

The POM-014B ZIP is a local working-tree verification artifact in `release/pom-014b-final/`. A commit-bound extension-and-companion release was verifiable from the retained baseline. POM-012 remains no-go.

## Data compatibility

Project library and portable suite envelopes remain v1. The edited test can use the additive stable sequence shape. The reader preserves legacy project IDs and semantics and validates sequence-backed artifacts through the same project and suite paths. Upgrade reads and candidate conversion are deterministic. Older project readers require a pre-conversion backup for downgrade. The separate draft v1 fixture reloads unfinished evidence and flags stale ownership or revision. Typed input parameters and review evidence omit captured values and transient fields. See [serialization and recovery](draft-persistence-and-recovery.md).

## Remaining technical debt

The legacy capture path still owns the project instead of the test until command and recorder integration. Candidates that would silently shift a position-based check, download or implicit input binding are rejected. The test editor can add deliberate rebinding later. Working-tree browser verification does not cover native installed Chrome or Edge acceptance or hosted release CI. See the [debt register](technical-debt-register.md).

## POM-014C handoff

1. Expose application commands around `createTestDraft`, `editTestDraft`, `transitionTestDraft`, `reviewTestDraft` and `rebaseTestDraft`. Return `DraftResult` diagnostics to the owner and retain review state on failure.
2. Under the existing catalog lock, reload the current `ProjectLibrary`, call `prepareTestCommit` and compare `PreparedTestCommit.expectedRevision` with the locked revision. Persist its validated project and the new catalog revision together.
3. Call `acknowledgeTestCommit` after the write succeeds. Address repeated submission and interruption between the catalog write and acknowledgement using the prepared draft and test IDs. Verify write failure, stale contenders, conflicting discoveries and retry behavior.
4. Persist a separate bounded checkpoint using `serializeTestDraft`. Reload with `recoverTestDraft`, expose its diagnostics, and explicitly rebase or discard as appropriate. Define retention and checkpoint scope and verify actual restart behavior in C/J. Map captured targets to draft evidence during F/G.
5. Leave the existing UI entry points available until their acceptance parity is demonstrated. External filesystem writes remain a separate decision.

## Deliverables

| Files | Purpose |
| --- | --- |
| `src/core/test-draft.ts` | Draft domain and prepared commit contract. |
| `src/core/project.ts`, `src/sidepanel/projects.tsx` | Canonical sequence, shared lowering, dependency checks and supported assertion controls. |
| `tests/test-draft.test.ts`, `tests/test-drafts/legacy-library.json`, `tests/test-drafts/unfinished.json` | Domain regressions, legacy catalog and serialization fixtures. |
| `tests/browser/locators.browser.ts` | Generated sync and async pytest integration. |
| [Architecture decisions](architecture-decisions.md), [domain model](domain-model-assessment.md), [target architecture](target-architecture.md) | Approved direction and resulting model. |
| [Draft design](test-owned-draft-design.md), [sequence contract](test-sequence-contract.md), [validation contract](draft-validation-contract.md), [recovery contract](draft-persistence-and-recovery.md) | Implemented contracts and application boundaries. |
| [Traceability](requirements-traceability.md), [JSON](requirements-traceability.json), [technical debt](technical-debt-register.md), [JSON](technical-debt-register.json) | Requirements evidence and open debt. |
| [Roadmap](implementation-roadmap.md), [backlog JSON](implementation-backlog.json), [acceptance strategy](acceptance-test-strategy.md), [initiative index](README.md) | Milestone dependencies and regression coverage. |
| [Graph baseline](graph-analysis/baseline-analysis.md), [comparison](graph-analysis/milestone-comparisons/pom-014b.md) | Reproducible graph evidence, stored alongside local Graphify code snapshots. |

No files were removed.

## Final status

Complete with documented nonblocking limitations. POM-014C can begin from the verified domain contracts.
