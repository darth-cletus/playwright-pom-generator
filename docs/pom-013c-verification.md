# POM-013C integrated recording verification

## Baseline and architecture

Started at `50dfe9a` on `feature/POM-013-integrated-test-authoring`, clean and aligned with its tracked remote. The checkout already included the persistent library, manual multi-page composition, named datasets, all three pytest modes, document validation, and offline reporting. The final implementation source revision is `5213f9a9e4e00016e2e8aa32163a2fd0be692f95`. The isolated baseline Vitest run passed 80 tests. The parent milestone recorded 48 Chromium tests against its packaged candidate. [Parent verification](pom-013-verification.md)

The existing content recorder already normalized fresh trusted events, used bounded structural selectors, flushed pending actions at page hide, and observed SPA navigation through the shared application lifecycle. The panel managed one document port at a time and supported explicit same-tab continuation. Automatic continuation, per-step route hints and reviewable new targets were missing. Existing project binding required a single matching saved element or manual target assignment. [Recorder baseline](pom-010-verification.md)

## User workflow

1. Open **Automation projects**, select a project and open the target application. Under **Reusable workflows**, click **Start project recording**. To record directly into a test draft, see [Test-owned recording](milestones/pom-014/test-owned-recording-design.md).
2. Interact with the same-origin application. Document navigation is observed automatically. Wait for the recording status before interacting on a newly loaded document. **Pause project recording** and **Resume project recording** keep normalized actions in order.
3. For a popup, click its opener control and wait for that click to appear, then click **Attach newly opened popup**. Interact with the popup, then click **Close recorded popup and return** to flush its capture and return to the opener.
4. Click **Stop project recording**. In **Record workflow**, approve the recorded targets and name any input parameters. For an observed same-tab transition, keep the default marker, choose a destination wait, or explicitly navigate to its relative path. Use **Review recording targets** to resolve ambiguous bindings.
5. For older library entries that lack matching structural locator evidence, assign the saved target in **Review recording targets**. Enter the workflow name in **Automation projects** and click **Review recorded library changes**. Review the proposed additions and use **Accept changes and save reusable workflow**. This commits the additions and workflow together. Rename saved candidates in the library if useful.
6. Select the saved workflow and click **Create test from selected workflow**. Follow the project test guide to edit dataset variants, add assertions, export the test or suite, and run pytest externally. [Project test guide](pom-013-verification.md#create-a-project-test)

An explicitly selected project owns the recording even when the active project changes. A same-window panel can recover checkpointed steps for that browser session. Recovery is interrupted by design and requires review or manual continuation. The recorder strips URL queries and fragments and continues to capture parameters without reading field values. [Architecture decision](decisions/0015-project-recording.md)

## Requirement evidence

| Requirements | Implementation and tests | Scope |
| --- | --- | --- |
| R01–R03 | `Recorder`, `useWorkflow`, `recordingTargets`, baseline Vitest | Preserved recorder and authoring boundaries. Baseline browser evidence came from the parent packaged run. |
| R04–R08 | `useWorkflow.startProject`, window lease, session checkpoint, project controls | Two-page browser test exercises ownership, pause across document replacement, stop and recovery after panel reload. Browser restart clears the recording checkpoint. |
| R09–R12 | `Recorder`, per-document session and sequence checks, owner tab guard | Existing normalization regressions, unrelated-tab exclusion during real capture, and synthetic fixture data. |
| R13–R18 | `continuation`, `ApplicationLifecycle`, `recordingRoute`, `pageMatchesUrl`, shared navigation renderer | Traditional and SPA fixtures, reviewed destination wait, and named dynamic path segments. Cross-origin continuation and independently replayed history entries remain open. |
| R19–R32 | `recordingProposal`, `recordingTargets`, shared structural candidates and saved model reader | Proposal tests cover ambiguity, exact and pattern associations, deduplication, and source immutability. Browser test saves two candidate pages from an empty library. |
| R33–R38 | `attachPopup`, `closePopup`, opener metadata checks, `workflowModel`, `configuredMethods` | Same-origin opener and child popup verified through sync and async generated projects. Nested, cross-origin, and opener-less targets remain unsupported. |
| R39–R46 | Review controls, `bindRecording`, revision-checked project commit, stable IDs | Approval and parameter review, atomic proposal save, and reload recovery exercised in Chromium. A rejected quota write leaves the project unchanged and preserves the proposal for retry. Custom candidate renaming before acceptance remains open. |
| R47–R52 | `newProjectTest`, `generateProject`, existing pytest pipeline | Real recorded sync and async replay. Parent fixture and locator maintenance regressions preserve the existing path. The two-page recording is also exercised in existing fixture mode. |

## Acceptance scenarios

| Scenario | Evidence and limits |
| --- | --- |
| A | Empty-project two-page recording, automatic discovery, candidate review and sync, async and existing-fixture pytest replay. No manual page creation, reconstruction, individual export, Python assembly, import repair, navigation edits, or generated source edits were required. |
| B | SPA browser scenario reused the saved page and element IDs and added the next page on replay. |
| C | Unit proposal test appends a newly observed target to a uniquely associated saved page and verifies the existing element ID. A separate browser journey remains open. |
| D | Unit resolver rejects overlapping page patterns and accepts an explicitly assigned target. A separate browser journey remains open. |
| E | Unit resolver rejects two same-page elements with an indistinguishable recorded target. The explicit assignment UI uses the same resolver input. |
| F | Same-document History API transition captured and replayed with a reviewed destination wait. Hash-only path association and independent back/forward replay remain open. |
| G | Dynamic path association, origin scoping and overlapping-pattern ambiguity tested through the project resolver. |
| H | Explicit same-origin opener association, recorded popup interaction, closure and return to opener replayed in generated sync and async tests. |
| I | Unrelated same-origin tab interactions excluded during the two-page browser scenario. |
| J | Checkpoint recovery after panel reload. Browser restart and resuming an already attached popup after panel closure remain open. |
| K | Values omitted at capture and project export. Legacy recording privacy regressions also apply. URL paths are retained as review hints. |
| L | Existing parent browser scenario still verifies locator repair and regeneration across stable references. |
| M | A synthetic quota error rejected the catalog write. The browser exported the unchanged project, then successfully retried the same proposal. Crash interruption during a write remains open. |
| N | Switched to another project after recovery and verified the recording could only be reviewed and committed in the original project. |

## Local verification

| Command | Result |
| --- | --- |
| `npm test` in the clean candidate checkout | 82 passed across 16 files. The baseline was 80. |
| `npm run build` | TypeScript checks and the production bundle passed. |
| `npm run test:browser -- -t 'records a project journey'` | Passed the hardened two-page journey, including paused reinjection, checkpoint recovery, project switching, a rejected write and retry, and three generated pytest modes. |
| `python -m pytest -p no:cacheprovider -q --basetemp .venv/pom-013c-python companion tests/pdf tests/xlsx tests/cross-document --tb=short` | 76 passed and 1 skipped. Windows did not permit symlink creation. |
| `POM_EXTENSION_DIR=<extracted ZIP> npm run test:browser` | 51 passed across two files in 193 seconds against the final retained candidate. The three recording scenarios executed six passing generated pytest runs. |
| Ruff check and format check | Passed. |
| `npm audit --audit-level=high` and `python -m pip_audit -r companion/constraints.txt --no-deps --disable-pip` | No known vulnerabilities reported for the checked dependencies. |

A 200-step repeating fixture resolved and prepared its reviewed workflow in 7.67 ms in one local in-memory sample. It retained a single saved page and target. The sample excludes browser IPC, rendering and disk I/O.

## Candidate identity

The clean Windows build used `python scripts/release.py prepare --candidate 1`. The retained bundle is `release/v1.0.0-rc1-5213f9a`. It includes the Chrome ZIP, companion wheel and source archive, SBOMs, notices and checksums. The wheel passed a fresh installation, dependency check and CLI smoke. The archive verifier accepted the exact commit and rejected both a wrong revision and a changed ZIP.

The Chrome archive SHA-256 is `2f1ef3bfe0f2d67a4eccc646b33fba10a559a1c506b045a1b9e8838f7c9100a9`. Rebuilding the extension from the same commit reproduced the identical ZIP.

## Release gates

POM-013C adds no runtime dependencies or manifest permissions. The feature branch remains local. Hosted workflows require explicit push authorization. Installed Chrome and Edge manual acceptance, accessibility review, and the remaining POM-013D, E and F work stay open. The POM-012 public release remains no-go.
