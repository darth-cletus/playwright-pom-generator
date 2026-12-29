# UI capability parity matrix

| Capability | Location in the shell | Verification |
| --- | --- | --- |
| Active project, create, import, export, duplicate and delete | Header selector, onboarding and Project | Shell onboarding and existing project import/reload tests |
| Saved tests, dataset variants, assertions, suites, pytest package | Tests | Multi-page project, document fixtures and generated pytest |
| Shared workflows, action edits and recorded target binding | Tests, linked from Project | Recorded journey, popup, SPA and manual project cases |
| Saved pages, elements, reverse dependencies and locator repair | Pages | Existing project repair and reference guards |
| Scan, inspector, live discovery, components and scoped contexts | Pages | Visibility, navigation, dynamic and nested-context browser coverage |
| Python code and package output, profiles and source review | Pages | Python generation and static review checks |
| Companion pairing and validation | Pages, linked from Project | Real CDP companion browser coverage |
| Portable pytest drafts and document validation editors | Tests | Existing standalone, cross-document, PDF and XLSX fixtures |
| External execution results and artifacts | Retired from extension in F.1 | Generated pytest writes standard JUnit for CI or an external reporting system |
| Draft inventory and diagnostics | Project, header and matching test entry points | Browser restart and read-only inspection |
| Project recording | Persistent strip with review in Tests | Recording state across workspace switches plus all existing capture tests |

Workspace transitions preserve mounted tools and local form state. Advanced JSON and dataset edits are held by project ID for the lifetime of the panel. The existing project recorder remains project-scoped.

## POM-014E test authoring

The integrated editor covers test-first creation, action/sequence changes, shared targets, reusable workflow references, ordinary checks, binding decisions and checkpoint recovery. Legacy variant administration and advanced document and portable suite controls remain available. See the [consolidation inventory](test-authoring-consolidation.md) for retirement gates.

## POM-014F recording parity

| Capability | Primary path | Compatibility path |
| --- | --- | --- |
| Record, pause, stop and follow authorized documents | Integrated test editor and persistent strip | Reusable workflows and standalone Workflow tools |
| Review captured targets and stage discoveries | Test capture review with explicit assignment | Legacy workflow review and project proposal |
| Generate runnable tests | Commit the integrated test draft and export | Existing workflow-backed tests and standalone bundles |
| Recover recording work | Local test draft checkpoint | Existing project/session or standalone workflow draft |

[Consolidation analysis](recording-consolidation-analysis.md)
