# Historical evidence

Use [current state](../current-state.md) for today's baseline. The records below describe the behavior, counts and decisions at their original stages. Existing milestone paths remain stable so that dated references and external bookmarks still resolve. The [disposition map](disposition.md) lists individual files and their current owners.

## Before POM-014

The original 14 reports, requirements and plans are available in Git at commit 4f05e16. To inspect a file without changing the working tree, use the original docs root path, for example `git show 4f05e16:docs/pom-013c-verification.md`. The [historical directory](https://github.com/darth-cletus/playwright-pom-generator/tree/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs) contains the full set.

For current instructions use the [project guide](../guides.md), [document profiles](../document-validation.md) and [release gates](../release/readiness.md). Keep installed-browser checks, recording cleanup, project isolation and external reporting in scope.

Commit 1b52976 preserves the original engineering measurements in docs/current-state.md and the completed execution-history-removal-plan.md and pom-014h-implementation-plan.md under docs/milestones/pom-014. Their results remain in the linked reports below.

## Evidence retained at its original path

- **POM-014 A through H.** [Original stage index](../milestones/pom-014/README.md#historical-a-through-h-index), [Pages results](../milestones/pom-014/pom-014h-completion-report.md) and [I assessment](../milestones/pom-014/pom-014i-completion-report.md). Follow the [resumption checklist](../milestones/pom-014/pom-014i-resumption.md) for current scope.
- **Reporting retirement.** [Dependencies](../milestones/pom-014/execution-history-dependency-analysis.md), [verification](../milestones/pom-014/execution-history-removal-verification.md). Keep the retired subsystem outside the extension.
- **Architecture and recovery.** [X.1](../milestones/pom-014/x1-architecture-assessment.md), [X.2 with X.3](../milestones/pom-014/x2d-dependency-lifecycle.md), [X.4](../milestones/pom-014/x4f-terminal-retirement.md), [X.5](../milestones/pom-014/x5-recovery.md) and [graph comparisons](../milestones/pom-014/graph-analysis/baseline-analysis.md).
- **Engineering.** [Original assessment](../engineering/token-efficiency/assessment.md), [engineering qualification](../engineering/token-efficiency/te-d-qualification.md) and [discovery reconciliation](../engineering/token-efficiency/eng-001a-discovery.md). Historical default Vitest measurements included copies under .venv. The [maintained workflow](../engineering/README.md) excludes them.
