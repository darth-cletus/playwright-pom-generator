# Graphify context verification

Graphify 0.9.127 ran through the workspace Python virtual environment. The root `AGENTS.md` was the only discovered applicable instruction file. There was no repository Codex config or hook to repair. The installed skill remains available, while the repository policy takes precedence over generic instructions to open or quote generated reports.

Each operation below exited successfully. Four queries used the **1,500-token** budget, with only short excerpts surfaced. The path returned three lines and the explanation returned 12. The `--graph` argument selected `graphify-out/pom-014f-1-after/graphify-out/graph.json` except for retired reporting, which selected `graphify-out/pom-014f-after/graphify-out/graph.json`.

| Question | CLI operation and seeds | Source-verified result |
| --- | --- | --- |
| Recording state | `query "useWorkflow RecordingContext CaptureOwner IntegratedTestEditor"` | `useWorkflow` owns the live transport and capture owner. The app wires checkpoint persistence and `RecordingContext` displays status. The application establishes durable ownership before recording. |
| Capture checkpoints | `query "useCaptureCheckpoint checkpointCapture saveDraft reviewCapture"` | `useCaptureCheckpoint` coalesces writes. The project application validates scope and versions and saves through the existing project store. |
| Historical reporting | `query "ReportControls importJUnit reportHistory ArtifactControls"` | The retained F graph and Git source show the reporter, parser, run store and attachment controls. Targeted search confirmed these symbols are absent from current production source. |
| Project persistence consumers | `query "projectsApplication ProjectStore useProjectWorkspace checkpointCapture"` | The workspace, editor, capture review and checkpoint hook call `projectsApplication`. `src/infrastructure/projects.ts` adapts Chrome storage and locking to the `ProjectStore` contract. |
| Capture review to commit | `path "CaptureReview" "commitDraft"` | The graph found a four-hop structural path. Source confirms that review calls `reviewCapture` to update the draft. The integrated editor calls `commitDraft` separately after user review. |
| Capture owner | `explain "CaptureOwner"` | `src/core/test-capture.ts` defines the type. The application creates and validates it, the recorder carries it, and the checkpoint hook uses its identity and version. |

## Configuration checks

- `git check-ignore` matched the output directory at multiple depths and the generated filenames in an archive directory. Git-aware `rg --files` returned no matching generated artifacts.
- Graphify detection on a temporary fixture with Git ignore disabled kept ordinary TypeScript and excluded a nested output directory and archived graph artifacts. The standalone browser ignore file retained its existing exclusions.
- Existing milestone graphs, source scope and ARCH-001 through ARCH-012 remained in place. This configuration-only change did not rebuild the graphs or require application regressions.

The exclusions cover standard generated names and output directories. Copies moved and renamed elsewhere still require the agent policy or an explicit search exclusion. Retained graphs describe their recorded milestones and can lag behind working-tree edits.
