# Integrated editor verification

The application tests cover explicit positional assertion selection, stable IDs, metadata in the same candidate, version conflicts, unchanged shared workflows and datasets, and safe stale editor-base reconciliation. Existing tests retain atomic commit and failed-write recovery coverage.

The packaged Chromium editor scenario creates a test without a workflow, adds a shared target, inserts a navigation action, checkpoints an assertion, navigates away and back, and resumes after restart. It generates and executes sync and async pytest from the same committed editor test. It reopens the saved case, reorders and removes an added entry, edits navigation while keeping its stable ID, and commits revised metadata.

The editor scenario uses keyboard activation of the entry action and checks horizontal overflow at 280, 340 and 480 pixels. A separate packaged case verifies that an inserted action blocks review until the user explicitly rebinds the affected positional check. Existing shell checks cover keyboard navigation and delayed invalidation. The 340-pixel checkpoint screenshot is retained as `release/pom-014e-evidence/test-editor-checkpoint.png`. Installed-browser and assistive-technology checks are separate from Chromium fixture coverage. Exact archive verification is recorded in the [completion report](pom-014e-completion-report.md).
