# Authoring and execution boundary

ADR-014-015 is approved. The extension owns editable automation definitions, shared pages and locators, assertions and data, recoverable drafts and captures, and Python and pytest exports. Reusable workflows remain optional as specified by ADR-014-014.

Run generated tests in pytest, CI or a compatible framework. The execution environment owns status, JUnit output, execution history, attachment storage and analysis. Run `python -m pytest --junitxml=results.xml` externally when the reporting system accepts JUnit.

The optional companion supports locator checks and static source review. Generated Python workers still validate downloaded PDF and XLSX files and cross-document assertions when pytest executes the test. Authoring feedback stays available in the panel. A local test runner is a separate product decision.
