# Release acceptance

PASS records evidence for the stated scope. OPEN marks an incomplete or unverified requirement. The public-release decision remains no-go. [Evidence and prerequisites](readiness.md)

## Mandatory release gates

| Gate | Requirement | Result | Evidence |
| --- | --- | --- | --- |
| RG-01 | POM-001 through POM-011 implementation status is documented. | PASS | Baseline and regression record. |
| RG-02 | Mandatory prior milestone acceptance criteria pass or have explicitly approved dispositions. | FAIL | Required POM-011 acceptance remains open. |
| RG-03 | DEF-001 production startup regression passes. | PASS | Baseline and regression record. |
| RG-04 | Architectural consolidation is complete for release-blocking findings. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-05 | No unresolved release-blocking technical debt remains. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-06 | TypeScript verification passes. | PASS | Baseline and regression record. |
| RG-07 | Python verification passes where applicable. | PASS | Baseline and regression record. |
| RG-08 | Production extension build succeeds. | PASS | Baseline and regression record. |
| RG-09 | Production extension startup is verified. | PASS | Baseline and regression record. |
| RG-10 | Actual generated synchronous automation executes successfully. | PASS | Baseline and regression record. |
| RG-11 | Actual generated asynchronous automation executes successfully if advertised as supported. | PASS | Baseline and regression record. |
| RG-12 | Actual generated pytest projects execute successfully. | PASS | Baseline and regression record. |
| RG-13 | Existing framework integration is verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-14 | Document validation is verified for advertised formats. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-15 | Security regression tests pass. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-16 | Companion authentication and authorization are verified. | PASS | Baseline and regression record. |
| RG-17 | Local execution security is verified if execution is enabled. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-18 | No unresolved critical release-blocking vulnerabilities remain. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-19 | High-severity security findings have documented safe dispositions. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-20 | Browser permissions are reviewed and justified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-21 | Sensitive data handling is verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-22 | Privacy documentation matches actual behavior. | PASS | Baseline and regression record. |
| RG-23 | Dependency inventory is complete. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-24 | SBOM artifacts are generated and validated. | PASS | Both local candidate inventories passed strict CycloneDX schema validation. |
| RG-25 | Required license notices are included. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-26 | Chrome package is generated and verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-27 | Edge package is generated and verified if Edge support is advertised. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-28 | Companion package installs in a clean environment. | PASS | Candidate wheel installed in a fresh virtual environment and passed pip check. |
| RG-29 | Supported installation procedures are verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-30 | Supported upgrade and migration paths are verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-31 | Backup and recovery procedures are verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-32 | Uninstallation procedures are verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-33 | Supported platform claims match actual verification. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-34 | Performance baselines are measured. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-35 | Release-blocking performance regressions are resolved. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-36 | Resource cleanup is verified. | PASS | Baseline and regression record. |
| RG-37 | Release-blocking accessibility defects are resolved. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-38 | User documentation is complete and verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-39 | Developer documentation is complete and verified. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-40 | Troubleshooting documentation is complete. | PASS | Baseline and regression record. |
| RG-41 | CI quality gates are operational. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-42 | Release workflow security is reviewed. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-43 | Release artifacts have consistent versions. | PASS | Baseline and regression record. |
| RG-44 | Release artifacts have verified checksums. | PASS | Candidate verifier accepted original files and rejected a modified copy. |
| RG-45 | Release artifacts are associated with source revisions. | PASS | Baseline and regression record. |
| RG-46 | Release manifest is generated. | PASS | Baseline and regression record. |
| RG-47 | Known limitations are documented. | PASS | Baseline and regression record. |
| RG-48 | Browser store readiness is assessed. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-49 | Final release candidate acceptance evidence is available. | OPEN | Release evidence outstanding or scope requires disposition. |
| RG-50 | Release recommendation and remaining approval requirements are documented. | PASS | Baseline and regression record. |

## Detailed task criteria

| ID | Requirement | Expected result | Verification method | Environment | Result | Evidence | Release impact |
| --- | --- | --- | --- | --- | --- | --- | --- |
| AC-012.01.01 | Comprehensive architectural review | Release baseline and architecture boundaries are documented. | Design review | Repository | PASS | Architecture and baseline report | Candidate |
| AC-012.02.01 | Technical debt inventory | A prioritized register identifies release blocking technical debt. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.03.01 | Domain model consolidation | Supported model revisions import through one authoritative domain model. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.04.01 | Locator infrastructure consolidation | All locator consumers agree on representative structured locators. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.05.01 | Code generation consolidation | All Python exports lower through one generation pipeline. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.06.01 | State management consolidation | Durable state has a single documented owner with migration coverage. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.07.01 | Communication contract consolidation | Extension and companion use versioned and validated message contracts. | Design review | Repository | PASS | Architecture and baseline report | Candidate |
| AC-012.08.01 | Configuration consolidation | Settings and candidate versions have documented authoritative sources. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.09.01 | Dead code and obsolete infrastructure removal | Obsolete code is identified and removed without regression. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.10.01 | Dependency architecture review | Runtime and development dependencies are separated and reviewed. | Design review | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.11.01 | Architecture documentation | Architecture describes execution and persistence boundaries. | Design review | Repository | PASS | Architecture and baseline report | Candidate |
| AC-012.12.01 | Dependency inventory | Node and Python runtime dependencies have versioned inventories. | Dependency inventory and audit | Node and Python | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.13.01 | Dependency reduction | Unused dependencies are removed with regression evidence. | Dependency inventory and audit | Node and Python | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.14.01 | Dependency version management | Locked and constrained installs reproduce verified dependency versions. | Dependency inventory and audit | Node and Python | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.15.01 | Vulnerability scanning | Node and Python dependency scans run and unresolved findings are documented. | Dependency inventory and audit | Node and Python | PASS | Both scans passed after the updates documented in the readiness report. | Candidate |
| AC-012.16.01 | Automated dependency updates | Automated update proposals cover Node, Python, and CI actions. | Dependency inventory and audit | Node and Python | PASS | Supply chain report | Candidate |
| AC-012.17.01 | Software bill of materials | Candidate SBOMs identify runtime components and match the release manifest. | Dependency inventory and audit | Node and Python | PASS | Both SBOMs and their manifest checksums validated. | Candidate |
| AC-012.18.01 | License compliance | Third-party notices and approved project licensing cover distribution. | Dependency inventory and audit | Node and Python | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.19.01 | Build and release provenance | Candidate digests are associated with a source commit and trusted build identity. | Dependency inventory and audit | Node and Python | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.20.01 | Comprehensive threat model | Threats and mitigations are documented across local trust boundaries. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.21.01 | Browser extension permissions | Required and optional permissions have clear user-facing uses. | Trust boundary review and regressions | Synthetic browser or loopback | PASS | Security review and companion tests | Candidate |
| AC-012.22.01 | Manifest V3 security compliance | Packaged extension uses MV3, default CSP, and bundled executable code. | Trust boundary review and regressions | Synthetic browser or loopback | PASS | Security review and companion tests | Candidate |
| AC-012.23.01 | Untrusted DOM security | Adversarial DOM fixtures cannot cross extension document boundaries. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.24.01 | Extension messaging security | Unexpected origins and malformed messages are rejected. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.25.01 | Companion network security | Companion rejects wrong origin, token, host, and unsafe requests. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.26.01 | Browser debugging security | Dedicated browser debugging profiles isolate test sessions. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.27.01 | Local test execution security | Execution authorization and cancellation are verified when enabled. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.28.01 | Filesystem security | Unsafe archive member paths and release inventory mutations are rejected. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.29.01 | Imported artifact security | Malformed imports fail and original input remains recoverable. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.30.01 | Generated source security | Generated source uses structured inputs and excludes resolved secrets. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.31.01 | Sensitive data inventory | Data types and storage boundaries are inventoried. | Trust boundary review and regressions | Synthetic browser or loopback | PASS | Security review and companion tests | Candidate |
| AC-012.32.01 | Sensitive data protection | Sensitive data is excluded from recorder and diagnostic outputs. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.33.01 | Privacy controls | Users can remove stored drafts and revoke optional permissions. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.34.01 | Privacy documentation | Local processing and companion privacy behavior are documented. | Trust boundary review and regressions | Synthetic browser or loopback | PASS | Security review and companion tests | Candidate |
| AC-012.35.01 | Security reporting process | A private vulnerability reporting route is available. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.36.01 | Security release gate | Public release stays blocked until applicable security gates pass. | Trust boundary review and regressions | Synthetic browser or loopback | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.37.01 | Production build review | Production build succeeds with compact scripts and no packaged source maps. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.38.01 | Extension manifest validation | Candidate ZIP validates all manifest references and permissions. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.39.01 | Production startup resilience | Packaged extension handles missing browser APIs and denied access. | Build and package smoke | Candidate tooling and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.40.01 | Chrome distribution package | An exact Chrome-targeted ZIP passes Chromium checks and installed Chrome acceptance. | Build and package smoke | Candidate tooling and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.41.01 | Microsoft Edge distribution package | An exact Edge ZIP passes installed Edge acceptance. | Build and package smoke | Candidate tooling and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.42.01 | Browser extension icons and metadata | The extension contains metadata and valid PNG icons. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.43.01 | Build artifact size management | Package enforces a measured size limit. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.44.01 | Companion packaging strategy | A standard Python wheel and source archive are selected. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.45.01 | Python package metadata | Wheel metadata contains name, candidate version, runtime and CLI. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.46.01 | Companion package generation | Wheel and sdist are generated and structurally verified. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.47.01 | Companion command-line interface | The installed CLI starts and prints usage. | Build and package smoke | Candidate tooling and Chromium | PASS | Candidate verification | Candidate |
| AC-012.48.01 | Companion lifecycle management | The installed companion handles graceful shutdown and browser interruption. | Build and package smoke | Candidate tooling and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.49.01 | Companion compatibility verification | Supported Python platform and version matrix is verified. | Build and package smoke | Candidate tooling and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.50.01 | Playwright dependency installation | Playwright setup uses the pinned browser harness and documented installation. | Build and package smoke | Candidate tooling and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.51.01 | First-run experience | Fresh users can load the extension and complete a scan from the guide. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.52.01 | Extension installation | Installed Chrome and Edge load the shipped ZIP contents. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.53.01 | Companion installation | The candidate wheel installs with dependencies in a clean venv. | Clean profile or environment smoke | Installed target platform | PASS | Installation and compatibility report | Candidate |
| AC-012.54.01 | Installation automation | Documented repeatable commands perform installation and verification. | Clean profile or environment smoke | Installed target platform | PASS | Installation and compatibility report | Candidate |
| AC-012.55.01 | Configuration validation | Malformed host, token and port configuration is rejected. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.56.01 | Upgrade strategy | A documented upgrade preserves supported data. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.57.01 | Migration consolidation | Supported schema migrations use a documented ownership model. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.58.01 | Migration verification | Upgrade and malformed migration tests preserve original data. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.59.01 | Backup and recovery | Export and restore recover representative drafts and models. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.60.01 | Rollback strategy | Rolling back an extension and wheel recovers a working installation. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.61.01 | Uninstallation | Uninstallation removes programs while preserving explicitly exported backups. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.62.01 | Supported platform matrix | Supported platform claims are mapped to observed evidence. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.63.01 | Windows compatibility | Windows candidate and installed browser are verified. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.64.01 | Linux compatibility | Linux candidate and installed browser are verified. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.65.01 | macOS compatibility | macOS candidate and installed browser are verified. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.66.01 | Browser compatibility | Chrome and Edge behavior passes an installed compatibility smoke. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.67.01 | Generated test browser compatibility | Generated tests execute on every advertised browser. | Clean profile or environment smoke | Installed target platform | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.68.01 | Reliability review | Reliability risks and affected owners are inventoried. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.69.01 | Error handling consolidation | Startup and runtime errors produce actionable messages. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.70.01 | Resource lifecycle management | Browser and process resources are released after supported failures. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.71.01 | Service worker resilience | Suspended and restarted extension service workers recover safely. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.72.01 | Performance baseline | Performance evidence records representative workload measurements. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.73.01 | Large application performance | Large application workloads meet agreed budgets. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.74.01 | Large automation model performance | Large imported model and suite workloads meet agreed budgets. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.75.01 | Runtime validation performance | Runtime validation latency and failure recovery meet budgets. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.76.01 | Execution performance | Controlled execution performance is measured if available. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.77.01 | Memory and leak testing | Repeated operations show bounded memory and resources. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.78.01 | Performance budgets | Release size and runtime budgets are enforced. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.79.01 | Recovery and interruption testing | Recording and validation recover after supported interruptions. | Run representative workload | Chromium fixture and profiler | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.80.01 | User experience review | First-run and primary workflows are reviewed. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.81.01 | Interface consistency | Primary controls and status messages follow consistent patterns. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.82.01 | Side panel layout | Narrow side panel remains usable at normal and increased zoom. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.83.01 | Accessibility review | Keyboard, contrast and screen-reader acceptance are recorded. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.84.01 | Theme and display compatibility | Representative light, dark and display configurations remain usable. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.85.01 | Destructive operation safeguards | Destructive actions preserve recoverability and give clear feedback. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.86.01 | User-facing status accuracy | Displayed outcomes distinguish current, stale and failed operations. | Manual review | Installed browser and assistive technology | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.87.01 | Diagnostic architecture | Diagnostic fields are bounded and owned. | Review diagnostic workflow | Panel and optional companion | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.88.01 | Health and environment verification | Users can verify companion health and browser configuration. | Review diagnostic workflow | Panel and optional companion | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.89.01 | Diagnostic export | A user-approved diagnostic export redacts sensitive values. | Review diagnostic workflow | Panel and optional companion | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.90.01 | Logging review | Logs avoid tokens and page or test data during representative failures. | Review diagnostic workflow | Panel and optional companion | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.91.01 | Troubleshooting workflows | Troubleshooting covers startup, permissions, pairing and verification. | Review diagnostic workflow | Panel and optional companion | PASS | Troubleshooting guide | Candidate |
| AC-012.92.01 | Test inventory and traceability | Tests map to baseline, release gates and feature risks. | Run or inspect regression scenarios | Node, Python and Chromium | PASS | Regression results | Candidate |
| AC-012.93.01 | Unit test review | Existing unit tests and candidate guard regressions pass. | Run or inspect regression scenarios | Node, Python and Chromium | PASS | Regression results | Candidate |
| AC-012.94.01 | Integration test review | Representative companion and browser integration scenarios pass. | Run or inspect regression scenarios | Node, Python and Chromium | PASS | Regression results | Candidate |
| AC-012.95.01 | Production extension end-to-end testing | Production ZIP is extracted and used by the Chromium extension suite. | Run or inspect regression scenarios | Node, Python and Chromium | PASS | Regression results | Candidate |
| AC-012.96.01 | Generated code verification | Actual generated sync and async automation and pytest projects run. | Run or inspect regression scenarios | Node, Python and Chromium | PASS | Regression results | Candidate |
| AC-012.97.01 | Existing framework integration verification | Existing external project integration executes using shipped output. | Run or inspect regression scenarios | Node, Python and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.98.01 | Security regression suite | Release security regressions verify supported trust boundaries. | Run or inspect regression scenarios | Node, Python and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.99.01 | Compatibility regression suite | Compatibility automation covers supported Python, browsers and OSes. | Run or inspect regression scenarios | Node, Python and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.100.01 | Installation and upgrade verification | Fresh install, upgrade and rollback are exercised on supported targets. | Run or inspect regression scenarios | Node, Python and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.101.01 | Release candidate acceptance testing | Exact candidate satisfies end-to-end release acceptance. | Run or inspect regression scenarios | Node, Python and Chromium | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.102.01 | Defect triage and release blockers | No-go blockers are documented without waived gates. | Run or inspect regression scenarios | Node, Python and Chromium | PASS | Regression results | Candidate |
| AC-012.103.01 | Continuous integration consolidation | Unit, Python and production browser checks run in CI. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.104.01 | Pull request quality gates | Pull requests run quality checks without publishing artifacts publicly. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.105.01 | Cross-platform CI | CI verifies Windows and Linux and records remaining platform limits. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | OPEN | Windows rerun after canonical-path correction pending. | Review before public release |
| AC-012.106.01 | Browser CI verification | Chromium verifies generated code and installed package contents. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.107.01 | CI security hardening | Pinned action SHAs and minimal permissions secure CI. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.108.01 | Version management | Extension, package and companion versions are checked for consistency. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.109.01 | Release candidate strategy | Release candidate metadata is separate from public publication. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.110.01 | Release artifact generation | Candidate produces supported archives and inventory files. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.111.01 | Release artifact verification | Candidate checksums, archive layout and installed wheel are verified. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.112.01 | Release manifest | Manifest records revision, compatibility and artifact digests. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.113.01 | Release workflow | Read-only workflow runs gates and uploads the candidate for review. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Hosted candidate workflow verified the extracted ZIP and uploaded the bundle. | Candidate |
| AC-012.114.01 | Release rollback and recovery | Release recovery distinguishes failed candidate from public correction. | Inspect CI and verify retained bytes | GitHub Actions and candidate tooling | PASS | Workflow and release manifest | Candidate |
| AC-012.115.01 | Chrome Web Store readiness | Chrome store metadata, policies and review artifacts are complete. | Review certification material | Store dashboards and installed browser | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.116.01 | Microsoft Edge Add-ons readiness | Edge store metadata, policies and review artifacts are complete. | Review certification material | Store dashboards and installed browser | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.117.01 | Store listing accuracy | Proposed listing only advertises independently verified capabilities. | Review certification material | Store dashboards and installed browser | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.118.01 | Store review documentation | A reviewer can use the supplied instructions and synthetic fixture. | Review certification material | Store dashboards and installed browser | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.119.01 | User documentation | Product user docs explain extension, companion and limits. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
| AC-012.120.01 | Quick-start documentation | A fresh user completes the quick start in a clean profile. | Review persistent documentation | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.121.01 | Developer documentation | Developer docs cover build, regressions and packaging. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
| AC-012.122.01 | Architecture decision records | Architecture decisions explain release boundaries and tradeoffs. | Review persistent documentation | Repository | PASS | ADR 0009 records packaging and publication choices. | Candidate |
| AC-012.123.01 | Operational documentation | Operational guidance covers install, verify, rollback and remove. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
| AC-012.124.01 | Release notes | Release notes describe actual changes and limits. | Review persistent documentation | Repository | OPEN | Remaining scope in the readiness report | Review before public release |
| AC-012.125.01 | Persistent project context | Persistent project docs reflect candidate and open gates. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
| AC-012.126.01 | Release readiness matrix | All mandatory gates and implementation tasks have stable IDs and statuses. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
| AC-012.127.01 | Go/no-go assessment | Public release decision cites blockers and separate authorization. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
| AC-012.128.01 | Post-release roadmap | The roadmap preserves incomplete milestones and release follow-ups. | Review persistent documentation | Repository | PASS | Readiness and installation guides | Candidate |
