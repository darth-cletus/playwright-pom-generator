# Capture-to-sequence contract

The recorder normalizes trusted interactions and emits ordered events on a session-scoped port. The controller rejects obsolete sessions and non-increasing sequence numbers. Identical interactions at distinct ordinals retain their own action IDs. The capture ID and ordinal derive a stable sequence-entry ID that survives restart and retries.

In review, an action receives an explicit shared target or a staged target. Fill, select and upload can reference a named parameter. Navigation may preserve the application transition, wait for a same-origin path, navigate to a same-origin path or be omitted. An omitted interaction produces no sequence entry. Target actions remain typed and are lowered through the existing canonical test sequence and generator.

`reviewCapture` applies the entire batch in one draft update. The resulting checkpoint carries a receipt for the latest applied capture, so retrying that application cannot append it again. Check and download binding validation remains part of the canonical draft review.
