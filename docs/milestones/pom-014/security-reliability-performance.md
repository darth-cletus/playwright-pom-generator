# Security, reliability and performance

| Concern | Verified boundary or evidence | Risk and planned check |
| --- | --- | --- |
| Browser scope | Manifest uses activeTab, tabs, scripting, sidePanel and storage with optional site access and webNavigation. Content injection remains document-scoped. Recorder attachment verifies owner, origin, opener and session. | Test consent/decline, unrelated tab, stale port, frame replacement, popup and cross-origin stop. Preserve existing authorization and track native Chrome/Edge separately. |
| Captured data | Value-blind recorder and redacted URL queries/fragments. Environment variable references rather than typed values in exported tests. | Paths may contain sensitive application data. Decide minor route redaction policy without breaking logical match. Use synthetic inputs and sentinel checks. |
| Companion and imports | Loopback companion authorization and structured payload validation. Static source import, format-specific readers, path constrained ZIP and offline reports. | Preserve distinct trust boundaries. Verify malformed input, schema version, bounds, revision mismatches and path rejection. |
| Lost writes | Revision check and catalog lock; atomic proposal save, tested rejected write and retry. | Verify simultaneous panels and error propagation at the transaction adapter. Keep prior backups and readable failure state. |
| Lifecycle | Scoped document ports, limit and cleanup; restart of saved projects and session-scoped interrupted capture have distinct guarantees. | Test service worker restart, side-panel navigation, tab/frame changes and unsupported browser restart recovery. |
| Large DOM and project | Existing benchmark scenarios measure incremental/full discovery, repeated components and 2,500-control overlays. Parent report measures project operations. POM-013C records a 200-step in-memory proposal sample. | Benchmark browser IPC, catalog writes and warm test opening independently. Observe median and upper percentiles with a documented fixture and hardware. Set budgets after baseline variation is known. |
| Generated output | Commit-bound candidate verifier, curated dependency scope and checksums. | Validate output hash conflicts and edited files without writes. Continue package, license, hosted and browser gates separately. |

See [POM-013C recording evidence](../../pom-013c-verification.md) and [active baseline results](baseline-verification.md). No new performance thresholds, manual browser guarantees or security assurances are inferred from source inspection alone.
