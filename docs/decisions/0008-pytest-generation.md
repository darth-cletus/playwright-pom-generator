# Workflow snapshots and pytest project export

> Superseded for the redesign by [decision 0016](0016-redesign-project-library.md): tests refer to shared flows by ID instead of embedding workflow snapshots, output is synchronous only, and every variable value, base_url included, is an environment-variable reference. This record still describes the schema 3 export until switch-over.

The optional suite v1 cross-document plan binds multiple reviewed downloads and uses the shared document comparator. [POM-011C decision](0013-cross-document-validation.md)

POM-010 already models reviewed actions, locator targets, workflow parameters and Playwright assertions. POM-009 provides the shared sync and async Python renderer. The companion can analyze Python statically and run structured locator queries against an attached browser.

Suite schema v1 embeds workflow snapshots so the editor can validate and generate projects offline. Referencing only model IDs would need a separate dependency store and bundle resolution. Copying generated Python into the suite would make edits and reviews depend on parsing source. Export uses the same generated files as preview. Existing project integration emits new test modules against an explicit fixture contract for manual review and installation.

Standalone sync projects use function-scoped pytest fixtures. Async projects own an event loop, browser and context per test and use native pytest parameterization without an asyncio plugin. Framework-owned sync fixtures retain their own lifetime. [pytest parameterization](https://docs.pytest.org/en/stable/how-to/parametrize.html)

The extension generates code for the user to run with trusted dependencies in an authorized environment. Pytest collection imports tests, fixtures and plugins, so a future execution integration must authorize collection as well as execution. Extending the companion would need a separate workspace trust model, a plan with fixed commands and a process supervisor. A generic command endpoint would expose more capability than pytest requires. A subprocess and temporary working directory alone do not sandbox Python.

A terminal download can opt into Playwright download handling with a generated filename and a per-test temporary copy. The helper checks the saved size and optional SHA-256 digest and deletes the copy. The browser context owns its original download. The size check occurs after transfer, so it provides no download quota. Structured PDF and spreadsheet validation needs separate, resource-limited extraction and representative malformed fixtures. [Playwright Download](https://playwright.dev/python/docs/api/class-download)
