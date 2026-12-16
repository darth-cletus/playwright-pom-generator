# POM-014X.2D shared dependency and lifecycle qualification

X.2D is complete and qualified against a fresh working-tree package.

## Baseline and changes

The starting branch was `refactor/project-centric-workflow` at base `4f05e16`. The retained X.2C snapshot and package established the baseline of 613 unit, 63 Chromium and 76 Python passes with one expected Windows symlink skip. The in-development schema remains v3. [X.2C verification](x2c-runtime-artifacts.md#verification)

The X.2C test copy refreshed runtime IDs while retaining the original sequence and parameter IDs. Test copying now remaps entries, parameter declarations and uses, supplemental checks, artifacts, consumers, and their producer and boundary occurrences together. Shared workflow actions, pages and datasets retain their project-owned UUIDs. Test copies are independent within the authoring record and continue to use shared project definitions.

The application and domain queries expose referring test, invocation, local action, target, or occurrence where applicable. Shared workflow saves report affected bindings across all consumers. Deletion checks identify page, element, workflow and suite references before catalog writes. The selected draft query projects one checkpoint through the existing sequence editor. It returns surviving references and unresolved draft facts without modifying the project.

Workflow display-name changes allow rebase. Changes to the saved test or referenced workflow action bodies still require explicit conflict resolution under the existing fingerprint. Review distinguishes missing ownership or placement from unsupported execution. A successful executable commit still goes through the existing lock, revision, checkpoint and receipt boundary. [Dependency inventory and lifecycle matrix](x2d-dependency-contract.md)

## Acceptance coverage

| Scenarios | Coverage |
| --- | --- |
| D-AT-001–007, 011–015, 022–024, 033, 044 | Integrated application fixture with two pages, repeated workflow invocations, copied tests, typed and named inputs, two variants, and a terminal comparison. See `tests/project-application.test.ts`. |
| D-AT-008–010, 013, 016–021, 025–032 | Page maintenance, project lifecycle, dataset and runtime identity, sequence operations and terminal placement tests in `project.test.ts`, `project-application.test.ts`, `test-draft.test.ts`, `cross-document.test.ts` and Chromium. |
| D-AT-034–043 | Existing application fault, receipt, rebase and draft tests, plus the integrated selected-overlay regression. |
| D-AT-045–052 | Canonical suite and package tests and exact-package Chromium, including generated sync/async pytest, external JUnit and workflow-free authoring. |

Some checks apply only through the containing operation. Datasets are project-owned and are shared on duplication. Variants have no independent selection references. Artifact definitions are authoring records and have no runtime instance lifecycle in this slice.

## Architecture comparison

Graphify 0.9.127 analyzed the same 125 code files under `src`, `tests`, `companion` and `scripts`. Nodes increased from 1,403 to 1,412 and edges from 4,904 to 4,942 as the composed test queries and copy operation gained callers. Unique relative TypeScript imports fell from 298 to 297. The same 15 relationships participate in cycles, with no additions or removals. Bounded graph queries confirm that `testReferences` uses the existing sequence expansion and domain reference queries, and that `copyProjectTest` reuses runtime remapping. The application remains the sole transaction owner and `resolveSuite` remains the canonical portable lowering boundary. Scoped sources and the static import comparison are retained under `graphify-out/pom-014x2c/` and `graphify-out/pom-014x2d/`.

The shallow application test copy and first-dependent-only workflow guard were retired. The domain-specific readers and reverse queries retain their separate validation responsibilities. None requires stored dependency indexes or a parallel validation path.

## Verification and package

`scripts/verify.py run full --max-skipped 1` passed 614 unit, 63 exact-package Chromium and 76 Python tests. The baseline had 613 unit tests and the same Chromium and Python totals. The Windows symlink skip was expected. TypeScript, build and both Ruff checks passed. All ten archive entries matched the exact Chromium extraction and rebuilt bundle.

| Scope | Evidence |
| --- | --- |
| Unit | `4e748930497b4b1bbe4910b0b016ec17` |
| TypeScript and build | `80158aaae20a4224ae1b874a01a400b9` |
| Ruff lint and format | `c26278b7eb864793bc0b49db54f87053`, `7849353d7fb94dfc9bd9e5828427e792` |
| Python | `2f2754df4bba476abccc418e4188fa9e` |
| Chromium | `eae0feb3a96f4edbbc0b3fdcbd51f7e2` |
| Processor, reused | `release/pom-014x/x2-processor/processor.xml` |

The processor and its verification contracts are unchanged. The retained working-tree archive is `release/pom-014x/x2d-final/extension.zip`, with SHA-256 `7d6055b1d5a35e39e61df57384b9e46bcd9a8a77a6257f1fd8100f9d6e75d2cc`. Its sibling `package-evidence.json` records the hash of every allowlisted entry.

## X.2 closure and handoff

X.2 is complete with a documented conservative rebase limit. The foundation established shared bounded readers, occurrence resolution and store-fault evidence. X.2B qualified v3 dataset ownership, bindings and backup recovery. X.2C qualified runtime definitions, stable producer and consumer relationships, and unsupported-execution diagnostics. X.2D ties those contracts together through the integrated application fixture, executable regression and exact-package evidence. An open draft still conflicts when a referenced workflow's action body changes, even if the saved test remains executable. The retained checkpoint preserves the user's edits for review.

X.4 is next in the authoritative roadmap, which incorporates the former X.3 scope into X.2. It takes the stable definitions, producer and boundary occurrences, and ordered consumer relationships as inputs to interleaved execution and typed values. X.5 retains final-schema and cross-context recovery qualification. Formal clean-commit release qualification remains a separate gate. [Foundation](x2-foundations-report.md) · [X.2B](x2b-dataset-identities.md) · [X.2C](x2c-runtime-artifacts.md) · [Roadmap](implementation-roadmap.md#pom-014x-implementation-order)
