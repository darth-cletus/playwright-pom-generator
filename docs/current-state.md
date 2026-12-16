# Current state

Use this page to initialize repository context. Check the branch, commit and working tree before applying its verification claims to a new change.

## Source baseline and active work

- Branch `refactor/project-centric-workflow`, base commit `4f05e16`, with POM-014I and completed POM-ENG-001 work in the working tree. TE-D qualified a fresh allowlist build from this baseline. A future commit or working-tree change needs applicable evidence.
- POM-014I remains incomplete. Its goal is a test-first workflow for recording, shared target discovery, ordered assertions, typed test data and document comparison. POM-014H established the shared Pages workspace. POM-014X.1 completed its architecture assessment, and POM-014X.2 qualified the schema v3 authoring contracts. [POM-014I status and gaps](milestones/pom-014/pom-014i-completion-report.md) · [X.1 assessment](milestones/pom-014/x1-architecture-assessment.md)
- The extension scans and records locally, maintains shared targets, and exports synchronous or asynchronous Python Playwright and pytest automation. Generated pytest runs outside the extension and supports external JUnit. The optional companion validates locators over an authenticated loopback connection. [Architecture](architecture.md) · [Execution boundary](milestones/pom-014/authoring-execution-boundary.md)

## Decisions and owners

| Area | Repository owner |
| --- | --- |
| Project records, ordered actions, stable occurrence references and pytest suite lowering | `src/core/project.ts` |
| Draft validation, sequence edits and discovery staging | `src/core/test-draft.ts` and `src/core/capture-discovery.ts` |
| Catalog commands, checkpoints, revision checks and commit receipts | `src/application/projects.ts` |
| Test and shared target authoring | `src/sidepanel/test-editor.tsx` and `src/sidepanel/page-workspace.tsx` |
| Browser observation, capture and live document lifecycle | `src/content/` |
| Python generation and downloaded artifact validation | `src/core/pytest.ts`, `src/core/python.ts` and the document workers in `src/core/` |
| Engineering verification and release preparation | `scripts/verify.py` and `scripts/release.py` |

ADR-014-015 keeps execution history outside the extension. ADR-014-016 defines the clean-break authoring policy. X.2B advances the catalog, backup and draft payload to schema v3 and adds stable dataset column and variant identifiers. Unsupported stored schemas are rejected without being rewritten. Use the decision log for rationale and the traceability matrix for requirements. [Architecture decisions](milestones/pom-014/architecture-decisions.md) · [Requirements traceability](milestones/pom-014/requirements-traceability.md)

## Verification on the identified baseline

- POM-014I recorded 606 passing unit tests, 63 Chromium passes against the extracted allowlist working-tree ZIP, and 76 Python passes with one symlink skip. TypeScript, the build, Ruff lint and formatting passed. The retained ZIP and checksum are in the milestone report. The allowlist archive is working-tree evidence and the clean-commit package remains a separate gate. [POM-014I verification](milestones/pom-014/pom-014i-completion-report.md#verification)
- POM-ENG-001 passed final qualification. There were 17 processor passes, 606 unit passes, 76 Python passes with the expected symlink skip, and 63 Chromium passes against the exact working-tree extraction. TypeScript, build and Ruff passed. The npm high-severity audit reported zero findings. Use `python scripts/verify.py run <suite>` for targeted checks and `run full` for local regression. [Qualification and run IDs](engineering/token-efficiency/te-d-qualification.md) · [Optimized commands](engineering/token-efficiency/verification.md)
- The X.2 foundation checkpoint passed 609 unit tests, 76 Python tests with one expected symlink skip, and 63 Chromium tests against its fresh working-tree archive. Build, Ruff and 17 processor tests passed. These results qualify the implemented changes. The v3 identity boundary was deferred to X.2B. [X.2 verification and run IDs](milestones/pom-014/x2-foundations-report.md#verification)
- X.2B qualified schema v3 and the dataset identity changes with 611 unit, 63 exact-package Chromium and 76 Python passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. [X.2B verification, archive checksum and run IDs](milestones/pom-014/x2b-dataset-identities.md#verification)
- X.2C qualified the canonical runtime artifact record and consumer placement with 613 unit, 63 exact-package Chromium and 76 Python passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. [X.2C verification, archive checksum and run IDs](milestones/pom-014/x2c-runtime-artifacts.md#verification)
- X.2D qualified dependency and lifecycle behavior with 614 unit, 63 exact-package Chromium and 76 Python passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. [X.2D verification, archive checksum and run IDs](milestones/pom-014/x2d-dependency-lifecycle.md#verification-and-package)
- X.4A qualified the ordered plan and terminal pytest projection with 615 unit, 63 exact-package Chromium and 76 Python passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. [X.4A verification and package evidence](milestones/pom-014/x4a-ordered-execution-plan.md#verification-and-package)
- X.4B qualified the invocation runtime with 615 unit, 63 exact-package Chromium, 92 Python and 17 processor passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. The separately delivered pytest ZIP passed a real loopback download and left no invocation directory. [X.4B package and Python delivery evidence](milestones/pom-014/x4b-runtime-artifact-lifecycle.md#package-and-python-delivery)
- X.4C qualified interleaved consumer execution with 616 unit, 63 exact-package Chromium, 100 Python and 17 processor passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. The delivered terminal example produced the expected pass and mismatch JUnit results. [X.4C package and runtime delivery evidence](milestones/pom-014/x4c-interleaved-artifact-consumers.md#package-and-runtime-delivery)
- X.4D requalified typed values with 621 unit, 65 exact-package Chromium, 123 Python and 17 processor passes, one expected Windows symlink skip, and successful TypeScript, build and Ruff checks. The separately extracted pytest example accepted integer zero and rejected invalid input with sanitized JUnit output. [X.4D package and runtime delivery evidence](milestones/pom-014/x4d-typed-runtime-values.md#review-verification)

- X.4D.1 qualified canonical project Page Objects with 623 unit, 66 exact-package Chromium, 123 Python and 17 processor passes. The Windows symlink skip remains expected. Fourteen unmodified sync and async exports passed 108 nested pytest cases. [Shared page evidence and X.4E handoff](milestones/pom-014/x4d1-shared-page-generation.md)

- [X.4E](milestones/pom-014/x4e-ordered-renderer.md) qualified synchronous and asynchronous ordered project rendering with 623 unit, 67 exact-package Chromium, 124 Python and 17 processor passes. One Windows symlink test skipped as expected. Across 34 unmodified exports, 150 external pytest cases passed and 14 intentional failures verified order, privacy and cleanup.

- [X.4F](milestones/pom-014/x4f-terminal-retirement.md) closes X.4 for supported project execution. The exact-package gate passed 67 browser tests, Python passed 124 with one expected Windows symlink skip, and the processor passed 17. Vitest passed 625 including 492 historical copies under .venv. A separate run of tests/ passed all 133 current cases. The 34 fresh generated ZIPs yielded 150 passes and 14 verified negative cases.

- [X.5](milestones/pom-014/x5-recovery.md) qualifies schema-v3 recovery through actual Chromium lifecycle and storage fault tests. The final gate passed 631 default Vitest cases (139 in the current tests directory), 68 exact-package Chromium cases, 124 Python cases with one unavailable Windows symlink skip and 17 processor cases. The 44 audited generated archives yielded 182 passes and 16 expected failures. [Run IDs and local evidence](milestones/pom-014/x5-recovery.md#qualification-evidence)

- [POM-ENG-001A](engineering/token-efficiency/eng-001a-discovery.md) corrects default discovery. X.5 had 348 current core passes after subtracting 492 historical executions. The current baseline is 354 core passes across 140 units, 68 exact-package browser cases, 124 runtime cases and 22 processor cases. One Windows symlink skip. External generated runs yielded 182 passes and 16 intended failures. Use the [discovery contract](engineering/token-efficiency/verification.md#test-discovery-contract).

## Open gates and next work

POM-014I still needs broader structured document authoring controls and the combined workflow-free acceptance journey. The historical recorder-limit issue remains unattributed. Clean-commit package qualification requires commit authorization. Publication remains no-go pending the release gates. [Milestone gaps](milestones/pom-014/pom-014i-completion-report.md#acceptance-gaps-and-j-handoff) · [Release readiness](release/readiness.md)

X.2 is complete with conservative rebase behavior for changes to shared workflow action bodies. X.4D delivered typed value and binding resolution for the ordered runtime and existing pytest exports. X.4E qualified interleaving for supported project operations. X.4F retired project terminal projection. [X.5](milestones/pom-014/x5-recovery.md#closure-assessment) qualifies recovery and permits POM-014I to resume. Wider X.6 through X.10 gates remain open. [X.4D report](milestones/pom-014/x4d-typed-runtime-values.md) · [Dependency-ordered roadmap](milestones/pom-014/implementation-roadmap.md#pom-014x-implementation-order)
