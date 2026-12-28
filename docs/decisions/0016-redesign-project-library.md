# Redesign: one project library, one exporter

The maintainer chose these rules for the redesign on 27 December 2026. The target design is in the [redesign package](../redesign/README.md). The [redesign plan](../redesign/PLAN.md) records progress, and its section 0 has the full table of decisions. The new product is built next to the schema 3 product and replaces it at stage 6 (switch-over). Until switch-over, the existing side panel and its decisions keep working unchanged.

The main interface becomes a full-tab extension page, `app.html`. It holds Tests, Components, Test data, and Import and export. The side panel becomes the recorder. There is no server, and the manifest gains `unlimitedStorage`.

The new library uses its own storage key, such as `pom.library.v1`, and starts empty. It never reads or writes `pom.projects.v1`, and it never imports the schema 3 modules `src/core/project.ts`, `src/core/test-draft.ts` or `src/application/projects.ts`. Old projects are not migrated, converted or supported. At switch-over the old record stays in browser storage, and nothing reads it.

Tests and flows refer to shared pages, elements and flows by ID. Steps never hold copies of selectors. One exporter produces all Python, including previews in the interface. The [contract](../redesign/contract/project.schema.json) and its golden export define the format. Output has one synchronous pytest and Playwright format. Generation profiles, async output and "existing framework" mode are removed at switch-over.

Every variable value, `base_url` included, is an environment-variable reference (option A). The product never stores or exports real values. Stage 2a changes the contract to match. Generated accounts create values at run time and store nothing. Data-table cells are plain values for test inputs. Secrets belong in environment-reference variables.

The new recorder may collect what is typed in ordinary fields and store it as a literal value. Password fields still prompt for a variable or a generated value, and a typed password is never stored. When it is unclear whether a field holds a secret, the recorder prompts. It still collects no cookies or tokens.

Editing a ready test starts a draft version. The draft, review and commit sequence goes away. While a test is a draft, the export keeps using its latest ready version. Archived tests are never exported. Every new, recorded, copied or imported test asks for its one suite. Download and document checks are hidden at switch-over, and their code and tests stay for a later contract extension.

This decision supersedes, for the new product, the value-blind capture rule in [workflow recording](0007-workflow-recording.md), the sync and async renderer and embedded workflow snapshots in [generation profiles](0006-generation-profiles.md) and [pytest generation](0008-pytest-generation.md), the `pom.projects.v1` catalog in [local automation projects](0014-project-automation-authoring.md), and the review-and-commit capture in [project-scoped recording](0015-project-recording.md). Test execution, product sign-in, approvals and team features stay out of scope.

## Switch-over (28 December 2026)

Stage 6 removed the schema 3 product: its project screens, authoring model, generation profiles, asynchronous output, the standalone suite export and the schema 3 recorder. `docs/redesign/removed-at-switch-over.json` lists the removed files and the last commit that held them; `scripts/check_docs.py` lets only historical records name them. The side panel now opens the library, records a new test on the current tab and keeps the element finder, which adds found elements to shared pages. The companion, repeated components and document checks are hidden, with their code and tests kept. The rules above that say "until switch-over" no longer apply.
