# Execution history dependency analysis

The retained F graph query for `ReportControls importJUnit RunReport saveReport report-artifacts` identified the Project panel mount and reporting cluster. Static inspection traced the chain from `App` through `ReportControls` and `History` to the report model, IndexedDB history, artifact operations and ZIP wrapper. The shared download callback and text ZIP writer remain used by authoring exports.

The report operations were called directly in the panel. The project application has no history command or query. `readProject` constructs the canonical projection from supported fields. The companion handles authoring validation and source review, and exported pytest handles assertions. Neither consumes the history stores.

The only result-producing boundary retained here is standard pytest JUnit output outside the extension. Source and bundle checks distinguish that external interface from the retired in-panel implementation. [Architecture comparison](graph-analysis/milestone-comparisons/pom-014f-1.md)
