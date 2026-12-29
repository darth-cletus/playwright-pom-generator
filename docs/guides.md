# Record a test and export it

1. Open the extension's side panel and choose **Open the test library**. Create a project, or import a backup in **Import and export**.
2. In **Test data**, add your environments and variables. A variable names an environment variable per environment, such as `SHOP_STAGING_PASSWORD`; the library never stores the value itself. `base_url` is a variable too.
3. In **Tests**, choose **New test**, name it, pick a suite and give the site address. **Start recording** opens the site in a new tab and the side panel as the recorder. To record on a tab that is already open, use **Record a new test on this tab** in the side panel.
4. Use the site as a customer would. Each click and typed value becomes a step. Switch to **Add a check** and click what should be true. When you type into a password field, choose the variable or generated value it stands for. If the test reaches another site, allow it or keep it paused.
5. Choose **Finish**, name the new pages and elements, and **Save test**. The test opens in the editor as a draft. Check each step, change actions, values and elements, move steps into a flow, and add rules for environments. Changes save at once.
6. Choose **Mark as ready** when the test is right. Later edits start a new draft version; the export keeps using the ready version until you mark the draft ready. **History** compares and restores versions.
7. When the site changes, fix the shared element in **Components** once. Every test that uses it follows. The element shows which tests use it before you change it.
8. In **Import and export**, export a pytest ZIP of all tests or the selected ones. Extract it, install `requirements.txt`, run `playwright install chromium`, set the environment variables the README lists, and run `pytest --base-url <site>` against a site you may test.

To bring in tests you already have, choose a JSON backup, a Selenium IDE file or a Playwright recording in Python under **Import tests** in **Import and export**. The list shows how many steps of each test convert. Pick a suite and import: the tests arrive as drafts, and each step that could not be converted shows in the editor as **Not converted** with its original text until you replace or delete it.

To add elements without recording, open the page, use **Scan active page** or **Start inspection** in the side panel, and choose **Add to library** on a found element. See the [project contracts](project-contracts.md#editing-versions-and-storage) for how saving, versions and backups work.
