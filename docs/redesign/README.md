# Redesign package

This folder describes the target design for the existing codebase. It was written without seeing that codebase, so the audit in `PROMPTS.md` comes first.

## Read in this order

1. `SPEC.md`: scope, rules and numbered requirements.
2. `contract/`: the project data format and the Python export, as runnable code.
3. `RECORDER.md`: the Chrome and Edge extension.
4. `UI.md`, with the images in `wireframes/`.
5. `background/`: the reasoning, the full user scenarios and the extension guide. Read when a requirement is unclear.

## If two files disagree

`contract/` wins, then `SPEC.md`, then `RECORDER.md` and `UI.md`, then `wireframes/`, then `background/`. Sample names, counts and code inside the wireframes are illustrations.

## What is proven and what is not

- Proven: `contract/test_contract.py` passes, and `contract/expected-export` passed 6 of 6 test cases in Chromium against `contract/mock-shop`. Renaming a link on the site and changing one shared element fixed the export by changing one file.
- Not proven: the recorder rules in `RECORDER.md`, and anything about how this maps to the existing code.

## Try the contract

    cd docs/redesign/contract
    python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install pytest pytest-playwright jsonschema
    pytest test_contract.py
    playwright install chromium
    python mock-shop/demo_site.py                     # leave running in a second terminal
    cd expected-export && pytest --base-url http://127.0.0.1:8123

If the repository already uses pytest or a linter, exclude `docs/redesign` from its test discovery and formatting. Reformatting `expected-export` would break the byte-for-byte comparison.
