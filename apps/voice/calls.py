import asyncio
import logging
from contextlib import AsyncExitStack, asynccontextmanager

from aiohttp import ClientResponseError

from speech import conversation

SILENCE = 10
REVIEW = 90
AFTER_HANGUP = 30


class Call:
    def __init__(self, caller, pbx, record, stt, tts, supervisor, sales):
        self.caller = caller
        self.pbx = pbx
        self.record = record
        self.stt = stt
        self.tts = tts
        self.supervisor = supervisor
        # ponytail: the supervisor is also the operator until there is a staff directory.
        self.destinations = {"sales": sales, "operator": supervisor}
        self.transferred = False
        self.lookup = None

    @asynccontextmanager
    async def talk(self, channel_id):
        async with (
            self.pbx.media(channel_id) as socket,
            conversation(socket, self.stt, self.tts) as speech,
        ):
            yield speech

    @asynccontextmanager
    async def hold(self):
        path = f"channels/{self.caller}/moh"
        await self.pbx.request("POST", path)
        try:
            yield
        finally:
            await self.pbx.request("DELETE", path)

    async def review(self, brief):
        contacted = False
        now = asyncio.get_running_loop().time
        try:
            async with asyncio.timeout(REVIEW) as limit:
                async with self.pbx.dial(self.supervisor) as peer:
                    try:
                        async with self.talk(peer.id) as speech:
                            await speech.say(brief)
                            await self.record.event("supervisor_contacted")
                            contacted = True
                            # Ringing and the summary do not use up the time to decide.
                            limit.reschedule(now() + REVIEW)
                            delivery = "played"
                            while not peer.ended.is_set():
                                call = await self.record.call()
                                if call["status"] in ("approved", "declined"):
                                    async for text in speech.finish_turns():
                                        await self.record.turn(text, "supervisor")
                                    return call["lastReply"], True
                                try:
                                    text = await asyncio.wait_for(
                                        speech.turns.get(), timeout=0.8
                                    )
                                except TimeoutError:
                                    continue
                                try:
                                    command = await self.record.turn(
                                        text, "supervisor", delivery, speech.wait_ms
                                    )
                                except ClientResponseError as error:
                                    if error.status != 409:
                                        raise
                                else:
                                    delivery = await speech.say(
                                        command.get("brief", ""), interruptible=True
                                    )
                                    limit.reschedule(now() + REVIEW)
                    except Exception:
                        if not contacted or not peer.ended.is_set():
                            raise
                # The reviewer can finish the decision in the panel after hanging up.
                limit.reschedule(now() + AFTER_HANGUP)
                while True:
                    call = await self.record.call()
                    if call["status"] in ("approved", "declined"):
                        return call["lastReply"], True
                    await asyncio.sleep(0.8)
        except Exception as error:
            logging.warning(
                "Consulta %s interrumpida: %s", self.record.id, type(error).__name__
            )
            try:
                result = await self.record.event(
                    "consult_failed", "Sin resolución disponible durante la consulta"
                )
            except ClientResponseError as conflict:
                if conflict.status != 409:
                    raise
                call = await self.record.call()
                if call["status"] not in ("approved", "declined"):
                    raise
                return call["lastReply"], True
            return result["command"]["text"], False

    async def transfer(self, destination):
        # The destination channel must survive MOH and the eventual two-party bridge.
        async with AsyncExitStack() as resources:
            try:
                async with self.hold():
                    peer = await resources.enter_async_context(
                        self.pbx.dial(self.destinations[destination])
                    )
                await resources.enter_async_context(
                    self.pbx.bridge(self.caller, peer.id)
                )
            except Exception:
                result = await self.record.event(
                    "transfer_failed", f"Sin respuesta en {destination}"
                )
                return result["command"]["text"]
            self.transferred = True
            await self.record.event("transferred")
            await peer.ended.wait()
        return None

    async def run(self):
        try:
            await self.converse()
        finally:
            if self.lookup:
                self.lookup.cancel()
                await asyncio.gather(self.lookup, return_exceptions=True)

    async def converse(self):
        command = await self.record.start()
        await self.pbx.request("POST", f"channels/{self.caller}/answer")
        first_line = command["text"]
        opening = True
        resume = False
        while True:
            async with self.talk(self.caller) as speech:
                # A "hello?" after the music must not cut off the news.
                delivery = await speech.say(first_line, interruptible=opening)
                opening = False
                if resume:
                    await self.record.event("resumed")
                    resume = False
                while True:
                    try:
                        text = await speech.next_turn(SILENCE)
                    except TimeoutError:
                        command = (await self.record.event("silence"))["command"]
                    else:
                        command = await self.record.turn(
                            text, "caller", delivery, speech.wait_ms
                        )
                    if command["type"] == "lookup":
                        # Ming Brain is slow: ask while the notice plays.
                        self.lookup = asyncio.create_task(self.record.lookup())
                    delivery = await speech.say(
                        command["text"], interruptible=command["type"] == "speak"
                    )
                    if command["type"] in ("consult", "lookup", "transfer", "end"):
                        break
            if command["type"] == "end":
                return
            if command["type"] == "lookup":
                if not self.lookup.done():
                    async with self.hold():
                        await asyncio.wait([self.lookup])
                first_line = (await self.lookup)["text"]
            elif command["type"] == "consult":
                async with self.hold():
                    await self.record.event("held")
                    first_line, resume = await self.review(command["brief"])
            elif command.get("destination") in self.destinations:
                first_line = await self.transfer(command["destination"])
                if self.transferred:
                    return
            else:
                raise ValueError("Destino de la política desconocido")
