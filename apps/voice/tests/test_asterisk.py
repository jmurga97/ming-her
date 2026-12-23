import asyncio
import unittest
from contextlib import suppress

from aiohttp import ClientSession, web
from aiohttp.test_utils import TestServer

from asterisk import Asterisk


class ARITest(unittest.IsolatedAsyncioTestCase):
    async def test_external_media_lifecycle_through_http_and_websocket(self):
        subscribed = asyncio.Event()
        ended = asyncio.Event()
        deleted = []
        joined = []
        incoming = []
        media_id = None
        events_ws = None

        async def events(request):
            nonlocal events_ws
            self.assertEqual(request.query["app"], "ming-voice")
            events_ws = web.WebSocketResponse()
            await events_ws.prepare(request)
            await events_ws.send_json(
                {
                    "type": "StasisStart",
                    "channel": {"id": "caller"},
                    "args": ["inbound"],
                }
            )
            subscribed.set()
            async for _ in events_ws:
                pass
            return events_ws

        async def external(request):
            nonlocal media_id
            self.assertEqual(request.query["connection_type"], "server")
            self.assertEqual(request.query["transport_data"], "f(json)")
            self.assertEqual(request.query["format"], "slin16")
            media_id = request.query["channelId"]
            return web.json_response(
                {
                    "id": media_id,
                    "channelvars": {"MEDIA_WEBSOCKET_CONNECTION_ID": "ephemeral"},
                }
            )

        async def media(request):
            ws = web.WebSocketResponse(protocols=["media"])
            await ws.prepare(request)
            await ws.send_json(
                {"event": "MEDIA_START", "format": "slin16", "channel_id": media_id}
            )
            await events_ws.send_json(
                {"type": "StasisStart", "channel": {"id": media_id}, "args": []}
            )
            await ws.send_bytes(bytes(640))
            async for _ in ws:
                pass
            return ws

        async def route(request):
            if request.path.endswith("/addChannel"):
                joined.append(request.query["channel"])
            if request.method == "DELETE":
                deleted.append(request.path)
            return web.Response(status=204)

        app = web.Application()
        app.router.add_get("/ari/events", events)
        app.router.add_post("/ari/channels/externalMedia", external)
        app.router.add_get("/media/ephemeral", media)
        app.router.add_route("*", "/ari/{path:.+}", route)
        async with (
            TestServer(app) as server,
            ClientSession() as http,
            asyncio.timeout(5),
        ):
            pbx = Asterisk(http, str(server.make_url("/ari")), "test", "test")
            listener = asyncio.create_task(
                pbx.listen(
                    lambda channel, _line: incoming.append(channel),
                    lambda _: ended.set(),
                )
            )
            try:
                await subscribed.wait()
                async with pbx.media("caller") as ws:
                    self.assertEqual(await ws.receive_bytes(), bytes(640))
                self.assertEqual(incoming, ["caller"])
                self.assertEqual(joined, ["caller," + media_id])
                self.assertEqual(len(deleted), 2)
                self.assertTrue(deleted[0].startswith("/ari/bridges/"))
                self.assertEqual(deleted[1], "/ari/channels/" + media_id)
                await events_ws.send_json(
                    {"type": "StasisEnd", "channel": {"id": "caller"}}
                )
                await ended.wait()
            finally:
                listener.cancel()
                with suppress(asyncio.CancelledError):
                    await listener
