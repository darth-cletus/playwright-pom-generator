# Target end-to-end acceptance strategy

These scenarios are target acceptance tests. Each points to a baseline seed rather than asserting that target behavior already passes. A line number refers to tests/browser/inspector.browser.ts. Use normal browser UI controls and disposable profiles wherever possible. Use synthetic fixture data and isolated authoring backups. For every failure retain the exit code, sanitized trace, screenshot where appropriate, and the scenario's specific diagnostic. Run focused stages before full unit, browser, companion/document and exact-candidate suites on the release matrix.

## E2E-001 Create project

- **Preconditions, data and fixture** Empty catalog and two named synthetic projects.
- **Actions and expected UI** Create Search QA and select it. Project header and empty Tests view.
- **Domain and persistence** New project UUID and active selection. Catalog revision and project persist.
- **Generated artifacts** None.
- **Assertions and diagnostics** Assert distinct IDs and reload; report storage/revision on failure.
- **Reuse or extend** 327.

## E2E-002 Record first test

- **Preconditions, data and fixture** Search and results fixtures, empty project, laptop variant.
- **Actions and expected UI** Create empty test, record fill/click/result target, stop. Test owns timeline throughout.
- **Domain and persistence** Draft orders actions under test ID. Commit one reviewed case plus referenced artifacts.
- **Generated artifacts** Case contains ordered workflow.
- **Assertions and diagnostics** Observe owner and steps after navigation; attach sanitized sequence on failure.
- **Reuse or extend** 130,327.

## E2E-003 Discover pages and targets

- **Preconditions, data and fixture** Empty library and two authorized routes.
- **Actions and expected UI** Record interactions on both pages and review additions. Shows two page proposals and target locators.
- **Domain and persistence** Two PageModels and stable element references. Single catalog commit.
- **Generated artifacts** No unresolved selectors in export.
- **Assertions and diagnostics** Inspect both routes and target IDs; print reviewed proposal if unexpected.
- **Reuse or extend** 130.

## E2E-004 Add assertion while recording

- **Preconditions, data and fixture** Active result route; synthetic visible status.
- **Actions and expected UI** Select current target and append visibility check. Assertion shows at insertion position.
- **Domain and persistence** Typed assertion with target ID. Saved with the reviewed case.
- **Generated artifacts** Playwright assertion at expected position.
- **Assertions and diagnostics** Passing and failing replay differ at assertion; inspect sanitized timeline.
- **Reuse or extend** 877.

## E2E-005 Generate first test

- **Preconditions, data and fixture** First project test and complete references.
- **Actions and expected UI** Preview selected test then export. Shown scope and ready status.
- **Domain and persistence** Resolved closure pinned to revision. Project remains at committed revision.
- **Generated artifacts** Test, page/workflow module, fixture and manifest.
- **Assertions and diagnostics** Verify package contents and actual pytest pass; retain ZIP manifest on failure.
- **Reuse or extend** 130,327.

## E2E-006 Record second test reusing pages

- **Preconditions, data and fixture** Prior test and both saved pages, monitor variant.
- **Actions and expected UI** Record new test on same routes. Shows reused targets and no unrelated additions.
- **Domain and persistence** Second test shares page/element IDs. Select new dataset and commit second case.
- **Generated artifacts** Two independent tests use shared locators.
- **Assertions and diagnostics** Compare saved IDs and counts; report match evidence on failure.
- **Reuse or extend** 275,327.

## E2E-007 Extend saved page

- **Preconditions, data and fixture** Existing page and new optional control.
- **Actions and expected UI** Interact with newly shown control and approve addition. New element on known page highlighted.
- **Domain and persistence** Same page ID and new element ID. Old element values and IDs unchanged.
- **Generated artifacts** Selected test receives new target.
- **Assertions and diagnostics** Compare catalog before/after and generated target; export sanitized diff on failure.
- **Reuse or extend** 130; project.test.ts.

## E2E-008 Discover logical page

- **Preconditions, data and fixture** Same path with two states and stable sentinels.
- **Actions and expected UI** Transition state and exercise new state-specific control. New logical page proposal with state evidence.
- **Domain and persistence** Distinct page ID and matching rule. Existing route record unchanged.
- **Generated artifacts** Replay uses state-specific target.
- **Assertions and diagnostics** Assert no conflation by URL; retain resolver choices on failure.
- **Reuse or extend** 275; new fixture.

## E2E-009 Resolve ambiguity

- **Preconditions, data and fixture** Overlapping patterns and repeated button fixture.
- **Actions and expected UI** Record then choose correct page and element. Unresolved remains visible and save/generation explained.
- **Domain and persistence** Explicit binding replaces unresolved entry. Only chosen stable IDs committed.
- **Generated artifacts** No fallback to unrelated candidate.
- **Assertions and diagnostics** Reject until explicit decision; record candidate IDs and reason.
- **Reuse or extend** project.test.ts.

## E2E-010 Save complete project

- **Preconditions, data and fixture** Draft contains workflow, assertion, dataset and proposal.
- **Actions and expected UI** Apply review and commit. Successful revision and saved status.
- **Domain and persistence** All references resolve atomically. Complete project graph stored.
- **Generated artifacts** None until export.
- **Assertions and diagnostics** Inject a rejected write and retry; compare persisted state.
- **Reuse or extend** 130.

## E2E-011 Browser restart

- **Preconditions, data and fixture** Committed project, separate dirty capture checkpoint.
- **Actions and expected UI** Close and relaunch same Chromium profile. Project data available; recovery follows policy.
- **Domain and persistence** Saved IDs survive process lifetime. Catalog data intact.
- **Generated artifacts** None.
- **Assertions and diagnostics** Verify profile and backing revision; report actual recovery status.
- **Reuse or extend** 327.

## E2E-012 Reopen saved project

- **Preconditions, data and fixture** Two projects in restarted profile.
- **Actions and expected UI** Open Search QA and select saved test. Right project/test shown.
- **Domain and persistence** Selection IDs match scope. Active project restored/persisted as specified.
- **Generated artifacts** None.
- **Assertions and diagnostics** Assert cases and page IDs belong to intended project.
- **Reuse or extend** 327.

## E2E-013 Record more after reopen

- **Preconditions, data and fixture** Reopened project and reusable artifacts.
- **Actions and expected UI** Capture second test after restart. Reused pages identified during capture.
- **Domain and persistence** New case links existing targets. Incremented revision only in owner project.
- **Generated artifacts** Suite contains both tests.
- **Assertions and diagnostics** Compare project backup and generated case count; retain manifests on failure.
- **Reuse or extend** 130,327.

## E2E-014 Extend existing test

- **Preconditions, data and fixture** Existing three-step search case.
- **Actions and expected UI** Select middle/end insertion point and record addition. New steps appear at chosen anchor.
- **Domain and persistence** Existing entry IDs preserved, append/insert ordered. One reviewed save.
- **Generated artifacts** Replay includes revised sequence.
- **Assertions and diagnostics** Assert order and untouched historical steps; output timeline on failure.
- **Reuse or extend** new test-centric scenario.

## E2E-015 Repair shared locator

- **Preconditions, data and fixture** Two tests use same changed fixture button.
- **Actions and expected UI** Update existing element from scanned replacement and regenerate. Affected tests listed; repair confirmation.
- **Domain and persistence** Locator changes on shared element ID. Stable reference edges preserved.
- **Generated artifacts** Affected package contains both updated tests.
- **Assertions and diagnostics** Old package fails cleanly and regenerated package passes.
- **Reuse or extend** 327.

## E2E-016 Rename page

- **Preconditions, data and fixture** Referenced saved page.
- **Actions and expected UI** Rename and reopen dependent tests. New name shown, same dependents.
- **Domain and persistence** Name changes, ID stable. Committed once.
- **Generated artifacts** Targets still resolve and execute.
- **Assertions and diagnostics** Assert relationship equality and runtime result.
- **Reuse or extend** 327.

## E2E-017 Guard referenced deletion

- **Preconditions, data and fixture** Referenced page/element and separate unreferenced object.
- **Actions and expected UI** Attempt to delete both. Referenced deletion blocked; dependent tests shown.
- **Domain and persistence** Only unreferenced object removed. Committed graph remains valid.
- **Generated artifacts** Remaining cases export.
- **Assertions and diagnostics** Assert write absence for blocked action and order atomicity.
- **Reuse or extend** 327; project.test.ts.

## E2E-018 Export complete executable suite

- **Preconditions, data and fixture** Two cases and multiple variants; sync, async and fixture profiles.
- **Actions and expected UI** Select suite, preview then export each supported mode. Scope/profile and readiness visible.
- **Domain and persistence** Resolve variants/targets from pinned project. No authoring graph mutation.
- **Generated artifacts** ZIP with allowed paths, requirements and manifest.
- **Assertions and diagnostics** Inspect inventory and protect manual files; retain package details on failure.
- **Reuse or extend** 130,327.

## E2E-019 Execute exported automation

- **Preconditions, data and fixture** Extracted suite and environment variable fixture.
- **Actions and expected UI** Run generated pytest outside the extension and verify its standard JUnit output in the execution harness.
- **Domain and persistence** Manifest IDs stay stable. The authored project remains independent of external test results.
- **Generated artifacts** Pass and deliberate-fail JUnit.
- **Assertions and diagnostics** Check exit codes and test counts; capture redacted stdout.
- **Reuse or extend** 327,604.

## E2E-020 Import into fresh installation

- **Preconditions, data and fixture** Fresh profile and valid baseline backup with two tests.
- **Actions and expected UI** Import backup. Shows new copy and understandable validation.
- **Domain and persistence** Preserve internal links under scoped new project identity. Imported project stored without overwriting any existing one.
- **Generated artifacts** Equivalent executable choices.
- **Assertions and diagnostics** Compare normalized graph and failed malformed import leaves catalog intact.
- **Reuse or extend** 327; add fresh profile.

## E2E-021 Extend imported project

- **Preconditions, data and fixture** Imported copy and new fixture route.
- **Actions and expected UI** Record or add a new test and commit. New test associated with imported copy.
- **Domain and persistence** Stable prior IDs and new reviewed additions. Independent catalog revision.
- **Generated artifacts** Complete updated ZIP.
- **Assertions and diagnostics** Assert original backup/source project unchanged.
- **Reuse or extend** 130,327; combine in new journey.

## E2E-022 Switch views during recording

- **Preconditions, data and fixture** Capture active in selected test.
- **Actions and expected UI** Visit Pages and Project, return to Tests. Status stays visible and ownership unchanged.
- **Domain and persistence** One capture session and continuous timeline. No writes from view switching.
- **Generated artifacts** None until saved.
- **Assertions and diagnostics** Verify no duplicate starts and actions retained; log view and session timeline.
- **Reuse or extend** new shell scenario.

## E2E-023 Worker suspension/restart

- **Preconditions, data and fixture** Existing extension fixture with retained checkpoint.
- **Actions and expected UI** Suspend/restart background worker during capture or review. Capture continues or clearly interrupts per policy.
- **Domain and persistence** No false new ownership; recoverable checkpoint intact. Existing saved data unchanged.
- **Generated artifacts** Only approved steps replay.
- **Assertions and diagnostics** Capture actual worker lifecycle and listener cleanup; log browser lifecycle events.
- **Reuse or extend** use existing extension reload harness.

## E2E-024 Tabs, popup and frame

- **Preconditions, data and fixture** Explicit authorized same-origin popup/frame and unrelated tab.
- **Actions and expected UI** Capture scoped actions, attach popup, return to opener. Scope and unsupported boundaries visible.
- **Domain and persistence** Ordered document and target references. Only approved scope persisted.
- **Generated artifacts** Popup/frame replay uses correct Page and locator contexts.
- **Assertions and diagnostics** Assert unrelated event excluded; record scope changes on failure.
- **Reuse or extend** 130,222,973.

## E2E-025 Protect captured secrets

- **Preconditions, data and fixture** Synthetic password, token query and private filename.
- **Actions and expected UI** Record inputs and export/import draft or project. Sensitive values absent in review/export.
- **Domain and persistence** Parameter names and sanitized hints only. No sentinel in storage or checkpoint.
- **Generated artifacts** No sentinel in generated code or logs.
- **Assertions and diagnostics** Search redacted artifacts for sentinel and report artifact path only.
- **Reuse or extend** 130,877,999.

## E2E-026 Detect regeneration conflicts

- **Preconditions, data and fixture** Previous export/manifest and manually edited output file.
- **Actions and expected UI** Select regeneration and compare current inputs. Conflict and ownership report with explicit next action.
- **Domain and persistence** Snapshot binds old/new/current hashes. Authoring save independent of destination.
- **Generated artifacts** New ZIP or proposal; existing files unchanged.
- **Assertions and diagnostics** Compare original bytes and identify modified file; retain sanitized diff.
- **Reuse or extend** source review and ZIP tests; new K integration.

Preserve the current manual and recorded two-page tests as compatibility gates. Add the new project-to-test journey alongside them before consolidating helpers. Include standalone sync and async, the configured sync fixture, controlled negative assertions, and release-round-trip evidence. Report native permission, installed-browser and hosted CI gaps separately.
## POM-014B foundation evidence

`tests/test-draft.test.ts` exercises new and existing test ownership, explicit sequence edits, preservation of variants and indexed bindings, staged discoveries and combined preparation, stale revisions and rebase, independent edits and discard, versioned recovery and value-blind serialization. The legacy project fixture reloads as a v1 catalog, resolves to the existing suite model, and preserves stable project artifacts. The browser test named “executes sync and async pytest from a test-owned draft without a reusable workflow” executes both generated profiles against a synthetic local page.

These tests cover the domain portions of test-first authoring and recovery. Full acceptance still requires wiring the catalog command and restart checkpoints, the project shell, and test-owned capture. The application-level scenarios retain their original gates.


## POM-014C foundation evidence

`tests/project-application.test.ts` covers revision checks under a shared lock, successful test/discovery commits, duplicate delivery, ambiguous acknowledgement, stale writers, data-bearing failures, corruption isolation and notification invalidation. The Chromium adapter test persists a reviewed checkpoint, restarts the persistent browser context, exercises lock acquisition timeout and commits from two extension documents. The established panel suites cover existing project recording, authoring, export and reload. The shell, recorder routing and recovery UI still have separate acceptance gates.

## POM-014D shell evidence

The shell browser test covers onboarding, default Tests, keyboard navigation, narrow layout, unchanged revision during navigation, external invalidation and local edit preservation. The durable-draft test also inspects a checkpoint through the shell after restart before exercising concurrency. Existing recording cases verify the relocated strip and review. Browser parity tests use the supported workspace routes to reach retained controls. [Capability parity](ui-capability-parity-matrix.md)

## POM-014E editor acceptance

The packaged editor journey and domain/application tests cover workflow-free creation, shared references, grouped metadata and sequence edits, explicit binding decisions, restart recovery, safe rebase and executable output. The [editor verification](test-editor-verification.md) records which scopes are covered by UI and lower-level tests.

## POM-014F recording acceptance

Exercise the retained transport limit, the new restart and recovery scenario and the two-test workflow-free scenario against the extracted production candidate. The Node fixture stays responsive while generated pytest is executed in a child process. Project application tests simulate acknowledgement loss and verify stable insertion and repeat apply. Per-scenario confidence and gaps belong in the [traceability matrix](requirements-traceability.md).

## POM-014G discovery acceptance

Verify initial page discovery, repeated target reuse, shared extension, approved dynamic routes and ambiguous review in the packaged workflow-free journey. Run the exported and reimported project in both pytest profiles, and use application tests for conflicting discoveries. [G acceptance evidence](automatic-discovery-verification.md)

## POM-014H Pages acceptance

Use the independent maintenance browser journey for manual page and element creation, reviewed discovery, locator counts, usage, deletion, draft isolation and the exported workflow-free test. Retain the G and legacy project generation journeys for shared-reference, backup and external pytest coverage. The JUnit acceptance check is performed externally under ADR-014-015. [H verification](page-workspace-verification.md)

## POM-014I schema v2 acceptance

Current-schema tests cover safe rejection of unsupported data, occurrence identity across workflow invocations, stable lowering after reordering and atomic recovery of dataset and document edits. Dedicated Chromium checks exercise checkpointed PDF and XLSX controls, scalar comparison authoring and generated sync and async pytest with typed environment-backed variants. The intermediate assertion failure cases run externally against the synthetic fixture. The full mandatory workflow-free scenario remains open. [I verification](pom-014i-completion-report.md)
