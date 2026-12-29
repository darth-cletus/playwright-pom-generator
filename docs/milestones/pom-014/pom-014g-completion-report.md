# POM-014G Automatic page and element discovery and reuse

## Result

Test capture review proposes pages and elements, reuses compatible shared targets, and leaves ambiguous targets for explicit review. Suggestions stay in the draft until test commit. The project remains workflow-free and preserves external pytest and JUnit compatibility. [Authoring journey](workflow-free-project-acceptance.md)

## Baseline and architecture

Work began on `refactor/project-centric-workflow` at `3f49c9e` with the prior milestones and Graphify configuration in the working tree. Existing staged documentation and local graphs were preserved. The F.1 archive checksum matched `328a7fc9dea752b80456e5ea8f36b1d883a75e3b8f942fe8d42625035d3d6231`. Its verification record shows 59 Chromium passes and 76 Python passes with one skip. The baseline unit run passed 105 tests. [F.1 verification](execution-history-removal-verification.md)

G extends existing recorder evidence with bounded page markers and unique test IDs. A pure resolver proposes compatible page and element references. The editor presents suggestions and exceptions, and the existing application rechecks automatic choices. Stable IDs, revision checks, capture checkpoints, assertion binding protections and generation paths remain in use. The historical recorder-limit symptom remains unattributed. [Resolution design](discovery-and-reuse-design.md) · [Architecture comparison](graph-analysis/milestone-comparisons/pom-014g.md)

## Effectiveness and evidence

The first browser recording produced two page and three element proposals, with a repeated interaction retaining its staged element ID. The second reused three committed targets and staged one additional element. The third matched an approved dynamic route and required explicit review of a repeated test ID. A separate capture in the same journey blocked a changed test ID with matching structural evidence and left the library intact on discard. Maintenance of the first test preserved its sequence identities and assertion. The backup contained three tests across two pages and five elements.

The verification and traceability records separate evidence on the exact package from unit and application checks. [Verification and package checksum](automatic-discovery-verification.md) · [Traceability](requirements-traceability.md)

## Limitations and H handoff

Automatic matching uses explicit page markers and top-level test IDs. Structural-only reuse, overlapping associations and uncertain scoped locators require manual review. Existing Pages repair is the explicit path for shared locator changes. The pure resolver measured 5.84 ms p95 at the 250-action limit in the synthetic workload. Dedicated browser rendering and memory measurements remain open. [Workload details](discovery-security-and-performance.md)

H can extend shared page and element maintenance using `SavedPage.recordingState`, `routePattern`, shared IDs, and the existing dependency and repair commands. Keep target proposals in the capture draft and continue using the canonical commit and generation boundaries. [Component inventory](discovery-capability-inventory.md) · [Roadmap](implementation-roadmap.md)

## Final status

**Complete with documented nonblocking limitations.** The mandatory discovery journey, full exact-package regression and external pytest execution passed. Dedicated browser coverage remains partial for some overlapping-route, same-URL and concurrent recovery cases.
