# Recording insertion semantics

| Editor choice | Durable operation |
| --- | --- |
| At beginning | Before the first entry ID, or append when empty |
| At end | Append to the action phase, before terminal assertions |
| Before selected entry | Before its stable entry ID |
| After selected entry | After its stable entry ID |

Start validates the anchor and action phase against the effective checkpointed sequence. Executable actions stay before terminal assertions. An unsaved sequence entry or local draft change disables recording. Applying a review recomputes insertion against the current checkpoint and rejects stale revisions and missing anchors. Existing entries retain IDs and relative ordering.

If the project changed, select **Rebase draft to current project** once the capture is ready for review. The existing editor checks its base digest. If the owner or anchor changed incompatibly, the capture remains in the checkpoint for recovery. F does not provide an anchor relocation or a three-way merge. Check, implicit input and document position protections run before commit.
