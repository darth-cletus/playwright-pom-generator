# POM-ENG-001B verification and measurement

TE-B adds a standard-library wrapper around existing runners and a synthetic processor suite. It reads Vitest JSON and pytest JUnit programmatically. The browser harness, release verifier, production code and release gates retain their existing behavior. The CI test job adds the processor suite.

## Measured output

Windows, `refactor/project-centric-workflow` at `4f05e16` with the ongoing POM-014I and TE-A working-tree changes. Raw sizes combine the current run's stdout and stderr. Facing sizes include the wrapper's status and evidence path. The two fresh Vitest workloads match TE-A's suite and focused browser scope. Direct invocation removes npm banners and reporter output can vary in timing and path length. The controlled failure replays TE-A's retained console and JUnit from one command. This sample has two equivalent failures and one surfaced group.

| Workload | TE-A raw bytes / lines | TE-B raw bytes / lines | Facing bytes / lines | Reduction from TE-B raw | Report processing |
| --- | ---: | ---: | ---: | ---: | ---: |
| Unit, 606 passed | 16,188 / 224 | 16,067 / 220 | 169 / 2 | 98.9% | 23.8 ms |
| Chromium, one passed against extracted ZIP | 775 / 17 | 589 / 13 | 182 / 2 | 69.1% | 18.4 ms |
| Controlled pytest, two equivalent failures | 2,099 / 24 | 2,099 / 24 | 403 / 4 | 80.8% | 9.0 ms |
| Ruff lint, current wrapper scope | 19 / 1 for the narrower TE-A companion check | 19 / 1 | 126 / 2 | 107 bytes added | 9.8 ms |

Processing time covers reading logs and reports, classification, grouping and redaction. Runner time, renderer output and result file writes are measured separately or excluded. The short Ruff success banner grows because the wrapper adds outcome, duration and evidence provenance. Byte and line reductions are measured. No local tokenizer was available for token estimates. The facing logs, `measure.py` and `measurements.json` are retained under `release/token-efficiency/te-b/`. The measurement script follows each facing log's evidence reference to the raw data.

## Verification scope

- The processor suite passed 17 cases. It covers malformed, missing and stale reports, excess skips, selected counts, repeated fixture errors, distinct assertions, unexpected passes, timeout, exit mismatch, bounded output, redaction, case retrieval and the full regression sequence. CI now runs this suite.
- Real wrapped verification passed the 606-test Vitest suite, one focused Chromium case against the retained extracted allowlist ZIP, a targeted Python run with 16 passes and 61 deselected cases, TypeScript, Ruff lint and Ruff formatting. An intentionally unmatched Vitest run retained the runner's zero exit code and returned qualification exit 1.
- The package wrapper verified the retained candidate from `5213f9a` with its exact source commit. This was a verifier smoke check. The focused browser run used the separate schema-v2 allowlist archive from TE-A. No new candidate was built and no full browser regression was rerun solely for this output-processing change.

[Commands and output limits](verification.md) · [TE-A measurements](baseline.md)
