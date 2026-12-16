# Current state

[Documentation index](README.md) · [Product roadmap](roadmap.md) · [Engineering checks](engineering/README.md)

## Source baseline and active work

The documentation review started on `refactor/project-centric-workflow` at `1b52976` with local changes. Verify Git status and the exact package before reusing any result. The older [qualification history](archive/README.md) describes separate working-tree baselines.

The extension scans locally, records reviewed actions, maintains project definitions and exports Python automation. Project authoring uses schema v3, ordered execution and shared Page Objects. [X.5](milestones/pom-014/x5-recovery.md) qualified recovery for acknowledged work. The next feature increment is [POM-014I](milestones/pom-014/pom-014i-resumption.md). It remains incomplete.

## Decisions and owners

| Area | Repository owner |
| --- | --- |
| Project records, ordered actions, stable occurrence references and pytest suite lowering | `src/core/project.ts` |
| Draft validation, sequence edits and discovery staging | `src/core/test-draft.ts` and `src/core/capture-discovery.ts` |
| Catalog commands, checkpoints, revision checks and commit receipts | `src/application/projects.ts` |
| Test and shared target authoring | `src/sidepanel/test-editor.tsx` and `src/sidepanel/page-workspace.tsx` |
| Browser observation, capture and live document lifecycle | `src/content/` |
| Python generation and downloaded artifact validation | `src/core/pytest.ts`, `src/core/python.ts` and the document workers in `src/core/` |
| Engineering verification and release preparation | `scripts/verify.py` and `scripts/release.py` |

ADR-014-015 keeps execution history outside the extension. ADR-014-016 defines the clean-break authoring policy. X.2B advances the catalog, backup and draft payload to schema v3 and adds stable dataset column and variant identifiers. Unsupported stored schemas are rejected without being rewritten. Use the decision log for rationale and the traceability matrix for requirements. [Architecture decisions](milestones/pom-014/architecture-decisions.md) · [Requirements traceability](milestones/pom-014/requirements-traceability.md)

## Verification on the identified baseline

[ENG-002](engineering/pom-eng-002-report.md) qualified 358 core passes (140 units, 68 exact-package Chromium, 124 Python runtime and 26 processor) with one expected Windows symlink skip. External generated runs produced 182 passes and 16 intended failures. [ENG-001A](engineering/token-efficiency/eng-001a-discovery.md) established 354 current-source core passes. Compare maintained suites separately and keep external execution counts outside the core total.

## Open gates and next work

Finish structured editor controls and the combined workflow-free journey. Preserve [recovery guarantees](project-contracts.md#recovery-and-conflicts) and keep the [recorder investigation](milestones/pom-014/recorder-limit-investigation.md) open. The [implementation roadmap](milestones/pom-014/implementation-roadmap.md#pom-014x-implementation-order) tracks export parity, consolidation and product qualification. [Public release remains no-go](release/readiness.md).
