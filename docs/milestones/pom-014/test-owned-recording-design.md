# Test-owned recording design

Stage record covering recording design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

Open **Tests** and choose **New and record test**, or open an existing draft, choose **Recording position**, and select **Record test**. If a site requires optional access, approve it from the originating request. The application establishes ownership before the recorder connects to the authorized document.

The recording context remains visible across workspaces. Under **Recording page**, select an existing page or create a named draft page. That page stays selected across navigation until you choose a different one. **Scan this recording page** scans the bound document on request. Choose the results to stage, or continue recording and discover elements through interactions. Stable matches reuse target IDs, and ambiguous matches remain available for review.

Page choices and staged scan results are checkpointed with the captured actions. Use **Return to recording test** to select the owning project and draft. After **Stop project recording**, resolve any remaining targets and apply the capture. Add assertions with the sequence editor, then save the checkpoint and commit the test. Commit publishes staged pages and targets with the test. Exports share Python page classes by saved page ID.

See the [session contract](capture-session-contract.md), [review behavior](integrated-recording-review.md) and [recovery procedure](capture-checkpoint-and-recovery.md).
