# X.4A ordered execution contract

## Existing paths and ownership

| Input | Resolution and intermediate form | Renderer and runtime behavior |
| --- | --- | --- |
| Project schema v3 | `resolveSuite` resolves pages, expanded actions, datasets, checks and runtime bindings. The ordered plan supplies the legacy pytest projection. | `generatePytest` and the Python emitter produce synchronous or asynchronous test code. Generated execution and JUnit stay external. |
| Standalone portable pytest authoring | `readTestSuite` reads and validates its existing version-one suites, recorded steps, numeric check positions and per-variant environment maps. | The same pytest renderer emits actions and callbacks, then handles the supported terminal download or comparison. |
| Source, workflow and page-object generation | Existing reviewed locator, workflow or source pipelines use the shared Python renderer through their own generation contracts. | These authoring tools do not require a project suite or ordered pytest plan. |
| PDF, XLSX and comparison workers | Portable download and comparison configurations retain their own validation and version rules. | Existing Python workers perform extraction and comparisons. Generated pytest creates the existing temporary download files and cleans them up. |

The legacy pytest renderer filters the terminal artifact suffix from the ordinary workflow, attaches ordered browser assertions to callbacks, runs ordinary terminal checks, then acquires and validates the artifact suffix. Standalone and existing fixture modes retain their existing navigation and execution rules. The ordered plan derives the project branch of these inputs using one authoring resolution path.

## Portable document

`resolveSuite(project, suite, 'ordered')` returns an `OrderedSuite` from `src/core/ordered-execution.ts`. JSON uses `kind: "ordered-pytest"` and independent `schemaVersion: 1`. The header identifies project, suite, fixture mode, generation profile and base URL environment key. Each case has a test UUID, dataset UUID, markers, workflow rendering metadata, slots, variants and ordered operations. `serializeOrderedSuite` and `readOrderedSuite` are the TypeScript write and validation boundaries. Unknown operation kinds and broken ordering or binding relationships are rejected. Python consumption follows in X.4B onward. Neither the authoring schema nor existing portable pytest or document schemas change.

| Operation | Identity | Inputs and outputs |
| --- | --- | --- |
| `action` | `action:<occurrence>` | Resolved recorded step and optional explicit value input. The contract can name typed output slots for future runtime producers. |
| `download` | `artifact:<artifact UUID>` | Specific expanded action, artifact UUID, format profile where applicable, and byte cap. Produces the logical artifact UUID. |
| `validate` | `consumer:<consumer UUID>` | Requires one available artifact. Profile expectations and optional checksum work with environment references. |
| `compare` | `consumer:<consumer UUID>` | Requires both logical artifact UUIDs. Named extractions and field comparison semantics use the existing worker profile. |
| `assertion`, `check` | Authored entry or check UUID prefixed by kind | Browser expectation, source or target locator, and placement. A check can target an action without executing at that action. |

An expanded occurrence retains its sequence or workflow invocation UUID and its direct discriminator or workflow-local action UUID. Renames preserve execution identity. Reordering preserves surviving occurrences and changes their placement. Test duplication remaps owned references under the X.2 rules. Operation IDs are scoped to a case and use deterministic namespaces.

## Ordering and values

Execute operations in array order. A producer occupies the position of its browser action. Consumers occur immediately after the boundary action in authored list order and follow each required producer. Leading and intervening sequence assertions stay at their sequence boundaries. Legacy end-of-workflow checks, including final sequence assertions, run before a recognized terminal artifact suffix to preserve current pytest behavior. For other supported plan shapes, supplemental terminal checks follow the sequence. The plan represents interleaving but the current renderer rejects shapes it cannot faithfully project.

One reusable plan template serves all variants. Each slot links to its dataset column UUID and optionally its typed parameter UUID. Variant rows keep UUIDs and environment references by column. Values distinguish literal, environment, parameter, workflow input and runtime-output references. A present literal can be null, false, zero or an empty string. An omitted value input is distinct from those literals. Existing authoring emits count literals and environment or binding references. Broader authoring, lookup, coercion and precedence remain X.4D work. Named runtime outputs in portable plans must come from earlier operations and match the declared type.

## Runtime handoff

X.4B should allocate an independent invocation context per test execution and variant invocation, even for identical logical UUIDs. Logical output keys are stable within a plan. Runtime instances and their temporary paths must be invocation-local and must never use browser filenames or user-authored names as paths. Before a consumer runs, verify both that its producers have executed and that the outputs are available. Keep unavailable outputs, invalid values, rejected downloads, worker failures and setup or cleanup failures distinguishable. Apply the existing worker security boundaries, byte caps and cleanup on success, failure or interruption. Synchronous and asynchronous renderers must use equivalent plan semantics.

The current terminal projection derives portable pytest v1 inputs for the existing renderers. X.4E migrates those renderers and X.4F retires the projection after parity. Plans remain derived and outside catalog or draft storage. Draft inspection uses the selected checkpoint and requires stable initial bindings for new datasets and terminal artifacts.
