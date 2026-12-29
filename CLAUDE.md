@AGENTS.md

## Product direction

- Single-user tool: record browser tests, manage them with shared pages and flows, export pytest + Playwright Python.
- The target design is in `docs/redesign/`. Start with `docs/redesign/README.md`, which also says which file wins when two disagree.
- Progress and decisions are in `docs/redesign/PLAN.md`.

## Rules that must not be broken

- Tests and flows refer to shared elements and flows by ID. Never store copies of selectors in steps.
- One exporter produces all Python, including previews in the interface.
- `docs/redesign/contract/expected-export` is the golden output. Do not edit it to make a test pass. If the contract must change, change the schema, exporter and contract tests together, and tell the user.
- Never store typed passwords. Record a reference to a test value.
- Every variable value, `base_url` included, is an environment-variable reference. The product never stores or exports real values (option A, `docs/redesign/PLAN.md` section 4).
- The library never reads `pom.projects.v1`. Old projects are not migrated or supported. The schema 3 modules were removed at the switch-over (stage 6, listed in `docs/redesign/removed-at-switch-over.json`); do not bring them back.
- Do not build test execution, product sign-in, approvals or team features.

## Redesign decisions and AGENTS.md

`docs/redesign/PLAN.md` section 0 records the user's decisions. For redesign work they win over older rules in AGENTS.md. Stage 0 updated AGENTS.md and the decision records to match ([decision 0016](docs/decisions/0016-redesign-project-library.md)): the recorder may collect typed values and store them in ordinary fields (password fields still prompt for a variable or generated value), Python output has one sync format, and old projects have no support. Use Graphify at every stage: query before changing code, then extract a comparable after graph, as `PLAN.md` section 9 describes. Each redesign stage also runs the test suites and `python scripts/check_docs.py`; it needs no milestone report or release packaging. Data-table cells are plain values; secrets belong in environment-reference variables.

## Confirmed commands (Windows, 29 December 2026)

- `npm run lint` (ESLint with type-checked rules on `src` and `tests`) is clean. `npm test`: 243 passed in 19 files. `npm run build` passes.
- TypeScript stays on 5.9 (`~5.9.3`): typescript-eslint 8.79 supports TypeScript only below 6.1, so a TypeScript 7 bump breaks `npm run lint`. Ruff stays on 0.12.12: Ruff 0.17 checks more rules by default and reports 45 findings plus format changes. Decline Dependabot bumps of either until the tools or the code are updated together.

- Python checks use the project venv: `.venv/Scripts/python.exe -m pytest companion tests/pdf tests/xlsx tests/invocation tests/cross-document tests/verification` (153 passed, 1 skipped). The system Python lacks the dev dependencies, and a global Ruff newer than the pinned 0.12.12 reports extra rules.
- `npm run test:browser` needs `npm run build` first, Chromium plus Headless Shell (revision 1260, for Playwright 1.66.1), and `POM_PYTHON` set to the venv Python (for example `POM_PYTHON="$(pwd)/.venv/Scripts/python.exe" npm run test:browser`). Otherwise the generated-pytest checks start the system Python and fail with `No module named 'playwright'`. With it: 46 passed in 5 files, in about 40 seconds.
- Contract checks need `pytest`, `pytest-playwright` and `jsonschema`, which the project venv lacks. Use a separate venv outside the repository, with Playwright pinned to the installed browser revision (1.66.1 for revision 1260). From `docs/redesign/contract`, run `pytest test_contract.py -p no:cacheprovider` with `PYTHONDONTWRITEBYTECODE=1`. Start `python mock-shop/demo_site.py`, set `SHOP_GUEST_EMAIL`, `SHOP_CUSTOMER_EMAIL` and `SHOP_STAGING_PASSWORD` to the mock shop's sample values (see `docs/redesign/README.md`), then run a copy of `expected-export` with `pytest --base-url http://127.0.0.1:8123`, so no caches land in the golden folder. Since the X7 import (the `gap` step): 42 contract tests pass, and the export passes 6 of 6.
- `node scripts/export_project.mjs PROJECT.json OUTPUT_DIR` exports a project with the product's exporter (`src/core/library/export.ts`). For `docs/redesign/contract/example-project.json` the output equals `expected-export` byte for byte; CI runs it against the mock shop on Linux.
- Run Vitest suites one at a time. If test files fail at their first `describe` or `it` with `Cannot read properties of undefined (reading 'config')`, `Vitest failed to find the runner` or `failed to find the current suite`, check the drive letter of the working directory. Started from a lowercase `c:\Users\...` path, Vitest's module IDs (`/@fs/c:/...`) do not match its root (`C:/...`), so it loads a second copy of `vitest` and every file fails. Run from an uppercase path, for example `powershell -NoProfile -Command "Set-Location 'C:\Users\jurid\source\playwright-pom-generator'; npm test"`. The earlier "stale cache" and "two runs at once" explanations were this (confirmed 28 December 2026).
- Keep `docs/redesign` out of formatting and test discovery. Ruff, ESLint, pytest and Vitest already skip it; `scripts/check_docs.py` includes it and passes.
