# POM-014A completion report

## Executive summary

The product already provides a local project catalog, durable page and element IDs, reviewed multi-page recording, test variants and executable pytest output. The gap is test ownership at capture time. A project recording becomes a workflow before it can become a test. The assessment recommends keeping the existing recorder, portable page model, project catalog, companion, document workers and Python generation. Introduce test-scoped draft commands before reorganizing the panel.

## Baseline and coverage

The branch is `refactor/project-centric-workflow` at `3f49c9e`. Locked install, production build, 82 unit tests, Python regressions and release archive verification passed, with one Python symlink skip. The first complete browser run recorded one recording-limit failure. The isolated run passed, and all 51 browser tests passed on the exact extracted archive. The initial failure remains an open investigation. [Commands, candidate and browser results](baseline-verification.md)

| Coverage status | Count | Share |
| --- | ---: | ---: |
| Implemented and verified | 48 | 56.5% |
| Implemented but not verified | 2 | 2.4% |
| Partially implemented | 25 | 29.4% |
| Implemented but disconnected | 3 | 3.5% |
| Not implemented | 6 | 7.1% |
| Defective | 1 | 1.2% |
| Obsolete | 0 | 0.0% |
| Unknown or blocked | 0 | 0.0% |

These are requirement-level statuses and independently rounded. No implementation was classified obsolete purely because a different UI path exists. Individual requirements, evidence and ownership are in the [traceability matrix](requirements-traceability.md).

## Findings and recommendations

- **P0 ownership.** Persisted project references and portable suite snapshots already have useful roles. Preserve the graph, put test ID, insertion point and base revision on recording drafts, and reuse the existing lowering path.
- **P0 atomicity.** Extract the existing validation, lock and revision commit from the panel to one application boundary. Save reviewed discoveries and the case together. Keep loss, ambiguity and scope errors recoverable.
- **P0 reuse evidence.** Exact and template paths and structural locator evidence are useful filters. Require strong target evidence or explicit assignment before reusing elements across a changed DOM or a different same-path state.
- **UI.** Make Tests the default, with a project header and a capture strip that survives navigation to Pages and Project. Keep the existing tool entry points available through compatibility adapters until parity checks justify removal.
- **Output.** Retain existing generation, document validators and safe ZIP export. Add a read-only comparison with previous manifests and current files before considering external writes.

[Consolidation analysis](consolidation-analysis.md) · [Priorities](technical-debt-register.md) · [Proposed architecture](target-architecture.md)

## Roadmap and decisions

Proceed with the narrower **POM-014B** foundation first. Define draft and sequence semantics, compatibility fixtures and validation contracts before changing storage or views. Establish catalog commands in C. Deliver the shell and test editor in D/E, then test-owned capture and discovery in F/G. Harden persistence and integrated export before evidence-led cleanup and exact-candidate acceptance. [Milestones and backlog](implementation-roadmap.md) · [26 acceptance scenarios](acceptance-test-strategy.md)

Decisions for maintainer approval include durable restart recovery for unfinished recordings, test-step persistence versioning if required, retirement criteria for legacy draft UI, and any filesystem write workflow. Native Chrome/Edge testing, hosted CI, and public release approval remain separate. POM-012 remains no-go.

The full deliverable set and structured companions are listed in the [initiative index](README.md). Production source and tests were preserved. This assessment does not begin POM-014B.
