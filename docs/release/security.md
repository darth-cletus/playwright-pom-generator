# Release security and privacy

The extension's purpose is to inspect an authorized page and generate Python Playwright automation locally. The extension reads selected DOM structure and labels for locators. The workflow recorder captures reviewed targets and action intent. It excludes captured input values, cookies, tokens and file contents. Page models and selectors can still contain application labels, stable identifiers and route metadata. Treat exports and drafts as potentially sensitive.

| Access | Use |
| --- | --- |
| `activeTab` and `scripting` | User-initiated injection for scanning, inspecting and recording. |
| `sidePanel` | Display the extension UI alongside the active page. |
| `tabs` | Track selected tab and document changes and identify restricted URLs. |
| `storage` | Keep user options, local drafts and portable model workspace data. |
| `unlimitedStorage` | Keep the redesign's project library, with version history, beyond the default local storage quota ([decision 0016](../decisions/0016-redesign-project-library.md)). |
| Optional `webNavigation` and HTTP(S) host access | Inspect embedded targets and pair with the requested loopback companion. Hosts are requested from the relevant user action. |

The extension bundles its JavaScript locally and uses Manifest V3's default extension page CSP. No native messaging host is used. Review the broad optional host declarations when designing store disclosures. [Chrome permissions](https://developer.chrome.com/docs/extensions/reference/permissions-list) [Manifest V3 policy](https://developer.chrome.com/docs/webstore/program-policies/mv3-requirements) [Extension CSP](https://developer.chrome.com/docs/extensions/reference/manifest/content-security-policy)

| Trust boundary | Mitigation and remaining check |
| --- | --- |
| Untrusted page and frames | Structured locators, document-scoped messaging and explicit frame permissions. Existing browser regressions exercise synthetic navigation, stale documents and context isolation. |
| Local companion | Loopback listener, exact extension origin, bearer pairing secret and structured request validation. Keep the token private. Local host compromise and debugging profile access are outside this boundary. |
| Imported models and Python | Versioned model readers and static source review. Review imported locators and proposed edits. |
| Generated code and pytest | Values are supplied by environment references. Run exported code and pytest collection only with trusted fixtures and dependencies. An extension-managed test runner and arbitrary command API are outside the candidate. |
| Dependencies and build | Locked Node installation, constrained Python dependencies, candidate inventory and checksums. Vulnerability findings and license dispositions require review before distribution. |

The product has no account or telemetry pipeline. Optional runtime validation calls a local companion. Generated projects can make network requests when run by the user, including navigation to their configured application. Draft deletion, browser site permission controls and uninstall give users ways to remove local app data. Separately exported files remain under the user's control.

Review data disclosures and listing text with both store dashboards before submitting. The repository has no approved project license and no independent security or accessibility certification recorded.

The packager invokes fixed tools from the maintainer environment and validates bounded archive members before extraction. External reviewers should treat imported artifacts as untrusted and verify their source and digest first. Use the OWASP standard as a source of testable requirements for any future execution interface. [Python subprocess security](https://docs.python.org/3/library/subprocess.html#security-considerations) [OWASP ASVS](https://asvs.owasp.org/)

Imported JUnit reports retain test identities and coarse outcomes in extension-origin history. Explicitly attached file copies may contain secrets, session data or application content and remain local until exported by the user. The panel downloads a verified copy using a generated filename. It does not render or unpack attachment content and has no reporting server or arbitrary filesystem retrieval API. [Reporting trust and storage decision](../decisions/0010-offline-run-reporting.md)

Generated PDF validation uses a fixed local parser worker with a timeout, bounded input, and a Linux address-space limit. Raw text, parser stderr, passwords and expected values stay out of ordinary validation output. The worker does not create a complete sandbox. [PDF architecture and limits](../decisions/0011-structured-pdf-validation.md)

The XLSX worker adds archive and XML preflight without extracting files. It rejects external relationships, executable workbook parts and excessive inputs. Formula values come from explicit text or cache policies, and cached results may be stale. [XLSX architecture and limits](../decisions/0012-structured-xlsx-validation.md)
