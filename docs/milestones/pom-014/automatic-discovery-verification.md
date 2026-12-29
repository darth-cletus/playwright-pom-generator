# Automatic discovery verification

The local exact candidate is `release/pom-014g-final/extension.zip`, SHA-256 `0ab7904552f77fae552a2321cfbd027f591541a3ea20834cd575ae9b0b419d57`. Release tooling validated its file allowlist. The production manifest hash matches F.1. Chromium exercised the extracted ZIP with the existing test-only loopback grants.

| Verification | Evidence |
| --- | --- |
| Vitest and TypeScript | 110 unit tests passed. TypeScript and production build passed. |
| Focused exact package | Discovery, Chromium restart recovery and 250-action checkpoint passed. A subsequent focused run also verified changed locator evidence, blocked apply and explicit discard. |
| Full exact package | All 59 Chromium checks passed in 242.10 seconds. |
| Workflow-free journey | Three tests, two pages, five elements and zero workflows. Verified initial discovery, repeated target reuse, later additive discovery, an approved dynamic route and existing-test insertion. |
| External execution | Imported project produced three passing tests in each of the sync and async profiles. Standard JUnit was checked externally. |
| Evidence and conflicts | Resolver tests exercised route precedence, same-URL markers, duplicate test IDs, conflicting locator evidence and bounded checkpoint data. Application tests exercised competing discoveries and reuse after explicit rebase. |
| Responsive review | Browser review exercised 280, 340 and 480 px. The scenario uses keyboard start, stop and apply. |
| Python and Ruff | 76 passed, one symlink case skipped. Ruff check and format verification passed. |
| Resolver measurement | The 250-action synthetic case with 20 pages and 100 elements per page measured 5.84 ms p95. [Workload details](discovery-security-and-performance.md) |

Accepted review choices survived panel reload. Chromium restart coverage exercised acknowledged raw capture. Browser, domain and application coverage are listed individually in [traceability](requirements-traceability.md).
