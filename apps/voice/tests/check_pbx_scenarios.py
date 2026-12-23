"""Run with an idle lab PBX and a disposable Worker. Jev receives synthetic turns."""

import asyncio
import os
from contextlib import suppress
from uuid import uuid4

from aiohttp import ClientConnectionResetError, ClientSession
from pipecat.frames.frames import InputAudioRawFrame, TranscriptionFrame
from pipecat.processors.frame_processor import FrameProcessor

from asterisk import APP, Asterisk
from calls import Call
from control import CallRecord


class ScriptedSTT(FrameProcessor):
    def __init__(self, utterances):
        super().__init__()
        self.utterances = utterances

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        await self.push_frame(frame, direction)
        if isinstance(frame, InputAudioRawFrame) and not self.utterances.empty():
            text = self.utterances.get_nowait()
            await self.push_frame(TranscriptionFrame(text, "", "", finalized=True))


async def stream_phone_audio(socket):
    # A phone stops sending when the other side hangs up, even mid-packet.
    with suppress(ClientConnectionResetError):
        while not socket.closed:
            await socket.send_bytes(bytes(640))
            await asyncio.sleep(0.02)


async def wait_status(record, status):
    while True:
        call = await record.call()
        if call["status"] == status:
            return
        if call["status"] in ("failed", "ended"):
            raise RuntimeError(f'{record.id} terminó en {call["status"]} mientras se esperaba {status}')
        await asyncio.sleep(0.2)


async def approve(record):
    await wait_status(record, "reviewing")
    detail = await record.request("GET", f"/{record.id}")
    await record.request("POST", f"/{record.id}/review", {
        "eventId": str(uuid4()),
        "reviewRequestId": detail["reviewRequestId"],
        "decision": "approved",
        "note": "Ensayo con medios sintéticos",
    })
    await wait_status(record, "resolved")


async def decide_aloud(record, socket, utterances, lines):
    clock = asyncio.create_task(stream_phone_audio(socket))
    try:
        await wait_status(record, "reviewing")
        utterances.put_nowait("Está todo bien, dile que en media hora.")
        while not any(line.endswith("¿Es correcto?") for line in lines):
            await asyncio.sleep(0.1)
        await asyncio.sleep(1)
        utterances.put_nowait("Sí, eso es.")
        await wait_status(record, "resolved")
    finally:
        clock.cancel()


async def scenario_call(http, pbx, url, scenario, aloud=False):
    async with http.put(f"{url}/voice/settings", json={"scenario": scenario, "reactorPrompt": ""}) as response:
        response.raise_for_status()
    record = CallRecord(http, url, f"local-{scenario}-{uuid4()}", "guion")
    incoming = asyncio.Queue()
    utterances = asyncio.Queue()
    lines = []
    insurance = scenario == "insurance"
    endpoint = "Local/7000@ming-phones/n"

    async def synthesize(text):
        lines.append(text)
        yield bytes(640 * 5)

    async def run_agent():
        caller = await incoming.get()
        call = Call(caller, pbx, record, lambda: ScriptedSTT(utterances), synthesize, endpoint, endpoint)
        try:
            await call.run()
        except BaseException:
            if not call.transferred:
                await record.event("failed", "Ensayo local interrumpido")
            raise
        else:
            if not call.transferred:
                await record.event("ended")
        finally:
            await pbx.release(f"channels/{caller}")

    async with asyncio.TaskGroup() as tasks:
        listener = tasks.create_task(pbx.listen(incoming.put_nowait, lambda _: None))
        try:
            while not any(app["name"] == APP for app in await pbx.request("GET", "applications")):
                await asyncio.sleep(0.1)
            agent = tasks.create_task(run_agent())
            async with pbx.dial(endpoint) as phone, pbx.media(phone.id) as socket:
                clock = tasks.create_task(stream_phone_audio(socket))
                try:
                    utterances.put_nowait(
                        "He pagado la prima de mi seguro. Quiero que revisen el justificante."
                        if insurance else "Soy el primo de Juan y quiero hablar con ventas."
                    )
                    peer = await incoming.get()
                    await pbx.request("POST", f"channels/{peer}/answer")
                    if insurance:
                        async with pbx.media(peer) as desk:
                            await (decide_aloud(record, desk, utterances, lines) if aloud else approve(record))
                        utterances.put_nowait("Muchas gracias, hasta luego.")
                    else:
                        await wait_status(record, "transferred")
                        await pbx.release(f"channels/{peer}")
                    await agent
                finally:
                    clock.cancel()
        finally:
            listener.cancel()

    detail = await record.request("GET", f"/{record.id}")
    kinds = [event["kind"] for event in detail["events"] if event["kind"] != "supervisor_turn"]
    expected = (
        ["opened", "consult_requested", "held", "supervisor_contacted", "review_approved", "resumed", "end_requested", "ended"]
        if insurance else ["opened", "transfer_requested", "transferred"]
    )
    assert kinds == expected, kinds
    if insurance:
        expected_time = "En media hora" if aloud else "15 minutos"
        assert any(line.startswith("Gracias por esperar") and expected_time in line for line in lines), lines
    print(record.id, " → ".join(kinds), flush=True)


async def main():
    url = os.environ["POC_TEST_CONTROL_URL"].rstrip("/")
    async with ClientSession() as http:
        pbx = Asterisk(http, os.environ["ARI_URL"], os.environ["ARI_USERNAME"], os.environ["ARI_PASSWORD"])
        for scenario, aloud in (("insurance", False), ("insurance", True), ("receptionist", False)):
            if (await pbx.request("GET", "channels") or await pbx.request("GET", "bridges")
                    or any(app["name"] == APP for app in await pbx.request("GET", "applications"))):
                raise RuntimeError("Usa una centralita de laboratorio libre con voice detenido")
            async with asyncio.timeout(45):
                await scenario_call(http, pbx, url, scenario, aloud)
                while await pbx.request("GET", "channels") or await pbx.request("GET", "bridges"):
                    await asyncio.sleep(0.1)


if __name__ == "__main__":
    asyncio.run(main())
