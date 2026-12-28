"""Check repository documentation offline. Run from any working directory."""

from collections import Counter
from functools import lru_cache
import json
from pathlib import Path
import re
import sys
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[1]
MILESTONE = Path("docs/milestones/pom-014")
REGISTERS = {
    "requirements-traceability": "requirement",
    "implementation-backlog": "objective",
    "capability-inventory": "name",
    "technical-debt-register": "area",
    "risk-register": "risk",
}
STATUSES = {
    "Implemented and verified",
    "Implemented but not verified",
    "Partially implemented",
    "Not applicable",
    "Not implemented",
    "Implemented but disconnected",
    "Partial",
    "Deferred",
    "Defective",
    "Superseded",
}
# B-014 describes the original draft fixture. Its successor is checked below.
HISTORICAL = {
    (
        "B-014",
        "tests/test-drafts/legacy-library.json",
    ): "tests/test-drafts/project-library.json"
}
# Files removed at the redesign switch-over. Historical records may still name them.
REMOVED_MANIFEST = Path("docs/redesign/removed-at-switch-over.json")
HISTORICAL_DOCS = Path("docs/milestones")
EXCLUDE = {
    ".git",
    ".venv",
    "node_modules",
    "graphify-out",
    "release-artifacts",
    "dist",
    "coverage",
}
LINK = re.compile(
    r'\]\(\s*(?:<([^>]+)>|([^\s()]*(?:\([^\s()]*\)[^\s()]*)*))(?:\s+"[^"]*")?\s*\)|^\s{0,3}\[[^\]]+\]:\s*<?([^\s>]+)'
)


def documents(root):
    for name in ("README.md", "AGENTS.md", "CHANGELOG.md"):
        if (root / name).is_file():
            yield Path(name)
    for directory, dirs, files in (root / "docs").walk():
        dirs[:] = sorted(set(dirs) - EXCLUDE)
        for name in sorted(files):
            if name.endswith(".md") and name != "GRAPH_REPORT.md":
                yield (directory / name).relative_to(root)


def prose(text):
    fence = ""
    for number, line in enumerate(text.splitlines(), 1):
        stripped = line.lstrip()
        if fence:
            if stripped.startswith(fence) and not stripped[len(fence) :].strip(
                fence[0] + " "
            ):
                fence = ""
            continue
        start = re.match(r"^(```+|~~~+)", stripped)
        if start:
            fence = start[1]
            continue
        yield number, line


def anchors(text):
    names = set()
    for _, line in prose(text):
        names.update(re.findall(r'<(?:a|h[1-6])\s+(?:id|name)=["\']([^"\']+)', line))
        heading = re.match(r"^#{1,6}\s+(.+)", line)
        if heading:
            title = re.sub(r"\[([^\]]+)\]\([^)]+\)", r"\1", heading[1])
            slug = re.sub(r"[^\w -]", "", title.strip().lower()).replace(" ", "-")
            value = slug
            count = 0
            while value in names:
                count += 1
                value = f"{slug}-{count}"
            names.add(value)
    return names


@lru_cache(maxsize=4096)
def exact(root, path_string):
    path = Path(path_string)
    current = root
    for part in path.parts:
        if not current.is_dir() or part not in {
            item.name for item in current.iterdir()
        }:
            return False
        current /= part
        if current.is_symlink():
            return False
    return current.exists()


def relative(base, value):
    parts = list(base.parts)
    for item in Path(value).parts:
        if item == "..":
            if not parts:
                return None
            parts.pop()
        else:
            parts.append(item)
    return Path(*parts)


@lru_cache(maxsize=None)
def removed(root):
    """Paths removed at switch-over. A listed path that exists again is an error, not history."""
    manifest = root / REMOVED_MANIFEST
    if not manifest.exists():
        return frozenset()
    return frozenset(json.loads(manifest.read_bytes())["paths"])


def historical(root, path):
    return path.as_posix() in removed(root) and not (root / path).exists()


def check_links(root, texts):
    headings = {p.as_posix(): anchors(text) for p, text in texts.items()}
    for path in sorted(removed(root)):
        if (root / path).exists():
            yield f"{REMOVED_MANIFEST} lists {path}, which exists"
    checked = {}
    for path, text in texts.items():
        for number, line in prose(text):
            where = f"{path}:{number}"
            if re.search(
                r"\ufffd|\u00c3[\u0080-\u00bf]|\u00e2\u20ac|\]\([^)]*\) \? \[|(?:C\d{2}|X\.\d+)\?(?:C\d{2}|X\.\d+)",
                line,
            ):
                yield f"{where} malformed encoding or separator"
            line = re.sub(r"`[^`]*`", "code", line)
            for match in LINK.finditer(line):
                ref = next(g for g in match.groups() if g is not None)
                url = urlsplit(ref)
                if url.scheme or url.netloc:
                    continue
                name = unquote(url.path)
                target = (
                    relative(
                        Path() if name.startswith("/") else path.parent,
                        name.lstrip("/"),
                    )
                    if name
                    else path
                )
                key = target.as_posix() if target is not None else ""
                if key not in checked:
                    checked[key] = bool(key) and exact(root, key)
                if not checked[key]:
                    if (
                        HISTORICAL_DOCS in path.parents
                        and target is not None
                        and historical(root, target)
                    ):
                        continue
                    yield f"{where} missing or wrong case {ref}"
                elif (
                    url.fragment
                    and target.suffix == ".md"
                    and unquote(url.fragment) not in headings.get(key, set())
                ):
                    yield f"{where} missing anchor {ref}"


def register_errors(root, name, rows, view):
    ids = set(re.findall(r"[\w-]+(?:\.[\w-]+)*", view))
    if not rows:
        yield f"{name} empty register"
    seen = set()
    for row in rows:
        key = row["id"]
        if not key or key in seen:
            yield f"{name} duplicate or empty ID {key}"
        seen.add(key)
        if not row[REGISTERS[name]].strip():
            yield f"{key} missing description"
        if key not in ids:
            yield f"{key} absent from {name} view"
        if name == "implementation-backlog":
            if f"| {key} | {row['objective']} |" not in view:
                yield f"{key} objective differs from JSON"
        if name == "requirements-traceability":
            if row["status"] not in STATUSES:
                yield f"{key} invalid status"
            for entry in row["source"]:
                file = entry.split(":")[0]
                path = Path(HISTORICAL.get((key, file), file))
                if (
                    path.is_absolute()
                    or ".." in path.parts
                    or not (exact(root, path.as_posix()) or historical(root, path))
                ):
                    yield f"{key} missing source {path}"


def main():
    texts = {p: p.read_text(encoding="utf-8-sig") for p in documents(ROOT)}
    errors = list(check_links(ROOT, texts))
    total = 0
    for name in REGISTERS:
        rows = json.loads((ROOT / MILESTONE / (name + ".json")).read_bytes())
        total += len(rows)
        view = texts.get(MILESTONE / (name + ".md"), "")
        errors.extend(register_errors(ROOT, name, rows, view))
    sizes = Counter(texts.values())
    # The archive map also supplies a human-readable inbound reference for
    # otherwise standalone records. Exclude it when reporting navigation gaps.
    inbound = set()
    for path, text in texts.items():
        if path.name == "disposition.md":
            continue
        for _, line in prose(text):
            for match in LINK.finditer(line):
                url = urlsplit(next(g for g in match.groups() if g is not None))
                if not url.scheme and not url.netloc and url.path:
                    inbound.add(relative(path.parent, unquote(url.path)))
    standalone = sorted(p for p in texts if p.parts[0] == "docs" and p not in inbound)
    if standalone:
        print(f"{len(standalone)} standalone documents for review")
        if "--list-unlinked" in sys.argv:
            print(*standalone, sep="\n")
    print(
        f"{len(texts)} Markdown files, {total} register entries, {sum(n - 1 for n in sizes.values())} exact duplicates, {len(errors)} errors"
    )
    for error in errors:
        print(error, file=sys.stderr)
    return int(bool(errors))


if __name__ == "__main__":
    sys.exit(main())
