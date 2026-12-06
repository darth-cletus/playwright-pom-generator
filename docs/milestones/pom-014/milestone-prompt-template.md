# POM-014 milestone prompt template

## Objective

Implement **[milestone ID and objective]**. Preserve **[existing contracts and workflows]**. Keep **[excluded scope]** outside the change.

## Baseline and architecture

Follow the repository's `AGENTS.md` and [architecture verification procedure](graph-analysis/verification.md). Use a focused Graphify query against the matching retained graph before changing architecture. Default to a 1,500-token query budget, use bounded `path` and `explain` outputs, and verify relevant results against source. Keep complete generated graph artifacts and archived copies out of agent context.

Record the baseline and use the same code-only `src`, `tests`, `companion` and `scripts` scope after implementation. Preserve ARCH-001 through ARCH-012. Report focused relationship evidence, static import and cycle results, exceptions, debt and provenance. Reuse valid previous analysis where the source still matches.

## Acceptance and deliverables

- Implement **[required behavior and supported paths]**.
- Verify **[unit, browser, package and compatibility cases]**.
- Document results, limitations and handoff in **[milestone report]**.
- Link the bounded architecture comparison and updated requirements evidence.
