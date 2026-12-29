# Capability inventory

[Structured records](capability-inventory.json) preserve the assessment at each stage. Use the [current scope](pom-014i-resumption.md) for outstanding work. Schema v3 rejects unsupported records without migration. Stable bindings and ordered execution supersede the earlier positional and terminal constraints. Run history is external.

## C01 Extension entry and toolbar

**Source** manifest.json; build.mjs; src/background/index.ts. **Contract** React side panel, content bundle, sidePanel/Open. **Owner** Memory only; background configures panel action. **Limit** Toolbar/permission prompting lacks native acceptance. **Evidence** inspector.browser.ts unpacked startup.

## C02 Application shell and scan coordination

**Source** src/sidepanel/index.tsx:27–360; frames.ts. **Contract** openPage, scanAuthorizedFrames, locator settings. **Owner** App owns selected document, live scan and permission requests; locatorSettings in local storage. **Limit** Top-level coordination and many independent controls. **Evidence** Cross-origin frame and scope tests.

## C03 DOM and locators

**Source** src/content/elements.ts; candidates.ts; validation.ts; src/core/locator.ts. **Contract** ElementCollection, generateCandidates, selectedCandidate, structured locators. **Owner** Content document state; exported PageModel strips transient identities in review path. **Limit** Browser semantic approximation differs from Playwright; structural match is weak evidence across revisions. **Evidence** locators.browser.ts; locator unit suites.

## C04 Inspection and lifecycle

**Source** src/content/inspector.ts; lifecycle.ts; live-discovery.ts; highlight.ts; src/sidepanel/live.ts. **Contract** Document ports, revisions, observation batches and overlays. **Owner** Per-document lifetime, bounded observers and evidence invalidation. **Limit** Document replacement, frame authorization and stale-node races. **Evidence** Dynamic, stale and reload scenarios.

## C05 Components and source review

**Source** src/core/components.ts; src/sidepanel/components.tsx; review.tsx; src/core/review.ts. **Contract** Component graph, readPageModel, static source analysis and reviewed diff. **Owner** Page model and transient proposals; no autonomous file modification. **Limit** Project workflows address page elements; component and source review surfaces disconnected from project authoring. **Evidence** Component package and source tests.

## C06 Recording coordinator and capture

**Source** src/sidepanel/workflow.tsx:14–414; src/content/recorder.ts; src/content/index.ts. **Contract** useWorkflow, Recorder, RecordingCommand/Event, tab leases. **Owner** Panel owns project/tab/port scope; local legacy draft and session checkpoint per window. **Limit** No durable test identity; cross-origin/nested popups and browser-restart recovery unsupported. **Evidence** inspector.browser.ts:130,222,275,877,973,1058.

## C07 Catalog and library

**Source** src/sidepanel/projects.tsx:20–128; src/core/project.ts:29–354. **Contract** Projects.change, readLibrary/readProject, readPageModel, affectedTests. **Owner** Local pom.projects.v1, validation, Web Lock and revision check; storage event subscription. **Limit** Whole catalog rewrite, status scoped to panel, backup remaps project ID. **Evidence** project.test.ts; inspector.browser.ts:130,327.

## C08 Test authoring and documents

**Source** src/sidepanel/projects.tsx:386–509; pytest.tsx; document-profile.tsx; cross-document.tsx; src/core/pytest.ts. **Contract** SavedTest and datasets; second suite draft; readTestSuite, document profile readers. **Owner** Project catalog versus separate local suite draft; temporary edits and previews. **Limit** Document controls target separate draft; project advanced configuration is JSON. **Evidence** pytest-generation.test.ts; inspector.browser.ts:327,526; parser/generation regressions.

## C09 Python and ZIP generation

**Source** src/core/python.ts; pytest.ts; python-package.ts; generation-profile.ts; src/sidepanel/generation.tsx. **Contract** generate, generatePytest, resolveGeneration, approved paths and manifest. **Owner** Inputs are resolved snapshots; generated ZIP/report output is portable. **Limit** Per-case workflow modules; project conflict comparison not integrated; profile contexts differ. **Evidence** Generated sync/async/fixture, ZIP, source and document tests.

## C10 Companion and execution

**Source** src/sidepanel/runtime-client.ts; runtime.tsx; companion/src/pom_validator/{cli,service,browser,contracts,source,validation}.py. **Contract** Token-bearing HTTP, exact extension origin, bounded locator contracts, CDP and static source. **Owner** Companion process/session and transient runtime evidence; pytest runs in user's Python environment. **Limit** No project executor. Framework discovery and controlled local execution are separate. **Evidence** companion/tests; CDP browser scenario.

## C11 Historical reporting retired in POM-014F.1

The run and attachment modules were removed. Generated pytest still emits JUnit externally. Existing report stores are left untouched. [Baseline inventory](execution-history-capability-inventory.md) · [Migration policy](execution-history-migration-design.md)

## C12 CI and release

**Source** package.json; companion/pyproject.toml; .github/workflows/{tests,release-candidate}.yml; scripts/release.py. **Contract** Production build, unit/browser/Python, prepare and verify. **Owner** Build output ignored; clean commit-bound ZIP, wheel/sdist, SBOM, notices and checksums. **Limit** Hosted and installed-browser evidence distinct from local unpacked harness. **Evidence** Baseline and release readiness.

Short paths in C02–C09 resolve in the same src area as the preceding qualified path unless prefixed explicitly. [Execution and dependency diagrams](current-state-architecture.md) describe callers and ownership. [Structured inventory](capability-inventory.json) contains the same records.

## Runtime dependencies and callers

| Capability | Active callers and dependencies |
| --- | --- |
| C01 to C02 | Toolbar opens sidepanel.html. React renders the panel bundle. User actions ask Chrome to query and inject; the panel owns access prompts. |
| C03 to C04 | Manual scan, inspector, live discovery and recording share content-side locator/context support. Browser lifecycle and structured messages feed the panel. Metadata uses dom-accessibility-api. |
| C05 to C06 | Workflow review and project binding consume capture data. Component export consumes selected models. Source review uses the optional companion request adapter and can preserve an exact user-selected source revision. |
| C07 to C08 | Project authoring reads and validates the local catalog. Legacy authoring reads workflow and suite drafts through their own storage keys. Both can lower to the same pytest models. |
| C09 to C10 | Side-panel preview/export calls the pure TypeScript renderer. The generated ZIP declares Python requirements. The optional companion needs Playwright and browser CDP for validation, while runtime document parsing of exported tests uses isolated workers. |
| C11 to C12 | Report UI consumes file input and IndexedDB. Test workflows use esbuild, TypeScript, Vitest, Playwright, pytest and Ruff. Candidate preparation binds releases to a Git commit and smoke-tests the companion. |
