# Technical debt register

[Structured records](technical-debt-register.json) preserve the assessment at each stage. Use the [current scope](pom-014i-resumption.md) for outstanding work. Schema v3 rejects unsupported records without migration. Stable bindings and ordered execution supersede the earlier positional and terminal constraints. Run history is external.

| ID | Priority | Evidence | Action | Risk if deferred | Gate | Stage |
| --- | --- | --- | --- | --- | --- | --- |
| TD-01 | P0 | Test-owned recording and stable insertion use the existing draft and browser controller. | Retain test-owned workflow-free acceptance. | Lost or misapplied actions | Test-centred recording acceptance | Resolved in 014F |
| TD-02 | P0 | Test-owned entries and legacy tests use `resolveSuite` and `readTestSuite`. Editors still own feedback independently. | Reconcile editor validation feedback. | Dual-write divergence | V1 fixtures and parity | 014I |
| TD-03 | P0 | Projects.change owns validation, Web Lock, revision and status in a React component. | Extract one transaction adapter before introducing shell views. | Cross-window lost writes | Concurrency/quota regression | 014C/J |
| TD-04 | P0 | App, useWorkflow and ProjectEditor own related scope, proposals and selection. | Lift orchestration above view mounts. Use explicit stopped, interrupted and conflict states. | Capture stops during navigation | View switch test | 014C/D/F |
| TD-05 | P0 | G resolves approved routes, explicit state markers and unique test IDs. Other evidence can require manual review. | Extend evidence explanations and freshness in shared page maintenance. | Incorrect reuse after application changes | Repeated targets and changed locator fixtures | 014G/H |
| TD-06 | P1 | Project, generation panel and suite draft expose different profile and document editors. | Reuse schema-aware controls against explicit project or draft adapters. | Compatibility drift | Per-format and legacy contract tests | 014I/L |
| TD-07 | P1 | Project ZIP names owner and files, static review knows exact source revision, but no integrated destination conflict comparison. | Reuse hashes and reviewed revision checks. Add conflict preflight only. | Manual edit loss | External modifications fixture | 014K |
| TD-08 | P1 | UI reports DOM and companion evidence in different places; imported evidence may be historical. | Unify labels and freshness policy. Keep distinct engines and trust levels. | False confidence | Actual CDP mismatch test | 014H/I |
| TD-09 | P1 | The retained E baseline passed. A later F poll timed out just before observing the correct terminal state. | Retain exact status, action count and cleanup assertions with failure diagnostics. | Flakiness or missed regressions | Exact archive and regression matrix | 014M |
| TD-10 | P2 | Run associations were specific to the retired history feature. | External execution systems own attribution. | Retired scope | F.1 absence and compatibility checks | Retired in 014F.1 |
| TD-11 | P1 | Existing portable checks, document downloads and implicit parameters can bind by position. | Expose deliberate rebinding when editing across those positions. | Silent retargeting without the current preparation guard | Indexed binding and regeneration parity | 014E/I |

IDs and machine-readable fields are in [technical-debt-register.json](technical-debt-register.json). P0 addresses ownership, data safety and core authoring dependencies. P1 covers reliability, regressions and production quality. P2 work can proceed independently after the primary flow.

## Remediation sizing

| ID | Root cause | User impact | Engineering impact | Effort | Dependencies |
| --- | --- | --- | --- | --- | --- |
| TD-01 | Capture predates persisted tests | Workflow review must finish before a test exists | No safe insert anchor | M | Project references and recorder |
| TD-02 | Two entry points evolved at different times | Users choose between two editing flows | Feature parity needs duplicate UI work | M | Project and pytest readers |
| TD-03 | Write orchestration was introduced inside the project UI | No shared save or conflict status | New views could introduce competing writers | M | Storage lock and reader |
| TD-04 | Capture and project selection use separate lifetimes | Review spans several disclosures | View refactor can accidentally remount capture | M | Catalog transactions and owner IDs |
| TD-05 | Early reuse relies on route and structural evidence | Shifted or same-route content can be ambiguous | Matching policy lacks document-level evidence in project proposals | L | Lifecycle and test draft |
| TD-06 | Document profile controls predate workspace authoring | Advanced checks require project JSON | Schema and UI changes can diverge | L | Project and suite adapters |
| TD-07 | Archive generation and source review run separately | No project-level warning for changed output | No comparable output snapshot baseline | L | Manifest and static review |
| TD-08 | Browser and companion validate different conditions | Evidence freshness may be unclear | Unifying engines would lose fidelity | M | Runtime and document lifecycle |
| TD-09 | Browser suites share broad setup and long sequential journeys | Intermittent regressions are harder to diagnose | Longer feedback and noisy timing | M | Fixture harness and actual packaged run |
| TD-10 | Retired internal run history | External systems own run attribution | Extension export preserves the existing manifest | Closed | ADR-014-015 |
| TD-11 | Existing pytest and workflow positions participate in bindings | Some edits need deliberate rebinding | Preparation rejects unsafe edits and preserves the original case | M | Existing pytest and workflow contracts |

## POM-014C updates

TD-03 is resolved for authoritative catalog writes. The previous React transaction boundary is replaced by the shared application service and single Chrome adapter. Durable authoring checkpoints share this writer and no new domain cycle was introduced. TD-04 remains open for capture and view orchestration. TD-12 tracks the transitional `replace-project` command used for the legacy recording proposal, advanced JSON, suites, variants and assertion editing. Close TD-12 when dedicated application operations and equivalent workflows pass parity in E through L.

## POM-014D updates

TD-04 is reduced by keeping the recorder above workspace visibility and keeping displayed catalog state in one hook. Project-owned capture and draft wiring remain F work. TD-12 remains for legacy project candidates. TD-13 tracks the single legacy ProjectEditor hosting sectional forms retained for compatibility. Split it along verified workspace contracts when E and later editor paths cover the equivalent functionality.

## POM-014E updates

Ordinary positional pytest checks now support deliberate rebinding. TD-11 remains for implicit parameters and advanced document bindings. TD-13 is reduced by extracting the primary test editor and entry form, with the older sectional editor retained for compatibility. [POM-014F-000](recorder-limit-investigation.md) records the evidence and focused recorder-limit plan.

## POM-014F update

TD-01's test ownership gap is addressed by immutable test/draft ownership and stable insertion. The historical limit failure remains unattributed, and F recorded a separate polling timing observation with successful terminal delivery. Compatibility workflow authoring remains until L can verify parity. [F-000](recorder-limit-investigation.md)

## POM-014I update

Saved check and download sources use occurrence references. Remaining TD-11 work includes implicit input names and terminal-only document execution. Dataset columns and variant identifiers remain string keys. Test-owned variant and document edits moved into the integrated draft editor. Project-level definition JSON and standalone generation controls remain available for capabilities that the structured editor has yet to cover.
