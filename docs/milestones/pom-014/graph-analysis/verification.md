# Architecture verification with Graphify

## Repository integration

Codex discovers the project policy in the root `AGENTS.md`. The installed Graphify skill provides the command workflow. The project policy governs artifact access, including when the general skill suggests reading or quoting report sections. Graphify 0.9.127's Codex installer would add a conflicting report-reading rule and an intentional no-op hook, so the repository uses its existing project instructions as the integration.

Run `graphify --version`, `graphify --help` and command-specific help to confirm the local syntax. On this Windows checkout, use `& .venv/Scripts/python.exe -m graphify` when the executable is outside PATH. Query the graph that represents the relevant source revision. The workspace root graph can predate a milestone graph. Use archived graphs only to answer questions about their recorded baselines.

## Context and source checks

Start with concrete names, such as `graphify query "useWorkflow RecordingContext CaptureOwner" --budget 1500 --graph <path>`. Use `--depth 1` or fewer names to narrow the result. If that still omits required evidence, record the reason for a higher explicit budget. The budget estimates tokens in the CLI output.

Use `graphify path "CaptureReview" "commitDraft" --graph <path>` and `graphify explain "CaptureOwner" --graph <path>` for paths and neighborhoods. Version 0.9.127 has no token budget for these two commands. Keep the default neighbor limit and cap output at the shell or tool boundary. In PowerShell, capture native output before selecting lines and record the exit status before running another native command. For broader discovery, use normal Git-aware `rg` against source roots. When bypassing ignore rules, explicitly exclude generated directories and filenames.

Only bounded query results, summary counts, and targeted source locations enter agent context. Generated JSON, reports, and archived or renamed copies can be processed by the CLI or a local comparison program. Verify graph findings through targeted source reads and tests. A graph path may consist of containment and import edges, which does not establish runtime execution. If the graph is stale or unavailable, inspect the source and record the limitation.

## Reproducible milestone comparison

1. Record the branch, commit and working-tree state. Preserve the exact before and after source inventories and revision identifiers or SHA-256 manifests. A hash verifies a retained snapshot, and reproducing a dirty tree also requires the original files or an equivalent patch.
2. Use `git ls-files --cached --others --exclude-standard -z -- src tests companion scripts` to select unique existing files. Copy them with relative paths to separate temporary roots. Skip deleted files and keep the same scope on both sides. Keep applicable nested ignore files with the snapshot. Prior committed baselines may use a matching Git archive.
3. Run `graphify extract <snapshot> --code-only --out <milestone-output>` with the same Graphify version and options for both snapshots. Output stays under the ignored `graphify-out/` tree. Retain the separate baseline and resulting graph. Clustering is optional for focused queries. If a milestone uses community figures, record the clustering command and use the same procedure for both sides.
4. Query affected relationships in both graphs. Run static import and cycle comparison, inspect changed dependencies and reusable boundaries, and run applicable tests. Local scripts can process graph data without exposing raw records. Report node, edge or community totals with differences that matter to the implementation.
5. Record commands, tool version, scopes, source provenance, results, exceptions, verification limits and relevant debt in the milestone comparison. Keep evidence in documentation and keep generated artifacts outside Git. Retain the artifact or its storage location if others will need to rerun queries.

## ARCH-001 through ARCH-012

| Requirements | Evidence |
| --- | --- |
| ARCH-001–002 | Query the retained graph before implementation and record a reproducible baseline. |
| ARCH-003–005 | Verify affected relationships, reusable components and canonical representations from source. |
| ARCH-006–008 | Produce comparable before/after graphs and investigate dependency cycle changes with a static pass. |
| ARCH-009–012 | Record boundaries, debt, exceptions and comparison results in the milestone evidence. |

See the [traceability matrix](../requirements-traceability.md) for individual requirements and the [F.1 comparison](milestone-comparisons/pom-014f-1.md) for an example.
