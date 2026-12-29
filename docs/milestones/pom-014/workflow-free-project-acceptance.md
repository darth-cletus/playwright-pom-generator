# Workflow-free browser acceptance

## POM-014G discovery acceptance

The packaged browser scenario records a multi-document test and discovers two pages and three elements, keeping two interactions with the same proposed element. A second test reuses those targets and adds one element. The third uses an approved dynamic route, refuses automatic selection of a repeated test ID, and stages the chosen element on the known page. An additional capture is inserted into the first committed test while preserving its assertions and sequence IDs.

The editable backup contains three tests, two pages, five elements, zero workflows and only authored project fields. The imported project runs three passing tests in each of the synchronous and asynchronous pytest profiles, with external JUnit verification. [G verification](automatic-discovery-verification.md)

## POM-014F baseline

The Chromium test `records two workflow-free tests across documents and executes the imported project` uses the real extension and the product search and results fixtures. Each test records a form entry, submission, document transition and result action. The first stages a page and targets, saves its review, and reopens it after a panel reload. The second explicitly selects the same shared target IDs. Both receive assertions through the integrated editor before test commit.

The test also reopens the first committed test, inserts one more recorded action after the selected result action, and verifies that the existing assertion and sequence IDs are preserved. The exported editable backup reopens as an independent project with two tests, two shared pages and zero workflows. The test exports the complete project in both basic Python profiles and runs pytest from each extracted ZIP. Both runs assert two passing tests. The recording checkpoint excludes captured input values. Generated tests use `POM_PRODUCT`.

The scenario passed on the built extension and on the extracted production candidate. See [recording verification](recording-verification.md) for the artifact, harness and remaining coverage.

## POM-014I schema v2 continuation

The generated execution scenario builds one workflow-free draft with a typed integer input, two environment-backed variants and a value assertion using the same parameter ID. The scenario changes document state twice and asserts before each transition and after returning. Both Python profiles pass both variants. A wrong intermediate expectation fails both variants in each profile.

The extension-based document comparison scenario uses the draft editor to create two distinct download occurrences. It checkpoints a PDF label and XLSX cell comparison, then reviews and commits the resulting test. This scenario verifies authored persistence and source identity. Real document processing and external JUnit are covered by the separate generated document-worker scenarios. The combined milestone journey that joins recording, discovery, authoring, recovery, and real document execution is still open. [Milestone report](pom-014i-completion-report.md)
