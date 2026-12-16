import asyncio
import json
import os
import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from contextlib import asynccontextmanager, contextmanager
from pathlib import Path
from importlib import import_module

import pytest

SOURCE = Path(__file__).resolve().parents[2] / "src/core/invocation_runtime.py"
sys.path.insert(0, str(SOURCE.parents[1]))
runtime = vars(import_module("core.invocation_runtime"))
Invocation = runtime["Invocation"]
InvocationError = runtime["InvocationError"]
ArtifactDefinition = runtime["ArtifactDefinition"]


class Download:
    suggested_filename = "../../untrusted/secret"

    def __init__(self, data=b"abcd", *, error=None, failure=None, before=None):
        self.data = data
        self.error = error
        self.report = failure
        self.before = before

    def failure(self):
        return self.report

    def save_as(self, path):
        if self.before:
            self.before(path)
        path.write_bytes(self.data)
        if self.error:
            raise self.error


class Page:
    def __init__(self, download, *, event_error=None):
        self.value = download
        self.event_error = event_error

    @contextmanager
    def expect_download(self):
        yield self
        if self.event_error:
            raise self.event_error


def expires(code, callback, *args):
    with pytest.raises(InvocationError) as result:
        callback(*args)
    assert result.value.code == code
    return result.value


def invocation(tmp_path, *, variant=None):
    return Invocation(
        "test-id",
        [
            ArtifactDefinition("first", "one/0", 4),
            ArtifactDefinition("second", "two/0", 8, "pdf"),
        ],
        parent=tmp_path,
        variant=variant,
    )


def produce(context, item="first", source="one/0", download=None):
    return context.acquire(item, source, Page(download or Download()), lambda: None)


def test_context_lookup_ownership_size_and_cleanup(tmp_path):
    keep = tmp_path / "external.xml"
    keep.write_text("<results/>")
    context = invocation(tmp_path)
    assert context.state == "created"
    with context:
        assert context.state == "active"
        expires("declared", context.lookup, "first")
        expires("unknown-artifact", context.lookup, "foreign")
        expires("wrong-producer", produce, context, "first", "two/0")

        def during(path):
            assert path.name != Download.suggested_filename
            expires("acquiring", context.lookup, "first")

        first = produce(context, download=Download(before=during))
        second = produce(context, "second", "two/0", Download())
        assert first != second
        assert first.parent == second.parent
        assert first.read_bytes() == b"abcd"
        assert second.suffix == ".pdf"
        assert context.lookup("first") == first
        expires("duplicate-production", produce, context)
        first.unlink()
        expires("missing-file", context.lookup, "first")
    context.close()
    assert context.state == "closed"
    expires("inactive-context", context.lookup, "second")
    assert list(tmp_path.iterdir()) == [keep]


@pytest.mark.parametrize(
    ("data", "error", "failure", "code"),
    [
        (b"", None, None, "size-limit"),
        (b"abcde", None, None, "size-limit"),
        (b"abc", OSError(28, "sensitive path"), None, "storage-failure"),
        (
            b"abc",
            PermissionError("permission at sensitive path"),
            None,
            "storage-failure",
        ),
        (b"abc", None, "sensitive browser failure", "download-failure"),
    ],
)
def test_failure_never_publishes_partial_data(tmp_path, data, error, failure, code):
    with invocation(tmp_path) as context:
        result = expires(
            code,
            produce,
            context,
            "first",
            "one/0",
            Download(data, error=error, failure=failure),
        )
        assert (result.test, result.artifact, result.occurrence) == (
            "test-id",
            "first",
            "one/0",
        )
        assert "sensitive" not in str(result)
        expires(code, context.lookup, "first")
        assert not list(context._root.iterdir())
        expires("duplicate-production", produce, context)


@pytest.mark.parametrize(
    ("error", "code"),
    [
        (TimeoutError("missing download"), "download-timeout"),
        (RuntimeError("closed"), "download-failure"),
    ],
)
def test_missing_event_or_browser_action_failure(tmp_path, error, code):
    with invocation(tmp_path) as context:
        expires(
            code,
            context.acquire,
            "first",
            "one/0",
            Page(Download(), event_error=error),
            lambda: None,
        )
    assert not list(tmp_path.iterdir())


def test_private_storage_and_nonregular_destination(tmp_path):
    with invocation(tmp_path) as left, invocation(tmp_path) as right:
        first = produce(left)
        second = produce(right)
        right._artifacts["first"].path = first
        expires("invalid-path", right.lookup, "first")
        right._artifacts["first"].path = second
        first.unlink()
        first.mkdir()
        expires("invalid-path", left.lookup, "first")
        left.close()
        assert right.lookup("first").read_bytes() == b"abcd"


def test_existing_destination_cannot_redirect_download(tmp_path):
    external = tmp_path / "keep.pdf"
    external.write_bytes(b"original")
    with invocation(tmp_path) as context:

        class Redirected(Download):
            def failure(self):
                destination = next(context._root.iterdir())
                destination.unlink()
                os.link(external, destination)
                return None

        expires("invalid-path", produce, context, "first", "one/0", Redirected())
        expires("invalid-path", context.lookup, "first")
    assert external.read_bytes() == b"original"


def test_cleanup_failure_surfaces_and_keeps_primary(tmp_path, monkeypatch):
    context = invocation(tmp_path)

    def denied(*_args):
        raise PermissionError("private directory")

    with monkeypatch.context() as patch:
        patch.setattr(runtime["shutil"], "rmtree", denied)
        with pytest.raises(InvocationError, match="cleanup-failure"):
            with context:
                produce(context)
        with pytest.raises(AssertionError, match="primary") as result:
            with invocation(tmp_path):
                raise AssertionError("primary")
        assert any("cleanup-failure" in note for note in result.value.__notes__)
        assert all("private directory" not in note for note in result.value.__notes__)


def test_invalid_storage_initialization_leaves_no_resources(tmp_path):
    context = Invocation("test", parent=tmp_path / "absent")
    expires("storage-failure", context.__enter__)
    assert context.state == "closed"
    assert not list(tmp_path.iterdir())


def test_initialization_after_directory_creation_rolls_back(tmp_path, monkeypatch):
    lstat = Path.lstat

    def denied(path):
        if path.name.startswith("pom-invocation-"):
            raise OSError("injected stat failure")
        return lstat(path)

    with monkeypatch.context() as patch:
        patch.setattr(Path, "lstat", denied)
        context = invocation(tmp_path)
        expires("storage-failure", context.__enter__)
        assert context.state == "closed"
    assert not list(tmp_path.iterdir())


def test_ordered_plan_isolation_across_variants_and_threads(tmp_path):
    case = {
        "id": "shared-test",
        "dataset": "dataset",
        "variants": [{"id": "v1"}, {"id": "v2"}],
        "operations": [
            {
                "kind": "download",
                "occurrence": "one/0",
                "artifact": {"id": "first", "name": "../../escape", "maxBytes": 4},
            }
        ],
    }
    suite = {
        "kind": "ordered-pytest",
        "schemaVersion": 1,
        "project": "project",
        "cases": [case],
    }
    original = json.dumps(suite)

    def run(variant):
        with Invocation.from_plan(
            suite, case, variant=variant, parent=tmp_path
        ) as context:
            path = produce(context)
            return context.id, path, context.variant

    with ThreadPoolExecutor() as pool:
        results = list(pool.map(run, ["v1", "v1", "v2"]))
    assert len({item[0] for item in results}) == len({item[1] for item in results}) == 3
    assert [item[2] for item in results] == ["v1", "v1", "v2"]
    assert json.dumps(suite) == original
    assert not list(tmp_path.iterdir())


def test_processes_share_no_storage(tmp_path):
    script = """
import sys
from runpy import run_path
context = run_path(sys.argv[1])["Invocation"]
with context("same", variant="same", parent=sys.argv[2]) as execution:
    print(execution.id, execution._root.name)
"""

    def run(_):
        return subprocess.check_output(
            [sys.executable, "-c", script, str(SOURCE), str(tmp_path)],
            text=True,
            timeout=10,
        ).split()

    with ThreadPoolExecutor() as pool:
        left, right = pool.map(run, range(2))
    assert left[0] != right[0]
    assert left[1] != right[1]
    assert not list(tmp_path.iterdir())


def test_async_equivalence_cancellation_and_cleanup(tmp_path):
    class AsyncDownload(Download):
        async def failure(self):
            return super().failure()

        async def save_as(self, path):
            super().save_as(path)
            await asyncio.sleep(0)

    class AsyncPage:
        def __init__(self, download):
            self.download = download

        @asynccontextmanager
        async def expect_download(self):
            async def completed():
                return self.download

            yield type("Pending", (), {"value": completed()})

    async def action():
        await asyncio.sleep(0)

    async def run():
        async with invocation(tmp_path) as context:
            result = await context.acquire_async(
                "first", "one/0", AsyncPage(AsyncDownload()), action
            )
            assert context.lookup("first") == result
            assert await context.worker(Path.read_bytes, result) == b"abcd"
            started = asyncio.Event()
            resume = asyncio.Event()

            class PendingDownload(AsyncDownload):
                async def save_as(self, path):
                    path.write_bytes(b"tmp")
                    started.set()
                    await resume.wait()

            task = asyncio.create_task(
                context.acquire_async(
                    "second", "two/0", AsyncPage(PendingDownload()), action
                )
            )
            await started.wait()
            task.cancel()
            resume.set()
            with pytest.raises(asyncio.CancelledError):
                await task
            expires("download-cancelled", context.lookup, "second")
        assert not list(tmp_path.iterdir())

    asyncio.run(run())
