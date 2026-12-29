# Consolidated requirements

The primary path starts with an active project and selected test, including a new test draft with no saved steps. Recording belongs to that test and can append or insert at an explicit position. A first recording may encounter unknown pages and elements. The author can continue while safe unresolved targets wait for review. Saving a reviewed test commits its dependencies together. Shared locator repair updates every dependent test by reference.

| Group | Required behavior | Priority |
| --- | --- | --- |
| 014-PR | Active project, catalog save, recovery, portable backup and import | P0 |
| 014-RC | Test-owned start, pause, resume, stop, discard, scoped continuation and visible timeline | P0 |
| 014-PG | Exact and template URL evidence, distinct same-path states, reviewed ambiguity | P0 |
| 014-RE | Durable targets, reusable page library, additive discovery, dependency inspection and repair | P0 |
| 014-TA | Test lifecycle, ordered actions and assertions, reusable workflows and parameterized data | P0 |
| 014-AS | Reviewable captures, typed expectations and supported document assertion adapters | P0 for common assertions, P1 for document UI |
| 014-GE | Complete and selected pytest ZIPs, framework compatibility and safe regeneration | P0 for export, P1 for external-file conflicts |
| 014-UX | Visible project, selected test, recording and save state, direct artifact navigation | P0 |

Existing project backups, legacy workflow and suite drafts, manual scanning, value-blind capture, independently executable exports and standard external pytest reporting are compatibility requirements. POM-014F.1 retires historical reporting, run association and execution artifact retention. Local pytest execution, advanced fixture discovery, installed-browser acceptance and public release decisions remain separately governed. [Traceability matrix](requirements-traceability.md) · [Authoring and execution boundary](authoring-execution-boundary.md)

## Test-first workflow requirements

WF-001 through WF-012 govern optional workflows, direct recording, workflow-free projects and retained compatibility. WF-013 and WF-014 govern future extraction of reusable workflow portions without changing semantics. WF-015 requires full workflow-free acceptance with explicit review in F and automatic discovery evidence in G/M. The numbered requirements and statuses are tracked in the [traceability matrix](requirements-traceability.md).
