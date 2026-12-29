"""Drive X.4A operations through production consumers in real Playwright."""

import asyncio
import copy
import hashlib
import json
import sys
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from contextlib import contextmanager
from pathlib import Path
from threading import Event, Thread
from uuid import UUID

import pytest
from fixture_cross_document import pdf, xlsx
from playwright.async_api import async_playwright, expect as async_expect
from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "src"))
from core.artifact_consumers import ConsumerError, execute  # noqa: E402
from core.invocation_runtime import Invocation  # noqa: E402
from core.runtime_values import operation_operand  # noqa: E402
from core import pdf_validation  # noqa: E402


def key(index):
    return str(UUID(int=index, version=4))


def ordered_fixture(repeated=False):
    suite = json.loads(
        Path(__file__)
        .with_name("ordered-runtime-plan.json")
        .read_text(encoding="utf-8")
    )
    if repeated:
        # Both invocations have the same reviewed click and download action.
        operations = suite["cases"][0]["operations"]
        for index, invocation in ((0, 101), (3, 102)):
            item, producer = operations[index : index + 2]
            item["occurrence"] = key(invocation) + "/" + key(7)
            item["id"] = "action:" + item["occurrence"]
            previous = producer["occurrence"]
            producer["occurrence"] = key(invocation) + "/" + key(8)
            producer["artifact"]["source"] = producer["occurrence"]
            producer["action"]["locator"]["selector"] = "#shared-download"
            for operation in operations:
                if operation.get("consumer", {}).get("after") == previous:
                    operation["consumer"]["after"] = producer["occurrence"]
    return suite


@pytest.fixture
def fixture():
    pdf_bytes, xlsx_bytes = pdf(), xlsx()
    page = b"""<title>before</title><button id=step onclick="
const link = document.getElementById('shared-download');
link.href = link.getAttribute('href') === '/pdf' ? '/xlsx' : '/pdf';
">Proceed</button>
<a href=/pdf id=pdf download>PDF</a><a href=/xlsx id=xlsx download>XLSX</a>
<a href=/initial id=shared-download download>Shared download</a>
<input id=progress><button id=finish onclick="document.title=document.getElementById('progress').value">Finish</button>"""

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            body, kind = {
                "/pdf": (pdf_bytes, "application/pdf"),
                "/xlsx": (xlsx_bytes, "application/octet-stream"),
            }.get(self.path, (page, "text/html"))
            self.send_response(200)
            self.send_header("Content-Type", kind)
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

        def log_message(self, *_args):
            pass

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            yield (
                f"http://127.0.0.1:{server.server_port}/",
                {
                    "POM_DATE": "2026-12-01",
                    "POM_VARIANT_DATE": "2026-12-01",
                    "POM_PROGRESS": "0",
                    "POM_ALT_PROGRESS": "9",
                    "POM_DIGEST": hashlib.sha256(pdf_bytes).hexdigest(),
                    "POM_PDF_KEY": "PLAN-001",
                    "POM_ALT_PDF_KEY": "PLAN-002",
                    "POM_XLSX_KEY": "plan-001",
                    "POM_ALT_XLSX_KEY": "plan-002",
                },
            )
        finally:
            server.shutdown()


def definitions(case):
    return {
        item["artifact"]["id"]: item["artifact"]
        for item in case["operations"]
        if item["kind"] == "download"
    }


def drive_sync(suite, variant, fixture, root, trace):
    url, environment = fixture
    [case] = suite["cases"]
    with (
        sync_playwright() as playwright,
        Invocation.from_plan(
            suite, case, variant=variant["id"], parent=root
        ) as invocation,
    ):
        browser = playwright.chromium.launch()
        try:
            page = browser.new_page(accept_downloads=True)
            page.goto(url)
            for item in case["operations"]:
                kind = item["kind"]
                trace.append(item["id"])
                if kind == "action":
                    locator = page.locator(item["action"]["locator"]["selector"])
                    if "value" in item:
                        locator.fill(
                            operation_operand(
                                invocation, item, environment=environment.__getitem__
                            )
                        )
                        if item.get("outputs"):
                            observed = int(locator.input_value())
                            invocation.values.publish(
                                item["id"], item["occurrence"], "observed", observed
                            )
                    else:
                        locator.click()
                elif kind == "download":
                    invocation.acquire(
                        item["artifact"]["id"],
                        item["occurrence"],
                        page,
                        page.locator(item["action"]["locator"]["selector"]).click,
                    )
                elif kind in {"validate", "compare"}:
                    execute(
                        invocation,
                        item,
                        definitions(case),
                        variant,
                        environment.__getitem__,
                    )
                elif kind == "assertion":
                    expect(page).to_have_title(
                        operation_operand(
                            invocation, item, environment=environment.__getitem__
                        )
                    )
                else:
                    raise AssertionError("Unsupported fixture operation")
        finally:
            browser.close()


async def drive_async(suite, variant, fixture, root, trace):
    url, environment = fixture
    [case] = suite["cases"]
    async with (
        async_playwright() as playwright,
        Invocation.from_plan(
            suite, case, variant=variant["id"], parent=root
        ) as invocation,
    ):
        browser = await playwright.chromium.launch()
        try:
            page = await browser.new_page(accept_downloads=True)
            await page.goto(url)
            for item in case["operations"]:
                kind = item["kind"]
                trace.append(item["id"])
                if kind == "action":
                    locator = page.locator(item["action"]["locator"]["selector"])
                    if "value" in item:
                        await locator.fill(
                            operation_operand(
                                invocation, item, environment=environment.__getitem__
                            )
                        )
                        if item.get("outputs"):
                            observed = int(await locator.input_value())
                            invocation.values.publish(
                                item["id"], item["occurrence"], "observed", observed
                            )
                    else:
                        await locator.click()
                elif kind == "download":
                    await invocation.acquire_async(
                        item["artifact"]["id"],
                        item["occurrence"],
                        page,
                        page.locator(item["action"]["locator"]["selector"]).click,
                    )
                elif kind in {"validate", "compare"}:
                    await invocation.worker(
                        execute,
                        invocation,
                        item,
                        definitions(case),
                        variant,
                        environment.__getitem__,
                    )
                elif kind == "assertion":
                    await async_expect(page).to_have_title(
                        operation_operand(
                            invocation, item, environment=environment.__getitem__
                        )
                    )
                else:
                    raise AssertionError("Unsupported fixture operation")
        finally:
            await browser.close()


@pytest.mark.parametrize("asynchronous", [False, True])
def test_real_interleaved_consumers_retain_artifacts_and_order(
    fixture, tmp_path, asynchronous
):
    suite = ordered_fixture(repeated=asynchronous)
    [case] = suite["cases"]
    if asynchronous:
        case["operations"][5:8] = reversed(case["operations"][5:8])
    expected = [item["id"] for item in case["operations"]]
    snapshot = copy.deepcopy(suite)
    for variant in case["variants"]:
        trace = []
        if asynchronous:
            asyncio.run(drive_async(suite, variant, fixture, tmp_path, trace))
        else:
            drive_sync(suite, variant, fixture, tmp_path, trace)
        assert trace == expected
        assert not list(tmp_path.iterdir())
    assert suite == snapshot


@pytest.mark.parametrize(
    "fault", ["validation", "pdf", "xlsx", "comparison", "availability", "binding"]
)
def test_consumer_failure_stops_later_browser_actions(fixture, tmp_path, fault):
    suite = ordered_fixture()
    [case] = suite["cases"]
    trace = []
    if fault == "validation":
        fixture[1]["POM_DIGEST"] = "f" * 64
        code = "checksum-mismatch"
        error_type = ConsumerError
    elif fault == "binding":
        case["operations"][5]["values"] = [
            value
            for value in case["operations"][5]["values"]
            if value["name"] != "POM_XLSX_KEY"
        ]
        code = "incomplete-document-bindings"
        error_type = ConsumerError
    elif fault in {"pdf", "xlsx"}:
        case["variants"][0][fault + "Variables"] = {"POM_DATE": "POM_WRONG_DATE"}
        fixture[1]["POM_WRONG_DATE"] = "2026-12-31"
        code = "assertion"
        error_type = ConsumerError
    elif fault == "comparison":
        compare = case["operations"][6]["consumer"]["comparison"]
        compare["fields"][0]["operator"] = "notEquals"
        code = "failed"
        error_type = ConsumerError
    else:
        # Keep both declarations, but present a consumer before production
        # directly to the runtime to test the availability boundary.
        item = case["operations"][2]
        with Invocation.from_plan(suite, case, parent=tmp_path) as invocation:
            with pytest.raises(ConsumerError) as failure:
                execute(invocation, item, definitions(case), {}, fixture[1].__getitem__)
        assert failure.value.code == "declared"
        assert failure.value.consumer == item["consumer"]["id"]
        assert not list(tmp_path.iterdir())
        return
    with pytest.raises(error_type) as failure:
        drive_sync(suite, case["variants"][0], fixture, tmp_path, trace)
    assert failure.value.code == code
    if fault == "binding":
        assert failure.value.path.endswith(".target.keyVariables[0]")
        assert failure.value.phase == "document"
    assert trace[-1] == "consumer:" + failure.value.consumer
    assert not list(tmp_path.iterdir())


def test_malformed_worker_and_cancelled_consumer_keep_ownership(
    fixture, tmp_path, monkeypatch
):
    suite = ordered_fixture()
    [case] = suite["cases"]
    download, consumer = case["operations"][1:3]

    class Completed:
        def failure(self):
            return None

        def save_as(self, path):
            path.write_bytes(pdf())

        @contextmanager
        def expect_download(self):
            yield type("Pending", (), {"value": self})

    async def run():
        async with Invocation.from_plan(suite, case, parent=tmp_path) as invocation:
            key = download["artifact"]["id"]
            path = invocation.acquire(
                key, download["occurrence"], Completed(), lambda: None
            )
            inputs = (
                invocation,
                consumer,
                definitions(case),
                {},
                fixture[1].__getitem__,
            )
            monkeypatch.setattr(pdf_validation, "validate_pdf", lambda *_args: {})
            with pytest.raises(ConsumerError, match="worker-result"):
                execute(*inputs)
            assert invocation.lookup(key) == path
            started, release = Event(), Event()

            def worker(file, *_args):
                started.set()
                assert release.wait(5)
                assert file.is_file()
                return {"status": "passed"}

            monkeypatch.setattr(pdf_validation, "validate_pdf", worker)
            pending = asyncio.create_task(invocation.worker(execute, *inputs))
            try:
                assert await asyncio.to_thread(started.wait, 5)
                pending.cancel()
                await asyncio.sleep(0)
                assert not pending.done()
                assert path.exists()
            finally:
                release.set()
            with pytest.raises(asyncio.CancelledError):
                await pending
        assert not path.exists()

    asyncio.run(run())


@pytest.mark.parametrize("asynchronous", [False, True])
def test_repeated_inputs_and_published_browser_values(fixture, tmp_path, asynchronous):
    suite = ordered_fixture(repeated=True)
    [case] = suite["cases"]
    operations = case["operations"]
    # Bind two occurrences of the same fill step to different columns.
    for index, column in enumerate((key(201), key(202))):
        slot = f"progress_{index}"
        case["slots"].append({"slot": slot, "type": "integer", "column": column})
        for variant in case["variants"]:
            variant["values"].append(
                {
                    "column": column,
                    "reference": {
                        "kind": "environment",
                        "name": ("POM_PROGRESS", "POM_ALT_PROGRESS")[index],
                    },
                }
            )
        fill = copy.deepcopy(operations[-3])
        fill["occurrence"] = key(101 + index) + "/" + key(203)
        fill["id"] = "action:" + fill["occurrence"]
        fill["value"] = {"kind": "workflow-input", "slot": slot, "type": "integer"}
        operations.insert(4 * index, fill)
    # Reuse the first occurrence after the second has published the same output name.
    operations[-3].pop("outputs")
    operations[-3]["value"] = {
        **operations[-1]["value"],
        "operation": operations[0]["id"],
    }
    operations[-1]["value"] = {"kind": "literal", "value": 0}
    trace = []
    args = (suite, case["variants"][0], fixture, tmp_path, trace)
    if asynchronous:
        asyncio.run(drive_async(*args))
    else:
        drive_sync(*args)
    assert trace == [op["id"] for op in operations]
    assert not list(tmp_path.iterdir())
