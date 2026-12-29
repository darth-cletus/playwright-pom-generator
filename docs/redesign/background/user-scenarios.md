# Test creation and management: user scenarios and flows

> Background only. `contract/` and `SPEC.md` win where they differ. Code samples here are older than `contract/expected-export`.

Dec 27, 2026

Twelve scenarios take a test from first recording to a Python project that pytest can run. They cover creating and managing tests in Chrome and Edge. Signing in to the product itself and running tests are out of scope. Sites under test can need a sign-in, using logins from a config file or generated accounts.

## Overview

*Diagram: Every new test passes through the editor before export (scenario map · 12 scenarios)*

1 First use\
2 Record a test\
5 Edit a test\
10 Export to pytest\
11, 12 Accounts\
3 Resume recording\
8 Restore a version\
4 Import or copy\
Keeps every test above accurate, at any time\
6 Shared components\
7 Set environment values\
9 Tidy the library\
ready

One person uses the product. The scenarios call her Maya: she records the tests, keeps them current and exports them. There are no other users, owners or approvals. She is comfortable running pytest, but would rather record a test than write it.

A test has one of three statuses, and Maya sets them herself: **Draft**, **Ready** and **Needs update**. Screens refer to the [wireframes](https://claude.ai/artifact/HtZs5LjrcyEzxN4WBFbWCS).

## Creating tests

### Scenario 1: First use

**Who:** Maya, on her first day with the product. **Done when:** she has saved one readable test with at least one check.

1. Maya opens an empty project. One message explains what a test is and offers **New test**.
2. She enters the first page’s address. The product creates an environment from it and asks her to name it, such as Staging.
3. She chooses **Start recording**. The recorder is missing, so the product links to the right store for her browser.
4. After installing, she returns to the same screen. The product detects the recorder and keeps what she entered.
5. A short tip shows how to pin the toolbar button. She can skip it.
6. She continues with scenario 2.

| If this happens | The product |
| --- | --- |
| Her company blocks extensions | Explains what to send her administrator, and offers building the test step by step |
| She uses an unsupported browser | Says that recording needs Chrome or Edge; everything else still works |
| She leaves halfway | Keeps the unfinished test as a draft |

### Scenario 2: Record a test

**Who:** Maya, testing guest checkout. **Done when:** the recording opens in the editor as a draft.

*Diagram: Recording asks for access first and prompts for a missing check (recording flow · 2 decisions)*

Start recording\
Site allowed?\
Capture steps\
Pause at new site\
Explain, offer retry\
Any checks?\
Open in editor\
Suggest a check\
yes\
no\
site added\
save anyway\
finish\
yes\
no

1. Maya names the test “Guest checkout”, picks the Checkout suite and adds the tag “critical”.
2. She chooses **Start recording**. The browser asks for access to the shop’s site, and she allows it.
3. The side panel opens beside the page, and the toolbar button shows “REC”.
4. She adds a planter to the cart. Two steps appear: Open the Cup planter page, and Click “Add to cart”.
5. She switches to **Add a check** and points at “Added to cart”. The page highlights it.
6. She chooses “It shows the text”, and the check joins the list. Recording returns to actions.
7. She completes the order and checks that the address contains `/thank-you`.
8. She chooses **Finish**, and the test opens in the editor.

While she records, the product recognizes pages it already knows, such as the Home page, and points each step at the shared element. When she finishes, it lists new pages and elements with suggested names. She accepts or renames them, and they join the shared components.

| If this happens | The product |
| --- | --- |
| She records a wrong click | Offers **Undo last step**, and reminds her that the page itself has not gone back |
| She declines access | Records nothing, explains why access is needed and offers to try again |
| The test reaches a new site, such as a payment page | Pauses and asks to add that site |
| She types in a password field | Asks which test value it stands for, set or generated, and records that name instead of the typed text |
| She finishes without a check | Suggests adding one, but lets her save a draft |
| Several elements match her click | Uses the most specific name, and flags the step to check in the editor |

### Scenario 3: Resume an interrupted recording

**Who:** Maya, called away mid-recording. **Done when:** she continues without losing a step.

1. Maya closes the side panel by accident. The “REC” badge stays on.
2. She clicks the toolbar button. The panel reopens with every step so far.
3. Later, the browser restarts. The product shows “Guest checkout: unfinished recording, 5 steps”.
4. She chooses **Continue**, and the product opens the last recorded page.
5. The new steps join the end of the list.

| If this happens | The product |
| --- | --- |
| The cart is empty after the restart | Says the site may have forgotten her progress, and offers to continue or start again |
| The extension updated itself during recording | Asks her to reload the page, then continues |
| She no longer wants the recording | Offers **Discard**, with a confirmation |

### Scenario 4: Import or copy a test

**Who:** Maya, who already has tests to build on. **Done when:** the new tests are drafts in the right suite.

**Copy:** Maya duplicates “Guest checkout”, renames the copy “Gift card payment” and changes the steps that differ.

**Import:**

1. She chooses a JSON backup, a Selenium IDE file or a Playwright recording in Python.
2. The product lists the tests found, and counts the steps it can and cannot convert.
3. She picks a suite and imports them.
4. Each unconverted step appears in the editor as a gap, with the original text beside it.

| If this happens | The product |
| --- | --- |
| A test with that name exists | Asks whether to keep both, replace it or skip |
| The file cannot be read | Names the problem and imports nothing |
| The file uses a missing variable | Adds it to Test data without a value, and flags the test |

## Maintaining tests

### Scenario 5: Edit a test

**Starts when:** Maya wants “Guest checkout” to check more than it does. **Done when:** the new version is marked ready.

1. Maya searches for “checkout” in the test library and opens “Guest checkout”.
2. Her first edit starts version 5 as a draft.
3. She adds a check that the page shows an order number, using **Pick on page**.
4. The product adds “Order number” to the shared Confirmation page and uses it in the step.
5. The Python beside the step updates as she works.
6. She chooses **Mark as ready**, and can add a short note.

| If this happens | The product |
| --- | --- |
| She changes an element that other tests share | Asks whether to change it everywhere or only in this test |
| The step sits inside a shared flow | Offers to edit the flow, or copy its steps into this test |
| The test is open in another tab | Shows the newest version and warns before overwriting it |
| Reaching the page takes several steps | Lets her open the page herself, then pick |
| The test has no checks | Warns her before marking it ready, but does not stop her |

### Scenario 6: Share components and update them centrally

Shared components come in two levels. A **page** names the elements on one screen, such as the Home page’s “Sign in link”. A **flow** is a series of steps that uses those pages, such as signing in. Tests point to components and never hold copies, so one change reaches every test.

**6a. Update a shared page**

**Starts when:** the site renames “Sign in” to “Log in”, and several tests fail. **Done when:** one change has corrected all of them.

1. Maya opens Components and selects the Home page.
2. She chooses **Check against live page**. The product opens the page and marks “Sign in link” as not found.
3. She chooses **Change**, then **Pick on page**, and clicks “Log in”.
4. The product shows the effect: “This updates 1 flow and 6 tests”, with their names.
5. She chooses **Update everywhere**. The Home page gets a new version, and the tests need no edits.
6. She exports again. Only `pages/home_page.py` has changed.

**6b. Share a flow**

**Starts when:** Maya notices the same sign-in steps in several tests. **Done when:** they all use one Sign in flow.

1. Maya selects the steps in one test and chooses **Save as flow**.
2. She names it “Sign in”, and marks email and password as inputs.
3. The product finds other tests with the same steps. She reviews the list and replaces them.
4. Later, the site adds a “Stay signed in?” screen. She adds one step to the flow, and all six tests follow.

| If this happens | The product |
| --- | --- |
| A change makes things worse | Restores the component’s earlier version for every test at once |
| Only one test needs something different | Lets that test change an input, or use its own copy, which is marked as separate |
| She deletes a component still in use | Refuses, and lists what uses it |
| Two pages share a header or menu | Suggests moving those elements to one shared part that both pages include |
| Two elements or flows look the same | Shows the differences and offers to merge them |
| A flow would end up using itself | Refuses, and shows where the loop is |

### Scenario 7: Set environment values

**Who:** Maya, preparing tests to work on Production as well as Staging. **Done when:** no value needed by a test is missing.

1. Maya opens Test data and adds the environment Production.
2. Every variable starts as “Same as Staging”. She changes the site address.
3. The product flags `discount_code`, which has no Production value, and names the two tests that use it.
4. She enters the value, and the warning clears.
5. For delivery addresses, she uploads a CSV file and links its columns to a test.

| If this happens | The product |
| --- | --- |
| She types what looks like a password | Accepts it, and reminds her to use test accounts only because values are plain text |
| The CSV lacks a column the test needs | Names the column and does not link the file |
| She renames a variable | Updates every test that uses it, and shows the count first |
| A test places real orders | Lets her add the rule “Environment is not Production”, and warns if no check remains there |

### Scenario 8: Compare or restore a version

**Starts when:** an edit made a test worse, or Maya cannot remember what she changed. **Done when:** she has the version she wants.

1. Maya opens “Guest checkout” and chooses **History**.
2. She sees each version with its date and note.
3. She picks version 4. The product shows only the steps that differ, side by side.
4. She chooses **Go back to version 4**. It becomes version 6, a new draft, and version 5 stays in the history.

| If this happens | The product |
| --- | --- |
| A shared component changed since that version | Uses the component as it is now, and shows what changed in it |
| The old version uses a deleted variable | Restores the test and flags the missing value |
| She wants only one step from the old version | Lets her copy that step into the current draft |

## Managing and delivering tests

### Scenario 9: Tidy the library

**Starts when:** the list has grown and is hard to scan. **Done when:** every test is in the right suite with a current status.

1. Maya filters by “Needs update” and works through the list.
2. She filters by “Draft”, then finishes or archives the ones she forgot.
3. She moves four search tests from Checkout to Search and browse.
4. She archives two tests for a retired feature. They leave the library but can be restored.
5. On Components, she archives “Choose gift wrap”, which no test uses.

| If this happens | The product |
| --- | --- |
| She selects tests, then changes the filter | Keeps the selection and shows how many selected tests are hidden |
| She archives the wrong test | Offers **Undo** straight away, and restore later |
| Moving a test changes its exported file path | Says so before moving |

### Scenario 10: Export to pytest

**Starts when:** Maya has tests ready to run. **Done when:** the project is in her repository and pytest finds every test.

1. Maya opens Import and export and selects the Checkout suite.
2. She keeps **pytest project**, Staging as the default environment and **Ready tests only**.
3. The summary shows 8 tests included and 4 left out, with a reason for each.
4. She previews the test, page, flow and environment files.
5. She downloads the project, unpacks it into her repository and commits it.
6. Outside the product, she runs `pytest --env staging`.
7. Next week she exports again. The repository shows changes only in tests that were edited.

| If this happens | The product |
| --- | --- |
| A value is missing for an environment | Names the variable and tests, and leaves those tests out |
| Two names become the same Python name | Shows both and asks for a new name |
| She edited a generated file by hand | Cannot detect it; each generated file carries a “do not edit” note |
| A test fails in pytest | Is not told; Maya marks the test “Needs update” and continues with scenario 5 |
| A test was archived since the last export | Lists the files to delete from the repository |

## Testing sites that need an account

Test logins are ordinary test data. They are either set for each environment or generated when a test creates an account.

### Scenario 11: Test a page behind a sign-in

**Who:** Maya, testing order history for an existing customer. **Done when:** the test starts with a shared “Sign in” flow that works in each environment.

1. In Test data, Maya sets `customer_email` and `customer_password` for Staging.
2. She starts recording on the sign-in page and types the email. The product recognizes it as `customer_email`.
3. She types the password. The side panel asks which value it stands for, and she picks `customer_password`.
4. She adds a check that the page shows “Signed in as”.
5. In the editor, she saves these steps as the flow “Sign in”, with email and password as inputs.
6. For her next test, she chooses **Start after a flow** and picks “Sign in”. She signs in by hand, and recording starts from there.

| If this happens | The product |
| --- | --- |
| No saved value matches what she typed | Offers to add it to Test data under a new name |
| She is already signed in | Offers to sign out first, so the sign-in steps can be recorded |
| Production has no login set | Flags the tests and leaves them out of a Production export |
| The site signs in through another provider | Pauses and asks to add that site, as in scenario 2 |
| Two roles are needed, such as customer and admin | Lets each test pass different values to the same flow |

### Scenario 12: Create an account during a test

**Who:** Maya, testing sign-up. **Done when:** the test creates a different account each time it runs, then uses it.

1. Maya records the sign-up page. In the email field, she chooses **Generate** in the side panel.
2. She picks a pattern, such as `test-` plus random characters at `example.com`. The product fills in a sample so she can continue.
3. She does the same for the password, and sets the site’s rules, such as length and a digit.
4. She creates the account and checks that the page shows “Signed in as” with the generated email.
5. She signs out and adds the “Sign in” flow, passing it the same generated account.
6. After export, each run generates a new account and uses it for the whole test.

| If this happens | The product |
| --- | --- |
| The site rejects the generated password | Lets her adjust the rules and try another sample |
| The site requires a confirmation email or code | Marks the step as not supported yet; see the decisions below |
| Test accounts pile up on the site | Uses one recognizable prefix, so she can find and delete them |
| Another test needs the new account | Asks her to add the account creation flow to that test, because tests must not depend on each other |

## Rules that apply in every flow

- **Nothing is lost.** Every change saves as it happens. Leaving a screen never discards work.
- **Wide effects are shown first.** Any action that touches more than one test shows the count and the list before it runs.
- **The user decides.** The product suggests names, components and matches, but never changes a test by itself.
- **Every removal can be undone.** Archive comes before permanent deletion.
- **The next step is offered.** Finishing one scenario leads to the next, such as recording to editing.
- **Python is visible, not required.** Every scenario except 10 can be completed without reading code.
- **Shared parts have one home.** An element or flow is defined once. Tests always use its current version.

## Screens and decisions still needed

The nine wireframes cover the main path of every scenario except first use, interrupted recording and test accounts. Writing out the scenarios showed these missing screens and states:

| Scenario | Missing screen or state |
| --- | --- |
| 1 | Empty project, and recorder not installed |
| 2 | Access request and refusal, and the pause at a new site |
| 3 | Unfinished recording, and closed panel |
| 4 | Import results with unconverted steps |
| 5 | Same test open in two tabs, and “change everywhere or only here” |
| 6 | “Check against live page” results, naming new elements after a recording, and component history |
| 7 | Linking CSV columns to a test |
| 9 | Archive view and restore |
| 10 | List of tests left out, with reasons |
| 11 | “Which value is this?” prompt in the recorder, and “Start after a flow” |
| 12 | Pattern and rules for generated values |

### Decisions needed

- [ ] **Do the sites confirm new accounts by email or code?** If so, scenario 12 stops at that step. The simplest answer is a test environment that skips confirmation; reading a test inbox would be a new feature.
- [ ] **Who sets “Needs update”?** The product never sees test results, so someone must set it by hand or the pipeline must report back.
- [ ] **Is a download enough?** Scenario 10 is simpler and safer if export can open a pull request instead.

The scenarios are based on the product scope agreed so far, not on interviews. Walk scenarios 2, 5 and 11 through on your own site first, because they carry the most assumptions.
