import asyncio
import logging
import os
import signal
from uuid import uuid4

from aiohttp import ClientError, ClientSession, ClientTimeout

from asterisk import Asterisk
from calls import Call
from control import CallRecord
from providers import STT, aura, remembered


async def serve():
    async with ClientSession(timeout=ClientTimeout(total=25)) as http:
        pbx = Asterisk(
            http,
            os.getenv("ARI_URL", "http://127.0.0.1:8088/ari"),
            os.getenv("ARI_USERNAME", "ming"),
            os.environ["ARI_PASSWORD"],
        )
        control_url = os.getenv("CONTROL_URL", "http://127.0.0.1:8791")
        secret = os.getenv("VOICE_SECRET")
        supervisor = os.getenv("SUPERVISOR_ENDPOINT", "PJSIP/1002")
        sales = os.getenv("SALES_ENDPOINT", "Local/sales@ming-transfer/n")
        if not os.getenv("DEEPGRAM_API_KEY"):
            raise ValueError("Falta DEEPGRAM_API_KEY")
        tts = remembered(aura(http))
        stt = os.getenv("DEEPGRAM_STT") or "nova-3"
        if stt not in STT:
            raise ValueError(f"DEEPGRAM_STT debe ser uno de: {', '.join(STT)}")
        logging.info("Reconocimiento de voz: %s", stt)
        calls = {}
        hung_up = set()

        async def run_call(channel_id, line):
            scenario = "staff" if line == "staff" else None
            record = CallRecord(
                http, control_url, str(uuid4()), stt, secret, scenario
            )
            call = Call(channel_id, pbx, record, STT[stt], tts, supervisor, sales)
            outcome, detail = "failed", None
            try:
                await call.run()
                outcome = "ended"
            except Exception:
                logging.exception("Error de voz en la llamada %s", record.id)
            finally:
                # Ignore our own subsequent StasisEnd during hangup/teardown.
                calls.pop(channel_id, None)
                if channel_id in hung_up:
                    hung_up.discard(channel_id)
                    outcome = "ended"
                # Free the caller first: recording can wait on a Worker that is down.
                if outcome == "ended":
                    await pbx.release(f"channels/{channel_id}")
                elif await pbx.to_operator(channel_id):
                    detail = "Llamada devuelta a la centralita para la operadora"
                try:
                    if not call.transferred:
                        await record.event(outcome, detail)
                except (ClientError, TimeoutError):
                    logging.exception("Error al registrar el cierre de %s", record.id)

        def inbound(channel_id, line):
            if channel_id not in calls:
                calls[channel_id] = asyncio.create_task(run_call(channel_id, line))

        def hangup(channel_id):
            task = calls.get(channel_id)
            if task and not task.cancelling():
                hung_up.add(channel_id)
                task.cancel()

        while True:
            try:
                await pbx.listen(inbound, hangup)
            except (ClientError, TimeoutError):
                logging.warning("ARI sin conexión, reintentando en dos segundos")
            finally:
                active = list(calls.values())
                for task in active:
                    if not task.cancelling():
                        task.cancel()
                await asyncio.gather(*active, return_exceptions=True)
            await asyncio.sleep(2)


async def main():
    task = asyncio.create_task(serve())
    asyncio.get_running_loop().add_signal_handler(signal.SIGTERM, task.cancel)
    try:
        await task
    except asyncio.CancelledError:
        pass


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    asyncio.run(main())
