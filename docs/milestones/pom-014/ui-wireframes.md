# Low-fidelity wireframes

These text wireframes represent a narrow, single-column side panel. Bracketed labels are proposed controls. The persistent header stays in place during view changes. Validation messages wrap, and longer lists scroll below the header.

```text
NO PROJECT                     PROJECT PICKER
Automation projects            Open a project
[Create project]               [Filter projects      ]
[Open project]                 • Search QA [Open]
[Import project backup]        • Billing [Open]
Legacy tools ▸                 [Cancel]

PROJECT DASHBOARD              TEST LIBRARY
Search QA  [Switch]            Search QA  [Switch]
[Tests] [Pages] [Project]      [Tests] [Pages] [Project]
Saved • 4 tests • 2 pages      [New test] [Filter    ]
[New test] [Open latest]       • Search results [Open]
[Validate] [Export]            • Empty results [Open]
                               [Suites ▸]

TEST EDITOR                    ACTIVE RECORDING
Search QA / Search results     Search QA / Search results
Saved • Search page            Recording • Results page
[Record at selected row]       [Pause] [Stop] [Review]
1 Fill search_term             2 saved targets reused
2 Click search [Open target]   1 new target • 1 unresolved
[Add step] [Data] [Assert]      Timeline (3)
[Preview] [Export]             3 Wait for results

PAGE LIBRARY                   PAGE EDITOR
Search QA  [Pages]             Results page • saved
[Scan] [Import] [Filter]       /results/:id [Edit match]
• Search [Open]                • Search button [Locators]
• Results [Open]               • Result count [Locators]
  Used by 4 tests              [Add element] [Show dependents]

LOCATOR EDITOR                 ASSERTION AUTHORING
Result count                   Add assertion after step 3
JavaScript DOM: unique         [Visibility / Text / Count]
Playwright: historical         [Choose target]
Current: role status           [Expected value/variable]
Proposed: test ID              [Validate] [Apply]
[Review dependents] [Apply]

UNRESOLVED REVIEW              PROJECT SAVE AND EXPORT
Step 3 • two matches           Search QA • unsaved changes
[Existing Results page]        [Review and save]
[Propose new state]            [Export project JSON]
[Assign target] [Defer]        [Export test or suite ZIP]
[Return to timeline]           [Cancel]

VALIDATION / GENERATION
Suite Search • revision 12
✓ References resolved
! 1 expected variable required
[View manifest] [Download ZIP]
```

Use live-region announcements for state transitions and retain focus on the acted-on row or its replacement after review. Disable unavailable actions with a nearby reason. Screen-reader, keyboard-only and zoom behavior are [acceptance targets](acceptance-test-strategy.md), not baseline claims.

## POM-014D shipped layout

```text
Page Object Generator
Active project [saved project selector]
Saved · revision     [Recoverable drafts]
[ Tests ] [ Pages ] [ Project ]
-----------------------------------------
Recording state and current project owner
[Contextual capture actions / review]
-----------------------------------------
Current workspace in a single column
```

Tests opens on the library and retained case actions. Pages places the reusable page library above browser tools. Project provides metadata, project IO, recovery and offline reports. Inactive workspaces remain mounted and their controls are hidden. The header and recording strip precede the current view at narrow widths. [Layout checks](ui-accessibility-and-responsive-verification.md)

## POM-014E checkpoint view

```text
Tests / Saved test case
[New test] [Edit selected test] [Open test draft]
Checkpoint version and catalog revision
Draft details: name / markers / dataset
Test sequence: selected entry / actions / workflow references / checks
[Append] [Insert before] [Insert after] [Edit] [Move] [Remove]
Dependencies and test checks / Binding review when affected
[Save checkpoint] [Validate] [Review] [Commit] [Discard]
```

The entry form uses the same column and moves focus to its action selector. Cancel or apply returns focus to the selected sequence entry. See the [evidence and viewport checks](test-editor-verification.md).

## POM-014F layout

The persistent strip shows recorder phase, project and test, acknowledged actions, pending actions, and scoped controls. Tests shows the draft picker and record entry points, then expands the test capture review as an ordered list. On apply the same area returns to the draft details, canonical sequence, assertions and commit controls. [Review controls](integrated-recording-review.md)

F.1 keeps Tests, Pages and Project. Project shows configuration, import/export, draft recovery and advanced authoring tools. Execution output is read in pytest, CI or the external reporting system.
