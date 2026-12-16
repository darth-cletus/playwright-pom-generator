# TE-C completion and session handoff

## Reusable delta format

Aim for 500–1,000 tokens when the change warrants it. Start from the current-state link and omit unchanged history.

| Field | What to record |
| --- | --- |
| Baseline and scope | Branch, commit or working-tree evidence, and the task boundary |
| Material changes | Changed interfaces, paths and behavior |
| Decisions | New decisions or changed constraints with source references |
| Verification | Run IDs, aggregate outcomes, artifact provenance and unverified gates |
| Open investigations | New or changed failure groups, prior run IDs for unchanged signatures, and confirmed cause or current hypothesis |
| Remaining work | Blockers, evidence references and the next scoped task |

## TE-C handoff

**Baseline and scope.** `refactor/project-centric-workflow` at `4f05e16`, with pre-existing POM-014I and TE-A/TE-B working-tree changes. TE-C covers TE-04, TE-05 and TE-06. It changes engineering documentation and repository guidance.

**Material changes.** AGENTS.md now points to one standard verification workflow with a change-to-test matrix. The same guide covers investigation continuity, source retrieval, artifact comparisons and retention. The current-state page replaces its historical feature chronology with baseline-bound product status, owners and open gates. Detailed evidence stays with its milestone. There are no source interface or runner changes. [Current state](../../current-state.md) · [Verification workflow](verification.md)

**Decisions.** Use targeted tests for well-understood isolated changes and broaden regression for shared contracts or uncertain impact. Keep named milestone and release gates. Use Graphify for bounded relationships and source for confirmation. Compare output structurally and preserve complete local evidence. Revisit unchanged failure signatures through the prior run ID.

**Verification.** Run `da2c8440a6094ba9acb5ccb888706a77` qualified one stable-occurrence unit test, with 605 cases in Vitest's combined filtered/skipped count. The retained synthetic failure `bbf63aa4c5914421b1cda357a056b014` exposed one group for two failures, then retrieved one case by identity. A bounded Graphify path and the call site in `src/core/project.ts` confirmed `generateProject` calls `generatePytest`. Git inspection started with status and statistics. The retained allowlist ZIP inventory contained ten members and each matched the extracted bytes. Its SHA-256 matched the I report. Release verifier run `d625dacbc5364faaae6be33b2b1e6696` remains evidence for the separate retained release candidate. No full regression rerun was needed for this documentation scope. [TE-B measurements](te-b-results.md) · [POM-014I package evidence](../../milestones/pom-014/pom-014i-completion-report.md#verification)

**Remaining work.** No new failure investigation is open from TE-C. The controlled failure was expected. Focused Vitest JSON still cannot separate filtered cases from actual skips. POM-014I's document and combined workflow acceptance gates remain open. For TE-D, begin only when authorized. Use the current npm audit, pinned Python audit and release SBOM outputs to verify TE-07 reporting gaps, keeping advisory findings separate from scan errors. [Engineering backlog](backlog.md)
