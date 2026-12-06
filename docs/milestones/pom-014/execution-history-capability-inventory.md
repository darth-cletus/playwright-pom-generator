# Execution history capability inventory

This inventory describes the POM-014F baseline. Each only-reporting component below was removed.

| Source | Symbols and responsibility | Consumers and dependencies | Existing verification |
| --- | --- | --- | --- |
| `src/sidepanel/reports.tsx` | `ReportControls`, `History`. Import, list, filter, compare, delete and export runs. | Mounted by `App` in Project. Calls report parser, IndexedDB history and attachment controls. | Reporting-only Chromium journey and the former JUnit import portion of the workflow-backed journey. |
| `src/sidepanel/report-artifacts.tsx` | `ArtifactControls`. Attach, read, download, protect, expire, delete and bundle artifacts. | Mounted by `History`. Calls report artifact operations and the shared download callback. | Chromium upload, reopen, ZIP content, cleanup and delete assertions. |
| `src/core/report.ts` | `RunReport`, `importJUnit`, `compareReports`, rollups, instability heuristics and serializers. | Used by report UI, history and attachment ZIP code. Used browser XML and hashing APIs. | Four reporting-only Vitest cases and the report Chromium journey. |
| `src/core/report-history.ts` | `openReportDatabase`, `reportHistory`. Opens `pom-run-history`, stores reports and deletes attachments atomically with runs. | Calls extension-origin IndexedDB directly. Separate from Chrome project storage and Web Locks. | Chromium persistence, limits and delete paths. |
| `src/core/report-artifacts.ts` | `artifacts`, `registerArtifact`, `retrieveArtifact`, `expirationCandidates`, `exportRunBundle`. | Attachment UI, report persistence and ZIP helper. Owns artifact metadata and binary contents in the same database. | Chromium header validation, hashes, retention and bundles. |
| `src/core/python-package.ts` | `reportBundleZip` and binary input branch. | Sole consumer was `exportRunBundle`. | Reporting-only path allowlist checks. |
| Manifest, package manifests, project application and Python companion | No reporting-specific permissions, libraries, commands, messages or routes. | Existing authoring and validation integrations. | Retained build, browser, unit and Python tests. |

Legacy run data and copied files may remain in the profile. Authoring data and external report files have separate ownership. [Migration design](execution-history-migration-design.md)
