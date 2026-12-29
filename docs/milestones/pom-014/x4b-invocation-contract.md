# X.4B runtime invocation contract

## Runtime inventory and ownership

The X.4A terminal pytest renderer opened Playwright download expectations, chose paths in pytest's temporary directory, and deleted those paths in generated `finally` blocks. Single-download and comparison branches each owned their own file lifecycle. PDF, XLSX and comparison workers already owned validation and parser isolation. The authoring catalog and ordered pytest v1 plan supplied logical definitions and execution order.

`pom_support/invocation_runtime.py` now owns the file lifecycle for both terminal branches. Project generation supplies stable project, test, dataset, variant, artifact and producer identities from the ordered plan. Legacy portable suites keep their existing v1 contract and use their case-local symbols as declaration keys. Generated pytest constructs one invocation per execution and keeps its existing pytest parameter IDs and JUnit interface. The module also provides `Invocation.from_plan` for an already validated ordered suite and case. It neither resolves authoring references nor schedules operations.

## Invocation and acquisition

An invocation has a fresh random identity. An artifact instance is identified by the invocation identity and its logical artifact ID. The invocation transitions through created, active, closing and closed. Each logical artifact transitions from declared to acquiring, then available or failed. Closing releases all registry access. Non-parameterized callers can omit the variant. Repeated or concurrent invocations of the same case and variant remain independent.

The X.4C caller enters `Invocation.from_plan(suite, case, variant=..., parent=...)`. Invoke `acquire` or `acquire_async` with the logical artifact ID, its expanded producer occurrence, the Playwright page and the reviewed action callback. The adapter arms the event before invoking the action and checks browser-reported completion before saving. Each logical ID can be produced once per invocation, including after a failed attempt. There is no implicit retry.

Use `lookup(id)` immediately before a worker consumes an artifact. The available file still belongs to the invocation. Unknown IDs, undeclared production, active acquisition, failure and release produce distinct errors. Validate the invocation and the file again before returning the worker path. `worker` keeps async thread workers alive through cancellation before releasing their input files. Existing worker schemas, subprocess isolation and parser limits retain their current responsibilities.

## Storage, threat analysis and failure behavior

| Concern | Runtime response |
| --- | --- |
| Shared or predictable destinations | A private `mkdtemp` directory per invocation and exclusive `mkstemp` destinations. File suffixes come from an allowlisted format. Browser filenames and authored names never become paths. |
| Traversal, replacement, links or foreign files | Check root identity, exact direct containment, regular file type, link count and reparse attributes. Check the reserved destination before saving and file identity again during lookup. No API registers caller-provided artifact paths. |
| Missing events, timeout, interrupted writes or cancellation | Fail acquisition and make partial files unavailable. Try to remove incomplete files immediately. Async cancellation propagates and waits for owned writes or workers already in progress before cleanup. |
| Empty or oversized downloads | Publish only after a regular file is present and has a size between one byte and the declared cap, inclusive. Playwright may consume temporary disk while downloading or saving before the runtime can measure the file. |
| Validation and comparison failures | Existing workers retain document semantics. Their files remain available for the duration of consumption and are released on exit. |
| Cleanup and diagnostics | Remove only the owned invocation directory. A standalone cleanup error fails the invocation. When execution already failed, retain the primary exception and attach cleanup context. Diagnostics expose safe classification and logical IDs, omitting browser error text and filesystem paths. |

The filesystem boundary assumes an OS-managed temporary parent or a trusted pytest temporary parent. Playwright's path-based `save_as` cannot guarantee protection from hostile code running as the same OS account inside the private directory. Filesystem checks detect replacement at handoff, and deletion refuses a replaced invocation root. Cleanup cannot run after forced process termination or an OS crash.

## Handoff

X.4C executes ordered operations and consumes the invocation's logical lookup API without reconstructing paths. It owns dependency-specific failure propagation and placement of interleaved worker operations. X.4D can extend the same invocation for typed values with a separate availability model. X.4E owns complete renderer integration. No runtime path, availability state, result or execution history is written to authoring storage.
