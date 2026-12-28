# Browser extension UI: design and development best practices

> Background only. `contract/` and `SPEC.md` win where they differ. Code samples here are older than `contract/expected-export`.

Dec 27, 2026

A good extension does one job, stays out of the way, and asks for access only when the user can see why. These seven rules matter most:

1. **Do one thing.** People should be able to grasp the purpose in three short sentences.
2. **Pick the surface by how long the task lasts.** Use a popup for a quick action and a side panel for work alongside a page.
3. **Work straight after install.** Setup and onboarding should be optional.
4. **Ask for access in context.** Request the minimum up front and the rest when a feature needs it.
5. **Isolate anything placed inside a page.** The page’s styles and scripts are not under your control.
6. **Assume the background script can stop at any moment.** Save state as it changes.
7. **Make every feature work by keyboard and screen reader.**

This guide targets Chrome and Edge on desktop. Mozilla sources are used only for general design advice. Linked statements come from the source shown. Unlinked statements are our own engineering or design judgment.

## Choosing a surface

Choose the smallest surface that lets the user finish the task. Mozilla’s guidance is to [offer features where people need them](https://extensionworkshop.com/documentation/develop/user-experience-best-practices/), and each surface suits a different kind of work.

| Surface | Best for | Watch out for |
| --- | --- | --- |
| Toolbar button, no popup | One action that works on most pages | The tooltip must say what the click does |
| Popup | A few quick actions or a status check | Closes when the user returns to the page, so unsaved input is lost |
| Side panel or sidebar | Work that continues while the user browses | Can open only after a user action |
| UI inside the page | Pointing at or labelling page content | Page styles, page scripts, extra access |
| Context menu | An action on a selection, link or image | Hard to discover, so never the only route |
| Options page | Preferences that rarely change | Do not put daily controls here |
| Full extension tab | Long forms, large tables, onboarding | Takes the user away from the page |
| DevTools panel | Tools for developers | Invisible to everyone else |
| Notification | A long background task has finished | Skip it if the user will see the result anyway |

Two rules settle most debates:

- **If the user must touch the page while using your UI, do not use a popup.** Sidebars [stay loaded while people interact with pages](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/user_interface/Sidebars); popups do not.
- **If the UI stays open, it must earn the space.** Google’s store policy expects persistent UI to [help with the current task and distract as little as possible](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines.md.txt).

## Design practices

### Layout and content

- Put one primary action on each view, and show the current state above it.
- Design side panels as a single fluid column. Users can resize them, so test narrow and wide.
- Keep popups free of nested scrolling, tabs within tabs and multi-step forms.
- Follow the browser’s light or dark setting with `prefers-color-scheme`.
- Design the empty, loading, error, offline and no-access states before the ideal one.
- When the extension cannot work on a page, such as a browser settings page, say so and why.
- Test on small laptop screens, where [desktop layouts often fail](https://extensionworkshop.com/documentation/develop/user-experience-best-practices/).

### Icon, badge and tooltip

- Show state with a different icon shape, [not color alone](https://extensionworkshop.com/documentation/develop/build-an-accessible-extension/), and supply icons for light and dark toolbars.
- Write a tooltip that describes the action. A bare product name [does not help](https://extensionworkshop.com/documentation/develop/user-experience-best-practices/).
- Use badges [sparingly, and never for routine status](https://extensionworkshop.com/documentation/develop/user-experience-best-practices/). Suitable uses are “recording” or “needs attention”.
- Update the button title when the state changes, so screen readers announce it.

### Onboarding, updates and removal

- Open one short page after install with a feature overview, where to find the extension and [one thing to try now](https://extensionworkshop.com/documentation/develop/onboard-upboard-offboard-users).
- Make it skippable. The main feature should [work without any setup](https://extensionworkshop.com/documentation/develop/user-experience-best-practices/).
- Show how to pin the toolbar button if the extension depends on it.
- After an update, open a page only for changes people will notice. Mozilla suggests [listing new features, fixes and how to use them](https://extensionworkshop.com/documentation/develop/onboard-upboard-offboard-users).
- On removal, ask at most [one question with an optional comment](https://extensionworkshop.com/documentation/develop/onboard-upboard-offboard-users).

### Asking for access

- Request [only what the main feature needs](https://developer.chrome.com/docs/extensions/mv3/permission_warnings) at install, and optional access at run time.
- Prefer `activeTab`. It gives temporary access to the current site and [shows no warning](https://developer.chrome.com/docs/extensions/mv3/permission_warnings).
- Explain the reason in your own UI just before the browser’s prompt appears.
- If the user declines, keep everything else working and leave a way to try again.
- Plan ahead: adding a permission that triggers a warning [disables the extension until the user accepts](https://developer.chrome.com/docs/extensions/mv3/permission_warnings).

### Accessibility

Extensions should meet [the same guidelines as websites](https://extensionworkshop.com/documentation/develop/build-an-accessible-extension/). We suggest WCAG 2.2 AA as the target.

- Use native buttons, links and form fields. They are [the easiest route to accessibility](https://developer.chrome.com/docs/extensions/develop/ui/a11y).
- Make targets at least [24 by 24 CSS pixels](https://www.w3.org/WAI/WCAG22/understanding/target-size-minimum.html), or space them apart. Use 44 for main actions where there is room.
- Keep text contrast at 4.5:1 or higher, and always show keyboard focus.
- Add [shortcuts for opening the UI and for common features](https://extensionworkshop.com/documentation/develop/build-an-accessible-extension/). Let users change them.
- Announce changes that happen away from the focus with a live region, such as “Step 3 added”.
- Return focus to where it was when in-page UI closes.

## Development practices

### UI placed inside a page

A content script [shares the page’s document](https://extension.js.org/docs/implementation-guide/shadow-dom), so styles leak both ways unless you stop them. Mount the UI in a shadow root and reset its host element.

```javascript
function mountUi() {
  const host = document.createElement("div");
  host.id = "acme-recorder";
  // Inline !important beats the page's own rules, and "all" must come first.
  const layout = { all: "initial", display: "block", position: "fixed", inset: "16px 16px auto auto" };
  for (const [name, value] of Object.entries(layout)) {
    host.style.setProperty(name, value, "important");
  }
  host.popover = "manual";             // top layer: no z-index contest
  const root = host.attachShadow({ mode: "closed" });

  const style = document.createElement("style");
  style.textContent = `
    button { font: 500 14px system-ui; min-height: 32px; }
  `;
  const button = document.createElement("button");
  button.textContent = "Add a check";
  root.append(style, button);

  // Keep typing in our UI from firing the page's shortcuts.
  for (const type of ["keydown", "keyup", "keypress"]) {
    host.addEventListener(type, (event) => event.stopPropagation());
  }

  document.documentElement.append(host);
  host.showPopover();
  return () => host.remove();          // call on stop or update
}
```

We ran this function in Chromium on a page with hostile styles and a full-page overlay. It kept its own look, stayed on top and removed cleanly. It has not been run inside a packaged extension or in other browsers.

- A page can still catch key presses with a capture listener on the document. If that breaks something, put text entry in the side panel.
- A closed shadow root deters casual tampering but is not a security boundary. Open mode is easier to debug, and published advice differs on which to prefer.
- Load in-page UI only when the user starts the feature, and remove every element and listener when it ends.
- Do not shift the page’s layout. Draw highlights in an overlay instead of adding borders to page elements.
- Expect single-page apps to replace the page’s content without a reload. Watch for it and reattach.

### State and the background script

Chrome normally stops an extension’s service worker [after 30 seconds of inactivity](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle).

- Never keep the only copy of anything in a global variable. Save it to [extension storage](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle) as it changes.
- Treat each surface as a view of stored state. The popup, panel and page UI should all redraw from the same record.
- Save drafts on every change, because popups close without warning.
- Do not fight the lifecycle with keep-alive tricks. Make work resumable.
- Handle updates during use: old content scripts lose contact with the new version, so show a “Reload this page” message.

### Messaging and security

- Treat a content script as [exposed to a hostile page](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure). Do privileged work in the background script.
- Check the sender and validate every message, [including those from your own content scripts](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure).
- Never send [secrets or data from other sites](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure) to a content script.
- Build elements with `createElement` and text properties, [not `innerHTML`](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure).
- Keep the list of web-accessible files short. It [lets sites detect the extension](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure).
- Bundle all code and fonts with the extension. Do not load scripts from a server.

### Performance

- Avoid `unload` handlers and open sockets in content scripts. Both can [block the browser’s back/forward cache](https://developer.chrome.com/docs/webstore/best-practices.md.txt) and slow every page.
- Inject a tiny starter script, then load the rest on demand.
- Batch page observation. Avoid layout reads on every mouse move.
- Render the popup from stored data first, then refresh from the network.

## Chrome and Edge

One codebase can serve both browsers. Microsoft says Chrome extensions port to Edge [with minimal changes](https://learn.microsoft.com/en-ie/microsoft-edge/extensions-chromium/developer-guide/port-chrome-extension), and both use the same side panel API.

### Side panel behavior

- Opening the panel from code needs [Chrome 116 or later](https://developer.chrome.com/docs/extensions/reference/api/sidePanel.md.txt), so we suggest that as the minimum version. Closing it from code needs Chrome 141.
- The panel opens only after [a user action](https://developer.chrome.com/docs/extensions/reference/api/sidePanel.md.txt), such as a click or a shortcut. It cannot appear by itself.
- Let the toolbar button toggle the panel with `setPanelBehavior`. This is [off by default](https://developer.chrome.com/docs/extensions/reference/api/sidePanel.md.txt).
- Prefer one panel for the whole window. Edge has a [known issue](https://learn.microsoft.com/microsoft-edge/extensions/developer-guide/sidebar) where the panel does not reappear when the user returns to a tab where it was open.
- Users can place the panel [on the left or right](https://developer.chrome.com/docs/extensions/reference/api/sidePanel.md.txt), so avoid wording such as “the panel on the right”.
- Use the `chrome` namespace in shared code. Chrome offers `browser` only [from version 148](https://developer.chrome.com/docs/extensions/reference/api/sidePanel.md.txt).

### What differs

| Topic | Chrome | Edge |
| --- | --- | --- |
| Name shown to users | Side panel | [Sidebar](https://learn.microsoft.com/microsoft-edge/extensions/developer-guide/sidebar) |
| Ways to open it | Toolbar button, if enabled | Also [“Open in sidebar”](https://learn.microsoft.com/microsoft-edge/extensions/developer-guide/sidebar) in the extensions menu |
| Store | Chrome Web Store | Microsoft Edge Add-ons, with its own review |
| Extension name | Follow Chrome’s branding rules | [No “Chrome” in the name or description](https://learn.microsoft.com/en-ie/microsoft-edge/extensions-chromium/developer-guide/port-chrome-extension) |
| Manifest | `update_url` allowed | [Remove `update_url`](https://learn.microsoft.com/en-ie/microsoft-edge/extensions-chromium/developer-guide/port-chrome-extension) |
| Permissions | Minimum needed | Minimum needed; [“future proofing” is not allowed](https://learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies) |
| Reviewer access | Not checked | [Testing steps required](https://learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies), plus test credentials if there is a login |
| Privacy policy | Must match actual practice | Should [refer mainly to Edge](https://learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies), not other browsers |

Build two packages from the same source. Keep the name, store text and manifest differences in the build configuration, not in the interface code.

Edge also rejects [obfuscated code](https://learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies), so keep the source ready for reviewers.

## Store review and testing

### Passing review

- Keep to [one narrow, easily understood purpose](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines.md.txt). Unrelated features belong in separate extensions.
- Submit to Chrome with [Manifest V3](https://developer.chrome.com/docs/webstore/best_practices?authuser=8). Older versions are not accepted.
- Match the privacy disclosure to the privacy policy and to what [the extension really collects](https://developer.chrome.com/docs/webstore/best-practices.md.txt).
- Use screenshots of the real interface. The listing is [the first step of onboarding](https://developer.chrome.com/docs/webstore/best-practices?hl=nl).
- Write down why each permission is needed, in words a reviewer can check against the UI.

### Testing

- Run [end-to-end tests](https://developer.chrome.com/docs/webstore/best-practices.md.txt) in a real browser with the extension loaded.
- Keep a set of difficult pages: strict security policy, aggressive styles, iframes, right-to-left text, 200% zoom and single-page apps.
- Stop the service worker by hand in the middle of each main task, then continue.
- Rehearse permission changes with Chrome’s [extension update testing tool](https://developer.chrome.com/docs/extensions/mv3/permission_warnings) before release.
- Complete every main task with the keyboard only, then with a screen reader.

## Applying this to the test recorder

The recorder should be a side panel with a light in-page overlay, which matches the [Recorder wireframe](https://claude.ai/artifact/HtZs5LjrcyEzxN4WBFbWCS). A popup would close on the user’s first click in the page.

- **Side panel:** step list, the switch between actions and checks, undo and finish. Use one panel for the whole window, so it stays visible when a test opens a new tab.
- **Page overlay:** only the element highlight and the small “what should be true?” card.
- **Toolbar button:** opens the panel, and shows a “REC” badge while recording.
- **Access:** request the site under test as an optional permission when the user starts recording. `activeTab` alone is not enough, because it [ends when the user moves to a different site](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab). If a test reaches a new site, pause and ask to add it.
- **State:** save each step as it happens, so a stopped service worker or a reload loses nothing.
- **Own clicks:** ignore events that come from the recorder’s overlay, so it never records itself.
- **Privacy:** never store what is typed in password fields without asking. Ask which test value it stands for, set in the config or generated, and record that name.
- **Closed panel:** if the panel is closed during recording, keep recording, leave the badge on, and reopen to the full step list.

## Release checklist

- [ ] The purpose fits in three short sentences.
- [ ] The main feature works right after install, with onboarding skipped.
- [ ] Every permission has a visible feature that needs it, and declining it is handled.
- [ ] Popup, panel and page UI all recover after the service worker stops.
- [ ] In-page UI survives the difficult-page set and leaves nothing behind.
- [ ] No `unload` handlers, `innerHTML` with outside data, or remotely loaded code.
- [ ] Messages are validated, including those from content scripts.
- [ ] All tasks work by keyboard and screen reader, with 4.5:1 text contrast and 24-pixel targets.
- [ ] Light, dark, narrow, wide and 200% zoom have been checked.
- [ ] Chrome and Edge have been tested separately, on the minimum version and the current one.
- [ ] The Edge package has no “Chrome” in its name or description, no `update_url`, and testing steps for the reviewer.
- [ ] Store listing, privacy disclosure and actual behavior agree.

## Sources and limits

Browser rules change often, so recheck this document by Jun 27, 2027.

**Chrome:** [store best practices](https://developer.chrome.com/docs/webstore/best-practices.md.txt), [quality guidelines](https://developer.chrome.com/docs/webstore/program-policies/quality-guidelines.md.txt), [UI components](https://developer.chrome.com/docs/extensions/develop/ui.md.txt), [permission warnings](https://developer.chrome.com/docs/extensions/mv3/permission_warnings), [security](https://developer.chrome.com/docs/extensions/develop/security-privacy/stay-secure), [service worker lifecycle](https://developer.chrome.com/docs/extensions/develop/concepts/service-workers/lifecycle), [accessibility](https://developer.chrome.com/docs/extensions/develop/ui/a11y)

**Chrome, added for this scope:** [side panel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel.md.txt), [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab)

**Microsoft:** [sidebar extensions](https://learn.microsoft.com/microsoft-edge/extensions/developer-guide/sidebar), [porting from Chrome](https://learn.microsoft.com/en-ie/microsoft-edge/extensions-chromium/developer-guide/port-chrome-extension), [Add-ons store policies](https://learn.microsoft.com/legal/microsoft-edge/extensions/developer-policies)

**Mozilla, for general design advice:** [user experience](https://extensionworkshop.com/documentation/develop/user-experience-best-practices/), [onboarding and offboarding](https://extensionworkshop.com/documentation/develop/onboard-upboard-offboard-users), [accessible extensions](https://extensionworkshop.com/documentation/develop/build-an-accessible-extension/), [sidebars](https://developer.mozilla.org/en-US/docs/Mozilla/Add-ons/WebExtensions/user_interface/Sidebars)

**Read as search excerpts only:** the W3C and Extension.js pages, plus two linked variants of the Chrome store guide.

**Not verified:** Microsoft’s page gives no minimum Edge version or panel width, so test both. Confirm whether the Edge panel issue is still open. No users or competing extensions were studied.
