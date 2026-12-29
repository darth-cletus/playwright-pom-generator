# POM-014G architecture comparison

Graphify 0.9.127 queried the retained F.1 graph before changes using `recordingTargets CaptureReview stageDiscoveries applyCaptureToDraft` with a 400-token budget. The G graph used the same Git-selected, code-only scope of `src`, `tests`, `companion` and `scripts`. The retained output is `graphify-out/pom-014g-after/graphify-out/graph.json`. A 350-token query traced `suggestCaptureTargets readRecordingIdentity CaptureReview applyCaptureToDraft` after implementation.

| Code-only extraction | Files | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| F.1 | 114 | 1,254 | 4,278 | 51 |
| G | 116 | 1,267 | 4,353 | 53 |

Static TypeScript traversal moved from 62 modules and 258 edges to 63 modules and 263 edges. The same eight pre-existing locator/runtime back edges remain. The pure resolver is used by capture review and canonical draft application. Evidence flows through the existing recorder and checkpoint pipeline. Source and browser checks verify the runtime behavior. [Canonical procedure](../verification.md)
