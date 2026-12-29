# Baseline verification

## Repository snapshot

| Item | Observed baseline |
| --- | --- |
| Branch and commit | `refactor/project-centric-workflow` at `3f49c9ee3874cd952f47a987d323c83b6ee1a551` |
| Tracked branch | Local tracking reference `origin/refactor/project-centric-workflow`, 0 ahead and 0 behind. Remote state was not fetched. |
| Local Git tags | No local tags. `pre-workflow-refactor` does not resolve. |
| Initial worktree | Three staged documentation edits in README.md, docs/pom-013-verification.md and docs/pom-013c-verification.md. Preserved. The release baseline was built in a clean local clone. |
| Application versions | Extension 1.0.0 RC1, companion 1.0.0rc1. The current source commit contains POM-013C changes and a follow-up evidence commit. |
| Environment | Windows NT 10.0.26200, Node 26.13.1, npm 11.20.0, Python 3.14.0, loopback fixtures, Node Playwright 1.65.1 and Python Playwright 1.65.2, both pinned to Chromium and Headless Shell revision 1255 (159.0.8154.6). Hosted workflow declares Windows/Linux with Node 22 and Python 3.13. |

The intended branch already exists. If a named local baseline is desired, the recommended command is `git tag -a pre-workflow-refactor 3f49c9e -m "Project-centric refactor baseline"` after maintainer confirmation. No tag or remote changes were made.

## Commands and results

| Check | Execution | Actual result |
| --- | --- | --- |
| Locked install | `npm.cmd ci` on workspace and isolated clone | 54 packages installed in each, registry install audit reported zero vulnerabilities. npm flagged the existing esbuild postinstall for its allowScripts reporting. |
| Unit tests | `npm.cmd test -- --exclude '**/.venv/**'` | 82 passed across 16 files in 584 ms. Exclusion avoids nested local release checkouts. |
| Build | `npm.cmd run build` | Passed TypeScript no-emit checks and production esbuild bundle. |
| Browser baseline from dist | `npm.cmd run test:browser` with POM_PYTHON | 50 passed, 1 failed in 190.35 seconds. Existing recording-limit check did not observe terminal stopped/limit text at tests/browser/inspector.browser.ts:1052. |
| Focused exact-archive browser check | Extracted ZIP with POM_EXTENSION_DIR, `npm.cmd run test:browser -- -t 'bounds a large trusted recording'` | 1 passed, 50 intentionally excluded by name filter, 2.89 seconds. |
| Full exact-archive browser suite | `POM_EXTENSION_DIR=<extracted ZIP> npm.cmd run test:browser` with POM_PYTHON in the clean clone | 51 passed across two files in 190.83 seconds. No failures or skips. |
| Python | `python -m pytest -p no:cacheprovider -q --basetemp .venv/pom014a-python companion tests/pdf tests/xlsx tests/cross-document --tb=short` | 76 passed, 1 skipped in 31.02 seconds. POM-011C's Windows symlink fixture cannot create a symlink here. |
| Static checks | `python -m ruff check` and `python -m ruff format --check` over CI Python paths | Passed, 27 files already formatted. `python -m pip check` also passed. |
| Packaging | `python scripts/release.py prepare --candidate 1` in clean clone, then `python scripts/release.py verify release/v1.0.0-rc1 --commit 3f49c9ee3874cd952f47a987d323c83b6ee1a551` | Verified release inventory, ZIP, wheel, sdist, SBOMs and checksums. Fresh companion installation, dependency check and CLI smoke passed. |

Executable generated automation, persistence, project/backup import, JSON serialization and fixture-based execution are covered by the browser and unit suites. The initial browser result preserves the existing failure. The focused check and a complete archive run passed. The original failure did not reproduce in those runs. The underlying cause is unknown, so investigate it before modifying lifecycle or recording-limit behavior. No production or test files were changed during the assessment.

The ignored bundle is in `.venv/pom014a-baseline/playwright-pom-generator/release/v1.0.0-rc1`. Its Chrome ZIP SHA-256 is `2f1ef3bfe0f2d67a4eccc646b33fba10a559a1c506b045a1b9e8838f7c9100a9`, matching the previous POM-013C Chrome archive. The baseline manifest binds it to `3f49c9e`. The browser harness uses a disposable profile and local fixture permission setup. Native installed Chrome/Edge workflows, hosted CI for the assessment, and publication were outside the local run. [Prior POM-013C evidence](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-013c-verification.md) · [Release gates](../../release/readiness.md)

The documentation check validated all 22 Markdown deliverables, five JSON companions, 85 unique requirement IDs, 26 acceptance scenarios, local Markdown file links, and traceability source paths.
