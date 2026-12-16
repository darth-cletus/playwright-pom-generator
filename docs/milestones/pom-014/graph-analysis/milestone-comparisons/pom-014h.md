# POM-014H architecture comparison

Graphify 0.9.127 queried the retained G graph before implementation. The H extraction used the same Git-selected code-only scope of `src`, `tests`, `companion` and `scripts`. The result is retained under `graphify-out/pom-014h-after`. A bounded post-change query located `PageWorkspace`, `ElementMaintenance`, shared discovery and application validation.

| Code-only extraction | Files | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| G | 116 | 1,267 | 4,353 | 53 |
| H | 119 | 1,287 | 4,483 | 53 |

Static imports increased from 63 modules and 263 edges to 66 modules and 284 edges. The eight existing locator/runtime DFS back edges stayed the same. Page maintenance presentation moved out of the project editor. Dependencies now flow through the shared workspace component, existing G matching helpers, project commands and the authorized browser matcher. [Verification policy](../verification.md)
