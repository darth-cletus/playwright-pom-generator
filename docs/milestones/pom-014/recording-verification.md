# POM-014F recording verification

| Verification | Result |
| --- | --- |
| Vitest and TypeScript | 109 tests passed, TypeScript check passed. |
| Exact packaged Chromium | 59 passed in 249.24 seconds. The subsequent focused recording run also passed against the same package. |
| Companion and document validation | 76 passed across companion, PDF, XLSX and cross-document suites. One symlink case skipped because symlink creation was unavailable. |
| Workflow-free Chromium authoring | Two real multi-document recordings, direct test draft application, two assertions, shared targets and zero workflows after backup and import. The focused run inserted another capture after a selected action in an existing test, preserving its ID and other entries. Sync and async exports each executed two passing pytest tests. |
| Chromium restart | Paused capture acknowledged an action, survived profile restart and reopened its owning test after switching projects. Explicit capture discard restored the test draft. |
| Recorder limit | The legacy 250-event case and a test-owned case verify terminal status and listener cleanup. The latter also verifies that all 250 actions reach durable review. |
| UI | Browser scenarios exercised 280, 340 and 480 px during capture review, native keyboard start, stop and apply, and the persistent strip through Pages and Project. |

The verification ZIP is `release/pom-014f-final-r2/extension.zip` with SHA-256 `947c0f7489e00bf783b5a1036fe296d41206ddb6e96ede8da9fdeb7183a7dc07`. The browser harness copies its extracted files and grants only the local fixture hosts and optional navigation capability in its temporary manifest, as in earlier milestones. Production ZIP members were checked against the release allowlist. The pytest subprocess runs asynchronously so Chromium can reach the Node fixture server during execution. Browser polling awaits project changes and the terminal recorder display before asserting them.

The test suite directly verifies restart and lost-write acknowledgement at separate boundaries. The [traceability matrix](requirements-traceability.md) records scenarios that still lack dedicated F browser coverage.
