# Author a project and export tests

1. Open the extension on the page you want to automate. Create or select the project that will own the test. Review the origin before granting access.
2. In Pages, review the saved page, URL and selected elements. Use a locator that identifies one intended target. If a shared locator needs repair, check the affected tests first. [Pages walkthrough](milestones/pom-014/page-object-workspace-guide.md)
3. In Tests, open or create a test. Add steps directly, start a test-owned recording or insert a reusable workflow. Review each staged target. A repeated label alone does not prove two elements are the same.
4. Place assertions where the condition must hold. Bind inputs and expectations to the intended dataset columns. Supply environment variable names in the project and actual values only to the external runner. The [editor checklist](milestones/pom-014/pom-014i-resumption.md) identifies controls that are still pending.
5. Wait for checkpoint acknowledgement before closing the panel. Review and commit the test. If another panel changed the library, refresh before retrying. Inspect an existing checkpoint before discarding it. A backup contains the committed project only.
6. Preview the selected test or suite. After changing a shared target, regenerate all affected tests. Export the pytest ZIP and extract it into its own directory. Check the manifest and generated instructions, then run trusted code in a separate environment. See [pytest generation](decisions/0008-pytest-generation.md).
7. Keep JUnit reports and downloaded artifacts with the runner. Import a backup only when you want a separate project copy. If confirmation was interrupted, check the project list first.

For a failed save, keep the panel open. A quota warning means the write was rejected. Free space or reduce the change. For an uncertain acknowledgement, inspect the latest revision before retrying. See [recovery limits](project-contracts.md#recovery-and-conflicts).
