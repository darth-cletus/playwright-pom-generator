# Proposed workflows

Stage record covering workflow design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

## 1–5. First project, first test, repeat test and discovery

```mermaid
flowchart TD
  Launch[Open panel] --> Project[Create or choose project]
  Project --> Test[New or existing test draft]
  Test --> Record[Pin test and insertion point, then start capture]
  Record --> Resolve[Resolve logical page and target]
  Resolve -->|Known page and target| Reuse[Reuse durable reference for this or later test]
  Resolve -->|Known page, new target| Extend[Review additive element]
  Resolve -->|Unknown page| New[Review new page and elements]
  Reuse --> Timeline[Add ordered entry to test draft]
  Extend --> Timeline
  New --> Timeline
  Timeline --> Commit[Review and commit test and library together]
  Commit --> Test
```

## 6–9. Ambiguity, capture-time assertion and editing

```mermaid
flowchart LR
  AmbiguousPage[Multiple page matches] --> Review[Choose page or propose distinct logical page]
  AmbiguousElement[Multiple candidates or weak evidence] --> Pick[Validate explicit target or defer]
  Review --> Pick
  Pick --> Pending[Pending entry stays visible during capture]
  Capture[Current recording context] --> Assert[Insert assertion with reviewed target and expectation]
  Assert --> Draft[Ordered draft]
  Pending --> Draft
  Open[Open existing test] --> Position[Select insertion point or edit existing entry]
  Position --> Draft
  Draft --> Save[Validate references and save one transaction]
```

## 10–14. Repair, reopen, export, recovery and import

```mermaid
flowchart TD
  Page[Open shared element] --> Repair[Review replacement and affected tests]
  Repair --> SameID[Commit locator on existing ID]
  SameID --> Export[Resolve chosen test, suite or project into ZIP]
  Save[Commit reviewed project] --> Restart[Close and restart]
  Restart --> Reopen[Open saved project and continue]
  Interrupted[Document or panel interruption] --> Checkpoint[Open available checkpoint]
  Checkpoint --> Reauthorize[Review or explicitly reattach]
  Backup[Import project backup or portable page JSON] --> Validate[Validate and show impact]
  Validate --> Save
```

A failed save keeps the draft available with its original owner. Cross-project navigation can view saved data while a recording remains pinned. Native browser navigation, capture reattachment and replay are separate operations. Reopen tests must verify generated results as well as persistence. [Acceptance scenarios](acceptance-test-strategy.md)

## Current shell workflow

Create or select a project in the shell. In Pages, scan the active document and save shared page targets. Start project recording from the strip, inspect pages as needed, and open recording review when stopped. Review and save the reusable workflow, then use Tests to create a test, assign variants, add assertions, or generate automation. Settings and output remain accessible through the Pages and Project tools. The test-first draft editor and capture routing remain the E and F changes. Inspecting an application checkpoint in Project leaves test and revision untouched.

## Direct test authoring

Create a draft from Tests, add a shared target action or reusable workflow, and add checks. Save the checkpoint when pausing. Resume through Tests or Project recovery, explicitly resolve affected positional checks, and review before committing. The exported suite uses the committed test. Existing recording still starts from the project capture strip until F provides recording into the test draft.

## Test-first recording

In Tests, choose **New and record test**, or open a draft and choose its insertion position and **Record test**. Stop, review targets, apply the capture, add assertions, and commit the test. A project can contain multiple recorded tests with shared pages and zero workflows. **Reusable workflows** remains available when reusable artifacts are useful. [Authoring steps](test-owned-recording-design.md)
