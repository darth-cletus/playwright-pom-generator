# Browser store review preparation

**Name** Playwright Page Object Generator

**Summary** Inspect an authorized web page and export Python Playwright page objects and pytest projects.

The extension runs in the Chromium side panel. Users select DOM elements, review locator candidates, and export Python or portable models. They can also record workflow intent and use reviewed actions to build pytest projects. An optional separately installed companion checks locators with Playwright in a dedicated browser profile. The extension-only workflow works without companion setup.

The extension uses temporary tab access for user-initiated scanning. Optional host access supports explicitly selected embedded documents and the local validation companion. Selected text and structural metadata used for locator authoring can be saved to local drafts and exports. The extension has no analytics or account service. [Permission justifications and privacy disclosures](security.md)

## Review steps

1. Verify the candidate and load the extracted ZIP as an unpacked extension in a fresh browser profile.
2. Serve the repository fixtures with `python -m http.server 8000 --bind 127.0.0.1`. Open `http://127.0.0.1:8000/fixtures/login.html` and click the extension toolbar icon.
3. Scan the page, select a field, and preview or export Python. Test the unsupported-page message on the browser's own settings page.
4. Open the workflow fixture. Record synthetic actions, stop recording, review the targets, and preview a pytest suite. Keep report captures free of real usernames, passwords and site data.
5. If reviewing optional validation, follow the companion install and pairing instructions in a separate browser debugging profile. [Installation guide](installation.md)

Candidate package assets include PNG icons. Store-ready screenshots, publisher and support details, public privacy policy hosting, listing disclosures, installed Chrome results and installed Edge results still need review. The Chrome-targeted ZIP has Chromium test evidence. An Edge package depends on installed Edge acceptance. [Chrome publishing](https://developer.chrome.com/docs/webstore/publish) [Edge publishing](https://learn.microsoft.com/en-us/microsoft-edge/extensions/publish/publish-extension)
