<!-- Merge this into CLAUDE.md at the repository root.
     If the repository has AGENTS.md, CLAUDE.md should start with a line that says: @AGENTS.md
     Do not repeat what AGENTS.md already says. -->

## Product direction

- Single-user tool: record browser tests, manage them with shared pages and flows, export pytest + Playwright Python.
- The target design is in `docs/redesign/`. Start with `docs/redesign/README.md`, which also says which file wins when two disagree.
- Progress and decisions are in `docs/redesign/PLAN.md`.

## Rules that must not be broken

- Tests and flows refer to shared elements and flows by ID. Never store copies of selectors in steps.
- One exporter produces all Python, including previews in the interface.
- `docs/redesign/contract/expected-export` is the golden output. Do not edit it to make a test pass. If the contract must change, change the schema, exporter and contract tests together, and tell the user.
- Never store typed passwords. Record a reference to a test value.
- Do not build test execution, product sign-in, approvals or team features.
