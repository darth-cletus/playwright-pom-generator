# Draft validation contract

| Boundary | Entry point | Checks |
| --- | --- | --- |
| Create and load | `createTestDraft`, `readTestDraft` | Version, IDs, revision, structure, step language and initial project/test ownership. |
| Edit and checkpoint | `editTestDraft`, `transitionTestDraft`, `serializeTestDraft` | Lifecycle, bounds, allowlisted draft fields and independently cloned values. Unresolved records and empty sequences can be checkpointed. |
| Recover | `recoverTestDraft` | Bounded JSON read, ownership and stale revision diagnostics. Keeps a structurally valid draft available even if its project or test was removed. |
| Explicit rebase | `rebaseTestDraft` | Ownership and sequence anchors against the current project. Reopens editing for reassignment and review. |
| Review and commit preparation | `reviewTestDraft`, `prepareTestCommit` | Ownership, anchors, base revision, evidence and references, positional bindings, discovery conflicts and full catalog consistency. |
| Lower and generate | `readLibrary`, `readProject`, `resolveSuite`, `generateProject` | Reuse the existing project, workflow, suite, variant, download and document validation paths. |

Draft results carry a stable code, error severity, category, recoverability, remediation message and optional artifact, step or field. `stale-revision`, `anchor-missing` and identity or discovery conflicts request explicit review. `unsupported-version` requests a compatible reader. `unresolved-target` also blocks proposals awaiting confirmation. Point-of-edit reference failures identify the applicable step. `invalid-test` covers rejected downstream validation, including mismatched parameter bindings, unsupported document order and invalid assertion configurations. The application can route on the diagnostic code without copying lower-level exception text from user data.

The existing catalog revision is the conflict token. Any intervening catalog write invalidates preparation, including a write to another project. A missing test or anchor can be reported directly. Changes to referenced workflows, elements or the sequence are conservatively covered by the stale-revision result. Rebase applies the explicit operation to the latest project and requires a fresh review. It carries forward the staged edits and evidence for reassessment.

Prepare inside POM-014C's canonical command boundary after loading current state under the existing lock. Persist the resulting project together with its revision update. Treat `expectedRevision` as the precondition and acknowledge success after the persistence operation returns.

## POM-014E review

Check impact reports changed positional assertions, implicit inputs and download positions. Review accepts an explicit replacement or removal for affected positional assertions. Implicit parameter and document-source rebinding remain guarded. Candidate metadata is validated with the existing project and suite readers.
