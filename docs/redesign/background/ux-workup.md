# Website testing product: feature list and UX workup

> Background only. `contract/` and `SPEC.md` win where they differ. Code samples here are older than `contract/expected-export`.

Dec 26, 2026

The product is a single-user workspace for creating and managing automated tests. One person records or builds a test, keeps it organized and current, then exports it as Python code. The output is an ordinary pytest project that uses Playwright.

Four design bets follow from the Ghost Inspector documentation. They are our reading of it and need testing with users:

- **Shared parts have one home.** Ghost Inspector reuses steps by [importing one test into another](https://docs.ghostinspector.com/test-editor/). We would share named page elements as well as whole flows, so one central change corrects every test that uses them.
- **Every change has a history.** The [test API page](https://docs.ghostinspector.com/api/tests/) shows a last-updated date but no versions or tags. We would add versions that can be compared and restored.
- **Environments are a first-class setting.** The docs offer [three approaches](https://docs.ghostinspector.com/reusing-tests-different-environments/) for staging versus production. We would keep one table of values per environment.
- **Common logic needs no code.** [Conditions](https://docs.ghostinspector.com/conditional-steps/) are written in JavaScript. We would offer plain rules and keep code as an option.

### Out of scope

- **Authentication:** sign-in to the product itself, SSO, access control and integration with secret managers. Logins for the sites under test are in scope as plain test data, either set in the environment config or generated when a test creates an account.
- **Test execution:** cloud runs, schedules, browser and region choices, results, screenshot comparison, failure diagnosis and alerts. The exported project runs with pytest.
- **Working with others:** approvals, owners, comments, roles and shared projects.

## Feature list

The list has 16 features drawn from the Ghost Inspector documentation and nine additions of our own. All priorities are proposals.

### Creating tests

| Feature | What Ghost Inspector does | Priority |
| --- | --- | --- |
| [Browser recorder](https://docs.ghostinspector.com/getting-started/creating-your-first-test/) | Chrome and Firefox extension; captures clicks and inputs, with a separate mode for adding assertions | MVP |
| [Step editor](https://docs.ghostinspector.com/test-editor/) | Reorderable blocks: click, assign, keypress, hover, drag, pause, navigate, JavaScript; each can carry a note | MVP |
| [Assertions](https://docs.ghostinspector.com/test-editor/) | Element present, visible or text match (with negatives and regex), URL match, JavaScript returns true | MVP |
| [Selectors](https://docs.ghostinspector.com/test-editor/) | CSS or XPath, with ordered backup selectors | MVP |
| [Conditional steps](https://docs.ghostinspector.com/conditional-steps/) | A JavaScript condition on a step; steps with the same condition are grouped | Next |
| [File upload steps](https://docs.ghostinspector.com/uploading-files/) | Recorder flags the upload and the user attaches the file in the editor; 10 MB limit | Next |
| [Accessibility check step](https://docs.ghostinspector.com/accessibility-testing/) | A step placed anywhere in a test, set to fail on critical or on any issue | Later |

### Reuse and test data

| Feature | What Ghost Inspector does | Priority |
| --- | --- | --- |
| [Reusable steps](https://docs.ghostinspector.com/test-editor/) | Import another test’s steps; an [import-only setting](https://docs.ghostinspector.com/test-settings/) marks a test as a module | MVP |
| [Variables](https://docs.ghostinspector.com/variables/) | Test, suite and organization values, plus built-in random and mock data | MVP |
| [Environment values](https://docs.ghostinspector.com/reusing-tests-different-environments/) | Start URL override, variables in the URL, or one data file per environment | MVP |
| [CSV data tables](https://docs.ghostinspector.com/data-driven-testing/) | Column headers match variable names; files are saved and assigned to tests or suites | Next |

### Organizing and moving tests

| Feature | What Ghost Inspector does | Priority |
| --- | --- | --- |
| [Suites and folders](https://docs.ghostinspector.com/api/folders/) | Folders hold suites, and suites hold tests | MVP |
| [Duplicate, update and delete](https://docs.ghostinspector.com/api/tests/) | Available for each test, including through the API | MVP |
| [Import and export](https://docs.ghostinspector.com/selenium-import-export/) | JSON and Selenium IDE files; a suite exports as a zip | MVP |
| [Test descriptions and links](https://docs.ghostinspector.com/test-settings/) | Free-text description and links to outside tickets | Next |
| [Move suites between organizations](https://docs.ghostinspector.com/transferring-data/) | A suite moves with its tests | Later |

### Our additions

We did not find these in the pages we read. That does not prove Ghost Inspector lacks them.

| Feature | What it would do | Priority |
| --- | --- | --- |
| Shared pages | Name each page’s elements once; tests and flows point to them, and one change updates all | MVP |
| pytest project export | Generate tests, pages, flows, environment values and settings as one Python project | MVP |
| Python preview | Show the code for a step while editing, and every file before export | MVP |
| Version history | Compare and restore earlier versions of tests, pages and flows | MVP |
| Search, tags and status | Find tests across suites and see which are draft, ready or need updating | MVP |
| Live page check | Open a page and list the shared elements that can no longer be found | Next |
| Playwright recording import | Turn a Python recording made with Playwright’s own generator into readable steps | Next |
| Bulk actions | Move, tag, copy, export or archive several tests together | Next |
| Duplicate finder | Suggest a flow when several tests repeat the same steps | Later |

## User and core objects

The product has one user, who records tests, keeps them current and exports them. That person is comfortable running pytest, but would rather record a test than write it. They need a quick recorder, readable steps, easy reuse and clean Python.

The interface uses eight objects, named the same way everywhere:

- **Project:** the website that a set of tests covers.
- **Suite:** a named group of tests.
- **Test:** an ordered list of steps with tags and a status.
- **Step:** one action or check.
- **Page:** the named elements of one screen, such as the Home page, defined once and shared.
- **Flow:** steps shared by several tests, such as signing in, with inputs each test can change. Flows use pages.
- **Environment:** a named set of values, such as the staging address.
- **Version:** a saved state of a test that can be compared or restored.

## Python output

Each object in the product has one matching form in the exported pytest project.

| In the product | In the project |
| --- | --- |
| Suite | Folder, such as `tests/checkout/` |
| Test | One `test_` function in its own file |
| Tag | pytest marker, so `pytest -m critical` runs that tag |
| Step | Playwright call, using [role, label or text locators](https://playwright.dev/python/docs/locators) first |
| Check | Playwright `expect` assertion |
| Backup selector | `or_()` with `.first` |
| Page | Class in the pages folder, with each element defined once |
| Flow | Function in `flows/`, with inputs as arguments |
| Environment | Entry in `environments.json`, chosen with `--env` |
| CSV data table | `pytest.mark.parametrize`, one test per row |
| Rule | `if` statement |
| Note | Comment above the step |
| Generated account | pytest fixture that creates a new email and password for each test |

The Guest checkout test in the wireframes exports as this file:

```python
import re

import pytest
from playwright.sync_api import Page, expect

from flows.cart import add_item_to_cart
from pages.cart_page import CartPage
from pages.home_page import HomePage


@pytest.mark.critical
def test_guest_checkout(page: Page, env: dict, env_name: str) -> None:
    add_item_to_cart(page)
    HomePage(page).cart_link.click()
    cart = CartPage(page)
    cart.email.fill(env["guest_email"])
    # Submits a test order, so never use on Production
    if env_name != "production":
        cart.place_order_button.click()
        expect(page).to_have_url(re.compile(r"/thank-you"))
```

The test holds no selectors. They live in one class per page, such as this one:

```python
from playwright.sync_api import Page


class HomePage:
    path = "/"

    def __init__(self, page: Page) -> None:
        self.page = page
        self.sign_in_link = page.get_by_role("link", name="Sign in")
        self.create_account_link = page.get_by_role("link", name="Create account")
        self.cart_link = page.get_by_role("link", name="Cart")
        self.order_history_link = page.get_by_role("link", name="Order history")

    def open(self) -> None:
        self.page.goto(self.path)
```

We tested the central update in the sample project. Renaming the site’s “Sign in” link to “Log in” broke three of six test cases. Changing one line in this class made all six pass.

### Rules for generated code

- **One direction.** The product is the source, and each export replaces its own files. Hand-written tests live in a separate folder.
- **Same input, same output.** Exporting an unchanged test produces no difference in Git.
- **No product dependency.** The project needs only `pytest` and `pytest-playwright`.
- **Safe names.** Test, page, flow and variable names become valid Python names. Clashes are fixed before export.

### Limits to design around

- **Backup selectors change meaning.** If both selectors match different elements, `.first` takes the earliest on the page, not the preferred one. The editor should warn when that happens.
- **Rules can hide checks.** A rule that skips the last check lets a test pass without proving anything. The editor should flag a test that has no checks left in some environment.

## UI

The interface is a web app with a companion browser recorder. Nine core screens are drawn in the [clickable wireframes](https://claude.ai/artifact/HtZs5LjrcyEzxN4WBFbWCS), using sample data.

Top navigation has four items: Tests, Components, Test data, and Import and export.

| Screen | Question it answers | Main elements | Main action |
| --- | --- | --- | --- |
| 1 Test library | What tests do I have, and what state are they in? | Suites, search, status filter, test table, bulk actions | New test |
| 2 Components: pages | Where is this element defined, and what uses it? | Page list, named elements, live page check, effect of a change | Update everywhere |
| 3 Components: flows | Which steps are shared, and by which tests? | Flow list, steps, inputs, tests that use it | Edit steps |
| 4 Test data | Which values do tests use in each environment? | Variables by environment, missing values, CSV tables | Add variable |
| 5 Import and export | How do tests get in and out? | File import, suite and format choice, preview of the main Python files | Download project |
| 6 New test | How do I start? | Name, first page, suite, tags; record, template, build or copy | Start recording |
| 7 Recorder | What have I captured? | Live step list, recognized page, switch between actions and checks | Finish |
| 8 Test editor | What does each step do? | Plain-language steps, shared element behind each step, saved page copy, Python for the step | Mark as ready |
| 9 Version history | What changed, and can I go back? | Version list, side-by-side comparison | Go back to a version |

### Interface rules

- Write steps as sentences, such as Click “Place order”. Show the selector only inside the step.
- Use three test statuses: draft, ready and needs update. Pair color with an icon and a word.
- Show how many tests an edit affects before saving a shared page, flow or variable.
- Count selector matches on the page copy saved while recording, and say so. A match does not mean the test passes.
- Archive before deleting, and name any test that would lose a component or value.
- Show the generated Python beside the steps, but never require anyone to read it.

### States still to draw

- Empty project with no tests, and a search with no matches.
- The same test open in two tabs.
- An import with steps that could not be converted.
- Deleting a component that tests still use.

## User flows

Six flows cover a test from first recording to export. Every test moves through the same three statuses.

*Diagram: A test is exported once its author marks it ready (test lifecycle · three statuses, then export)*

Draft\
Ready\
Export\
Needs update\
mark as ready\
site changed, or a value is missing\
edit starts a new version

Editing a ready test starts a draft of the next version. By default, export includes only tests marked ready. The detailed version of these flows is in [User scenarios and flows](https://claude.ai/artifact/XYhLy8UJX2YFk2nYQc1GCd).

### 1. Create a test

Target: a new user saves a readable test, with at least one check, within five minutes.

1. Choose New test. Enter a name, first page, suite and tags.
2. The product matches the page to an environment and stores only the path.
3. Choose Start recording. If the recorder is missing, install it and return to the same point.
4. Use the site. Each action appears as a readable step.
5. Switch to Add a check and click what must be true.
6. Finish and review the steps in the editor. A test with no checks gets a prompt.

### 2. Edit a test

1. Find the test by name, tag or status.
2. Select a step. The saved page copy outlines its target.
3. Change the action, target, backup selector, rule or note.
4. Record more steps, or add a flow, at the selected point.
5. Changes save as a draft of the next version.

### 3. Share components and update them

1. Record a test. The product recognizes known pages and suggests names for new elements.
2. Select repeated steps and choose Save as flow. Mark which values each test can change.
3. When the site changes, open the page in Components and run the live check to find missing elements.
4. Change the element once. The product lists the flows and tests it affects before saving.
5. Every test uses the new version. Restore the earlier one if the change was wrong.

### 4. Compare or restore a version

1. Open a test’s history and pick an earlier version.
2. See only the steps that differ, side by side.
3. Go back to it. The restored copy becomes a new draft, and nothing is lost from the history.

### 5. Keep the library in order

1. Filter by status to list tests that need updating.
2. Select several to move, tag, copy, export or archive.
3. Check Test data for missing values and Components for unused ones.

### 6. Import and export

1. Choose a file. The product lists the tests and any steps it cannot convert.
2. Imported tests arrive as drafts in a chosen suite.
3. To export, choose suites and a default environment. The pytest project is the standard format, and JSON is a full backup.
4. Check how many tests are included, and preview the files.
5. Download the project and add it to a repository. Running it happens outside the product.

## Open questions

- [ ] Should export push to a Git branch, or is a downloaded project enough for the first release?
- [ ] Must edits made directly to the generated Python come back into the product? The current design says no.
- [ ] Is marking a failed test “Needs update” by hand enough, or should pytest results be imported?
- [ ] Will the recorder be a browser extension, or a hosted browser that needs no installation?
- [ ] Do components need to be shared between projects, or only between tests in one project? The current design shares them within one project.

The next step is to try flows 1 to 3 against one of the real sites.

### Scope of this review

This review read 23 documentation pages. It covers one product’s documentation, not hands-on use, pricing or other competitors. The sample export was run on 27 December 2026 with pytest 9.1 and Playwright 1.63 against a small mock shop, and its six test cases passed, including sign-in and account creation. File uploads, drag and drop, and JavaScript steps have not been tried.
