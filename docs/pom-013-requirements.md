# Persistent automation authoring requirements

Project recording acceptance has its own [evidence and outstanding scope](pom-013c-verification.md).

The parent milestone establishes a local project that owns reusable automation definitions. The model, workflow, pytest and profile contracts remain the integration points. ADR-014-015 supersedes the offline reporting portion of the original scope. [Architecture decision](decisions/0014-project-automation-authoring.md) · [POM-013 verification](pom-013-verification.md) · [Current boundary](milestones/pom-014/authoring-execution-boundary.md)

| Requirement | Workstream | Acceptance |
| --- | --- | --- |
| POM-013A.1 | A | Audit existing persistence and generation, consolidate ownership, and preserve legacy data. |
| POM-013A.2 | A | Create, open, switch, rename, duplicate, import, export and confirm deletion of isolated local projects. |
| POM-013A.3 | A | Recover projects after panel, tab, worker and browser restart. Reject invalid imports and report failed writes without replacing saved data. |
| POM-013B.1 | B | Save approved selections as named reusable page objects and provide search, reopen, edit, duplicate, import, export and individual Python generation. |
| POM-013B.2 | B | Provide explicit updates from a scan while preserving page and element identity. Offer URL association and protect referenced objects. |
| POM-013C.1 | C | Compose and persist workflows that reference multiple saved pages. Support editing, reordering and value-blind parameters. |
| POM-013C.2 | C | Reuse recording targets, surface ambiguity, allow explicit assignments and verify same-tab transitions with destination expectations. |
| POM-013D.1 | D | Build tests from workflows, parameterize reusable datasets, bind assertions and organize independently reusable suite members. |
| POM-013D.2 | D | Resolve missing dependencies, name collisions and invalid definitions before generating complete sync, async or supported fixture-based pytest automation. |
| POM-013D.3 | D | Preserve existing document validation and generation modes. The original offline reporting clause was retired by POM-014F.1. |
| POM-013E.1 | E | Show affected dependencies, block broken references and propagate locator changes through regeneration. |
| POM-013E.2 | E | Generate selected dependency closures, identify owned output and protect manually maintained files. |
| POM-013F.1 | F | Verify the two-page authoring, execution, failure, repair and isolation journey through the extension. |
| POM-013F.2 | F | Record regression, security, persistence, packaging, browser, accessibility, and hosted Windows and Linux evidence. Preserve the POM-012 no-go when requirements are open. |
