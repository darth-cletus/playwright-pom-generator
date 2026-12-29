# Interface

The images in `wireframes/` set the layout, content and wording. Keep the codebase's own component library and styling approach. Where it has no equivalent, use the tokens below. The HTML files are static copies: their controls do nothing.

| Wireframe | Purpose | Requirements |
| --- | --- | --- |
| 01 Test library | Find and organize tests | L1, L2, L3 |
| 02 Components: pages | Define elements and update them centrally | C1 to C5 |
| 03 Components: flows | Share steps such as signing in | C2 to C7 |
| 04 Test data | Values per environment, data tables | D1 to D4 |
| 05 Import and export | Bring tests in, preview and download Python | X1 to X7 |
| 06 New test | Start a recording, or build or copy a test | E2 |
| 07 Recorder | Side panel and page overlay | R1 to R7 |
| 08 Test editor | Edit steps | E1 to E3, E6, E7, C3, C6 |
| 09 Version history | Compare and restore | E4, E5 |

Top navigation: Tests, Components, Test data, Import and export.

## States that are not drawn

Design these to match, since every one will occur:

- No tests yet, and no search results
- Recorder not installed, access refused, unfinished recording
- "Which value is this?" when a password is typed
- Naming new pages and elements after a recording
- Import results with unconverted steps
- Component history, and archived items
- The same test open in two tabs

## Rules

- Status always has an icon, a word and a color: ✓ Ready, – Draft, ✕ Needs update.
- One primary button per view.
- Show the effect of a wide change next to the button that makes it.
- WCAG 2.2 AA: full keyboard use, visible focus, text contrast of at least 4.5:1, targets of at least 24 by 24 pixels.
- Works from 390 pixels wide. Wide tables scroll inside their own box.

## Tokens

| Use | Value |
| --- | --- |
| Page background, surface, border | `#F4F6F8`, `#FFFFFF`, `#D5DCE3` |
| Text, secondary text | `#17212B`, `#536170` |
| Primary, primary hover, selected row | `#1B57B0`, `#123F82`, `#DCE8F7` |
| Success, warning, error text | `#0B6650`, `#7A5200`, `#A6300F` |
| Fonts | IBM Plex Sans; IBM Plex Mono for code and IDs |
| Text sizes | 28 title, 18 section, 15 body, 14 secondary, 13 table header and code |
| Corners | 8 cards, 6 controls |
| Control height | 44, or 36 inside tables |
