# TE-01 measurement baseline

Measured on Windows at `4f05e16` with the current POM-014I working tree. Raw logs, exit files, reporter files, the synthetic fixture, measurement script and `metrics.json` are retained in the ignored local directory `release/token-efficiency/te-01/`. These measurements characterize output volume. The focused runs do not change suite or package acceptance coverage.

| Probe | Exit | Raw bytes | Lines | Individual pass lines | Passing file lines | Repeated failure messages | Summary bytes | Report bytes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Vitest, 606 passed in 114 files | 0 | 16,188 | 224 | 0 | 114 | 0 | 53 | 200,467 |
| Vitest, unmatched filter, 606 skipped | 0 | 490 | 16 | 0 | 0 | 0 | 55 | — |
| Chromium against extracted ZIP, one passed and 62 filtered | 0 | 775 | 17 | 1 | 1 | 0 | 71 | 18,371 |
| pytest companion contracts, 15 passed | 0 | 786 | 8 | 0 | 0 | 0 | 30 | 2,059 |
| pytest synthetic fixture, two failures | 1 | 2,099 | 24 | 0 | 0 | 3 | 30 | 986 |
| TypeScript no emit | 0 | 0 | 0 | 0 | 0 | 0 | 0 | — |
| Ruff lint check, companion | 0 | 19 | 1 | 0 | 0 | 0 | 19 | — |

Raw bytes include console formatting and line endings. Split decoded logs into lines after stripping ANSI control sequences. Count Vitest checkmarked filenames separately from individual passing-test rows. Pytest emitted 15 passing progress dots. Count occurrences of the synthetic diagnostic on exception and short-summary lines, excluding echoed source, and subtract the first occurrence. The synthetic diagnostic appeared four times across two failing cases. Summary bytes are normalized UTF-8 lengths of the aggregate outcome lines with LF endings, excluding warnings, durations printed separately and diagnostic excerpts. Report bytes are on-disk lengths. Parse JSON or JUnit for outcomes and check against process status. No suitable local tokenizer was identified, so byte and line counts are reported without token estimates.

## Reproduce

In PowerShell, set the two browser environment variables below. Run each command through `cmd.exe /d /c` with `> <name>.log 2>&1` and save its exit code to `<name>.exit`. Keep all files in the evidence directory. The `<dir>` placeholder is the directory path relative to the repository root.

| Evidence name | Command |
| --- | --- |
| vitest | `npm.cmd test -- --reporter=default --reporter=json --outputFile.json=<dir>/vitest.json` |
| vitest-filter | `npm.cmd test -- -t __te01_no_matching_test__` |
| chromium | `npm.cmd run test:browser -- --reporter=default --reporter=json --outputFile.json=<dir>/chromium.json -t PDF-to-XLSX` |
| pytest-pass | `.venv/Scripts/python.exe -m pytest companion/tests/test_contracts.py -q --junitxml=<dir>/pytest-pass.xml` |
| pytest-fail | `.venv/Scripts/python.exe -m pytest <dir>/test_probe.py -q --tb=short --junitxml=<dir>/pytest-fail.xml` |
| tsc | `npm.cmd exec -- tsc --noEmit` |
| ruff | `.venv/Scripts/python.exe -m ruff check companion` |

Set `POM_PYTHON` to the absolute path of `.venv/Scripts/python.exe` and `POM_EXTENSION_DIR` to the extracted archive at `release/pom-014i-schema-v2-allowlist/extracted`. The retained ZIP's SHA-256 is `ee42a48c35a4b6c788c44ab8aaf6f3ced0f9493b75c729ae4def43bb3bc5490e`. Use the preceding table's definitions to remeasure, or run `python <dir>/measure.py` to regenerate the stored aggregate metrics.

The synthetic fixture is local evidence only.

```python
import pytest


@pytest.mark.parametrize("case", ["first", "second"])
def test_synthetic_failure(case):
    pytest.fail("TE-01 synthetic repeated failure")
```

Historical full-package, worker and build evidence stays in the [POM-014I report](../../milestones/pom-014/pom-014i-completion-report.md). TE-01 did not rerun the full Chromium or Python suites, rebuild a candidate or make a new audit request.
