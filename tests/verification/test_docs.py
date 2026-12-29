import json
from pathlib import Path

from scripts.check_docs import check_links, register_errors


def test_local_links_and_anchors(tmp_path):
    page = Path("archive/Old notes.md")
    body = '# Stable IDs\n## Stable IDs\n<a id="explicit"></a>'
    (tmp_path / "archive").mkdir()
    (tmp_path / page).write_text(body)
    texts = {
        page: body,
        Path("index.md"): """
[archive](archive/Old%20notes.md#stable-ids)
[second](archive/Old%20notes.md#stable-ids-1)
[custom](<archive/Old notes.md#explicit>)
[external](https://example.test/absent)
`[inline](not-a-link)`
~~~
[example](missing)
~~~
""",
    }
    assert list(check_links(tmp_path, texts)) == []


def test_invalid_links_are_reported_even_on_case_insensitive_hosts(tmp_path):
    (tmp_path / "Page.md").write_text("# Intro")
    issues = list(
        check_links(
            tmp_path,
            {
                Path(
                    "Page.md"
                ): "# Intro\n![image](missing.png)\n[case](page.md)\n[fragment](#missing)\n[ref]: ../outside.md",
            },
        )
    )
    assert len(issues) == 4
    assert "wrong case page.md" in issues[1]
    assert "missing anchor #missing" in issues[2]


def test_register_integrity(tmp_path):
    row = {"id": "A-1", "requirement": "Check", "status": "Partial", "source": []}
    errors = list(
        register_errors(
            tmp_path,
            "requirements-traceability",
            [
                row,
                row,
                {**row, "id": "B-1", "status": "Unknown", "source": ["missing.ts:1"]},
            ],
            "A-1",
        )
    )
    assert len(errors) == 4
    assert any("duplicate" in message for message in errors)
    assert any("absent" in message for message in errors)
    assert any("invalid status" in message for message in errors)
    assert any("missing source" in message for message in errors)


def test_backlog_view_and_bad_separators(tmp_path):
    assert list(
        register_errors(
            tmp_path,
            "implementation-backlog",
            [{"id": "POM-014I", "objective": "Editor"}],
            "| POM-014I | Old |",
        )
    )
    assert list(check_links(tmp_path, {Path("index.md"): "X.8?X.10"}))


def test_removed_files_are_history_only_in_historical_records(tmp_path):
    manifest = tmp_path / "docs/redesign/removed-at-switch-over.json"
    manifest.parent.mkdir(parents=True)
    manifest.write_text(json.dumps({"paths": ["src/old.ts", "src/back.ts"]}))
    (tmp_path / "src").mkdir()
    (tmp_path / "src/back.ts").write_text("restored")
    texts = {
        Path("docs/milestones/m1/report.md"): "[old](../../../src/old.ts)",
        Path("docs/current.md"): "[old](../src/old.ts)",
    }
    issues = list(check_links(tmp_path, texts))
    assert any("lists src/back.ts, which exists" in issue for issue in issues)
    assert any("current.md:1 missing" in issue for issue in issues)
    assert not any("report.md" in issue for issue in issues)
    row = {
        "id": "A-1",
        "requirement": "Check",
        "status": "Superseded",
        "source": ["src/old.ts:4"],
    }
    assert (
        list(register_errors(tmp_path, "requirements-traceability", [row], "A-1")) == []
    )
    gone = {**row, "source": ["src/never.ts:1"]}
    assert any(
        "missing source" in error
        for error in register_errors(
            tmp_path, "requirements-traceability", [gone], "A-1"
        )
    )
