# POM-014B graph comparison

Graphify 0.9.127 indexed code from the same four directories before and after. The post-implementation tree was assembled from `git ls-files --cached --others --exclude-standard -- src tests companion scripts`, copying the current working-tree content. This avoided local Python caches and nested checkouts. `graphify extract <tree> --code-only --force --out graphify-out/pom-014b-after` generated `graphify-out/pom-014b-after/graphify-out/graph.json`. The original semantic graph and the separate [code-only baseline](../baseline-analysis.md) retain their provenance.

| Scope | Code files | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| HEAD before changes | 105 | 1,101 | 3,623 | 45 |
| POM-014B working tree | 109 | 1,160 | 3,857 | 49 |

`graphify query "TestAuthoringDraft prepareTestCommit TestSequenceStep resolveSuite" --graph graphify-out/pom-014b-after/graphify-out/graph.json --budget 600` locates the draft and reused catalog and pytest readers. The higher counts include test code and fixture data classified as code by the extractor. The graph relationships are approximate, and cluster numbering has no stable meaning between runs.

| Boundary | Before | After |
| --- | --- | --- |
| Test ownership | Case entries lower from a mandatory reusable workflow and optional additions. | `testSequence` projects legacy entries and reads ordered references or test-owned actions. `resolveSuite` remains the single lowering entry point. |
| Recording target definitions | Legacy proposal built saved elements from structural observations inline. | Both paths reuse `reviewedRecordedElement`. Draft target review and candidate assembly operate on project-scoped IDs. |
| UI and persistence | Side panel owns recorder state and the catalog write. | The same runtime ownership remains. Existing assertion controls and workflow deletion use the canonical reference helpers. Draft checks run independently and have no side panel, Chrome storage or browser API import. |
| Serialization | Project references and portable suite snapshots serve different consumers. | A separate draft v1 envelope supports unfinished editing. Project and suite readers remain the canonical validators for committed references and executable output. |

A source pass used TypeScript's parser to extract top-level static relative imports/exports and DFS to compare back-edges. It counted 56 modules and 218 edges before, 57 and 222 after. All eight observed DFS back-edges matched. The existing locator/runtime/lifecycle/component/model/context cluster still contains cycles. The draft module adds four core imports, to pytest, Python names, project and workflow. It has no incoming production import and creates no new production cycle. The browser integration test and unit tests directly exercise the contract until POM-014C wires it to application commands.

Graphify does not verify persistence behavior, import reachability through every runtime boundary or runtime correctness. The source import scan excludes non-TypeScript modules and dynamic imports. Behavioral evidence is in the [milestone report](../../pom-014b-completion-report.md).
