# POM-014I Integrated Assertions, Test Data, and Canonical Stable Bindings

Historical I assessment. [Resume from the current checklist](pom-014i-resumption.md). Schema, identity and execution findings below describe the original baseline.

**Status: Incomplete.**

## Baseline

The continuation began on `refactor/project-centric-workflow` at `4f05e16` with the H and partial I changes in the working tree. Those changes were preserved. The retained H candidate passed 111 Vitest tests, 60 Chromium checks and 76 Python tests with one symlink skip. Its SHA-256 was `972f6575259521c295791b777ddd9f0dc6a0be8aae0493f3aab404f60f5c6942`. Partial I passed 604 Vitest tests, a 61-test Chromium sweep and three focused Chromium checks. Its development ZIP SHA-256 was `db824d1063d204ae9cd20fd07cc517719f20cbd4b9ca64cb069fb7fb03bdd55e`. [H verification](page-workspace-verification.md)

## Current implementation

- Project libraries, project backups and serialized test drafts use schema v2. A saved test has one ordered sequence. Expanded workflow occurrences combine a workflow invocation ID and a workflow action ID. A direct action uses its entry ID and a fixed direct-action discriminator. Persisted action-targeted checks have their own IDs and reference an occurrence; terminal and cross-document configurations reference producing occurrences. Suite generation derives positions on demand.
- Sequence assertions execute at the authored boundary through the shared Python renderer. Existing supported element and page checks now include presence, absence, value, text containment, checked, enabled, disabled and attribute assertions. Sync and async generation pass the active page to the same assertion callback. A trailing assertion uses the existing terminal assertion phase.
- The integrated editor supports string, integer, decimal and Boolean parameter definitions with UUIDs. Actions and browser assertions can bind those UUIDs. The selected dataset column supplies the environment reference for each variant. Renaming a test parameter changes its generated name while preserving the action, assertion and column references. The generated runner reads runtime values from the environment and validates their textual type before passing them to Playwright.
- Test parameters, variants, terminal file integrity settings, PDF label rules, XLSX cell rules and scalar PDF-to-XLSX comparisons can be saved in a test checkpoint. Review validates the resulting project, including all tests sharing an edited dataset. A committed edit applies test, dataset and staged catalog changes atomically. Variant edits retain a dataset digest for rebase conflict detection.
- Test and draft readers reject unsupported versions. The storage key continues to expose existing records to the version check. The extension does not clear or rewrite an unsupported record during that check. [ADR-014-016](architecture-decisions.md#adr-014-016-clean-break-canonical-project-schema)

## Verification

The schema v2 working-tree archive is `release/pom-014i-schema-v2-allowlist/extension.zip`. SHA-256 is `ee42a48c35a4b6c788c44ab8aaf6f3ced0f9493b75c729ae4def43bb3bc5490e`. The release packager's `create_extension` built it from the working tree at `4f05e16` and packaged the production file allowlist. Its contents match the build byte for byte. The browser harness uses Node 26.13.1, the repository Playwright dependency, and `.venv/Scripts/python.exe` with Python 3.14.0 and Playwright 1.65.2. `release.py prepare` rejected the dirty tree. The clean-commit release gate requires commit authorization.

Vitest passed 606 tests across 114 files, including the test data and artifact checkpoint recovery case and distinct repeated workflow occurrences. TypeScript and the extension build passed. Python passed 76 tests with one symlink skip. Ruff lint and format checks passed. Focused Chromium checks covered generated synchronous and asynchronous automation with two typed variants, passing ordered assertions, failing intermediate assertions, draft PDF and XLSX editing, scalar comparison authoring and preserved source references after insertion. The Graphify comparison found no new cycle-participating imports. [Architecture comparison](graph-analysis/milestone-comparisons/pom-014i.md)

All 63 Chromium tests passed in 238.40 seconds against the extracted allowlist ZIP. The run includes external JUnit checks, saved project import and export, recording and locator maintenance. The cross-document browser case waits for the persisted checkpoint acknowledgement before requesting review.

## Acceptance gaps and J handoff

The implemented scalar comparison and single-file editors cover PDF labels and XLSX cells. Broader text, worksheet, table, range, keyed comparison, per-artifact expectation and runtime orchestration controls are pending. Runtime validation still assumes terminal downloads. Interleaved artifact producers and consumers and multiple independently validated downloads remain open. Dataset columns and variant identifiers remain string keys, and typed bindings currently cover browser inputs and browser assertions. Literal/default and optional value semantics, typed workbook or download expectations, and stable dataset column and variant identities remain open. The full mandatory workflow-free journey has not been completed.

The application retains project revision enforcement, checkpoint versions, explicit rebase and commit receipts. Acknowledged typed parameters, variant mappings and document edits recover through the same serialized draft. Uncheckpointed panel edits remain volatile. Deeper storage fault injection, quota behavior, backup and restore and cross-window recovery remain J work on current schemas. [Roadmap](implementation-roadmap.md)

The historical recorder-limit incident remains unattributed. Chromium regression covers the existing recording journeys. The continuation did not reproduce the historical limit incident or measure a full-workflow performance baseline. [Recorder investigation](recorder-limit-investigation.md)
