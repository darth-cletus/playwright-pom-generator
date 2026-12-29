# Discovery and reuse design

G adds a pure resolver to the test-owned capture review. It compares bounded route, state marker, test ID, tag and structural evidence against the owning project's shared page objects. The author approves suggestions before applying them to the test draft. [Evidence contract](target-evidence-contract.md) · [Component inventory](discovery-capability-inventory.md)

## Resolution policy

1. Require the existing authorized document and session checks. Capture evidence is bounded and value-blind.
2. Compare the sanitized exact route and compatible explicit marker. Pages may use a named single-segment pattern such as `/products/:id`, approved in Pages. Exact routes outrank patterns. Among patterns, more literal segments win and ties require a choice. Numeric or variable-looking segments never create a pattern automatically.
3. Treat a changed explicit `data-pom-page` marker as evidence of a distinct logical state. Pages with conflicting marker presence or multiple plausible associations require review. Ordinary changes below the page marker do not establish a new page identity.
4. A unique supported test ID on a compatible page can reuse the saved element and locator. Repeated IDs, changed test IDs with structural collisions, ambiguous pages and structural-only matches against saved elements require an explicit choice. A moved DOM position can still reuse a shared test-ID locator. Locators already in the project stay unchanged unless the author uses the existing repair controls.
5. Stage unknown pages and additive elements, using deterministic capture-derived IDs. Stable repeated targets reuse one proposal while keeping each action. New element names use available test IDs or tag-based names with collision suffixes. Shared project IDs, dependency references and generator behavior are preserved.
6. Apply through the existing sequence and draft model. Application rechecks automatic suggestions under the current catalog revision. Competing discoveries force explicit rebase and fresh review. Atomic test commit publishes approved discoveries and the sequence together.

Manual assignment and staging remain available for targets with no confident suggestion. Scope follows the existing recorder and optional permissions. [Review and recovery](discovery-review-design.md) · [Security and workload](discovery-security-and-performance.md)
