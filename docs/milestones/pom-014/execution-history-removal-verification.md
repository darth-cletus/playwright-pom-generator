# Execution history removal verification

The final local ZIP is `release/pom-014f-1-final/extension.zip`, SHA-256 `328a7fc9dea752b80456e5ea8f36b1d883a75e3b8f942fe8d42625035d3d6231`. Release tooling validated its production file allowlist. Browser tests used a copy of the extracted package with the existing test-only loopback host grants and optional web navigation pregrant.

| Verification | Result |
| --- | --- |
| Vitest | 105 passed. Four tests exclusively covering the retired subsystem were removed. |
| TypeScript and production build | Passed. |
| Exact packaged browser regression | 59 passed in 233.89 seconds. Both focused authoring and legacy compatibility scenarios passed again after adding portable field assertions. |
| Python | 76 passed, one symlink case skipped because symlink creation was unavailable. |
| Ruff | Check and format verification passed for the companion and modified Python harness. |
| Legacy profile and backup | Packaged browser test preserved seeded report rows, attachment metadata and contents, and verified the retired controls were absent across all workspaces. Imported authored data survived and synthetic historical metadata was omitted from the new export. |
| Workflow-free browser acceptance | Two recorded tests shared targets in an imported project with zero workflows. The existing-test insertion step preserved the test, sequence and assertion IDs. Sync and async generated pytest each produced two passing cases, verified in standard external JUnit XML. |
| Static source and bundle audit | Retired controls, parser, artifact commands, ZIP wrapper and IndexedDB entry point absent from production code. |

The Python harness reads JUnit directly from its temporary external execution directory. The extension never receives the report. F.1 keeps the F recorder test assertions and does not change production recording lifecycle behavior. [Recorder investigation](recorder-limit-investigation.md)

Commands included `npm.cmd test -- --exclude '**/.venv/**'`, `node_modules/.bin/tsc.cmd --noEmit`, `npm.cmd run build` through the release ZIP creator, and `npm.cmd run test:browser` with `POM_EXTENSION_DIR` and `POM_PYTHON` set. Python ran `-m pytest -q companion tests/pdf tests/xlsx tests/cross-document`, `-m ruff check` and `-m ruff format --check`.
