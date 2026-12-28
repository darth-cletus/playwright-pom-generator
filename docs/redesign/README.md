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

On 28 December 2026 the contract changed to environment references (option A, `PLAN.md` section 4). Each variable names an operating-system environment variable per environment, and the product stores no values. Where `SPEC.md` (D1, D4) or wireframe 04 describe stored values, the contract wins.

## What is proven and what is not

- Proven: `contract/test_contract.py` passes, and `contract/expected-export` passed 6 of 6 test cases in Chromium against `contract/mock-shop`. Renaming a link on the site and changing one shared element fixed the export by changing one file.
- Proven again after the change to environment references (28 December 2026): 6 of 6 passed with the variables set, with `base_url` given either by `--base-url` or by `SHOP_STAGING_BASE_URL`. With `SHOP_STAGING_PASSWORD` unset, only the two tests that use it failed, and each named the variable to set.
- Not proven: the recorder rules in `RECORDER.md`, and anything about how this maps to the existing code.

## Try the contract

    cd docs/redesign/contract
    python -m venv .venv && . .venv/bin/activate      # Windows: .venv\Scripts\activate
    pip install pytest pytest-playwright jsonschema
    pytest test_contract.py
    playwright install chromium
    python mock-shop/demo_site.py                     # leave running in a second terminal
    export SHOP_GUEST_EMAIL=guest@example.com SHOP_CUSTOMER_EMAIL=customer@example.com SHOP_STAGING_PASSWORD=example-only-1
    cd expected-export && pytest --base-url http://127.0.0.1:8123

To run the product's own export instead of the golden copy, run `node scripts/export_project.mjs docs/redesign/contract/example-project.json OUTPUT_DIR` from the repository root, then run pytest in `OUTPUT_DIR` the same way. In PowerShell, set each variable with `$env:NAME = "value"`. Instead of `--base-url`, you can set `SHOP_STAGING_BASE_URL`. The values are the mock shop's sample data. Run a copy of `expected-export` if you want no caches in the golden folder.

If the repository already uses pytest or a linter, exclude `docs/redesign` from its test discovery and formatting. Reformatting `expected-export` would break the byte-for-byte comparison.
