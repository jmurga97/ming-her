import asyncio
import json
import unittest
from contextlib import suppress
from unittest.mock import patch

from aiohttp import web
from aiohttp.test_utils import TestServer

import main


class TeardownTest(unittest.IsolatedAsyncioTestCase):
    """The real serve loop against stand-ins for ARI and the Worker."""

    async def close_call(self, trigger, worker_up=True):
        requests = []
        outcomes = []
        started = asyncio.Event()
        finished = asyncio.Event()
        sockets = []

        async def events(request):
            ws = web.WebSocketResponse()
            await ws.prepare(request)
            sockets.append(ws)
            if len(sockets) == 1:
                await ws.send_json(
                    {
                        "type": "StasisStart",
                        "channel": {"id": "caller"},
                        "args": ["inbound"],
                    }
                )
            async for _ in ws:
                pass
            return ws

        async def ari(request):
            requests.append((request.method, request.path, dict(request.query)))
            if request.path.endswith("/answer"):
                started.set()
                await finished.wait()
            return web.Response(status=204)

        async def control(request):
            if not worker_up:
                return web.json_response({}, status=400)
            body = await request.json()
            if request.path.endswith("/events"):
                outcomes.append((body["kind"], body.get("detail")))
                finished.set()
            return web.json_response({"command": {"type": "speak", "text": "Hola"}})

        app = web.Application()
        app.router.add_get("/ari/events", events)
        app.router.add_route("*", "/ari/{path:.+}", ari)
        app.router.add_route("*", "/voice/{path:.+}", control)
        async with TestServer(app) as server, asyncio.timeout(10):
            env = {
                "ARI_URL": str(server.make_url("/ari")),
                "ARI_PASSWORD": "test",
                "CONTROL_URL": str(server.make_url("/")),
                "DEEPGRAM_API_KEY": "test",
            }
            with patch.dict("os.environ", env):
                service = asyncio.create_task(main.serve())
                try:
                    if worker_up:
                        await started.wait()
                        await trigger(sockets[0], service)
                    while not any(path == "/ari/channels/caller" or "continue" in path
                                  for _, path, _ in requests):
                        await asyncio.sleep(0.01)
                    if worker_up:
                        await finished.wait()
                finally:
                    finished.set()
                    service.cancel()
                    with suppress(asyncio.CancelledError):
                        await service
        closing = [r for r in requests if not r[1].endswith("/answer")]
        return closing, outcomes

    def assert_operator(self, closing):
        self.assertEqual(
            closing,
            [
                (
                    "POST",
                    "/ari/channels/caller/continue",
                    {"context": "ming-phones", "extension": "7000", "label": "operator"},
                )
            ],
        )

    async def test_caller_hangup_releases_the_channel(self):
        async def hang_up(ws, _):
            await ws.send_str(
                json.dumps({"type": "StasisEnd", "channel": {"id": "caller"}})
            )

        closing, outcomes = await self.close_call(hang_up)
        self.assertEqual(closing, [("DELETE", "/ari/channels/caller", {})])
        self.assertEqual(outcomes, [("ended", None)])

    async def test_lost_ari_events_and_shutdown_reach_the_operator(self):
        async def drop(ws, _):
            await ws.close()

        async def shut_down(_, service):
            service.cancel()

        for trigger in (drop, shut_down):
            with self.subTest(trigger.__name__):
                closing, outcomes = await self.close_call(trigger)
                self.assert_operator(closing)
                self.assertEqual(outcomes[0][0], "failed")
                self.assertIn("operadora", outcomes[0][1])

    async def test_worker_failure_reaches_the_operator(self):
        closing, _ = await self.close_call(None, worker_up=False)
        self.assert_operator(closing)
