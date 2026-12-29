# Prompts for Claude Code

Run these in order from the repository root. Start a new session for each stage. Review the result and commit before moving on.

## Stage 1: audit and plan (changes no product code)

Start in plan mode, or rely on the instruction not to change product code.

```text
This repository holds a browser test tool that was built with Codex. I want to move it to the design in docs/redesign.

Work only on understanding and planning in this session. Do not change product code.

1. Read AGENTS.md and any other instructions in the repository. Then read docs/redesign/README.md and the files it lists, including the wireframe images.
2. Explore the codebase. Run its existing build and tests, and record what passes and fails before any change.
3. Run the contract tests as described in docs/redesign/README.md.
4. Write docs/redesign/PLAN.md with:
   - What exists today: stack, structure, data storage, how recording and export work, test coverage.
   - A table with one row per requirement ID in SPEC.md and RECORDER.md: done, partly done, missing or conflicting, with file paths as evidence.
   - Code that is now out of scope, such as test execution, sign-in or approvals. Say what depends on it. Recommend keep, hide or remove for each, but do not remove anything.
   - How existing user data moves to the new model without loss, including a backup and a way back.
   - Stages of work that each leave the product working. Adjust the stages in PROMPTS.md to fit this codebase.
   - Risks, and questions only I can answer.
5. Create or update CLAUDE.md using docs/redesign/CLAUDE.additions.md. If AGENTS.md exists, import it from CLAUDE.md and do not copy it. Add the build, test and run commands you confirmed.

Keep the existing stack and structure unless something in the spec cannot work with them. If so, explain why and offer options. Where the spec is wrong or impractical for this codebase, say so.

Finish with a short summary: the biggest gaps, what you recommend first, and your questions. Then stop and wait for me.
```

## Stage 2: data model and migration

```text
Read docs/redesign/PLAN.md and docs/redesign/contract. Do the data model stage on a new branch.

- Implement pages, flows, tests, environments, variables, data tables and versions to match contract/project.schema.json, using this codebase's storage and conventions.
- Write the migration for existing data. Back up first, make it safe to run twice, and turn selectors embedded in steps into shared page elements. When the same selector appears on the same page in several tests, create one element.
- Implement usage lookup, reference validation and flow loop detection (C1 to C8).

Write tests first for the usage and validation cases in contract/test_contract.py, and for the migration using realistic old data. The product must still work when you finish. Commit in small steps, do not push, and update PLAN.md. Report what you verified and what you could not.
```

## Stage 3: Python export

```text
Read docs/redesign/PLAN.md and docs/redesign/contract. Do the export stage on its own branch.

- Build the exporter in this codebase's language, following contract/reference_exporter.py. If the backend is already Python, reuse that file and adapt it to the project's conventions.
- Add a test that exports contract/example-project.json and compares every file with contract/expected-export, byte for byte.
- Cover left-out tests with reasons, warnings and errors (X1 to X5), and the JSON backup and restore (X6).
- Run the exported project against contract/mock-shop in a real browser.
- Change the sign-in link's name in both the mock shop and the project, export again, and confirm that only pages/home_page.py changes and the tests pass. Then undo that change to the mock shop.

Do not edit expected-export to make a test pass. Commit in small steps, do not push, update PLAN.md, and show me the real test output.
```

## Stage 4: components, editor and library

```text
Read docs/redesign/PLAN.md, UI.md and wireframes 01 to 06, 08 and 09. Do the interface stage on its own branch.

Build in this order, and commit each one working: components (pages, then flows), test editor, test data, library, version history, import and export. Use the existing component library, and design the missing states listed in UI.md.

The Python shown in the editor must come from the real exporter. Leave out any control whose feature is not in the contract yet.

For each screen, run the app, look at it at 1280 and 390 pixels wide, use it with the keyboard only, and compare it with the wireframe. Add an end-to-end test for the main task: change a shared element, see which tests it affects, save, and find the change in the export. Update PLAN.md and tell me where you departed from the wireframes and why.
```

## Stage 5: recorder

```text
Read docs/redesign/PLAN.md, RECORDER.md, wireframe 07 and background/browser-extension-ui-guide.md. Do the recorder stage on its own branch.

Start with one thin path that works end to end: record a sign-in on contract/mock-shop, recognize the known pages, reuse their elements, turn the password into a variable reference, save the test, export it and run it with pytest.

Then cover R1 to R7: access requests, a move to a new site, a stopped service worker, a closed panel and undo. Automate these tests with the extension loaded in a real browser where you can. List any that need checking by hand, with steps.

Selector choice and page matching are untested designs. Put them behind clear functions with their own tests, and tell me where they fail. Chrome is the main target; list what to check in Edge. Update PLAN.md.
```

## Stage 6: final check

```text
Review the whole redesign against docs/redesign/SPEC.md and RECORDER.md with fresh eyes. For each requirement ID, give the evidence that it works: a test, or something you ran. Do not rely on PLAN.md being right.

Look for selectors stored inside steps, Python generated anywhere other than the exporter, typed passwords in storage or logs, broken migrations and leftover dead code. Fix small problems. List large ones and any requirement without evidence, most serious first.
```
