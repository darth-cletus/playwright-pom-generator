# Maintain shared page objects

1. Open a project and choose **Pages**. Filter the library by name or URL and select a saved page or element.
2. To create a page manually, enter a page name and generated class, optionally enter an HTTP or HTTPS URL, then use **Create manual page**. Edit the saved page to set its description and recording state. Use **Save page route association** for an explicit dynamic pattern such as `/products/:id`.
3. Use **New shared element** to enter a name, default action and primary locator. JSON supports the existing locator schema, for example `{"strategy":"css","selector":"#submit"}`. Scan the active tab before using **Check live matches** or **Highlight live matches**. Save only the definition you want to share.
4. To discover targets from the browser, scan the active page, select targets in the scan, and choose **Review scan discoveries**. Choose the destination if matching was ambiguous. Exclude conflicts or repair the saved locator explicitly. Select **Commit reviewed discoveries** to publish the reviewed additions or **Cancel discovery review** to close the proposal.
5. Open referencing tests from the page or element usage section. In Tests, use **Open shared element** on a committed sequence entry or **Open selected shared element** in draft dependencies. Remove or replace references before attempting to delete a shared artifact.

Workflow creation is optional. External pytest and CI own results and JUnit reporting.
