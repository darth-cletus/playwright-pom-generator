# POM-014I architecture comparison for the working-tree build

Graphify 0.9.127 queried the existing graph before production changes, using `SavedTest`, `TestSequenceStep`, `expandTestSequence` and `resolveSuite` with a 1,500-token budget. A second bounded query followed `generatePytest` and the three document plan readers. Source inspection verified the active owners.

The code-only comparison uses `src`, `tests`, `companion` and `scripts`. The retained before snapshot came from commit `4f05e16`. The after snapshot uses tracked files and new nonignored files from the working tree. The graphs, `source-before.tar` and `source-after.zip` are retained under `graphify-out/pom-014i/`. Extract the source archives to scratch directories outside the checkout for repeat runs. Both graphs used `graphify extract <snapshot> --code-only --out <output>`.

| Measure | Before | After |
| --- | ---: | ---: |
| Graphify code files | 119 | 121 |
| Nodes | 1,287 | 1,301 |
| Edges | 4,483 | 4,529 |
| Communities | 53 | 54 |
| Static TypeScript modules under src | 66 | 68 |
| Resolved relative TypeScript imports under src | 290 | 296 |
| Static imports that participate in a cycle | 15 | 15 |

The static comparison used TypeScript's import scanner and tested reachability back to the source for each resolved relative import. The exact set of cycle-participating imports was identical. This measure counts every edge in a cycle. H's eight back edges use a different measure.

The Tests panel adds two controls. Variant edits go through the existing project transaction. Terminal download assertions use the existing PDF and XLSX readers and pytest worker path. Draft review now follows unchanged action occurrences when deriving assertion positions. The application workflow mutation checks the same dependency analysis before saving. The owner of persisted test definitions and the portable generator input schema remain unchanged.

## Schema v2 continuation

The continuation used the partial I graph as its query baseline and repeated the code-only extraction under `graphify-out/pom-014i-v2/`. The retained `source.zip` contains the same four source roots. Bounded queries for `expandTestSequence`, `readParameters`, `readSavedCrossDocument` and `orderedChecks` located the canonical project and draft readers and the pytest ordering boundary. Source checks confirmed that generation continues through the same renderer and workers.

| Measure | Partial I | Schema v2 continuation |
| --- | ---: | ---: |
| Graphify code files | 121 | 123 |
| Nodes | 1,301 | 1,335 |
| Edges | 4,529 | 4,672 |
| Communities | 54 | 58 |
| Static TypeScript modules under src | 68 | 70 |
| Resolved relative TypeScript imports under src | 296 | 303 |
| Static imports participating in a cycle | 15 | 15 |

The cycle-participating import sets are identical. Remaining architecture and acceptance requirements are tracked in the [milestone report](../../pom-014i-completion-report.md).
