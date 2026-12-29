# POM-014X.5 — Cross-context recovery and persistence qualification

**Complete with documented nonblocking limitations.** Supported schema-v3 recovery and regeneration pass. Integrated authoring development can resume. Wider product and release gates remain open.

## Starting point

Branch `refactor/project-centric-workflow`, base `4f05e16`. The starting tree included 50 modifications, one deletion and 44 untracked short-status entries. This report measures the working tree, including earlier milestone work. No release commit, publication or change to the manifest was made.

Before edits, `release/pom-014x/x5/before.zip` captured 338 nonignored working files with CRC verification. SHA-256 `5a22fb9f3ff53410b6269e7eaa9db9df4ecef1a5ec8db104c65089c8839f9a7c`. Use the adjacent status.txt and extract to a separate directory for comparison or recovery. Ignored evidence and Git metadata are separate.

[X.4F](x4f-terminal-retirement.md) was ready. Rechecking its 142 source hashes, ten ZIP members, extracted files, dist and retained generated evidence confirmed the recorded baseline. The previous extension digest was `fbcc9efee06b798d070f909b420cc045192f0677246fb33cb6ef48d96d09a929`. No prerequisite correction was required. Its scope excluded full editor parity, clean-commit release qualification and guarantees for uncheckpointed work.

## Authoring state and recovery contract

Read [X.2 foundations](x2-foundations-report.md), [dataset ownership](x2b-dataset-identities.md), [artifact identities](x2c-runtime-artifacts.md) and [dependency lifecycle](x2d-dependency-lifecycle.md) together with the inventory below. A project owns its UUID namespace. Page and element references survive renames and locator maintenance. Test sequence entries distinguish repeated uses of a shared workflow. Dataset, column, variant, parameter, artifact and consumer references retain their owners. Bindings store environment names. A restored copy can legitimately have the same nested IDs as its source.

A participating writer acquires the origin Web Lock, rereads storage under it, checks revision or checkpoint version and ownership, validates a proposed change, then writes one library envelope. A draft-only save advances the checkpoint version. Catalog mutations advance a global revision when content changes. A commit publishes the test and staged dependencies, removes that checkpoint and appends its receipt together. The browser test interrupts both sides of this one write. The evidence establishes logical consistency at these boundaries. It cannot establish disk flush timing, power-loss safety, ordering with arbitrary direct storage writers or multi-key transactions.

### Persistence inventory

| Owner and state | Mechanism and contexts | Boundary, failure and recovery | Evidence and disposition |
|---|---|---|---|
| src/infrastructure/projects.ts and src/application/projects.ts, authoritative catalog | Side-panel application reads and writes chrome.storage.local key pom.projects.v1. The key predates schema 3. | Same-name lock, five-second acquisition timeout, cancellation, revision check. Reload on conflict. Unsupported and invalid records stay untouched. | project-application, inspector and recovery tests, qualified |
| projectApplication, test-owned work | Optional authoring v1 inside the catalog, up to 32 serialized checkpoints, project/test/draft IDs and version | createDraft, updateDraft, checkpointCapture and commitDraft validate ownership. Recover via workspace and draft. Isolate unreadable bodies, block ambiguous envelopes and permit separate valid catalog reads. | G–K and N, corrected |
| Commit reconciliation | Up to 64 receipts in the same envelope | Match draft, project, version and previous revision. A matching retry returns the original receipt. Eviction ends this guarantee. A receipt records a past commit even if the test was subsequently removed. | K and eviction regression, corrected |
| src/sidepanel/project-workspace.ts and projects.tsx | Mounted panel subscribes before refresh. In-memory snapshot, selection, forms, JSON buffers, preview | Storage changes trigger rereads. Request tickets suppress superseded reads, higher revisions win, draft-only notifications preserve project identity. Errors surface to the panel. Refresh before retry. No automatic merge. | D–F, T, missed and duplicate event tests, qualified |
| page-workspace.tsx, test-editor.tsx and project tools | Pages, elements, tests, workflow and dataset definitions belong to the catalog. Editor overlays belong to an acknowledged draft or remain transient. | Application commands check references and versions. Rebase checks test/workflow and edited dataset digests. Review changed dependencies. Unsaved text and undo history can be lost. | H, O–Q, inspector and X.2D, qualified |
| workflow.tsx and core/test-capture.ts | Owned captures use the checkpoint. Separate window recording uses chrome.storage.session pom.projectRecording.v1.&lt;window&gt; with owner, tab, origin and validated workflow. | Persist accepted steps. Session recovery checks scope and lease and offers interrupted review. On failure keep the panel open. No continuation of live ports after shutdown. | I and inspector, bounded |
| src/background/index.ts, content scripts | Worker configures toolbar on installation. Content sends observations. Neither owns a project. No independent popup catalog. | Reopen the panel and reestablish live document/recording connections. DOM handles, permissions in use and overlays are transient. | A–C and inspector, qualified |
| src/sidepanel/index.tsx, generation.tsx, workflow.tsx and pytest.tsx | Independent local keys locatorSettings, generationProfiles, workflowDraft and pom.pytest.draft.v1 | Explicit standalone saves or preferences with their own readers. No catalog lock, merge or project backup guarantee. Standalone imports cannot replace a project via hydration. | Separate contracts, outside project concurrency guarantees |
| projects.tsx backup and applyCatalog import-project | User file carries schemaVersion and one committed project | Validate before inserting a fresh owner. No checkpoints, receipts or automatic migration. Inspect the refreshed library after an uncertain response. Reimport at a new revision intentionally creates another copy. | R–S, qualified |
| src/core/project.ts and python-package.ts | Derived dependency queries, ordered plans, class and import mappings, previews, manifests and packages | Recompute from validated current definitions and scope. No stored execution plan or cache can supersede them. Invalid references stop validation. | O–W, qualified |
| Exported Python invocation and external pytest | Runtime values, pages, artifacts, paths, worker outcomes, reports and history stay outside extension authoring storage | Each row owns its runtime lifetime. Clean temporary artifacts on success and handled failure. External JUnit stays with the runner. | V–X, qualified |

### Recovery decisions

On revision or draft conflict, refresh, inspect the retained work and explicitly retry or rebase where supported. An editor whose test or shared workflow changed requires review. A missing target requires repair or an explicit discard decision. Never infer a replacement from a label. A rejected quota write requires space or a smaller change. On unknown acknowledgement inspect current state first, using the identical commit request for receipt reconciliation. Preserve invalid input for recovery. A project backup protects committed definitions only. No draft backup, cross-device synchronization or historical schema migration is implied.

## Defect and remediation inventory

All five cases failed before production edits in focused run `c7e65edd5b8746ab98375c361fc1db3f` and passed after correction in `f7755d642109438b8145bd2fb6d07278`. An earlier fixture omitted the authoring schema marker and was corrected before establishing the failure. The fixes are confined to src/application/projects.ts. All cases remain in tests/project-application.test.ts.

| Defect | Severity and exposure | Cause and correction | Result |
|---|---|---|---|
| Duplicate checkpoint IDs | High, ambiguous draft mutation and potential loss | First match could commit while another checkpoint survived. Require unique addressable IDs before mutation. | Blocked, raw state preserved |
| Checkpoint and receipt share an ID | High, false success with pending draft | Retry looked up a receipt first. Check both collections for collisions. | Recovery required |
| Future receipt | High, false acknowledgement | Counter shape alone allowed impossible revisions. Require a positive revision at most the catalog revision. | Recovery required |
| Exhausted checkpoint version | High, unreadable persisted draft | Post-write validation was too late. Reject unsafe increments before serialization or writing. | Capacity error and zero writes |
| Quota reported as uncertain persistence | Medium, misleading recovery instruction | Generic catch obscured quota errors. Recognize quota exceptions and messages, return sanitized review guidance. | Generic rejection remains separate |

The first four require inconsistent or extreme input. No occurrence in user data was established. No ordinary concurrent silent overwrite or duplicate creation was observed. Existing locking, revision checks and commit ownership remain in place.

## Scenario results and guarantee matrix

Browser means real Chromium with an isolated persistent profile and the extracted extension. The test opens sidepanel.html in separate pages. The packaged UI handles import, backup and preview. A test-only in-memory bundle of the same application adapter issues precise commands in those pages. Worker lifecycle uses CDP. Fault means a controlled storage boundary in that context. Unit means a separate application contract or synthetic store. Export means real generated Python against loopback Chromium. No generated source was edited.

| Scenario and starting state | Operation or failure boundary | Expected guarantee and observed result | Evidence and limit |
|---|---|---|---|
| A, revision 6 and three drafts | Enable developer mode in the disposable profile, call chrome.runtime.reload, observe context invalidation and reactivation | Same complete record in a new panel | Browser, unpacked Chromium |
| B, same profile | Close persistent context and launch again | Revision, owner IDs, definitions and checkpoint bodies identical | Browser, orderly shutdown |
| C, worker running | Stop worker and observe stopped then running | Record unchanged, no worker replay required | Browser, explicit CDP start |
| D, two hydrated panels | One writes while the other shows a preview | Other panel drops stale preview and reads current definitions | Browser, eventual invalidation |
| E, stale name edit | Retry revision 1 after revision 2 | Conflict, Reports survives | Browser, explicit user resolution |
| F, independent name and base variable | Pause first set, observe queued Web Lock request, release | One succeeds, second conflicts. Refreshed retry retains both at revision 3. | Browser plus barrier, no merge |
| G, original and restored projects | Restart with two tests in one owner and the same nested ID in another | Three distinct draft IDs reopen under the right owners at versions 0, 2 and 0 | Browser, acknowledged saves |
| H, old editor | Another context edits the same test at revision 7 | Both stale commit and unsafe rebase rejected. Original draft retained. | Browser, conservative conflict |
| I, open recording | Close producing page after checkpoint, then restart | One sanitized step remains with the second test. Inspector also covers live interruption and limit. | Browser and unit, no unacknowledged tail |
| J, ready draft at version 3 | Close writer before storage set | Revision 7 and all four checkpoints remain, no partial test | Browser plus fault |
| K, same commit | Close after actual set before return, retry in a new page | Revision 8, one new test, one receipt, three unaffected drafts, no duplicate | Browser plus fault. Unit proves 64-entry retention and safe refusal after eviction. |
| L, intact record | Inject QUOTA_BYTES and unit DOMException | No change. Sanitized quota guidance. | Fault and unit, no physical disk exhaustion |
| M, intact record | Reject set or cancel lock acquisition | No partial write. Refresh on uncertainty. | Fault and unit, no blind retries |
| N, malformed project or unsupported version | Attempt mutation in disposable profile | Rejection preserves the exact input. Ambiguous history blocks writes. | Browser negative fixtures and unit |
| O, two consumers share a broken locator | Repair by element ID in peer panel | Only two selector occurrences change, both tests affected. Recovered exports execute. | Browser and export |
| P, repeated workflow and typed dataset | Restore and lower again | Distinct occurrences, variants and bindings preserved. Both rows execute per test. | Browser and export |
| Q, referenced page and draft target | Request dependent deletion. Separately remove an eligible test backing a draft. | Page deletion refused. Reopened orphan reports test-missing and rebase fails without substitution. | Browser and synthetic expiry.mjs |
| R, committed project | Actual backup download and panel import | New project UUID, identical nested identities. Execute from recovered copy. | Browser and export |
| S, existing library | Reject unsupported and dangling-reference imports, inject quota on import | No new project or lost checkpoint | Browser and unit, no import receipt |
| T, open preview | Repair from another page | Stale preview detached. Recompute affected membership from current page UUID. | Browser, no assertion of immediate delivery |
| U, restored owner | Lower before and after restart | Same full plan. Original to copy differs by owner after accounting for deliberate edits. | Browser snapshot and production lowering |
| V, interleaved definitions | Execute sync and async with two documents | Expected ordered events and comparison. Wrong checksum stops before second download. | Export, both modes |
| W, shared page | Generate selected, affected and full independently | One canonical class per referenced page in every archive | AST, manifest, export |
| X, committed record | Inspect storage and backup, execute externally and compare | No runtime writeback or synthetic private markers, reports external | Browser, unit, export. Synthetic coverage only. |
| Y, stable state | Open fresh panels repeatedly and retry receipt | No changes to revision, IDs, checkpoints or test count | Browser, bounded retry |
| Z, project from normal import | Combine peer changes, backup, interrupted edits, recovery and execution | Full lifecycle succeeds using validated current state | Browser, fault, export. No claim of full future editor parity. |

## Qualification evidence

[ENG-001A reconciliation](../../engineering/token-efficiency/eng-001a-discovery.md) confirms 348 current-source core passes for X.5. The original runner counts below are retained for provenance.

The baseline and final counts below exclude filtered runs. Current-source units are a subset. The default Vitest discovery also executes 492 older copies under .venv. Comparing only the current tests directory avoids interpreting those as additional coverage.

| Suite | X.4F passes | X.5 passes | Unexpected failures | Skips |
|---|---:|---:|---:|---:|
| Default Vitest | 625 | 631 | 0 | 0 |
| Current tests directory | 133 | 139 | 0 | 0 |
| Extracted extension Chromium | 67 | 68 | 0 | 0 |
| Python runtime | 124 | 124 | 0 | 1 |
| Verification processor | 17 | 17 | 0 | 0 |
| External generated pytest, separate | 150 + 14 expected failures | 182 + 16 expected failures | 0 | 0 |

The single Python skip is unavailable Windows symlink creation, confirmed in pytest.xml. The final gate used `.venv/Scripts/python.exe scripts/verify.py run full --max-skipped 1` with POM_EXTENSION_DIR resolved to `release/pom-014x/x5/extracted`. Full run IDs under release/verification are listed below.

| Check | Run ID |
|---|---|
| Unit | 2f9b2eaa1d444725a945dc3fb6ea0658 |
| TypeScript and production build | e57966e1b4f847f9aebc7b2742508923 |
| Ruff lint | 2b13e69231d146dba8bea8d8b533e994 |
| Ruff format | 427b991dfac1497aac51520222a5bfc4 |
| Python | f6c216c2299440fc82b8d42c37b8018a |
| Exact-package Chromium | 47a9e1e6ef734437b0ef673346ac758b |

A preliminary gate flagged Python helper formatting (e1401f571e1047099159492ea145c0b1). Formatting was corrected before repeating the full gate. Receipt eviction also passed focused run c56862becaa7449e95d72b46875c2aee. TypeScript passed standalone run 3a8039772c6846dda9fdb22969784737. The initial unpacked reload harness exposed Chromium's unsupportedDeveloperExtension status. The final test uses a disposable profile with developer mode enabled and observes the prior context becoming invalid and the extension becoming enabled again.

Local engineering package `release/pom-014x/x5/extension.zip`, SHA-256 `deb32c4190ea61c152ba11c0f63b43db044ae5fa0f76550adfa02a299b3d6a3a`. The retained qualify.py uses the release allowlist and checks CRC, all ten members, extracted bytes and rebuilt dist. The test harness never edits this extraction.

### Regeneration and shared Page Objects

The browser evidence root is `release/verification/recovery-2MZ9dJ`. The original owner 5f3c3e30-3c06-4aab-a3bd-e52202eafc1e and restored owner 32f4a1f6-d0a2-4c8d-87e1-e20a422dc524 share nested page b0eb4081-c2ef-4790-b763-d320821ee7a4 within their separate scopes. The repair changes #obsolete to #progress exactly twice in the plan. Resetting the temporary base variable for the loopback fixture is a separate command. The restored full plan matches the pre-restart plan byte for byte. Commit receipt ac441491-7eab-4b50-a6c9-f9e04aba00c7 identifies version 3, revision 8 and exactly one new test in the original owner.

The browser test invokes the production readLibrary, affectedTests, resolveSuite ordered path, generateProject and pytestPackageZip from the recovered state. It does not use the old preview or reconstruct Python itself. Each interleaved case has two distinct workflow calls. The sequence is action, download, validation, action, download, validation, comparison, revalidation, fill, click and waiting assertion. Both typed variants run, including zero. The observable requests are PDF, XLSX and finish. A wrong checksum yields only the PDF request. The checker compares embedded cases against the full ordered case data, verifies shared class ownership and member dispatch by AST, checks support files and compares archive bytes with executed files.

| Recovered scope | Tests | Page IDs | Classes | Sync | Async |
|---|---:|---:|---:|---|---|
| Selected | 1 | 1 | 1 | 2 pass, 1 intended failure | 2 pass, 1 intended failure |
| Affected | 2 | 1 | 1 | 4 pass | 4 pass |
| Full | 3 | 1 | 1 | 5 pass | 5 pass |
| Multiple selected, reversed | 2 | 1 | 1 | 4 pass | 4 pass |
| Workflow-free project | 1 | 1 | 1 | 1 pass | 1 pass |

The first three use reports.ReportPage. The last two use the renamed SummaryPage in an additional application-level matrix seeded with the restarted snapshot. That matrix submitted ordinary replace-project commands with a rejecting store, successful retry, stale competitor and fresh application read. Its 16 cases cover page and element rename, URL edit, creation and deletion, variant and column edits, dataset duplication, workflow step editing and duplication, dependent deletion rejection and removal of reusable workflows. These are controlled application tests, separate from the browser lock race. The action-only case needs no download directory. All modes leave no invocation artifacts in the checked temporary roots.

### Retained local evidence and reproduction

- Under release/pom-014x/x5, package.log, package.json, current-unit.json, processor.xml, logs and exit files retain the independent checks. Use `node node_modules/vitest/vitest.mjs run --dir tests` and `.venv/Scripts/python.exe -m pytest tests/verification -q` with fresh output paths.
- The permanent tests are [recovery.browser.ts](../../../tests/browser/recovery.browser.ts), [ordered-fixture.ts](../../../tests/browser/ordered-fixture.ts), [check_ordered.py](../../../tests/browser/check_ordered.py) and [project-application.test.ts](../../../tests/project-application.test.ts). After building, use the same package setting with `.venv/Scripts/python.exe scripts/verify.py run browser --match "qualifies persistent authoring" --min-executed 1 --max-skipped 67`. The other 67 are filtered in that focused run.
- Recovery artifacts include initial, repaired, backup, checkpoint, restarted, ready, pre-write-interruption, committed and after-runtime JSON, plans, ZIPs, extracted manifests and code, events, XML and logs. recovery-hashes.json records file digests. The checkpoint and restarted records match exactly, as do ready and pre-write-interruption, and committed and after-runtime. Local and session storage and the portable backup were checked for synthetic markers. The runtime checker checks private operands, keys, digest and temporary path in output. No execution state or run history was found. These checks do not establish universal absence of sensitive user-authored text.
- Prior matrices were regenerated in release/verification/shared-pages-WHerk5 and ordered-6f5eha and the local x5 scope and repeat folders. audit.py checks 44 ZIPs and 58 JUnit reports. The external count covers the named matrices only. Nested launches in other browser tests are not counted again.
- Supplemental local harnesses include domain.mjs, domain.py, expiry.mjs and import.mjs. The first pair uses the restarted record. The expiry check uses the preliminary run recovery-E8A0ra and also demonstrates a deleted target. The import check rejects null, schema 2, malformed project and duplicate test IDs. A pre-write failure and quota rejection retain the whole record. Post-write acknowledgement loss leaves one new project and a stale retry conflicts. See domain/events.json, domain/results.json, expiry.log, import.log and import-reconciled.json. Run copies with fresh evidence roots and the new browser output directories to avoid replacing prior evidence. These local helpers and generated artifacts are ignored by Git.

## Architecture comparison

ARCH-001 through ARCH-012 used comparable code-only snapshots of src, tests, companion and scripts in graphify-out/pom-014x4f and pom-014x5. Source ZIPs, hashes, bounded depth-one queries for projectApplication, persist and readCheckpoint with budget 1500, and import-comparison.json provide provenance. Graph nodes changed from 1,651 to 1,662 and edges from 5,772 to 5,831. The independent relative TypeScript import scan changed from 442 to 449 edges. Eight additions and one removal are test-only. All 19 cycle-participating edges predate this delta. No new cycle or production import appeared.

Source review traced storage invalidation to useProjectWorkspace, command checks to projectApplication, and recovery through readLibrary, project dependency queries, lowerOrderedSuite and the shared renderer. The application boundary now rejects ambiguous history and unsafe checkpoint advancement and distinguishes quota failures. No lock, storage, renderer, schema, identity or dependency direction changed. The ordered test producer was factored out for reuse. Graph edges alone cannot establish browser ordering, generated Python behavior or durability.

## Closure assessment

The architectural foundation through X.5 is qualified. X.1 identified the boundaries. X.2 absorbed applicable X.3 identity, binding, dependency and lifecycle work. X.4A through X.4D cover canonical order, invocation-owned values and artifacts, interleaved consumers and nested typed bindings. X.4D.1 preserves one class per page identity. X.4E moved both production renderers and X.4F retired terminal project conversion. X.5 qualifies the recovered inputs to that same pipeline. No known unresolved supported-path data loss, corruption or silent overwrite blocks this handoff.

The [roadmap](implementation-roadmap.md#pom-014x-implementation-order) also lists X.6 with X.7 parity and X.8 through X.10 product, release and traceability gates. The entire roadmap cannot be marked complete on this evidence. The combined workflow-free editor journey, manual-file conflict and export parity work, clean-commit release and final product audits remain open. The historical recorder-limit incident remains unattributed despite passing bounded recording regression.

## POM-014I resumption

Resume integrated assertions and data authoring. No X.5 prerequisite remains. The [earlier I report](pom-014i-completion-report.md) predates stable dataset IDs and interleaved project execution. Do not reimplement those capabilities. First expose remaining structured PDF text, workbook table, range and keyed comparison controls and per-artifact expectations using test-owned drafts. Then cover typed source, optional and default authoring where supported, showing validation and recovery diagnostics at the relevant controls. Finally prove the full workflow-free editor journey through shared discovery, checkpoint recovery, ordered assertions, both generated modes and external JUnit. Preserve occurrence identity, explicit rebinding, current revision checks, value-blind recording, affected-test selection and one class per page. Keep stale edits, fault, privacy, standalone and generated-runtime regressions in the gate.

## POM-014J backlog

- Improve storage usage guidance and proactive capacity warnings. Rejected writes already preserve the last acknowledged state.
- Improve unreadable-checkpoint inspection and guided export or repair. Current readers isolate or block unsafe state and preserve the record.
- Evaluate longer receipt reconciliation and clearer uncertain-import guidance. Evicted commits cannot replay automatically and stale imports require review.
- Expand stress and abrupt shutdown testing across additional browser versions. Existing evidence covers controlled write boundaries and orderly profile restart. It gives no guarantee for OS-level crashes, user-cleared storage or unsupported payloads.

These are hardening opportunities. No implementation of I or J is included.
