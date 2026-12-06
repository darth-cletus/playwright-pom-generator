# POM-014E architectural comparison

Before the changes, Graphify 0.9.127 queried the retained POM-014D code-only graph for `ProjectEditor testSequence updateDraft commitDraft generateProject`. The baseline reflects the POM-014D working tree on HEAD `3f49c9e`. The original repository graph and older analysis remain preserved.

The post-change graph used the same four source trees, `src`, `tests`, `companion` and `scripts`, selected by Git’s tracked and nonignored file list. Run `graphify extract <snapshot> --code-only --out graphify-out/pom-014e-after` and query `IntegratedTestEditor TestStepForm testBindingImpact expandTestSequence` against its graph. The results keep the editor, application, domain, and generation edges distinguishable.

| Code-only extraction | Files | Nodes | Edges | Communities |
| --- | ---: | ---: | ---: | ---: |
| POM-014D | 115 | 1,248 | 4,145 | 50 |
| POM-014E | 117 | 1,278 | 4,262 | 52 |

A static TypeScript import pass counted 62 modules and 238 internal edges before, and 64 modules and 247 edges after. The same eight DFS back-edges remain in the existing locator/runtime cluster. The editor and form add no production import cycle.

The shell editor flows into the canonical project application. The domain now owns check impact and explicit rebinding; `expandTestSequence` avoids a second executable projection in presentation. The infrastructure adapter is still the only writer for the catalog key. The original renderer, recorder and document pipeline remain separate from UI and persistence. Graph relationships are approximate and do not substitute for browser and application tests.
