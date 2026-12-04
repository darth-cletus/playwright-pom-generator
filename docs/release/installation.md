# Release candidate installation and recovery

## Verify the downloads

Obtain the candidate directory from the repository's Actions artifact for the expected commit. In a checkout of that revision, run `python scripts/release.py verify PATH_TO_CANDIDATE --commit EXPECTED_FULL_GIT_SHA`. Compare the revision with the workflow run before trusting the candidate. SHA-256 checks can detect changed files when the manifest comes from a trusted source. The checksum file alone cannot authenticate its author.

## Extension quick start

1. Extract the extension ZIP into a dedicated local directory. The manifest should be in that directory's root.
2. In Chrome 116 or newer, open `chrome://extensions`, enable Developer mode and choose **Load unpacked**. Select the extracted directory. The browser version floor reflects API use. Release QA still needs installed Chrome and Edge verification.
3. Open an authorized HTTP(S) page. Click the extension action to grant temporary access and choose **Scan active page**. Review a locator and preview Python before exporting it.

If access fails, use the toolbar action again on the same tab. Internal browser pages are restricted. Optional access for an embedded document or the companion is prompted separately. An ordinary browser tab containing the side panel URL also cannot substitute for the installed extension context.

## Optional companion

Create a fresh Python 3.11+ environment using `python -m venv .venv`. Run the environment's Python (`.venv\Scripts\python.exe` on Windows or `.venv/bin/python` on Linux and macOS) to install the release wheel with `-m pip install -c companion/constraints.txt PATH_TO_WHEEL` from the matching checkout. Use `-m pip check` and `-m pom_validator.cli --help` to verify installation. The separately distributed Python wheel requires compatible Playwright dependency wheels for the host platform.

Generate a pairing token using `python -m pom_validator.cli token`. Start a browser with an empty, dedicated profile, a loopback debugging address and a unique debugging port. Load the extension within that profile, copy its extension ID, then run `pom-validator serve --extension-id YOUR_EXTENSION_ID --port 8765 --debug-port 9222`. Use the token prompt and pair from the side panel. Chrome 136 and newer require a nondefault profile for the ordinary Chrome remote debugging switches. Keep personal sessions out of the debugging profile. [Chrome remote debugging](https://developer.chrome.com/blog/remote-debugging-port)

If pairing fails, check the extension ID, token, port and browser profile. For generated pytest projects install their generated requirements and run `python -m playwright install chromium`. The companion uses CDP to connect to a separate running browser for live validation. [Playwright browser installation](https://playwright.dev/python/docs/browsers)

## Upgrade, rollback and removal

Export the models, generation profiles, workflow and suite JSON you want to keep before upgrading. Store copies in a private directory. Reinstall in a separate browser profile for rollback testing and import those exports explicitly. Keep old archives and Python wheel versions so you can recreate the previous companion environment. If an import fails, preserve the original file and exit the review workspace before trying another version. In-place migration and installed-browser rollback remain acceptance items.

If a candidate fails verification, retain its Actions run for diagnosis and generate a fresh candidate from the corrective source commit. A browser store update normally requires a higher extension version. Stop the companion with Ctrl+C, close the debugging profile, remove the extension through the browser, and delete the dedicated environment and profile only after reviewing needed backups. Remove exported files separately. Rotate the pairing token if it may have been exposed.
