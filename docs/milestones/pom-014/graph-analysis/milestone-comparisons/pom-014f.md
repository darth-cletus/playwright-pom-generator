# POM-014F architecture comparison

Before production changes, the Graphify query `useWorkflow Recorder IntegratedTestEditor ProjectApplication RecordingContext` used the retained POM-014E code-only graph. The baseline is the E working tree on `3f49c9e`.

The post-change extraction used Git's tracked and nonignored files under `src`, `tests`, `companion` and `scripts`, staged in a temporary snapshot. The graph is at `graphify-out/pom-014f-after/graphify-out/graph.json`. The repository graph and previous comparisons are retained.

| Code-only extraction | Files | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| POM-014E | 117 | 1,278 | 4,262 | 52 |
| POM-014F | 120 | 1,309 | 4,420 | 56 |

A static import traversal counted 67 production TypeScript modules and 269 resolved internal edges, compared with 64 and 247 in E. F retains the eight back edges in the existing locator/runtime cluster and adds no import cycle.

`useWorkflow` retains browser transport ownership. `useCaptureCheckpoint` calls the project application from presentation. `applyCaptureToDraft` and `stageDiscoveries` compose the reviewed capture in the domain. `IntegratedTestEditor` and `TestStepForm` use the same canonical sequence representation. The infrastructure adapter still owns persistence, and committed sequence expansion still feeds the existing generation pipeline. [Component inventory](../../recorder-component-inventory.md)
