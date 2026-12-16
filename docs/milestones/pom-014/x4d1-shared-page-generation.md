# POM-X.4D.1 Canonical shared Page Object generation

Complete and qualified against the working tree. X.4 remains in progress.

## Baseline and reproduction

Branch `refactor/project-centric-workflow` at `4f05e16` started with 50 tracked changes and 37 untracked entries in short status. The uncommitted tree already included project-scoped page rendering. [X.4D review](x4d-typed-runtime-values.md#review-verification) recorded 621 unit, 65 Chromium, 123 Python and 17 processor passes and one Windows symlink skip. Its source snapshot is `graphify-out/pom-014x4d-review/final-source.zip`.

Before modifying production code, three independent workflow-free tests shared one saved page, an integer column with two variants and a terminal PDF validation. Both unmodified full exports contained one `pom_pages/searchpage.py` defining `ProductPage`. Three `pom_workflows` modules each defined a `RecordedWorkflow` sequence. External pytest passed six cases per mode. See `release/pom-014x/x4d1/baseline.mjs`, the pre-change `*-full.zip` files and `*-full-True.xml`. The reported duplicate class per identity did not reproduce. The sequence wrappers explain why counting all classes gives a misleading result.

A related naming defect did reproduce. Two saved identities with the same model class name produced two modules but only one distinct class name. Run `08110eaed1f0446c8effa6918814314a` failed the new distinct-name assertion. The project planner disambiguated filenames but forwarded the unqualified model class name. Consumer imports also bound module names directly into generated Python namespaces, where a saved page named `pytest` could shadow the runner. The previous manifest listed file paths without the page identities needed to verify their ownership.

## Canonical generation contract

| Boundary | Authority, output and regression guard |
| --- | --- |
| Pages workspace and catalog | `page-workspace.tsx` and `application/projects.ts` repair a saved element through `updateSavedElement`. The project owns pages and each page owns its elements and locator choices. Routes and dynamic URL patterns guide matching only. Regeneration resolves the current definition. |
| Recording, discovery and drafts | `capture-discovery.ts`, `test-capture.ts` and `test-draft.ts` stage reviewed targets. Committed actions and assertions refer to page and element UUIDs. Workflow steps retain their own IDs. Draft and recording state do not supply a second page library. |
| Scope and lowering | `projects.tsx` and the affected export in the Pages workspace use `generateProject`. `pageUsage` and `affectedTests` account for direct and expanded workflow references. `resolveSuite` and `expandTestSequence` supply ordered action occurrences and assertion targets. Missing page or element IDs fail lookup. |
| Canonical mapping | `project.ts` unions required element IDs by page UUID across the chosen tests. `pageNames` allocates names against the entire catalog before filtering the output to required IDs. Each selected model passes through `generateSource` once. The resulting member mapping supplies action, check and download targets. A missing bound member stops generation. |
| Names | Use the normalized lowercase page title, collapse underscores and limit the base to 60 characters. Prefix Windows device names. Preserve safe Python class names. `projectClassName` protects keywords, invalid names, private-name mangling and renderer imports. Collisions receive the compact page UUID, including when only one colliding page is selected. Generated class names avoid exact conflicts with authored names. Identity mappings are sorted by UUID. |
| Rendering | `pytest.ts` binds shared modules through reserved aliases. `python.ts` renders sequence methods that construct the mapped class on the current receiver. Test-owned checks and downloads use the same mapping. Only direct consumers import a page. A sequence-only test may reach a page through its workflow. |
| Packaging | `test-manifest.json` records `project.pages[]` with `id`, `module` and `className`, plus each test’s page IDs and files. `pytestPackageZip` keeps `pom_pages`, `pom_workflows`, tests and runtime support independently runnable. Neither schema v3 nor ordered pytest v1 changed. |
| Lifetime | A constructor receives the live Playwright page at each use. Popup actions use the popup receiver, and the opener resumes after closure. No global instance, page cache or mutable class state was introduced. X.4D invocation values, artifact cleanup and worker dispatch are unchanged. |

An export includes only the members its tests use. A page rename, class rename or change to the catalog collision set may change generated names. Regenerate dependents together. Separate ZIPs own independent copies of the required modules. The standalone workflow generator lacks project identities and retains its existing layout.

## Structural and runtime evidence

`tests/browser/shared-pages.browser.ts` saves real project models, repairs the authoritative field and builds each ZIP with `generateProject` and `pytestPackageZip`. The independent expected test-to-page sets are written before rendering. `tests/browser/check_shared_pages.py` parses the extracted Python AST, checks module and class ownership, import aliases and constructor calls, rejects private locator construction and unexpected classes, and runs each unmodified export through external pytest. The fixture contains a fourth unused page, two normalized title collisions, identical class names, a page named `pytest`, and two dataset variants. Independent pytest processes run in pairs.

References count distinct test/page pairs. The following counts apply separately to each mode. The overlapping scopes deliberately execute some tests more than once.

| Scope | Tests | References | IDs | Classes | Pytest passes per mode |
| --- | ---: | ---: | ---: | ---: | ---: |
| Single selected | 1 | 1 | 1 | 1 | 2 |
| Three workflow-free tests | 3 | 3 | 1 | 1 | 6 |
| Overlapping selection | 3 | 6 | 3 | 3 | 6 |
| Affected by field repair | 8 | 10 | 3 | 3 | 16 |
| Reusable and repeated workflow | 2 | 2 | 1 | 1 | 4 |
| Popup and opener | 1 | 1 | 1 | 1 | 2 |
| Full project | 9 | 12 | 3 | 3 | 18 |

A–B cover the shared and overlapping rows. C verifies the obsolete selector disappears, eight affected tests are selected and the repaired fixture runs. D repeats a reusable workflow. E exercises distinct definitions at the same URL and colliding identifiers. F runs separate rows and independent processes. G fills the popup and verifies the opener’s original field after closure. H–I compare UUID mappings across all seven scopes and both modes. J rejects deleted page and element IDs. `tests/project.test.ts` also covers member renaming, unrelated additions, dynamic URL association, page renaming, reserved names and selection order.

The final evidence directory `release/verification/shared-pages-edtkJi/` contains `expected.json`, `results.json`, 14 unmodified ZIPs, their extracted manifests and individual JUnit reports. All 108 cases passed. Each full suite ran 18 cases. In the overlap export, `from pom_pages import pytest as _pom_page_pytest` resolves to `FormPage__064cb7d00bf74bdaaadbaed32fc45591`. The two shared-form modules have distinct UUID suffixes. The focused regression runs were `08c79748de56462b839e8506be7789a2` for three unit cases and `1b066492f08c40d7becd22f6586f156e` for the initial browser matrix. The final affected scope includes workflow and popup dependencies too.

## Qualification

The fresh development archive `release/pom-014x/x4d1/extension.zip` has SHA-256 `985e78000dfc2f8edd110cc3f72f631eafecdcc4d4d0934c56165c347efd049c`. Build using `scripts.release.create_extension`, check the ten allowlisted entries and CRC, extract and set `POM_EXTENSION_DIR` to the extracted directory. Run `.venv/Scripts/python.exe scripts/verify.py run full --max-skipped 1` and `.venv/Scripts/python.exe -m pytest tests/verification --basetemp=release/pom-014x/x4d1/processor-temp -q --junitxml=release/pom-014x/x4d1/processor.xml`. The browser harness retains its standard loopback permission fixture. The extraction matched the ZIP and rebuilt dist byte for byte. Each generated export also matched its ZIP after pytest.

| Gate | Result | Run or artifact |
| --- | --- | --- |
| Unit | 623 passed | `76402d1d5e2b426387481b1c3eeee8af` |
| TypeScript and production build | Passed | `f3b5bf940ef64cb2920292a92053ad28` |
| Ruff lint and format | Passed | `b93b3f4b63ac45658e2847af124aae60`, `2d5bba3d315442cab7261cd1fcc9eb22` |
| Python | 123 passed, one expected Windows symlink skip | `5b6d65c7bb3e4e309ac4beb7a3259ccd` |
| Exact-package Chromium | 66 passed | `8b9b7087a225400b8b0b0ef6948b10fa` |
| Processor | 17 passed, pytest cache warning | `processor.xml` |
| Generated exports | 108 nested passes, counted separately | `shared-results.json` |

The original 50 tracked changes remain. Short status now has 40 untracked entries including the new report and two browser verification files. No commit, clean-release qualification or publication was performed. `scripts/verify.py` now includes the AST checker in both Ruff gates. The test wrapper adds no production dependency.

## Architecture comparison

Graphify code-only snapshots of `src`, `tests`, `companion` and `scripts` are retained in `graphify-out/pom-014x4d-review/final/` and `graphify-out/pom-014x4d1/`. Nodes increased from 1,613 to 1,629 and edges from 5,624 to 5,678. Static relative imports increased from 434 to 438, all four from the new browser fixture. The same 15 cycle-participating edges remain. Bounded queries traced `generateProject`, `pageNames`, `projectClassName` and `sharedExpression`. The existing project-wide dependency collection remains authoritative. No production import edge, second dependency graph or source-text deduplication pass was added.

## X.4E handoff

Keep `generateProject` as the owner of the identity mapping and `ProjectPageExports` as the renderer input. Preserve the shared member mapping when dispatch moves from terminal projection to ordered operations. Both modes must use the active browser page for actions, waiting assertions and downloads. Do not generate a private page model from a projected test workflow. Retain the structural and unmodified ZIP tests, popup closure, variant isolation, typed operands, consumer failure and cleanup gates. Production interleaving stays gated. X.4F owns projection retirement and X.5 owns recovery qualification.
