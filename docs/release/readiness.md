# POM-012 release readiness

## Current publication decision

**No-go.** The [engineering package](../engineering/pom-eng-002-report.md) is local working-tree evidence. A release still requires a clean commit-bound candidate and exact extraction checks, installed Chrome and Edge acceptance, cross-platform evidence, security and licensing review, store review and separate publication authority. Keep the integrated project journey open until verified.

[Acceptance](acceptance.md) · [Security](security.md) · [Store review](store-review.md) · [Installation](installation.md) · [Historical candidate evidence](../archive/README.md)

## Historical RC1 assessment

**Decision for v1.0.0-rc1. No-go for public release.** Use the candidate to evaluate packaging and regression behavior. Prior milestone acceptance, installed-browser and cross-platform verification, license approval, and store review remain release blockers.

## Baseline and consolidation

The baseline is POM-011 commit `ae922cc` with 63 Vitest tests, 40 Chromium tests and 23 companion tests. POM-001 is represented by the initial Manifest V3 scan and export, and the roadmap inventories POM-002 through POM-012. Prior milestones document both delivered and outstanding scope. At that baseline, structured PDF and XLSX extraction, framework discovery and controlled test execution remained open. [Roadmap](../roadmap.md) [POM-011 evidence](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-011-verification.md)

POM-014F.1 delegates result reporting and artifact retention to external execution systems. Generated pytest supports standard JUnit XML. [Authoring and execution boundary](../milestones/pom-014/authoring-execution-boundary.md)

POM-011A adds selectable-text PDF checks to generated projects. POM-011B adds XLSX checks for configured cells and tables. POM-011C adds cross-document comparisons. Graphical inspection remains open. [POM-011A evidence](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-011a-verification.md) · [POM-011B evidence](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-011b-verification.md) · [POM-011C evidence](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-011c-verification.md)

The locator schema is shared by scan, inspection and generation. Python validation is a separate language implementation of the structured locator dispatch. The shared Python generator feeds page, workflow and suite exports. Portable models, generation profiles, workflows and suites have independent schema boundaries. The panel owns transient review state, extension storage owns selected local drafts, and the optional companion owns the live browser connection. See the architecture and security documents for boundary details. [Architecture](../architecture.md) [Security and privacy](security.md)

Technical debt includes multiple independent draft stores, partial imported source reconciliation, version declarations in separate ecosystem formats, and a large side-panel coordinator. Preserve compatibility with workflow v1, pytest suite v1 and companion protocol v1. The release packager checks the npm, extension and Python version representations. New schema migrations and major state refactors need their own regression and backup evidence.

## Candidate artifacts

Install with `npm ci` and use Python 3.11 or newer in a virtual environment. For packaging, install `build==1.6.1` and `setuptools==82.0.1` with `companion/constraints.txt`. Run `python scripts/release.py prepare --candidate 1` from a clean commit. It retains a Chrome-targeted ZIP, a companion wheel and sdist, two SBOMs, notices, release notes, installation instructions, a release manifest and SHA-256 sums in `release/v1.0.0-rc1`. The packager installs the wheel and its dependencies in a fresh environment and validates the candidate before moving it into place.

The extension ZIP uses explicit files, fixed member metadata and a 2 MiB budget. Python builds use the commit timestamp where supported by the backend. SBOMs reflect the locked npm runtime tree and the platform-specific wheel dependency installation. The manifest binds the candidate files to the checkout commit. Signed provenance, automated full-schema SBOM validation and independent reproducibility checks remain open.

The numeric extension version is `1.0.0` with a candidate display name. The Python version is `1.0.0rc1`. Archive testing uses Playwright Chromium and the same extracted ZIP contents as the retained candidate. Prepare a separate Edge ZIP after installed Edge verification.

The local candidate was built from `b10ff0b` on Windows with Python 3.14. The Chrome-targeted ZIP was 143,891 bytes, the pure Python wheel 18,937 bytes, and the sdist 24,890 bytes. The wheel installed in a new virtual environment, passed `pip check` and printed CLI usage. The verifier rejected a wrong commit and a changed file. The local extension SBOM validated as CycloneDX 1.5 with four runtime libraries, and the companion SBOM validated as CycloneDX 1.6 with two runtime libraries. [Release packaging decision](../decisions/0009-release-candidate-packaging.md) [CycloneDX schema](https://cyclonedx.org/docs/1.6/json/)

The npm audit found critical test-toolchain advisories on the baseline. Updating Vitest and esbuild cleared the npm report. The Python scan flagged pytest 8.4.2. Updating the development pin and generated project requirement to 9.0.3 cleared the pinned Python scan. The current scans do not establish the safety of every platform binary or future resolution.

## Verification against the candidate

The POM-013C Windows candidate from `5213f9a` passed all 51 Chromium checks against the exact extracted ZIP. It covers project-scoped recording, candidate review, recovery, same-origin popup replay and all three generated pytest modes in the two-page scenario. Installed-browser manual acceptance and hosted checks remain open. [Recording verification](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-013c-verification.md)

POM-013 integrated authoring is a mandatory public release gate. The Windows candidate from `f608a48` passed all 48 Chromium checks against the extracted ZIP, including the two-page authoring and generation journey, an actual browser restart, backup import, locator repair, and project isolation. Upgrades with existing user data, installed browsers, and hosted platform verification remain open. [POM-013 acceptance evidence](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-013-verification.md)

POM-011C adds PDF and XLSX cross-document validation. The Windows candidate from `4191a60` passed archive verification, a fresh companion wheel smoke and all 47 Chromium tests against the exact extracted ZIP. The local extension ZIP rebuilt byte for byte. Hosted Windows and Linux tests and installed-browser manual acceptance remain open. Public release remains no-go. [POM-011C verification](https://github.com/darth-cletus/playwright-pom-generator/blob/4f05e1639a9e5df0c365005c6513d06cb4f8929b/docs/pom-011c-verification.md)

The local production build, 63 Vitest tests, 23 companion tests and Ruff check and format checks passed. All 40 Chromium tests passed in 105 seconds against the extracted `b10ff0b` ZIP. The suite covers the DEF-001 startup guard, SPA and context behavior, recording interruption, live companion evidence, and execution of generated sync and async Python and pytest projects. The package checks also cover wrong-commit and checksum rejection.

The hosted candidate workflow built and verified the merge revision of the draft PR and uploaded the exact tested package. The first hosted Windows run revealed a temporary-directory path alias mismatch in the component ZIP test helper. The helper now canonicalizes the temporary root before checking extracted file paths. [Candidate workflow](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46230425056) [Initial Windows and Linux CI](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46230073300)

The pull request rerun after the Windows correction passed both Windows and Linux test jobs. The candidate workflow also passed and retained the artifact for merge revision `8c6c162`. [Windows and Linux CI](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46230425047) [Verified candidate artifact](https://github.com/darth-cletus/playwright-pom-generator/actions/runs/46230425056/artifacts/15297707561)

Installed Windows Chrome 158.0.8127.37 and Edge 158.0.4370.45 each passed a headless DevTools smoke against the local candidate ZIP using separate disposable profiles. Each installed the unpacked archive, rendered the panel's scan control, and uninstalled the extension. Native toolbar interactions, permission dialogs and full installed-browser workflows still require manual testing. [DevTools Extensions domain](https://chromedevtools.github.io/devtools-protocol/tot/Extensions/)

| Release scenarios | Evidence |
| --- | --- |
| B, C, D, E, F, H, J, P, Q, R and X | Clean wheel and CLI, Chromium fixtures and startup, generated tests, companion security regressions, and exact candidate integrity. |
| K and S | Browser validation and bounded dynamic fixtures covered. Extended interruption and performance budgets remain open. |
| A, G, I, L, M, N, O, T, U, V, W, Y and Z | Fresh installed browsers, external pytest framework execution, structured document validation, cancellation, migration, malicious content, soak, platform breadth, accessibility and end-user documentation verification remain open. |

## Official distribution references

- Chrome's Side Panel API requires its own permission. This candidate sets a Chrome 116 minimum to cover the programmatic panel API. Chrome Manifest V3 store review restricts remotely hosted executable code. [Side Panel API](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) [Web Store policies](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements)
- Microsoft documents API overlap and the need for local Edge sideload testing prior to certification. Chrome and Edge submissions each require their own review evidence and dashboard metadata. [Porting to Edge](https://learn.microsoft.com/en-us/microsoft-edge/extensions/developer-guide/port-chrome-extension) [Edge submission](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension)
- Chrome requires a packaged ZIP and separate listing and privacy information. Verify disclosure and review requirements for the proposed listing and optional companion. [Chrome publishing](https://developer.chrome.com/docs/webstore/publish) [Chrome user data requirements](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq)
- Python's packaging guidance recommends a wheel and source distribution built with a frontend. Runtime npm inventory uses npm's CycloneDX output. [Python packaging](https://packaging.python.org/en/latest/flow/) [npm SBOM](https://docs.npmjs.com/cli/v11/commands/npm-sbom)
- CI uses a read-only checkout and retains workflow artifacts. GitHub recommends full commit pins for actions. An attestation can independently associate bytes with a build identity when enabled. [GitHub Actions security](https://docs.github.com/en/actions/reference/security/secure-use) [GitHub attestations](https://docs.github.com/en/actions/how-tos/secure-your-work/use-artifact-attestations/manage-attestations)
- Build CI uses Node 22 and the updated test runner requires at least 22.12 on that line. Playwright's browser revisions are coupled to its version. [Node release lines](https://nodejs.org/en/about/previous-releases) [Playwright browsers](https://playwright.dev/python/docs/browsers)
- Review dependency changes before release and use Actions artifacts for candidate handoff. Store submission and publication remain separate decisions. [GitHub dependency review](https://docs.github.com/en/code-security/concepts/supply-chain-security/dependency-review) [GitHub release management](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository)

## Remaining verification and approvals

Installed Chrome and Edge interactive installation and removal, upgrade, recovery, native permission prompts and store review are open. Linux CI and local Windows browser results leave macOS unverified. A keyboard, zoom, theme and screen-reader pass is required before claiming accessibility readiness. [WCAG 2.2](https://www.w3.org/TR/WCAG22/)

Resolve or obtain explicit dispositions for the mandatory prior milestones. Obtain project licensing approval and verify the third-party notices and policy disclosures. Then verify supported platforms, exercise migration failures and restore, perform a long-session soak, and rerun the release gates on the exact candidate. Public release tags, package publication and store submission each require separate authorization.

[Release gates and implementation acceptance](acceptance.md) [Draft listing and reviewer steps](store-review.md)
