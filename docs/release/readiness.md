# POM-012 release readiness

**Decision for v1.0.0-rc1. No-go for public release.** Use the candidate to evaluate packaging and regression behavior. Prior milestone acceptance, installed-browser and cross-platform verification, license approval, and store review remain release blockers.

## Baseline and consolidation

The baseline is POM-011 commit `ae922cc` with 63 Vitest tests, 40 Chromium tests and 23 companion tests. POM-001 is represented by the initial Manifest V3 scan and export, and the roadmap inventories POM-002 through POM-012. Prior milestones document both delivered and outstanding scope. POM-011 still lacks structured PDF and XLSX extraction, framework discovery and controlled test execution. [Roadmap](../roadmap.md) [POM-011 evidence](../pom-011-verification.md)

The locator schema is shared by scan, inspection and generation. Python validation is a separate language implementation of the structured locator dispatch. The shared Python generator feeds page, workflow and suite exports. Portable models, generation profiles, workflows and suites have independent schema boundaries. The panel owns transient review state, extension storage owns selected local drafts, and the optional companion owns the live browser connection. See the architecture and security documents for boundary details. [Architecture](../architecture.md) [Security and privacy](security.md)

Technical debt includes multiple independent draft stores, partial imported source reconciliation, version declarations in separate ecosystem formats, and a large side-panel coordinator. Preserve compatibility with workflow v1, pytest suite v1 and companion protocol v1. The release packager checks the npm, extension and Python version representations. New schema migrations and major state refactors need their own regression and backup evidence.

## Candidate artifacts

Install with `npm ci` and use Python 3.11 or newer in a virtual environment. For packaging, install `build==1.6.1` and `setuptools==82.0.1` with `companion/constraints.txt`. Run `python scripts/release.py prepare --candidate 1` from a clean commit. It retains a Chrome-targeted ZIP, a companion wheel and sdist, two SBOMs, notices, release notes, installation instructions, a release manifest and SHA-256 sums in `release/v1.0.0-rc1`. The packager installs the wheel and its dependencies in a fresh environment and validates the candidate before moving it into place.

The extension ZIP uses explicit files, fixed member metadata and a 2 MiB budget. Python builds use the commit timestamp where supported by the backend. SBOMs reflect the locked npm runtime tree and the platform-specific wheel dependency installation. The manifest binds the candidate files to the checkout commit. Signed provenance, full CycloneDX validation and independent reproducibility checks remain open.

The numeric extension version is `1.0.0` with a candidate display name. The Python version is `1.0.0rc1`. Archive testing uses Playwright Chromium and the same extracted ZIP contents as the retained candidate. Prepare a separate Edge ZIP after installed Edge verification.

## Official distribution references

- Chrome's Side Panel API requires its own permission. This candidate sets a Chrome 116 minimum to cover the programmatic panel API. Chrome Manifest V3 store review restricts remotely hosted executable code. [Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) [Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)
- Microsoft documents API overlap and the need for local Edge sideload testing prior to certification. Chrome and Edge submissions each require their own review evidence and dashboard metadata. [Porting to Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/port-chrome-extension) [Edge submission](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension)
- Python's packaging guidance recommends a wheel and source distribution built with a frontend. Runtime npm inventory uses npm's CycloneDX output. [Python packaging](https://packaging.python.org/en/latest/flow/) [npm SBOM](https://docs.npmjs.com/cli/v11/commands/npm-sbom)
- CI uses a read-only checkout and retains workflow artifacts. GitHub recommends full commit pins for actions. An attestation can independently associate bytes with a build identity when enabled. [GitHub Actions security](https://docs.github.com/en/actions/reference/security/secure-use) [GitHub attestations](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/manage-attestations)

## Remaining verification and approvals

Installed Chrome and Edge fresh installation, upgrade, recovery, uninstall, native permission prompts and store review are open. Linux CI and local Windows Playwright Chromium results do not cover macOS. A keyboard, zoom, theme and screen-reader pass is required before claiming accessibility readiness. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Resolve or obtain explicit dispositions for the mandatory prior milestones. Obtain project licensing approval and verify the third-party notices and policy disclosures. Then verify supported platforms, exercise migration failures and restore, perform a long-session soak, and rerun the release gates on the exact candidate. Public release tags, package publication and store submission each require separate authorization.

[Release gates and implementation acceptance](acceptance.md)
