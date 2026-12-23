import asyncio
import logging
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from uuid import uuid4

from aiohttp import ClientError, WSMsgType, encode_basic_auth
from yarl import URL

APP = "ming-voice"


@dataclass
class Leg:
    id: str = field(default_factory=lambda: str(uuid4()))
    entered: asyncio.Event = field(default_factory=asyncio.Event)
    ended: asyncio.Event = field(default_factory=asyncio.Event)

    async def wait_for_answer(self, seconds):
        async with asyncio.timeout(seconds):
            await self.entered.wait()
        if self.ended.is_set():
            raise ConnectionError("La extensión no ha contestado")


class Asterisk:
    def __init__(self, http, url, username, password):
        self.http = http
        self.url = url.rstrip("/")
        self.headers = {"Authorization": encode_basic_auth(username, password)}
        self.legs = {}

    async def request(self, method, path, **params):
        async with self.http.request(
            method, f"{self.url}/{path}", headers=self.headers, params=params
        ) as response:
            response.raise_for_status()
            if response.content_type == "application/json" and response.status != 204:
                return await response.json()

    async def release(self, path):
        try:
            await self.request("DELETE", path)
        except (ClientError, TimeoutError) as error:
            if getattr(error, "status", None) != 404:
                logging.warning("Error al liberar %s: %s", path, type(error).__name__)

    async def to_operator(self, channel_id):
        """Give a live caller back to the dialplan, which rings a person on its own."""
        try:
            await self.request(
                "POST",
                f"channels/{channel_id}/continue",
                context="ming-phones",
                extension="7000",
                label="operator",
            )
            return True
        except (ClientError, TimeoutError) as error:
            logging.warning(
                "Sin paso a operadora %s: %s", channel_id, type(error).__name__
            )
            await self.release(f"channels/{channel_id}")
            return False

    @asynccontextmanager
    async def leg(self):
        leg = Leg()
        self.legs[leg.id] = leg
        try:
            yield leg
        finally:
            self.legs.pop(leg.id, None)
            await self.release(f"channels/{leg.id}")

    @asynccontextmanager
    async def dial(self, endpoint):
        async with self.leg() as leg:
            await self.request(
                "POST",
                "channels",
                endpoint=endpoint,
                channelId=leg.id,
                app=APP,
                appArgs="peer",
                timeout="30",
                callerId="Ming Her <7000>",
            )
            await leg.wait_for_answer(32)
            yield leg

    @asynccontextmanager
    async def bridge(self, *channels):
        bridge_id = str(uuid4())
        path = f"bridges/{bridge_id}"
        try:
            await self.request("POST", path, type="mixing,proxy_media")
            await self.request("POST", f"{path}/addChannel", channel=",".join(channels))
            yield
        finally:
            await self.release(path)

    @asynccontextmanager
    async def media(self, channel_id):
        async with self.leg() as leg:
            channel = await self.request(
                "POST",
                "channels/externalMedia",
                channelId=leg.id,
                app=APP,
                external_host="INCOMING",
                connection_type="server",
                format="slin16",
                encapsulation="none",
                transport="websocket",
                transport_data="f(json)",
            )
            connection_id = channel.get("channelvars", {}).get(
                "MEDIA_WEBSOCKET_CONNECTION_ID"
            )
            if not connection_id:
                result = await self.request(
                    "GET",
                    f"channels/{leg.id}/variable",
                    variable="MEDIA_WEBSOCKET_CONNECTION_ID",
                )
                connection_id = result["value"]
            url = URL(self.url).origin() / "media" / connection_id
            async with self.http.ws_connect(
                url, protocols=("media",), heartbeat=20
            ) as socket:
                message = await socket.receive_json(timeout=10)
                if (
                    message.get("event"),
                    message.get("format"),
                    message.get("channel_id"),
                ) != ("MEDIA_START", "slin16", leg.id):
                    raise RuntimeError("No se pudo identificar el canal de audio PCM")
                await leg.wait_for_answer(10)
                async with self.bridge(channel_id, leg.id):
                    yield socket

    async def listen(self, on_inbound, on_hangup):
        async with self.http.ws_connect(
            f"{self.url}/events",
            headers=self.headers,
            params={"app": APP},
            heartbeat=20,
        ) as socket:
            logging.info("Conectado a Stasis %s", APP)
            async for message in socket:
                if message.type != WSMsgType.TEXT:
                    continue
                event = message.json()
                channel_id = event.get("channel", {}).get("id")
                leg = self.legs.get(channel_id)
                if event["type"] == "StasisStart":
                    if leg:
                        leg.entered.set()
                    elif event.get("args") in (["inbound"], ["staff"]):
                        on_inbound(channel_id, event["args"][0])
                elif event["type"] in ("StasisEnd", "ChannelDestroyed"):
                    if leg:
                        leg.ended.set()
                        leg.entered.set()
                    else:
                        on_hangup(channel_id)
