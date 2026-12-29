# Project-centric information architecture

## Current surfaces

Automation projects contains the catalog, page library, recording proposal, test cases, datasets, suite membership and ZIP output. Record workflow contains the live/tracked timeline, approval, parameters and legacy file/draft controls. Generate pytest suite owns an independent suite draft and the dedicated document editors. Scan, Inspector, live discovery, component authoring, runtime companion, source review, profiles and offline reports are sibling disclosures. The project test is selected after the workflow is saved. [Current architecture](current-state-architecture.md)

## Proposed navigation

- **Tests** is the default workspace. It owns saved tests, timeline, assertions, datasets, suites, and generation. A test can exist as an empty draft before capture.
- **Pages** owns shared pages, elements, components, locator repair and reverse dependency links. A step can open its target here while preserving the active test and session.
- **Project** owns open/create, import/export, compatibility controls, validation and explicit recovery.
- **Recording** appears as a persistent strip and a focused mode inside Tests. When viewing Pages or Project, the strip remains visible and leads directly back to the owning test.

The shell shows active project, selected test, identified page, capture status, unresolved count, save/validation state, and generation readiness. Use text status, named buttons, logical keyboard order and clear recovery messages. At narrow widths collapse metadata into expandable groups. Keep primary actions on one column; avoid a dependent detail pane that only works at desktop widths.

Retain a distinct legacy draft access point until project support covers its import/export and document editing contracts. Associate navigation, authoring and error state by ID, not component visibility. [Wireframes](ui-wireframes.md)

## Implemented in POM-014D

Tests is the first workspace. Its test library shows saved case names, selected entry and variant counts, and shared page and workflow relationships. Existing test creation remains workflow-backed. Pages collects the shared page library, inspection, companion validation, source review and generated Python. Project contains project lifecycle and backup, draft recovery, report history and advanced JSON, with links to reused authoring tools. The recording strip spans all workspace changes and identifies the actual project owner. [Parity matrix](ui-capability-parity-matrix.md)

## POM-014E Tests hierarchy

The case library opens a committed sequence for inspection. **New test**, **Edit selected test** and **Open test draft** lead to one integrated editor. Its entry form, dataset selection, binding review, dependency links and checkpoint actions sit inside Tests. Project recovery can resume a checkpoint in the same editor. Workflow-backed compatibility controls remain available when the editor is closed. [Editor design](integrated-test-editor-design.md)

## Test-first recording placement

Tests places the integrated editor first, with **New and record test** and **Record test** on its new and existing draft paths. The recording strip persists across all workspaces and offers direct return to the owning draft. The compatibility recording entry point sits under **Reusable workflows**. [Review design](integrated-recording-review.md)

## POM-014H Pages workspace

Pages owns shared definitions, scan review, manual locator maintenance and dependency navigation. Tests opens committed pages and elements by stable IDs. Local test edits stay in the integrated editor buffer across workspace switches. [Workspace guide](page-object-workspace-guide.md)
