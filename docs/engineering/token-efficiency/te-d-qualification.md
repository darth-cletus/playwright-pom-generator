# POM-ENG-001 final qualification

**Status. Complete for engineering qualification.** Formal clean-commit release qualification and POM-014I product acceptance remain open.

## Baseline and scope

`refactor/project-centric-workflow` at `4f05e16` with pre-existing POM-014I and TE-A through TE-C working-tree changes. TE-D qualifies the engineering workflow and reconciles the roadmap. POM-014I's remaining acceptance and the formal release gate remain separate.

## Qualification

The processor suite passed 17 cases, including reporter integrity, skip and execution qualification, grouping, output bounds, redaction, timeout and exit-code mismatches. Pytest emitted a cache-write warning on Windows. Full regression used `scripts/verify.py run full --max-skipped 1`, with the one-skip ceiling for the known Python symlink case. The build runs `tsc --noEmit` before esbuild, so a separate TypeScript run would duplicate that check. Python covers the companion, PDF, XLSX and cross-document tests. Chromium includes generated sync and async pytest and external JUnit checks. The CI npm audit gate was executed separately and reported zero findings. No new Python release audit or native installed-browser release acceptance was undertaken. [Verification commands](verification.md) · [CI tests](../../../.github/workflows/tests.yml)

Full regression qualified with exit zero. Unit passed 606 tests, Python passed 76 with the expected symlink skip, and Chromium passed all 63 against the exact extraction in 253 seconds. The build and both Ruff checks passed. There were no unexpected failures, additional skips or qualification anomalies.

| Scope | Run or evidence |
| --- | --- |
| Processor | `release/token-efficiency/te-d-processor/processor.xml` |
| Unit | `b5cd8ddcb8d244de88e2e8b4a60db3d6` |
| TypeScript and extension build | `68b6bafdf40c4da0bbd21f559c038196` |
| Ruff lint and format | `67341df5ccbe42d5a505ffb69dd9cc88`, `ac3e3075fd7544cebb99335365ac127a` |
| Python | `2dfbee10ef7640b3a8b0c24f5c0af661` |
| Chromium | `9acc92c9871f4368955e5f4a8ecbbd39` |
| npm audit | `release/token-efficiency/te-d-audit/npm.json` |

Each wrapper run retains logs and result metadata under `release/verification/<run>`. The fresh archive at `release/token-efficiency/te-d/extension.zip` was built using the existing release packager's extension builder. SHA-256 is `ee42a48c35a4b6c788c44ab8aaf6f3ced0f9493b75c729ae4def43bb3bc5490e`. All ten allowlisted members matched the fresh build and the exact extraction supplied to Chromium. Engineering scripts, documents, logs and reports are absent. The directory retains source status, commit, member hashes, SBOM and the compact regression summary. Clean-commit preparation rejected the dirty tree. The archive qualifies this working tree only. [Release readiness](../../release/readiness.md)

## Efficiency and adoption

Retained TE-B model-facing byte reductions were **98.9%** for successful Vitest, **69.1%** for focused Chromium and **80.8%** for repetitive pytest failures. Processing overhead was about 9–24 ms per measured workload. The measurements were reused without estimating tokens. Filtered Vitest JSON still combines skipped and filtered cases. Redaction is best-effort, and raw evidence remains local. [Measurement scope and limits](te-b-results.md)

AGENTS.md makes the wrapper the default verification path and links the targeted matrix, progressive diagnostics and retention guidance. The implementation uses one verification processor and the existing package verifier. The bounded Graphify query confirmed the generator and application ownership in conjunction with source, and the context and handoff remain concise. TE-D makes no product, runner, dependency or tooling changes. [Current state](../../current-state.md) · [Delta handoff](te-c-handoff.md)

## Roadmap and handoff

POM-014X.1, X.8, X.9 and X.10 receive credit for their verified engineering subset. The roadmap calls for reusing this work. Canonical product models, dependency resolution, validation, typed values, execution lowering, persistence, generation, security and actual architecture consolidation remain X responsibilities. The next proposed task is X.1's bounded assessment of the current POM-014I baseline. X.1 was not started. [Roadmap](../../milestones/pom-014/implementation-roadmap.md#pom-014x-proposed-foundation-consolidation) · [Traceability](../../milestones/pom-014/requirements-traceability.md#pom-014x-engineering-credit)
