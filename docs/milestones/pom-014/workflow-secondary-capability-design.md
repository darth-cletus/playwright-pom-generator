# Workflows as a secondary capability

**ADR-014-014.** A test sequence can own actions and assertions directly. Reusable workflows remain explicit shared artifacts referenced by some tests. Recording a test creates no workflow, and projects can contain only test-owned sequences.

**Reusable workflows** contains explicit workflow creation and the compatibility entry point for project recording. Existing workflow-based test creation and standalone workflow tools remain available. The Tests editor sits first, ahead of the compatibility controls. Existing workflow-backed tests keep their references, generation behavior and portable representation.

Extraction of a selected test sequence into a reusable workflow is outside F. Preserve the legacy controls until their remaining workflow import, authoring and discovery capabilities have verified replacements.
