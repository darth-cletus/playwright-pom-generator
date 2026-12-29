# Recorder component inventory

| Component | Responsibility |
| --- | --- |
| `src/content/recorder.ts` and `src/content/index.ts` | Capture supported trusted interactions, normalize target evidence, emit ordered messages and release listeners at stop. |
| `src/core/workflow.ts` | Define the recorder protocol, structural evidence reader, route sanitizer and 250-action bound. |
| `src/sidepanel/workflow.tsx` | Own the single port controller, scoped document replacement, popup lifecycle and per-window lease. Legacy recordings can still checkpoint in Chrome session storage. |
| `src/core/test-capture.ts` | Define stable authorship, insertion, bounded checkpoint and manual review contracts. |
| `src/sidepanel/capture-checkpoint.ts` | Coalesce live snapshots, report acknowledgement and retry through the application. |
| `src/application/projects.ts` | Check ownership and versions, then persist the draft under the existing project lock. |
| `src/core/test-draft.ts` | Map reviewed interactions to canonical actions, stage discoveries and validate commit. |
| `src/sidepanel/test-editor.tsx`, `capture-review.tsx` and `recording-context.tsx` | Start recording, show scope and progress, and resolve a stopped capture in the owning test editor. |
| `src/core/project.ts` and existing generators | Expand committed test sequences and generate sync or async Python. |

The service worker continues to configure the browser action. It does not relay recorder port messages. The [recording consolidation analysis](recording-consolidation-analysis.md) describes which compatibility paths remain.
