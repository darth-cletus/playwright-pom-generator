# Recorder extension

Targets Chrome and Edge on desktop, version 116 or later, Manifest V3, from one codebase. The matching rules below are a starting design. They have not been tested, so measure them on real sites and adjust.

## Surfaces

- **Side panel:** step list, switch between recording actions and adding checks, undo, finish. Use one panel for the whole window. Edge has a documented issue with panels that belong to a single tab.
- **Page overlay:** element highlight and the "what should be true?" card only. Mount it in a shadow root and reset the host element. A tested sample is in `background/browser-extension-ui-guide.md`.
- **Toolbar button:** opens the panel, and shows a "REC" badge while recording.

## Rules

- **R1** Request access to the site when recording starts, as an optional host permission. `activeTab` alone ends when the user moves to another site.
- **R2** Pause and ask when recording reaches a new site.
- **R3** Save each step to extension storage as it happens. The service worker can stop at any time, and no step may be lost.
- **R4** Never record clicks on the recorder's own overlay.
- **R5** Never store what is typed in a password field without asking. Ask which variable or generated value it stands for, and record that reference.
- **R6** Closing the panel does not stop recording.
- **R7** Finishing without a check suggests one, and still allows saving a draft.

## Choosing a selector

Try in this order, and keep the first that matches exactly one element:

1. Role and accessible name
2. Label
3. Placeholder
4. Test ID
5. Visible text
6. Short CSS selector

Store the best remaining unique candidate as a backup. Prefer the test ID as the backup, because it survives a change of wording. Skip IDs and class names that look generated.

## Recognizing pages and elements

1. Compare the address path with known pages. Treat numeric or ID-like parts as variable.
2. On a match, look for a known element whose selectors resolve to the element that was used.
3. If one matches, record a reference to it.
4. If none matches, create a proposed element. Suggest a name from its accessible name and role, such as "Sign in link" and `sign_in_link`.
5. If several match, record the most specific and flag the step for the user to check.
6. When recording ends, list new pages and elements for the user to rename or accept. Nothing joins the shared components before that.

Elements that appear on many pages, such as header links, belong to the page where they were first defined. Offer that match before proposing a duplicate.

## Known limit

Playwright's `or_()` with `.first` takes the earliest match on the page, not the preferred selector. Warn when an element's selectors match different things.
