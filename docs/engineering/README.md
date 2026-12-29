# Engineering workflow

| Task | Maintained guidance |
|---|---|
| Choose a focused check or full gate | [Verification and evidence retention](token-efficiency/verification.md) |
| Investigate missing, repeated or historical tests | [Discovery contract](token-efficiency/verification.md#test-discovery-contract) |
| Compare dependencies and review cycles | [Architecture verification](../milestones/pom-014/graph-analysis/verification.md) |
| Start work and hand off results | [Repository guidance](../../AGENTS.md), [current state](../current-state.md) and [delta handoff](token-efficiency/te-c-handoff.md) |
| Verify an authorized release candidate | [Readiness](../release/readiness.md) |
| Review the documentation migration | [Plan](pom-eng-002-plan.md), [report](pom-eng-002-report.md) and [disposition map](../archive/disposition.md) |

## Documentation checks

Run `python scripts/check_docs.py` and `python -m pytest tests/verification -q` after installing locked Node dependencies and the companion development environment. The checker uses the repository root derived from its file. Use `--list-unlinked` to review standalone documents. A standalone document or an exact duplicate is a review signal only. CI runs the offline check alongside processor tests.

The checker covers local Markdown links, images and reference definitions, ATX headings, repeated heading suffixes, explicit anchors, path case and known separator defects. Use simple inline links, UTF-8 and relative paths. It skips fenced examples, inline code and external URLs. It is a repository-specific check, not a full Markdown renderer. Verify unusual HTML and historical command examples manually.

## Ownership and changes

- Keep the [documentation index](../README.md) short. Update the current contract once and link it from plans. Preserve qualification findings with their original scope. Mark supersession and identify the successor.
- Before moving a file, search root guides, workflows, package inputs and structured data. Update incoming and outgoing links together. Record the move in the [archive map](../archive/disposition.md). Use a stable path for packaged instructions.
- Under POM-014, JSON owns register IDs, historical assessment fields and stage objectives. Markdown explains the evidence in context. Update both in one change. The checker enforces nonempty registers, unique IDs, ID presence in the view, original backlog objectives, traceability status vocabulary and source paths. Stage line numbers describe earlier revisions. B-014's deleted legacy fixture maps to the current project-library fixture for live path validation. Review narrative differences manually.
- The implementation roadmap owns current sequence and the I checklist owns remaining editor scope. The structured backlog records original objectives. A historical status does not overrule later qualification.
- Search maintained roots first. Inspect historical copies by hash before reading changed bodies. Keep credentials, generated projects, raw logs and complete graphs outside maintained documentation. Retain detailed evidence locally and record only scope, results, exceptions, digests and run IDs in reports.
