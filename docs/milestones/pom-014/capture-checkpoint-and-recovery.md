# Capture checkpoint and recovery

Stage record covering capture recovery design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

The canonical project application stores capture snapshots in the existing local authoring envelope. The panel normally coalesces updates over 400 ms, and schedules immediate writes for pause and stop when no write is already in progress. This interval is a scheduling target. Lock contention, write latency and errors can extend it. One write is in flight per panel. Capture storage grows with action count and bounded locator evidence, up to 250 actions. The existing 32-draft limit and 4,000,000-character per-checkpoint serializer limit still apply. Browser quota may reject a write earlier and leaves unrelated draft records in place.

The recording strip shows captured and acknowledged counts, pending writes and recoverable errors. **Retry capture checkpoint** resends the unacknowledged snapshot, then drains newer steps. The application checks the previous prefix and the version, and accepts an identical one-version retry after a lost acknowledgement. A conflicting version cannot overwrite saved work. On failure, the panel retains its volatile buffer within the recorder limit. If necessary, stop and explicitly recover the last saved actions.

After closing or restarting Chromium, open **Recoverable drafts**, choose the owning test and select **Resume in Tests**. For an interrupted open checkpoint, use **Review saved capture** after the original session has stopped. A completed checkpoint reopens directly in review, with saved target choices. Only acknowledged actions and choices are durable. Discarding the capture returns to the prior draft and keeps its existing work.

See [draft persistence and recovery](draft-persistence-and-recovery.md) for the shared authoring envelope, revision checks and receipt behavior.
