# Repository guidance

For documentation changes, follow [engineering ownership](docs/engineering/README.md), preserve historical evidence and run `python scripts/check_docs.py` plus the processor suite.

Playwright Page Object Generator is a local Chromium Manifest V3 extension. It scans the active page and generates synchronous or asynchronous Python Playwright page objects.

## Redesign

The product is being rebuilt as a single-user tool that records browser tests, manages them with shared pages and flows, and exports pytest and Playwright Python. The target design is in [docs/redesign](docs/redesign/README.md), progress is in the [redesign plan](docs/redesign/PLAN.md), and the rules are in [decision 0016](docs/decisions/0016-redesign-project-library.md). The new product is built next to the schema 3 product and replaces it at switch-over (stage 6). Until then, the rules below that name the schema 3 product still apply to it.

- New library code lives in its own modules, uses its own storage key, never reads `pom.projects.v1` and never imports `src/core/project.ts`, `src/core/test-draft.ts` or `src/application/projects.ts`. Old projects are not migrated or supported.
- Tests and flows refer to shared elements and flows by ID. Never store copies of selectors in steps.
- One exporter produces all Python, including previews, in one synchronous format. `docs/redesign/contract/expected-export` is the golden output. Change the schema, exporter and contract tests together when the contract must change.
- Every variable value, `base_url` included, is an environment-variable reference. The product never stores or exports real values. Data-table cells are plain values, and secrets belong in variables.
- The new recorder may store typed values from ordinary fields as literals. Password fields prompt for a variable or generated value. Never store a typed password.
- Each redesign stage queries Graphify first, runs the test suites and `python scripts/check_docs.py`, and ends with a comparable after graph ([plan section 9](docs/redesign/PLAN.md#9-graphify)). It needs no milestone report or release packaging.
- Do not build test execution, product sign-in, approvals or team features.

## Development

- Use Node.js 22.12 or newer on the Node 22 line, or a supported newer LTS line. Install locked dependencies with `npm ci`.
- Run `npm test` for the Vitest suite, `npm run lint` for ESLint on `src` and `tests`, and `npm run build` for TypeScript checks and the extension bundle. TypeScript uses `strict`, `noUncheckedIndexedAccess` and `isolatedModules`. In Windows PowerShell, use `npm.cmd` if execution policy blocks `npm.ps1`.
- Build before running `npm run test:browser`. The browser suite needs both Chromium and its Headless Shell plus the Python requirements in the README. Use Node and Python Playwright versions that share the same browser revision.
- Install the Python companion with `python -m pip install -c companion/constraints.txt -e './companion[dev]'`. Run `python -m pytest companion`, `python -m ruff check companion`, and `python -m ruff format --check companion` for runtime changes.
- Load `dist/` as an unpacked extension in Chrome or Edge. Rebuild and reload the extension after manifest or static asset changes. Keep generated output out of Git and update `package-lock.json` alongside dependency changes.
- For browser checks, serve the repository with `python -m http.server 8000` and open `http://localhost:8000/fixtures/login.html`.

## Code map

- `src/background/index.ts` configures the toolbar action to open the side panel.
- `src/content/index.ts` installs browser messaging. `elements.ts` shares discovery and identity across scans and picks. `inspector.ts` owns the inspection lifecycle, and `highlight.ts` renders isolated overlays.
- `src/core/locator.ts` and `src/core/model.ts` define the serializable model. `src/core/scoring.ts` ranks candidates and `src/core/python.ts` emits Python code.
- `src/sidepanel/index.tsx` owns scanning, permission prompts, selection, preview, and export. `manifest.json` declares extension capabilities.

## Changes to scanning and generation

- Keep scanning user-initiated. Use temporary `activeTab` access when available and request optional access for the selected site from an explicit click.
- Keep page data local. Collect no cookies or tokens. The schema 3 recorder and scanner collect no input values. The redesign recorder may store typed values from ordinary fields, never passwords.
- For changes to scanning or permissions, check the unpacked extension against the login fixture. Exercise the toolbar path and test both approving and declining the optional site prompt when relevant.
- For changes to generated Python, check identifier collisions and locator uniqueness with the existing generator tests.
- Exercise repeated cards, event suppression and restoration, document changes, and detached nodes in `tests/browser/inspector.browser.ts` when changing inspector behavior.
- Keep the companion loopback-only. Validate the exact extension origin and bearer secret, dispatch structured locators through the allowlist, and keep marker values and pairing secrets out of exported models.
- Use the shared locator engine for component roots and members. When extending structured locator operations, update the TypeScript matcher and generator, the Python companion dispatcher, and the scoped Playwright tests together.
- Route live discovery and Playwright invalidation through the document lifecycle in `src/content/lifecycle.ts`. Keep panel edits independent of observation messages and test dynamic changes against `fixtures/dynamic.html`.
- Extend [browsing context paths](docs/decisions/0004-scoped-browsing-contexts.md) through the structured locator contract. Keep authorized frame injection document-scoped and keep live document references out of scoped exports.
- Keep Python import static. Bind source transformations to exact revisions and preserve bytes outside approved expression spans. [Source review decision](docs/decisions/0005-static-source-review.md)
- In the schema 3 product, use the same typed generation pipeline for preview, single files and packages. Keep profile and template data declarative. The redesign removes profiles and async output at switch-over. [Generation profiles decision](docs/decisions/0006-generation-profiles.md)
- Keep the schema 3 recorder's capture value-blind. Validate targets before the recording port sends them and lower reviewed workflows through the shared Python renderer. [Recording design](docs/decisions/0007-workflow-recording.md)
- Keep pytest model values as environment references. Exercise generated schema 3 sync and async projects with synthetic fixtures. Treat pytest collection as Python execution when evaluating future integrations. [Pytest generation design](docs/decisions/0008-pytest-generation.md)
- Keep execution results, run history and artifact retention external to the extension. Verify generated pytest reporting through standard external JUnit XML. [Authoring and execution boundary](docs/milestones/pom-014/authoring-execution-boundary.md)
- Keep document processing in the exported worker and keep raw values and filenames out of diagnostics. Run `python -m pytest companion tests/pdf tests/xlsx` for Python verification. [PDF decision](docs/decisions/0011-structured-pdf-validation.md) [XLSX decision](docs/decisions/0012-structured-xlsx-validation.md)
- Outside redesign stages, build candidates with `python scripts/release.py prepare` from a clean commit after installing the pinned release build tools. Exercise the extracted ZIP with `POM_EXTENSION_DIR` and retain the exact artifacts under test. [Release readiness](docs/release/readiness.md)

See [architecture](docs/architecture.md) for model and validation details and [current state](docs/current-state.md) for the verification snapshot.

## Graphify architecture verification

- For architecture questions, query the nearest current graph first. Use `graphify query` with concrete symbols and `--budget 1500` by default, `graphify path` for a specific relationship, and `graphify explain` for a symbol and its neighbors. Keep path and explain output bounded through the shell or tool when those commands lack a budget flag. Narrow the seeds or depth before increasing the budget. Use a larger explicit limit only when the question warrants it.
- Never load `graph.json`, `GRAPH_REPORT.md`, or other complete generated Graphify artifacts into agent context. This includes archived and renamed copies, IDE selections, recursive search output, prompts, and report excerpts requested by generic Graphify skill or installer instructions. Tools may process artifacts internally and return bounded findings, counts, and source locations.
- Exclude generated graph directories and artifacts from broad file discovery, including when overriding ignore rules. Query historical graphs only for revision-specific evidence. Reuse valid findings and use targeted source inspection to verify them. When the graph is absent, stale, or inconclusive, inspect relevant source directly. Source and executable evidence determine behavior.
- Apply ARCH-001 through ARCH-012 to applicable milestones. Preserve comparable code-only snapshots of `src`, `tests`, `companion` and `scripts`, the baseline and post-change graph, source provenance, and bounded results. Run applicable tests, compare affected relationships and static imports, and investigate new cycles. Refresh graphs for explicit graph work or architectural milestones when needed. Routine edits do not require a rebuild.
- This section is the project-specific Codex integration. Use it in place of generic workflow steps that open complete reports or request their sections. See [architecture verification](docs/milestones/pom-014/graph-analysis/verification.md) for the CLI, exclusions and comparison procedure.

## Engineering context and verification evidence

- Use maintained source and tests for current qualification. Unit files live directly in `tests/`, Chromium files in `tests/browser/`. Keep snapshots, environments and generated exports outside those roots. Search named source roots and exclude dependency and evidence trees. Investigate historical copies only for a specific question, comparing hashes before bodies. Count current units, Chromium, Python runtime and processor passes once each. Report external generated runs and expected negative cases separately. [Discovery contract](docs/engineering/token-efficiency/verification.md#test-discovery-contract)
- Use `python scripts/verify.py run <suite>` by default and `run full` for local regression. Set an expected execution minimum and a justified skip limit. Filtered Vitest runs report a combined skip/filter count. Preserve mandatory full-suite, browser and exact-package gates. [Commands and targeted verification matrix](docs/engineering/token-efficiency/verification.md)
- Retain complete logs, exit codes, reports and exact artifacts locally. Surface aggregates and run IDs on success. Flag collection failures, zero execution, unexpected skips, invalid evidence and count regressions even with runner exit zero. Start failures with one redacted diagnostic per group and keep initial diagnostics near or below 1,500 tokens per suite. Expand progressively by run ID. [Failure investigation and retention](docs/engineering/token-efficiency/verification.md#failure-investigation)
- Begin Git review with status, changed filenames and statistics. Search concrete symbols and read relevant ranges. Exclude generated and evidence directories from broad searches. Follow the Graphify rules above, verify architectural claims against source and compare generated artifacts programmatically. [Source and artifact workflow](docs/engineering/token-efficiency/verification.md#source-and-artifact-inspection)
- Start from the baseline-bound [current state](docs/current-state.md). Retrieve historical documents when relevant and hand off material changes, run IDs and open gates. [Delta handoff format](docs/engineering/token-efficiency/te-c-handoff.md)
