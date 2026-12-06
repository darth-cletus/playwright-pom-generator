# Execution history migration design

The retired feature stored reports, attachment metadata and content in the separate extension-origin IndexedDB database `pom-run-history`. The new panel leaves those stores untouched. It performs no migration, normal background cleanup, or file deletion. This policy preserves existing profile data and any original external XML or artifacts.

Project backups use schema version 1. The original reporting implementation never embedded its runs into the project format. The existing project reader picks supported authored fields, so extra legacy metadata in a valid v1 project is ignored when importing an independent copy. The source file remains untouched. Fresh export reflects the canonical authoring model. The existing draft envelope, receipts and storage limits continue unchanged.

A retained older version may access the old database if it runs with the same extension origin and profile. The separate authoring data remains on its existing schema. Profile removal or browser data cleanup can remove extension-origin storage independently of this milestone.

The packaged Chromium test seeds all three old stores, navigates the replacement panel and re-reads the rows. The same test imports valid authoring definitions alongside synthetic historical metadata and checks a new export.
