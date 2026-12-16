# POM-ENG-002 — Documentation consolidation and knowledge integrity

**Status** — Implementation tracked in the [ENG-002 report](pom-eng-002-report.md). The phases below preserve the original plan.

**Outcome** — A contributor can find the current product behavior, the evidence supporting it, and the remaining POM-014I work from a single documentation index. Historical decisions and qualification results remain retrievable.

**Recommended timing** — Complete the status and scope reconciliation before planning the next POM-014I feature increment. [ENG-001A](token-efficiency/eng-001a-discovery.md) already established technical readiness. This plan adds no product release or feature prerequisite.

## Starting evidence

The review covered the working tree on `refactor/project-centric-workflow` at `1b52976` before adding this plan. Recount at implementation time.

| Observation | Implication |
|---|---|
| 154 files under docs, including 147 Markdown and 7 JSON files. 120 files belong to POM-014. | Prioritize the POM-014 index and separate current contracts from milestone evidence. File count is a planning measure. |
| 14 tracked documents already absent from the working tree. An initial relative-link scan found 29 references to 12 missing files. | Preserve the pending deletions as user work. Audit all 14, including the two without detected Markdown links. Verify anchors and non-Markdown consumers separately. |
| [Current state](../current-state.md) records an earlier qualification base of `4f05e16`. | Distinguish the revision under review from the revision and working tree used for each historical run. Never relabel old evidence as a run on a newer commit. |
| ENG-001A recorded 140 units, 68 exact-package Chromium, 124 Python runtime and 22 processor passes. | Use 354 as the historical current-source reference. Keep one expected Windows symlink skip and external results of 182 passes and 16 intended failures separate. Explain any new count changes. |
| The POM-014I report predates stable identities, ordered project execution and final recovery qualification. | Reconcile it with [X.5 and its handoff](../milestones/pom-014/x5-recovery.md#pom-014i-resumption). Keep the original report as evidence of its own baseline. |

## Scope and safeguards

Cover documentation, repository entry points, agent guidance, structured registers, local link validation and its tests. Change CI or packaging references only where necessary to keep documentation checks and consumers working. Exclude production behavior, schema migrations, generated runtime changes, feature work, deletion of qualification evidence, release approval and publication.

Preserve stable public paths where practical. Keep `docs/release/installation.md` at the path consumed by `scripts/release.py`. Keep decision IDs, requirement IDs, historical run IDs, package digests and evidence provenance intact. Keep historical conclusions dated and add successor notes outside the original findings. Do not merge an unresolved risk into a general summary without an owner and disposition.

## Execution sequence

Each phase produces a reviewable change. Record the paths touched, checks performed and remaining exceptions before advancing. A through E establish the baseline and scope. F, H and I can proceed independently after E. Finish G after their destinations are known. Start J with an inventory-only run in B and enforce it after G. K and L close the milestone.

| Phase | Work and deliverable | Exit check |
|---|---|---|
| A · Recovery | Capture branch, HEAD, Git status, changed paths, tracked and untracked documentation, hashes and a recoverable working-tree snapshot under ignored local evidence. Record deleted paths and their last committed blobs separately. | Verify the snapshot against its manifest in a temporary directory. The original working tree remains intact. |
| B · Inventory | Build a path and reference inventory covering docs, root README, AGENTS, changelog, scripts, workflow files and structured registers. Classify each document as maintained, historical, superseded, generated or pending review. | Every file has an owner by responsibility, purpose, intended destination and disposition. Record broken targets, fragments, duplicate content and unlinked files separately. |
| C · Pending deletions | Review the 14 missing POM-006 through POM-013C files from Git without restoring them over the working tree. Extract outstanding acceptance or release obligations. Repair inbound references in the same change as each disposition. | All 14 have a documented decision and recoverable source. Each of the 29 previously reported references has a verified destination or documented reason for removal. |
| D · Current entry points | Create `docs/README.md`. Refresh current state, product roadmap, architecture overview, acceptance criteria, POM-014 index and release readiness. Lead with present behavior and open decisions. | A reader can reach current architecture, verification, remaining work and release blockers from the index without reading historical reports. |
| E · POM-014I reconciliation | Publish a resumption checklist under POM-014. Map each earlier gap to implemented, partial, pending or retired, with source, test and evidence references. | Distinguish runtime support from editor support. List next acceptance journeys and unresolved dependencies. Do not begin feature implementation. |
| F · Contracts | Consolidate overlapping design documents by responsibility using the ownership table below. Validate current claims against maintained source and tests. | Every maintained contract has one authoritative destination. Old design proposals cannot be mistaken for implemented guarantees. |
| G · Archive | Apply the reviewed move map in small topic batches. Retain milestone reports, retired subsystem investigations, prior planning and graph comparisons with baseline and successor links. | All inbound links and relative links inside moved files resolve. Compare preserved evidence fields and inspect any substantive text changes. |
| H · Registers | Reconcile requirements, traceability, capabilities, backlog, risks and debt. Document the authority and update procedure for each pair. Preserve all 704 starting traceability records by ID or record an explicit migration. | No unexplained ID loss, duplicate IDs, invalid status values or unresolved cross-references. Verify generated views against their source where applicable. |
| I · Engineering guidance | Consolidate discovery, verification, evidence retention, Graphify and agent guidance. Keep frequently used commands close to the entry point. Archive completed engineering investigations. | Root README, AGENTS, verification instructions and CI agree on test roots, commands and reporting boundaries. Preserve graph exclusions and bounded queries. |
| J · Automated integrity | Add a lightweight repository-local check and fixture tests. Integrate it with the existing verification workflow. | The checks below pass on the working tree and fail on deliberately broken fixtures. Existing command contracts remain usable. |
| K · Qualification | Run the documentation, packaging and regression checks below. Keep raw evidence locally and publish a concise comparison with ENG-001A. | All required gates pass or the report explicitly identifies a blocker. Existing public release restrictions remain visible. |
| L · Handoff | Publish `docs/engineering/pom-eng-002-report.md`, the disposition map, updated navigation and the POM-014I checklist. | Report initial and final counts, changes, run IDs, unresolved exceptions and ownership. State whether implementation can resume and why. |

## Document ownership and consolidation

Use the smallest set of destinations that gives each subject a clear owner. A section in an existing guide is sufficient when a separate file would repeat it.

| Maintained destination | Consolidate or link | Retain separately |
|---|---|---|
| `docs/current-state.md` and `docs/roadmap.md` | Current baseline, active priorities, completed milestones and open gates | Original measurements and detailed milestone plans |
| `docs/architecture.md` and focused guides under `docs/architecture/` | Domain identities, project application, commands, queries, persistence, drafts and recovery | Assessments, proposals, concurrency investigations and X.5 evidence |
| Authoring and discovery guides | Test editor, recording, insertion, target evidence, shared Pages, repair and dependency handling | Earlier inventories, wireframes and recorder investigation. Keep the unresolved recorder issue linked from current risks. |
| Execution guides | X.2 dependency contract, X.4 ordered operations, runtime values, invocation ownership, artifact lifecycle and shared Page Objects | X.4A through X.4F implementation reports and historical comparisons |
| `docs/guides/` | User procedures for projects, Pages, tests, recording and generated projects | Implementation details and engineering qualification transcripts |
| `docs/decisions/` | Decision history, status and supersession links | Preserve existing ADR numbering and rationale, including retired reporting decisions. |
| `docs/milestones/pom-014/` | Requirements, active roadmap, registers, remaining acceptance and resumption scope | Completed reports and superseded plans under an indexed archive where moving adds value |
| `docs/engineering/` | Verification commands, maintained test roots, evidence retention and architecture verification | Historical efficiency measurements, reconciliation data and Graphify comparisons |
| `docs/release/` | Current no-go decision, acceptance, installation, security and store review | Dated candidate results and prior milestone evidence |

### Disposition rules

1. Record old path, status, owner, successor, inbound consumers, outstanding obligations, evidence location and verification result. Use a short human-readable move map and retain detailed scan output with local evidence.
2. Keep an existing path when it is a stable entry point or consumed directly by tooling. Use a brief forwarding page for a moved public entry point where needed. Update internal links to the final destination.
3. Preserve historical reports in place or in an indexed archive. Recover missing historical evidence into a separate archive location if needed. Do not reverse pending deletions automatically.
4. Remove redundant text only after verifying equivalent coverage, provenance and all known consumers. Defer ambiguous removals and keep the affected material accessible.
5. For each Markdown and JSON pair, identify its actual consumers before choosing a maintained source. Prefer structured records for ID-based data and Markdown for narrative decisions. Generate repeated tables or validate their shared fields. Keep the product roadmap distinct from detailed implementation tasks.

## Integrity and qualification

### Automated checks

- Resolve relative Markdown links and images from the referring file. Check case, URL escapes, fragments, repeated headings and explicit anchors. Ignore fenced examples and external URLs. Treat missing local targets and invalid anchors as failures.
- Validate known structured references and register IDs using their actual formats. Distinguish baseline-bound historical paths from live source dependencies. Record exceptions with a reason and owner.
- Check for malformed encoding and broken separators. Report unlinked documents and possible duplicates for review. Avoid automatic deletion or failures based solely on file counts.
- Cover valid links, broken paths, missing fragments, case mismatches on Windows, duplicate IDs, moved archive references and false positives inside code blocks. Use temporary fixtures and clean them up.
- Scan only intended sources. Exclude environments, dependencies, build output, local verification evidence and generated Graphify artifacts. Keep the check offline and avoid new dependencies where practical.

### Final gates

1. Compare the final inventory with A and B. Verify zero unresolved live paths or anchors, all pending dispositions, stable evidence identifiers and a clean whitespace check for touched files.
2. Exercise the integrity checker and its negative fixtures. Run the [existing verification workflow](token-efficiency/verification.md) from the repository root. Use `python scripts/verify.py run full --max-skipped 1` and `python -m pytest tests/verification -q` separately. On Windows use `.venv/Scripts/python.exe`. Justify the platform skip and investigate any additional skips or count reductions.
3. Use the established engineering package procedure for a fresh allowlisted extension ZIP. Verify entries, CRC and extracted bytes against the build. Set `POM_EXTENSION_DIR` to that extraction for the full gate. Check the installation document and any other packaging inputs independently. A working-tree build does not establish clean-commit release readiness.
4. Confirm the current discovery boundary, recovery, ordered execution and shared Page Object checks remain intact. Record only externally executed generated cases, separately from core passes. Preserve the historical ENG-001A matrix as comparison evidence.
5. Record actual commands, exit codes, run IDs, package digest, counts and outstanding limitations. Check all final links again after writing the handoff.

## Completion checklist

- [ ] Every original document and pending deletion has a traceable disposition.
- [ ] Maintained entry points identify current behavior, remaining work and the authoritative verification baseline.
- [ ] Live links, anchors, register references and packaging inputs pass their checks.
- [ ] Historical evidence, unresolved risks, decisions and release obligations remain accessible.
- [ ] Automated checks reject representative documentation regressions.
- [ ] The engineering report explains every verification delta and distinguishes working-tree evidence from release qualification.
- [ ] The POM-014I handoff covers remaining structured document controls, typed authoring gaps and the integrated workflow-free acceptance journey. Wider X.6 through X.10 gates remain explicit.
