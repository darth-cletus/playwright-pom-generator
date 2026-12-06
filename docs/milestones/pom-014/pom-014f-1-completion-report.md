# POM-014F.1 Execution history removal

## Product scope

The extension now manages authored automation definitions and their dependencies. F.1 removes JUnit import, saved runs, comparison, historical status, report export and artifact retention. Generated Python and pytest remain independently executable and pytest still produces standard external JUnit XML. [ADR-014-015](architecture-decisions.md) · [Authoring and execution boundary](authoring-execution-boundary.md)

## Baseline

Work started on `refactor/project-centric-workflow` at `3f49c9ee3874cd952f47a987d323c83b6ee1a551` with B through F in the working tree. Staged edits were limited to `README.md` and the POM-013 and POM-013C verification guides. Unstaged and untracked authoring code, tests, milestone docs and graphs were retained. The F source corpus was hashed before changes and its Graphify outputs and exact ZIP were preserved. Unit tests reran at 109 passing. The F verification records show 59 packaged Chromium passes, the additional existing-test insertion run, widths of 280, 340 and 480 px, and 76 Python passes with one skip. The retained ZIP checksum matched `947c0f7489e00bf783b5a1036fe296d41206ddb6e96ede8da9fdeb7183a7dc07`. [F verification](recording-verification.md) · [Source baseline](graph-analysis/milestone-comparisons/pom-014f-1-baseline.sha256.json)

## Implementation and compatibility

Five reporter modules and one report-specific ZIP wrapper were removed. Project no longer mounts the reporter. Tests, Pages and Project retain authoring validation, recovery and export operations. The shared ZIP writer still exports text sources. The original report subsystem had separate browser storage and no companion endpoints, project commands, shared messages or dedicated npm dependencies. [Baseline inventory](execution-history-capability-inventory.md) · [Consolidation results](execution-history-consolidation-report.md)

The application uses the original project and draft schemas, locks, checkpoint versions and receipts. The existing v1 project projection ignores extra metadata when importing valid authored definitions. Existing IndexedDB run and artifact records remain in the browser profile, and external files are untouched. [Legacy data policy](execution-history-migration-design.md)

## Architecture and evidence

The static TypeScript relationship count fell from 269 to 258. The same eight locator/runtime back edges remain. Graphify extracted six fewer code files and 55 fewer nodes. The verified local package is 200,089 bytes, down from 206,994 in F. Recorder behavior and the historical recorder-limit investigation remain intact. [Graphify comparison](graph-analysis/milestone-comparisons/pom-014f-1.md) · [Recording limit investigation](recorder-limit-investigation.md)

The five removed production modules comprised 648 lines and included three reporting UI components. Two production files were modified to remove the panel mount and report ZIP wrapper. Active access to three report object stores was removed. Zero project storage fields, shared application commands, shared queries, browser messages, companion endpoints or third-party dependencies needed removal. Four reporting-only unit cases and one reporting-only browser scenario were retired. One browser compatibility scenario replaced the latter, and retained browser scenarios gained portable project and external JUnit assertions.

Verification covers exact-package startup and authoring, legacy compatibility, external reporting and retained recovery. All 59 Chromium checks passed. The verification record lists unit and Python results, the sole symlink skip, and the final package checksum. Scope, history removal and acceptance criteria are recorded under their original IDs. [Verification and ZIP checksum](execution-history-removal-verification.md) · [Requirements traceability](requirements-traceability.md)

## Roadmap and G handoff

Future milestones keep execution results and artifacts external. G can extend automatic discovery and reuse using the existing capture ownership, target evidence, draft checkpoint and application commit contracts. These interfaces did not change in F.1. [Updated roadmap](implementation-roadmap.md) · [F integration contracts](pom-014f-completion-report.md)

## Remaining risks and final status

Legacy rows remain subject to browser profile cleanup. The historical recorder-limit issue remains unattributed, and the existing locator/runtime dependency cluster stays tracked. Verification used the packaged Chromium harness and local Python.

**Complete. Ready for POM-014G.**
