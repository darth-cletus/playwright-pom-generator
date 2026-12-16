"""Invocation-owned browser downloads shared by generated sync and async tests."""

import asyncio
import os
import re
import shutil
import stat
import tempfile
from dataclasses import dataclass
from pathlib import Path
from uuid import uuid4


class InvocationError(RuntimeError):
    def __init__(self, code, context, artifact=None, occurrence=None):
        self.code = code
        self.invocation = context.id
        self.test = context.test
        self.variant = context.variant
        self.artifact = artifact
        self.occurrence = occurrence
        definition = context._artifacts.get(artifact)
        self.max_bytes = (
            definition.definition.max_bytes if definition is not None else None
        )
        # The message is safe for pytest and JUnit. Metadata is available to callers.
        fields = (
            ("test", self.test),
            ("variant", self.variant),
            ("artifact", artifact),
            ("occurrence", occurrence),
        )
        sources = "".join(
            f", {key} {value}"
            for key, value in fields
            if isinstance(value, str)
            and re.fullmatch(r"[a-zA-Z0-9_-]{1,80}", value)
            or key == "occurrence"
            and isinstance(value, str)
            and re.fullmatch(r"[a-f0-9-]{36}/(?:0|[a-f0-9-]{36})", value)
        )
        limit = (
            f", limit {self.max_bytes} bytes"
            if code == "size-limit" and self.max_bytes
            else ""
        )
        super().__init__(
            f"Artifact runtime failure ({code}), invocation {context.id}{sources}{limit}."
        )


@dataclass(frozen=True)
class ArtifactDefinition:
    id: str
    source: str
    max_bytes: int
    format: str = "bin"


@dataclass
class _Artifact:
    definition: ArtifactDefinition
    state: str = "declared"
    path: Path | None = None
    failure: str | None = None
    fingerprint: tuple | None = None
    destination: tuple | None = None


def _link(info):
    return stat.S_ISLNK(info.st_mode) or bool(
        getattr(info, "st_file_attributes", 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT
    )


class Invocation:
    def __init__(
        self,
        test,
        declarations=(),
        *,
        variant=None,
        parent=None,
        project=None,
        dataset=None,
    ):
        self.id = uuid4().hex
        self.test = test
        self.variant = variant
        self.project = project
        self.dataset = dataset
        self.state = "created"
        self._parent = parent
        self._root = None
        self._root_key = None
        self._artifacts = {}
        self._values = None
        sources = set()
        for definition in declarations:
            if (
                not definition.id
                or not definition.source
                or definition.id in self._artifacts
                or definition.source in sources
                or definition.format not in {"bin", "pdf", "xlsx"}
                or type(definition.max_bytes) is not int
                or not 1 <= definition.max_bytes <= 10_485_760
            ):
                raise self.error("invalid-declaration")
            self._artifacts[definition.id] = _Artifact(definition)
            sources.add(definition.source)

    @classmethod
    def from_plan(cls, suite, case, *, variant=None, parent=None):
        """Use an already validated ordered pytest v1 case and variant UUID."""
        if suite["kind"] != "ordered-pytest" or suite["schemaVersion"] != 1:
            raise ValueError("Unsupported ordered execution plan.")
        if not any(item is case or item == case for item in suite["cases"]):
            raise ValueError("The case does not belong to the ordered suite.")
        if variant is not None and not any(
            row["id"] == variant for row in case["variants"]
        ):
            raise ValueError("The variant does not belong to the ordered case.")
        declarations = [
            ArtifactDefinition(
                item["artifact"]["id"],
                item["occurrence"],
                item["artifact"]["maxBytes"],
                "pdf"
                if "pdf" in item["artifact"]
                else "xlsx"
                if "xlsx" in item["artifact"]
                else "bin",
            )
            for item in case["operations"]
            if item["kind"] == "download"
        ]
        invocation = cls(
            case["id"],
            declarations,
            variant=variant,
            parent=parent,
            project=suite["project"],
            dataset=case["dataset"],
        )
        selected = next((row for row in case["variants"] if row["id"] == variant), None)
        invocation.values.configure(case, selected)
        return invocation

    @property
    def values(self):
        if self._values is None:
            from .runtime_values import RuntimeValues

            self._values = RuntimeValues(self)
        return self._values

    def error(self, code, artifact=None, occurrence=None):
        return InvocationError(code, self, artifact, occurrence)

    def __enter__(self):
        if self.state != "created":
            raise self.error("inactive-context")
        try:
            parent = (
                Path(self._parent).resolve(strict=True)
                if self._parent is not None
                else None
            )
            self._root = Path(
                tempfile.mkdtemp(prefix="pom-invocation-", dir=parent)
            ).absolute()
            info = self._root.lstat()
            self._root_key = (info.st_dev, info.st_ino)
            self.state = "active"
            return self
        except OSError:
            failure = self.error("storage-failure")
            try:
                if self._root is not None and self._root_key is None:
                    self._root.rmdir()
                    self._root = None
            except OSError:
                failure.add_note(str(self.error("cleanup-failure")))
            finally:
                try:
                    self.close()
                except InvocationError:
                    failure.add_note(str(self.error("cleanup-failure")))
            raise failure from None

    async def __aenter__(self):
        return self.__enter__()

    def __exit__(self, kind, error, traceback):
        try:
            self.close()
        except InvocationError as failure:
            if error is None:
                raise
            error.add_note(str(failure))

    async def __aexit__(self, kind, error, traceback):
        self.__exit__(kind, error, traceback)

    def _check_root(self):
        if self._root is None:
            raise self.error("invalid-path")
        try:
            info = self._root.lstat()
        except OSError:
            raise self.error("invalid-path") from None
        if (
            _link(info)
            or not stat.S_ISDIR(info.st_mode)
            or self._root_key != (info.st_dev, info.st_ino)
        ):
            raise self.error("invalid-path")

    def close(self):
        if self.state in {"closing", "closed"}:
            return
        self.state = "closing"
        try:
            if self._root is not None:
                self._check_root()
                shutil.rmtree(self._root)
        except (OSError, InvocationError):
            raise self.error("cleanup-failure") from None
        finally:
            self.state = "closed"
            if self._values is not None:
                self._values.clear()
            for artifact in self._artifacts.values():
                artifact.path = None
                artifact.state = "released"

    def _get(self, key):
        if self.state != "active":
            raise self.error("inactive-context", key)
        if key not in self._artifacts:
            raise self.error("unknown-artifact", key)
        return self._artifacts[key]

    def _begin(self, key, source):
        artifact = self._get(key)
        if source != artifact.definition.source:
            raise self.error("wrong-producer", key, source)
        if artifact.state != "declared":
            raise self.error("duplicate-production", key, source)
        self._check_root()
        artifact.state = "acquiring"
        try:
            fd, name = tempfile.mkstemp(
                prefix="artifact-",
                suffix="." + artifact.definition.format,
                dir=self._root,
            )
            artifact.path = Path(name)
            try:
                info = os.fstat(fd)
                artifact.destination = (info.st_dev, info.st_ino)
            finally:
                os.close(fd)
        except OSError:
            self._fail(artifact, "storage-failure")
            raise self.error("storage-failure", key, source) from None
        return artifact

    def _check_destination(self, artifact):
        self._check_root()
        try:
            path = artifact.path
            if path is not None and path.parent == self._root:
                info = path.lstat()
                if (
                    not _link(info)
                    and stat.S_ISREG(info.st_mode)
                    and info.st_nlink == 1
                    and (info.st_dev, info.st_ino) == artifact.destination
                ):
                    return
        except OSError:
            pass
        raise self.error(
            "invalid-path", artifact.definition.id, artifact.definition.source
        )

    def _file(self, artifact):
        self._check_root()
        path = artifact.path
        definition = artifact.definition
        if path is None or path.parent != self._root:
            raise self.error("invalid-path", definition.id, definition.source)
        try:
            info = path.lstat()
        except OSError:
            raise self.error("missing-file", definition.id, definition.source) from None
        if _link(info) or not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
            raise self.error("invalid-path", definition.id, definition.source)
        if not 0 < info.st_size <= definition.max_bytes:
            raise self.error("size-limit", definition.id, definition.source)
        return (info.st_dev, info.st_ino, info.st_size, info.st_mtime_ns)

    def _publish(self, artifact):
        artifact.fingerprint = self._file(artifact)
        artifact.state = "available"
        return artifact.path

    def _fail(self, artifact, code):
        artifact.state = "failed"
        artifact.failure = code
        if artifact.path is not None and artifact.path.parent == self._root:
            try:
                self._check_root()
                artifact.path.unlink(missing_ok=True)
            except (OSError, InvocationError):
                # Invocation cleanup will retry and surface any remaining failure.
                pass
            artifact.path = None

    def lookup(self, key):
        artifact = self._get(key)
        if artifact.state != "available":
            raise self.error(
                artifact.failure or artifact.state, key, artifact.definition.source
            )
        if self._file(artifact) != artifact.fingerprint:
            raise self.error("invalid-path", key, artifact.definition.source)
        return artifact.path

    def _failure(self, artifact, error, phase):
        code = (
            error.code
            if isinstance(error, InvocationError)
            else "download-cancelled"
            if isinstance(error, asyncio.CancelledError)
            else "download-timeout"
            if any(kind.__name__ == "TimeoutError" for kind in type(error).__mro__)
            else "storage-failure"
            if phase == "save" or isinstance(error, OSError)
            else "download-failure"
        )
        self._fail(artifact, code)
        return self.error(code, artifact.definition.id, artifact.definition.source)

    def acquire(self, key, source, page, action):
        artifact = self._begin(key, source)
        phase = "browser"
        try:
            with page.expect_download() as pending:
                action()
            download = pending.value
            if download.failure() is not None:
                raise self.error("download-failure", key, source)
            phase = "save"
            self._check_destination(artifact)
            download.save_as(artifact.path)
            return self._publish(artifact)
        except BaseException as error:
            failure = self._failure(artifact, error, phase)
            if not isinstance(error, Exception):
                raise
            raise failure from None

    async def acquire_async(self, key, source, page, action):
        artifact = self._begin(key, source)
        phase = "browser"
        try:
            async with page.expect_download() as pending:
                await action()
            download = await pending.value
            if await download.failure() is not None:
                raise self.error("download-failure", key, source)
            phase = "save"
            self._check_destination(artifact)
            await self._finish_owned(download.save_as(artifact.path))
            return self._publish(artifact)
        except BaseException as error:
            failure = self._failure(artifact, error, phase)
            if not isinstance(error, Exception):
                raise
            raise failure from None

    async def worker(self, callback, *args):
        """Keep invocation files alive until a cancelled thread finishes."""
        if self.state != "active":
            raise self.error("inactive-context")
        return await self._finish_owned(asyncio.to_thread(callback, *args))

    @staticmethod
    async def _finish_owned(operation):
        task = asyncio.create_task(operation)
        try:
            return await asyncio.shield(task)
        except asyncio.CancelledError:
            while not task.done():
                try:
                    await asyncio.shield(task)
                except asyncio.CancelledError:
                    continue
                except Exception:
                    break
            if not task.cancelled():
                task.exception()
            raise
