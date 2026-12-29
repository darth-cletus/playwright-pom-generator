# Current state

[Documentation index](README.md) · [Product roadmap](roadmap.md) · [Engineering checks](engineering/README.md)

## Source baseline and active work

The redesign replaced the schema 3 product on `refactor/project-centric-workflow` at stage 6, the switch-over. The [redesign plan](redesign/PLAN.md) records each stage, its checks and its open items. Verify Git status before reusing any result. The [qualification history](archive/README.md) describes earlier baselines.

The extension is a single-user test library: it records browser tests, manages them with shared pages, elements and flows, and exports one pytest and Playwright Python project. Projects saved by the schema 3 product are not read or migrated. Download and document checks, the Python companion and repeated components are hidden; their runtime code and tests are kept.

## Decisions and owners

| Area | Repository owner |
| --- | --- |
| Project model, reader, checks, edits, versions and usage | `src/core/library/` |
| Python export, including the editor's previews | `src/core/library/export.ts` |
| Storage, revision checks and locking | `src/application/library.ts` and `src/infrastructure/library.ts` |
| Test library page | `src/app/` |
| Recording | `src/core/library/recording.ts`, `src/background/recording.ts`, `src/content/library-recorder.ts` and `src/recorder/panel.tsx` |
| Side panel home and element finder | `src/sidepanel/` |
| Browser observation and live document lifecycle | `src/content/` |
| Hidden document checks | the Python workers in `src/core/` and the PDF, XLSX and cross-document profiles |
| Engineering verification and release preparation | `scripts/verify.py` and `scripts/release.py` |

[Decision 0016](decisions/0016-redesign-project-library.md) records the redesign's rules. The [project contracts](project-contracts.md) describe the model and export. Earlier decisions and the POM-014 registers describe the schema 3 product and are kept as history; the files they name that were removed are listed in `docs/redesign/removed-at-switch-over.json`.

## Verification on the identified baseline

The redesign plan's stage 6 entry lists the latest counts for the unit, browser, Python and contract suites. Earlier qualification reports, such as [ENG-002](engineering/pom-eng-002-report.md), describe the schema 3 product.

## Open gates and next work

Test import (X7) was added after stage 6. The editor's page copy at each step and the other gaps in the stage 6 final check are open in the [redesign plan](redesign/PLAN.md). [Public release remains no-go](release/readiness.md).
