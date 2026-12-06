# POM-014D architectural comparison

The existing POM-014C code-only graph was queried before edits using `graphify query "Projects App useWorkflow projectApplication sidepanel" --graph graphify-out/pom-014c-after/graphify-out/graph.json --budget 250`. The baseline applies to POM-014C working-tree code at HEAD `3f49c9e`, including the application contracts and adapter. The original repository graph was retained.

The post-change snapshot was assembled from `git ls-files --cached --others --exclude-standard -- src tests companion scripts`. Graphify 0.9.127 used `extract <snapshot> --code-only --out graphify-out/pom-014d-after`, refreshed after implementation. A similar query against the result locates the shell, workspace snapshot, recovery and recorder components. Source verification used the TypeScript parser and `rg -n 'projectStorageKey|pom.projects.v1' src`.

| Code-only extraction | Files indexed | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| POM-014C | 112 | 1,228 | 4,096 | 50 |
| POM-014D | 115 | 1,248 | 4,145 | 50 |

The static TypeScript pass found 59 modules and 229 import edges before, and 62 modules and 238 edges after. All eight DFS back-edges remained in the existing locator/runtime cluster. Three new production modules implement the query hook, recording presentation and recovery presentation. The UI does not import the catalog storage key or own a new writer. Graph counts are approximate structural evidence, and neither extraction proves behavioral parity.

| Boundary | Before | After |
| --- | --- | --- |
| Layout | App mixes flat disclosures and a catalog editor. | App provides tool slots to one three-workspace shell. |
| State | The panel projects the catalog into one disclosure. | A single hook queries one workspace snapshot and rejects obsolete responses. |
| Recording | App transport and repeated project/editor presentation. | App transport is independent of workspace state. The strip shows owner and controls, and retained review is reachable in Tests. |
| Recovery | C storage and query contracts with no user-facing discovery. | Project surfaces checkpoint inspection, diagnostics and confirmed discard. |
| Storage and generation | Canonical application, domain validators and Python generators. | The same layers continue to own storage, policy and rendering. |

See the [completion report](../../pom-014d-completion-report.md) for verification and handoff.
