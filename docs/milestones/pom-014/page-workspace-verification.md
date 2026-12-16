# POM-014H Pages workspace verification

The exact candidate is `release/pom-014h-final-r2/extension.zip`. SHA-256 is `972f6575259521c295791b777ddd9f0dc6a0be8aae0493f3aab404f60f5c6942`. The release packager validated its allowlist. The production manifest matches G. Chromium tests exercised the extracted build with the existing test-only loopback grants.

| Verification | Result |
| --- | --- |
| Vitest and TypeScript | 111 passed. TypeScript and build passed. |
| Full exact-package Chromium | 60 passed in 250.47 seconds. |
| Focused exact-package Pages journey | Passed manual definitions, zero/one/multiple live matches, scan cancel and approve, stable identity, delete confirmation, referenced guards and responsive widths of 280, 340 and 480 px. The extended rerun passed shared locator repair, dirty test draft isolation and external workflow-free pytest with JUnit. |
| Python and Ruff | 76 passed, one symlink case skipped. Ruff check and format verification passed. |
| Project application | Invalid class or locator conflicts, stale revisions and a simulated storage write failure leave the committed project unchanged. |
| Architecture | Same eight existing locator/runtime back edges. No new production import cycle. |

The screenshot and exact-package evidence are retained under `release/pom-014h-evidence/`, including `acceptance-evidence.zip`. The per-scenario table separates browser, application and superseded requirements. [Acceptance traceability](requirements-traceability.md)
