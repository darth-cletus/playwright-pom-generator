# POM-014C architectural comparison

Graphify 0.9.127 queried the repository graph before production edits with `query "prepareTestCommit ProjectLibrary catalog lock Projects change" --budget 400`. The saved graph at `graphify-out/pom-014c-baseline.json` contains 1,734 nodes and 4,675 edges. It includes semantic documentation. The code-only comparison preserves that original and uses snapshots of the actual before and after trees, including uncommitted POM-014B work.

Both scoped trees contain `src`, `tests`, `companion` and `scripts` as selected with `git ls-files --cached --others --exclude-standard`. They were copied into temporary roots and extracted with `graphify extract <tree> --code-only --out graphify-out/pom-014c-before` or `pom-014c-after`. The after snapshot was refreshed after implementation. The local `tests/browser/.graphifyignore` was preserved and detected as a non-source file. The code comparison excludes documentation, installed packages, local environments and artifacts.

| Graph | Files indexed | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| POM-014B working tree | 109 | 1,160 | 3,857 | 49 |
| POM-014C working tree | 112 | 1,228 | 4,096 | 50 |

The post-build query `query "projectApplication ProjectStore commitDraft Web Locks" --graph graphify-out/pom-014c-after/graphify-out/graph.json --budget 380` confirms that the application service consumes the project and draft contracts. A static TypeScript parser pass counted 57 modules and 222 internal static imports before, and 59 modules and 229 imports after. All eight observed DFS back-edges matched. Existing locator/runtime cycles remain. The application’s core dependencies and infrastructure adapter introduce no new production import cycle.

| Boundary | Before | After |
| --- | --- | --- |
| Production catalog write paths | `Projects.change` directly reads and writes Chrome storage under a Web Lock. | `src/infrastructure/projects.ts` owns the one key and lock. The panel uses `ProjectApplication`. |
| Revision checks | React reads the displayed revision and coordinates the protected read and write. | The panel supplies a displayed revision. The application evaluates it under the lock before mutation. |
| Validation | Existing validators run in panel and domain paths. | Authoritative reads and writes use the application with the same domain validators. |
| Drafts | Serializable B domain drafts have no authoring persistence owner. | Versioned checkpoints and commit receipts live in the canonical local record. |
| State invalidation | React parses the browser event payload as catalog state. | The adapter turns relevant storage events into invalidations and consumers reload. |
| Compatibility | Legacy review and JSON editors construct project candidates. | They retain candidate construction and use the same canonical write command. |

The extraction models only source relationships it observes. TypeScript static import scanning and `rg -n 'projectStorageKey|pom.projects.v1' src` established the writer and import boundaries. Neither graph metric proves transactional behavior. See [the browser and application tests](../../pom-014c-completion-report.md#verification-results).
