# Current architecture

Stage record covering the POM-013C implementation. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

The React side panel coordinates a Manifest V3 Chromium extension. The service worker configures the toolbar to open the panel. There is no browser-action popup UI. Application popups are browser pages handled by the recorder. The optional Python companion is a separate loopback process. Generated pytest is executed externally.

## 1. System overview

```mermaid
flowchart LR
  U[Author] --> P[Side panel]
  P --> DOM[Authorized application documents]
  P --> Local[Chrome local and session storage]
  P -->|optional HTTP| C[Python companion]
  C -->|CDP| DOM
  P -->|download| ZIP[Portable Python pytest ZIP]
  ZIP --> External[External pytest]
  External -->|JUnit XML| Results[External CI or reporting]
```

## 2–3. Execution contexts and messages

```mermaid
sequenceDiagram
  participant W as Service worker
  participant P as Side panel
  participant T as Browser tabs and frames
  participant C as Content document
  W->>P: Configure toolbar side-panel opening
  P->>T: Query active tab and inject authorized content
  P->>C: Scan request or document-specific port
  C-->>P: Model reply or versioned lifecycle/recorder events
  T-->>P: Activation, update and removal events
  P->>C: Pause, resume or stop scoped capture
  C-->>P: Session and sequence-checked events
```

The panel resolves access from an explicit action using activeTab or optional site permission. Authorized frames use document-scoped injection and frame correlation. Recorder ports bind a document and sequence. Companion requests are correlated independently by protocol and document evidence. Worker restart effects are outside dedicated acceptance. Panel teardown releases ports and leases. Document or tab changes can invalidate pending results before the next render. See [C01–C06](capability-inventory.md).

## 4. Current navigation

```mermaid
flowchart TD
  Panel[One scrolling side panel] --> Project[Automation projects disclosure]
  Panel --> Workflow[Record workflow disclosure]
  Panel --> Suite[Generate pytest suite disclosure]
  Panel --> Scan[Scan, inspector, live, components]
  Panel --> Tools[Profiles, static review and locator validation]
  Project --> Workflow
  Workflow -->|review then return| Project
```

## 5–6. Project and recording lifecycles

```mermaid
flowchart LR
  Catalog[Read local catalog] --> Choose[Create, import or choose project]
  Choose --> Commit[Validate complete catalog under revision lock]
  Commit --> Persist[Single storage.local write]
  Persist --> Restore[Storage change or reopen]
  Choose --> Lease[Start project recording and window lease]
  Lease --> Capture[Capture with document port]
  Capture --> Pause[Paused]
  Pause --> Capture
  Capture --> Reattach[Same-origin replacement or explicitly attached popup]
  Reattach --> Capture
  Capture --> Review[Stop or recover session checkpoint]
  Review --> Proposal[Review targets and library proposal]
  Proposal --> Commit
```

## 7–8. Page and element discovery

```mermaid
flowchart LR
  Record[Trusted event] --> Route[Sanitized origin and path]
  Route --> Page[Exact or named-segment project lookup]
  Page --> Match[Compare structural locator and tag]
  Match -->|unique| Reuse[Reuse durable ID]
  Match -->|multiple| Assign[Explicit assignment]
  Match -->|none| Add[Propose additive page or element]
  Scan[Manual scan or inspector] --> DOM[Metadata, semantic, test ID and CSS candidates]
  DOM --> Score[DOM match/score, optional Playwright evidence]
  Score --> Portable[Reviewed portable PageModel]
  Portable --> Page
```

## 9–10. Test authoring and restoration

```mermaid
flowchart TD
  Review[Saved workflow] --> Test[Create test and default dataset]
  Test --> Cases[Checks, variant mapping, suite membership]
  Cases --> Local[Project catalog revision commit]
  Local --> Reopen[Restore active project and saved artifacts]
  Draft[Legacy workflow and suite editors] --> Legacy[Separate local drafts]
  Panel[Recorder checkpoint] --> Session[Browser session storage]
  Session --> Recovery[Interrupted review after panel reload]
  Local --> Backup[Portable project JSON]
  Backup -->|import as copy| Local
```

A saved project survives browser restart. Recorder checkpoints survive eligible panel reloads within the browser session. Report storage and legacy drafts have separate lifetimes. A selected test does not own a recording in this baseline.

## 11–12. Generation and dependencies

```mermaid
flowchart LR
  Test[SavedTest IDs] --> Resolve[resolveSuite]
  Resolve --> Workflow[Stable workflow and element lookup]
  Resolve --> Dataset[Dataset and checks]
  Workflow --> Lower[Resolved TestSuite and workflow PageModel]
  Dataset --> Lower
  Legacy[Independent suite draft] --> Lower
  Lower --> Generate[generatePytest and Python renderer]
  Generate --> Package[Allowlisted ZIP and manifest]
  Package --> Run[External pytest and isolated document workers]
  Run --> Import[Offline report import]
```

C02 and C06 are the main browser orchestrators. C07, C08 and C09 share pure readers and generators but coordinate through panel state and separate storage entry points. C10 and C11 retain independent trust and lifetime boundaries. Current sources and tests are indexed in the [capability inventory](capability-inventory.md).
