# Proposed target architecture

Stage record covering the original target design. For current behavior use the [maintained project contracts](../../project-contracts.md) and [remaining editor scope](pom-014i-resumption.md).

```mermaid
flowchart LR
  Shell[React shell and workspaces] --> Commands[Project and test commands]
  Shell --> Status[Derived shared status]
  Commands --> Domain[Project graph, draft and pure resolver]
  Commands --> Catalog[Catalog transaction adapter]
  Commands --> Capture[Existing scoped recorder adapter]
  Commands --> Render[Existing pytest and Python generation]
  Render --> Files[Portable ZIP and ownership manifest]
  Catalog --> Chrome[Chrome local storage]
  Capture --> Ports[Authorized browser documents]
  Status --> Commands
```

| Responsibility | Problem and proposal | Alternative and tradeoff | Migration and verification |
| --- | --- | --- | --- |
| Presentation | Move persistent project/test/recording header above Tests, Pages and Project workspaces. Recording is a Tests mode with a persistent capture strip. | Four independent tabs consume scarce width and can obscure ownership. Keep an optional review view behind Tests. | Route views without remounting capture. Verify keyboard use and narrow panel with no layout dependency in capture. |
| Application | Extract transaction and capture orchestration from React components. Use a small explicit command interface and shared status selector. | A new client state framework or event bus adds dependencies without making browser ports transactional. | Keep React hooks and pure reducers where useful. Add adapters behind existing components first. |
| Domain | Preserve the Project authoring graph and lower a reviewed test to existing TestSuite; adopt explicit scoped drafts and strong reference validation. | Replacing both legacy and project schemas would risk backup loss and generator regressions. | Read old envelopes, validate and compare generated output before routing views to shared editor operations. |
| Infrastructure | Keep scoped message ports, Chrome storage, offline report history, companion and document workers. Expose storage/publication as ports used by commands. | A background-owned recorder might survive view loss but changes permission and lifecycle assumptions. Retain panel ownership for now. | Maintain same-origin/document guards and checkpoint semantics. Treat longer-lived recovery as a separately approved design. |

Extract only interfaces used by a real second caller or an asynchronous boundary. Reuse the [domain model](domain-model-assessment.md), [state design](state-management-design.md), [decisions](architecture-decisions.md), and [roadmap](implementation-roadmap.md).

## Implemented domain boundary

```mermaid
flowchart LR
  Draft[Test-owned draft v1] --> Prepare[Review and prepare]
  Catalog[Project catalog and revision] --> Prepare
  Prepare --> Candidate[Validated project candidate]
  Candidate --> Sequence[Saved test sequence]
  Sequence --> Resolve[Existing suite resolver]
  Resolve --> Generate[Existing pytest and Python generation]
```

The draft module has no browser, React or storage dependency. App-level locking and restart recovery remain in the roadmap. Durable recovery is approved in [ADR-014-005](architecture-decisions.md), with independent [serialization and recovery contracts](draft-persistence-and-recovery.md).

## POM-014C application boundary

```mermaid
flowchart LR
  Panel[Existing side panel] --> Browser[Chrome catalog adapter]
  Browser --> Application[Project application commands and queries]
  Application --> Domain[Project and draft validation]
  Application --> Store[ProjectStore interface]
  Browser --> Store
  Browser --> Lock[Extension-origin Web Lock]
  Browser --> Storage[One Chrome local record]
  Storage --> Invalidation[Storage invalidation]
  Invalidation --> Panel
```

The application layer depends on core types and validators. Infrastructure constructs it with Chrome storage and Web Locks. The existing panel uses its typed command interface. The shell can derive project and draft state from a coherent workspace read. [Commands](application-command-contract.md) · [Queries](application-query-contract.md)

## POM-014D presentation

```mermaid
flowchart LR
  App[App and browser hooks] --> Shell[Projects shell]
  App --> Recorder[useWorkflow]
  Recorder --> Strip[Recording context]
  Shell --> Strip
  Shell --> View[Tests / Pages / Project]
  Shell --> Hook[useProjectWorkspace]
  Hook --> Application[Existing project application]
  View --> Recovery[Draft recovery]
  Recovery --> Application
```

Hidden views preserve mounted controls. The application and Chrome adapter remain below presentation. See the [implementation contract](workspace-integration-contract.md).

## POM-014E editor boundary

`IntegratedTestEditor` and `TestStepForm` sit in Tests. They project local edits onto the canonical sequence, then hand drafts to the C service for checkpointing and atomic review/commit. Shared expansion connects catalog references, binding diagnostics and existing suite lowering. No browser or storage dependency was added to the domain.

## Recording integration implemented in F

The scoped browser controller transports events to the local panel. A transient buffered writer calls the existing project application to checkpoint evidence in the test draft. Reviewed evidence maps to canonical test entries and staged discoveries. Only atomic draft commit writes project artifacts. [Recorder inventory](recorder-component-inventory.md) · [Graph comparison](graph-analysis/milestone-comparisons/pom-014f.md)

F.1 removes the panel's parallel history state and leaves execution and JUnit consumption with external systems. Project and draft storage, generation, and companion validation remain independent of execution results. [F.1 comparison](graph-analysis/milestone-comparisons/pom-014f-1.md)
