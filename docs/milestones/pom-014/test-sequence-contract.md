# Test sequence contract

Stage record covering sequence design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

`TestSequenceStep` extends the project graph with a stable UUID per entry. Entries reference an existing workflow, wrap an existing `ProjectStep`, or wrap a saved pytest assertion. The workflow entry is one editable block. Its actions resolve by reference at generation time. Inline recorded `assert` actions run in order. Saved pytest assertions run in the terminal check phase, after definition checks according to the existing lowering.

| Operation | Effect |
| --- | --- |
| Append | Add actions and workflow references after existing executable entries, before terminal checks. Add new checks after existing checks. |
| Before / after | Insert the provided entries next to the named UUID. |
| Replace | Replace the inclusive range from the first UUID to the last UUID with the provided entries. A single step uses the same UUID at both ends. |
| Remove | Delete the inclusive range. The operation carries zero new entries. |
| Move | Move one existing entry before or after a different existing entry. |
| Discard | Close the draft without applying any sequence change. |

Missing anchors, inverted ranges, self-moves, duplicate result IDs and executable entries after terminal checks produce diagnostics. Existing entries preserve their UUIDs and order outside the edited range. First preparation of a legacy test projects workflow references, inline actions and assertions into deterministic UUIDs scoped to that test and base revision. The committed sequence carries those UUIDs on subsequent reads. A stale legacy selection requires an explicitly reselected anchor at rebase.

`resolveSuite` expands reusable workflow blocks, resolves shared page/element references and uses the existing pytest projection. Shared test sequences run across the case's dataset variants. Existing environment bindings, marker definitions, terminal download and document plans use their current validators. For legacy position-based checks, cross-document downloads, terminal download identity and positional input parameters, preparations that would silently retarget a binding fail with `indexed-binding`. A later editor can expose deliberate rebinding.

The project shape keeps the legacy fields for projects that have never converted a test. A converted test uses `sequence` exclusively. Its assertion and workflow dependencies use the same readers and lookups as legacy tests. See [compatibility and recovery](draft-persistence-and-recovery.md).

## POM-014E editor operations

The editor applies existing operations to its staged sequence and persists the grouped update as a canonical replacement or append. The shared expanded projection resolves workflow blocks for binding analysis and generation. [Sequence integrity and rebinding](sequence-editing-and-rebinding.md)

## Recorded sequence entries

Reviewed evidence becomes ordinary canonical action entries with deterministic capture-derived IDs. Append, before and after compose through `applyTestSequence`; an existing workflow reference remains a reference. An observed navigation marker is distinct from an explicitly replayed goto or wait. [Mapping contract](capture-to-sequence-contract.md)
