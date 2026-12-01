# Roadmap

| Milestone | Scope |
| --- | --- |
| POM-002 | Structured locator engine, semantic locators, tunable test ID priorities, browser validation, and candidate overrides. Release acceptance is tracked separately. |
| POM-003 | Interactive inspection, DOM navigation, and a shared scan and pick collection. Browser release acceptance is tracked separately. |
| POM-004 | Optional Python Playwright companion, document and target correlation, runtime evidence, and export policies. Installed-browser release acceptance is tracked separately. |
| POM-005 | Reviewed repeat discovery, scoped components and collections, runtime evidence, and Python package generation. |
| POM-006 | Advanced SPA lifecycle management. |
| POM-007 | Iframe and open shadow DOM paths, targeted embedded permissions and scoped Python generation. Installed-browser acceptance remains open. |
| POM-008 | Static import, reviewed locator changes and revision-bound Python diffs. Project-wide and dependency-aware reconciliation remain open. |
| POM-009 | Portable generation profiles, sync and async Python, framework constructors, package layouts, and declarative templates. |
| POM-010 | Consent-based interaction recording and workflow modeling. Special browser interactions and installed-browser acceptance remain open. |
| POM-011 | Workflow-based pytest project export. Cross-document validation, framework discovery and controlled local execution remain open. [Verification](pom-011-verification.md) |
| POM-011A | Structured PDF checks for reviewed downloads and explicitly selected local files. General visual table discovery and inspection remain open. [PDF verification](pom-011a-verification.md) |
| POM-011B | Structured XLSX checks for selected cells and explicit table ranges. Workbook inspection and automatic table discovery remain open. [XLSX verification](pom-011b-verification.md) |
| POM-011F | Offline JUnit reporting, saved history, comparison and manual artifact retention. Live events, reruns and automatic artifact capture depend on POM-011E. [Verification](pom-011f-verification.md) |
| POM-013 | Persistent local projects, page libraries, reusable multi-page workflows, and integrated test authoring. [Requirements](pom-013-requirements.md) ? [Verification](pom-013-verification.md) |
| POM-012 | Release candidate packaging and integrity checks. Installed Chrome and Edge acceptance and unresolved release gates remain open. [Readiness](release/readiness.md) |

Prioritize broadening the semantic comparison fixtures as differences emerge between the browser estimates and actual Playwright matching.
## POM-006 dynamic application support

The v0.6.0 extension adds live observation, SPA tracking, conservative replacement, dynamic collection diagnostics, and revision-bound Playwright evidence. Review remaining coverage and manual acceptance in the [POM-006 verification report](pom-006-verification.md).
