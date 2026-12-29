# POM-014D completion report

## Executive summary

The extension opens to Tests and provides shared Pages and Project workspaces under one project header. The side panel consumes the POM-014C application snapshot and commands. Recording controls and real project ownership remain visible across workspace changes. Project exposes durable draft checkpoints for safe inspection, validation and explicit removal.

## Repository and baseline

Work began on `refactor/project-centric-workflow` at `3f49c9ee3874cd952f47a987d323c83b6ee1a551`, with verified POM-014B/C code and reports already in the working tree. Existing staged edits and the browser Graphify ignore file were preserved. The prior exact C archive passed 53 Chromium tests. The D baseline rerun had 52 passes and one recurrence of the historical recording-limit failure. The C application contracts and validators remain the authority.

## Information architecture

Tests presents the authoritative case library, variants, assertions, suite and workflow controls, and pytest output. Pages presents shared page objects, element dependencies, inspection, locator repair, reusable components and Python output. Project presents catalog operations, backup/import, recovery, reports and advanced JSON. The [information architecture](ui-information-architecture.md) and [wireframes](ui-wireframes.md) distinguish this shell from E and F’s future authoring flow.

## Presentation architecture

`App` continues to own the existing recorder, browser tab state, scan data and generation. It supplies mounted tool slots to `Projects`. Inactive workspace content is hidden, so navigation keeps existing tools and relevant local state without adding subscriptions or rewriting project data. The [presentation inventory](presentation-component-inventory.md) lists the owners.

## Application integration

`useProjectWorkspace` subscribes before loading and uses request ordering to reject delayed results. It reads one catalog and draft inventory, and it keeps the catalog reference stable on draft-only changes. `ProjectEditor` uses scoped commands, artifact IDs and shared C validation. The shell responds to structured conflict and persistence errors. Local project JSON and dataset buffers remain scoped in the mounted panel, so navigation or conflict does not silently reapply or destroy their edits.

## Capability parity

[Parity mapping](ui-capability-parity-matrix.md) covers the relocated catalog, workflows, test cases, scoped page tools, source review, companion, portable suite and document validation, Python/pytest generation and offline reports. Candidate-based editing and the existing independent authoring drafts remain compatible while subsequent milestones verify equivalent paths.

## Recording and recovery

The persistent strip reuses existing recorder ownership, phase and controls. Its review shortcut opens the existing workflow review in Tests. Saving a project recording still requires its originating project. Project exposes persisted checkpoint IDs, state, version, stored counts and recovery diagnostics. Inspection and validation are read-only. Removing a draft or unreadable checkpoint is explicit and confirmed. The shell also surfaces checkpoints whose project was deleted. Dedicated editor/rebase and test-owned capture remain later work.

## Accessibility and responsive layout

The shell uses a labelled selector, native workspace buttons, visible focus and appropriate status or alert roles. Its Chromium scenario exercises keyboard selection and single-column overflow at 280, 340 and 480 pixels. It verifies the workspace revision remains unchanged, and that an old read does not override the later project update or replace a local edit. Installed-browser and assistive-technology checks are outside this fixture run. [Evidence](ui-accessibility-and-responsive-verification.md)

## Requirements coverage

The [traceability matrix](requirements-traceability.md#pom-014d-shell-verification) records 40 D requirements, 24 end-to-end acceptance paths and 12 D architecture checks. Deeper product requirements retain their E/F and later acceptance gates.

## Architectural comparison

Graphify 0.9.127 compared the C and D code-only worktrees. TypeScript source analysis found 59 modules and 229 internal dependency edges before, and 62 modules and 238 edges after. All eight observed DFS back-edges were unchanged. The new shell introduces no project storage writer. [Commands, scope and findings](graph-analysis/milestone-comparisons/pom-014d.md)

## Verification results

| Check | Result |
| --- | --- |
| Vitest | 103 unit tests passed. |
| Build | TypeScript and production bundling passed. |
| Chromium | All 54 passed against the final extracted extension archive, including workspace navigation, checkpoint recovery, reproduction of retained workflows, and the recording-limit assertion. |
| Python | 76 passed and one Windows symlink test skipped. |
| Ruff | Lint and format checks passed on the 27 CI-covered Python files. |
| Packaging | The release helper verified the extension file allowlist and manifest for `release/pom-014d-verified/extension.zip`. SHA-256 `23be8ed32ff053eb2153872dd17d038adb707c97564582c6cacfb222e3618de6`. |
| Documentation | JSON requirements, source paths and milestone links verified. |

The initial migration runs identified stale test navigation, a sticky header intercepting pointer interaction at small widths, and status assertions that needed to target the new feedback structure. Those findings were addressed by the revised workspace routes and header layout. The recorder limit assertion was retained. POM-012 remains no-go.

## Technical debt and risks

The sectional compatibility editor and existing project recording remain in service while E and F establish equivalent routes. Local form edits are session-scoped. Only versioned checkpoints already acknowledged by the application can be recovered after restart. [Debt register](technical-debt-register.md) · [Risk register](risk-register.md)

## POM-014E handoff

Use the `Projects` Tests workspace and its project/test IDs, the read and command surface in `useProjectWorkspace`, and `projectsApplication` for typed test and draft operations. Keep candidate state scoped to the selected project, base catalog revision and checkpoint version. Retain current test, workflow and export controls until parity. For F, extend `RecordingContext` with the test-owned draft and capture session, while keeping the actual browser transport in App. [Workspace integration contract](workspace-integration-contract.md)

## Deliverables

| Files | Purpose |
| --- | --- |
| `src/sidepanel/index.tsx`, `src/sidepanel/projects.tsx`, `src/sidepanel/workflow.tsx`, `style.css` | Shell routing, project editor placement, retained review and responsive layout. |
| `src/sidepanel/project-workspace.ts`, `src/sidepanel/recording-context.tsx`, `src/sidepanel/draft-recovery.tsx` | Snapshot and feedback hook, persistent recording context and recovery surface. |
| `tests/browser/inspector.browser.ts`, `tests/browser/locators.browser.ts` | Shell, restart and parity checks on workspace entry points. |
| [Shell design](extension-shell-design.md), [workspace contract](workspace-integration-contract.md), [component inventory](presentation-component-inventory.md), [capability parity](ui-capability-parity-matrix.md), [accessibility](ui-accessibility-and-responsive-verification.md) | Implemented presentation contracts and verification scopes. |
| [Architecture](target-architecture.md), [decisions](architecture-decisions.md), [state](state-management-design.md), [navigation](ui-information-architecture.md), [wireframes](ui-wireframes.md), [workflow](workflow-design.md), [consolidation](consolidation-analysis.md) | Updated canonical UI and architecture documentation. |
| [Traceability](requirements-traceability.md), [debt](technical-debt-register.md), [risk](risk-register.md), [roadmap](implementation-roadmap.md), [acceptance](acceptance-test-strategy.md), [index](README.md) | Status, machine-readable companions and acceptance evidence. |
| [Graph comparison](graph-analysis/milestone-comparisons/pom-014d.md) | Before/after Graphify and source evidence. |

## Final status

Complete with documented nonblocking limitations. The verified shell and workspace contracts are ready for POM-014E.
