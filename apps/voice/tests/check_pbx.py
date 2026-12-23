"""Loopback smoke for an idle lab PBX. Run inside the voice image as documented."""

import asyncio
import logging
import math
import os
import struct
from contextlib import AsyncExitStack, suppress
from uuid import uuid4

from aiohttp import ClientSession, WSMsgType

from asterisk import APP, Asterisk
from providers import RATE


async def check_tone(source, sink, hz):
    marker = str(uuid4())
    # One 20 ms frame. Both tones contain an integer number of cycles per frame.
    phase = [2 * math.pi * hz * i / RATE for i in range(RATE // 50)]
    frame = struct.Struct(f"<{len(phase)}h")
    pcm = frame.pack(*(int(8000 * math.sin(p)) for p in phase))
    reference = [complex(math.cos(p), math.sin(p)) for p in phase]

    async def wait_for_playout():
        async for message in source:
            if message.type != WSMsgType.TEXT:
                continue
            event = message.json()
            if event["event"] == "MEDIA_BUFFERING_COMPLETED" and event.get("correlation_id") == marker:
                return
        raise ConnectionError("El origen se cerró antes de confirmar la reproducción")

    async def wait_for_tone():
        async for message in sink:
            if message.type != WSMsgType.BINARY or len(message.data) != frame.size:
                continue
            samples = frame.unpack(message.data)
            amplitude = abs(sum(x * ref for x, ref in zip(samples, reference))) / len(samples)
            if amplitude > 1000:
                return
        raise ConnectionError("El destino se cerró antes de recibir el tono")

    await source.send_json({"command": "START_MEDIA_BUFFERING"})
    await source.send_bytes(pcm * 10)
    await source.send_json({"command": "STOP_MEDIA_BUFFERING", "correlation_id": marker})
    async with asyncio.timeout(6), asyncio.TaskGroup() as tasks:
        tasks.create_task(wait_for_playout())
        tasks.create_task(wait_for_tone())
    print(f"{hz} Hz recibido y reproducción confirmada")


async def check_pbx():
    async with ClientSession() as http, asyncio.timeout(30):
        pbx = Asterisk(http, os.environ["ARI_URL"], os.environ["ARI_USERNAME"], os.environ["ARI_PASSWORD"])
        if await pbx.request("GET", "channels") or await pbx.request("GET", "bridges"):
            raise RuntimeError("Usa una centralita de laboratorio sin llamadas ni puentes activos")

        async def registered():
            return any(app["name"] == APP for app in await pbx.request("GET", "applications"))

        if await registered():
            raise RuntimeError("La aplicación ming-voice ya está registrada")

        incoming = asyncio.Queue()
        async def answer():
            channel = await incoming.get()
            await pbx.request("POST", f"channels/{channel}/answer")
            return channel

        listener = asyncio.create_task(pbx.listen(incoming.put_nowait, lambda _: None))
        try:
            while not await registered():
                if listener.done():
                    await listener
                    raise ConnectionError("Se cerró la conexión de eventos ARI")
                await asyncio.sleep(0.1)
            async with AsyncExitStack() as stack:
                async with asyncio.TaskGroup() as tasks:
                    caller = tasks.create_task(answer())
                    peer = await stack.enter_async_context(pbx.dial("Local/7000@ming-phones/n"))
                left = await stack.enter_async_context(pbx.media(caller.result()))
                right = await stack.enter_async_context(pbx.media(peer.id))
                await check_tone(left, right, 500)
                await check_tone(right, left, 1000)
            while await pbx.request("GET", "channels") or await pbx.request("GET", "bridges"):
                await asyncio.sleep(0.1)
            print("Canales y puentes liberados")
        finally:
            listener.cancel()
            with suppress(asyncio.CancelledError):
                await listener


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(check_pbx())
