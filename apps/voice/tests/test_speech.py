import asyncio
import random
import unittest
from types import SimpleNamespace
from unittest.mock import AsyncMock, patch

from aiohttp import WSMsgType
from pipecat.audio.vad.vad_analyzer import VADAnalyzer
from pipecat.frames.frames import (
    InputAudioRawFrame,
    InterimTranscriptionFrame,
    TranscriptionFrame,
    VADUserStartedSpeakingFrame,
    VADUserStoppedSpeakingFrame,
)
from pipecat.processors.frame_processor import FrameProcessor

from providers import STT
from speech import SpeechEnd, conversation, turn_rules


class Socket:
    def __init__(self):
        self.incoming = asyncio.Queue()
        self.commands = []
        self.audio = []

    def __aiter__(self):
        return self

    async def __anext__(self):
        return await self.incoming.get()

    async def send_bytes(self, data):
        self.audio.append(data)

    async def send_json(self, data):
        self.commands.append(data)

    def audio_in(self, data=bytes(640)):
        self.incoming.put_nowait(SimpleNamespace(type=WSMsgType.BINARY, data=data))

    def event(self, name, **data):
        message = {"event": name, **data}
        self.incoming.put_nowait(
            SimpleNamespace(type=WSMsgType.TEXT, json=lambda: message)
        )

    def played(self, correlation_id):
        self.event("MEDIA_BUFFERING_COMPLETED", correlation_id=correlation_id)


class SyntheticSTT(FrameProcessor):
    def __init__(self):
        super().__init__()
        self.packets = 0

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        await self.push_frame(frame, direction)
        if isinstance(frame, InputAudioRawFrame):
            self.packets += 1
            if self.packets == 1:
                await self.push_frame(InterimTranscriptionFrame("la pri", "", ""))
            else:
                await self.push_frame(
                    TranscriptionFrame("la prima", "", "", finalized=True)
                )


class SlowSTT(SyntheticSTT):
    """Connects when told to, as Deepgram does: setup() holds the pipeline."""

    def __init__(self):
        super().__init__()
        self.connected = asyncio.Event()
        self.heard = []

    async def setup(self, setup):
        await super().setup(setup)
        await self.connected.wait()

    async def process_frame(self, frame, direction):
        if isinstance(frame, InputAudioRawFrame):
            self.heard.append(frame.audio)
        await super().process_frame(frame, direction)


class RefusedSTT(SlowSTT):
    async def setup(self, setup):
        await FrameProcessor.setup(self, setup)
        await self.connected.wait()
        await self.push_error(error_msg="401")
        await asyncio.Event().wait()


class WordlessSTT(FrameProcessor):
    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        await self.push_frame(frame, direction)


class LoudnessVAD(VADAnalyzer):
    """Any loud packet counts as voice, as a cough does for Silero."""

    heard = 0

    def num_frames_required(self):
        return 320

    def voice_confidence(self, buffer):
        LoudnessVAD.heard += any(buffer)
        return float(any(buffer))


async def tone(_):
    yield bytes(640)


class SpeechTest(unittest.IsolatedAsyncioTestCase):
    async def test_end_of_speech_and_turn_owner(self):
        speech = SimpleNamespace(quiet_at=1)
        end = SpeechEnd(speech)
        end.push_frame = AsyncMock()
        await end.process_frame(VADUserStartedSpeakingFrame(), None)
        self.assertIsNone(speech.quiet_at)
        frame = VADUserStoppedSpeakingFrame(stop_secs=0.2, timestamp=10)
        await end.process_frame(frame, None)
        self.assertEqual(speech.quiet_at, 9.8)
        with patch.dict("os.environ", {"DEEPGRAM_API_KEY": "test"}):
            rules = {name: type(turn_rules(stt())).__name__ for name, stt in STT.items()}
        self.assertEqual(
            rules, {"nova-3": "UserTurnStrategies", "flux": "ExternalUserTurnStrategies"}
        )

    async def test_pcm_stream_final_turn_and_confirmed_playout(self):
        async def synthesize(_):
            yield bytes(640)

        socket = Socket()
        async with (
            asyncio.timeout(10),
            conversation(socket, SyntheticSTT, synthesize) as speech,
        ):
            socket.audio_in()
            with self.assertRaises(TimeoutError):
                await asyncio.wait_for(speech.turns.get(), timeout=0.8)
            socket.audio_in()
            self.assertEqual(await speech.turns.get(), "la prima")
            speaking = asyncio.create_task(speech.say("Mensaje"))
            while len(socket.commands) < 2:
                await asyncio.sleep(0)
            self.assertEqual(
                [x["command"] for x in socket.commands],
                ["START_MEDIA_BUFFERING", "STOP_MEDIA_BUFFERING"],
            )
            self.assertEqual(socket.audio, [bytes(640)])
            socket.played("otra-locucion")
            await asyncio.sleep(0)
            self.assertFalse(speaking.done())
            socket.played(socket.commands[-1]["correlation_id"])
            await speaking
            self.assertEqual(speaking.result(), "played")

    async def test_wordless_noise_does_not_cut_the_agent(self):
        socket = Socket()
        cough = random.Random(0).randbytes(640)
        with patch("speech.SileroVADAnalyzer", LoudnessVAD):
            async with (
                asyncio.timeout(10),
                conversation(socket, WordlessSTT, tone) as speech,
            ):
                speaking = asyncio.create_task(
                    speech.say("Mensaje", interruptible=True)
                )
                # The volume meter needs 400 ms of audio before it reacts.
                for index in range(75):
                    socket.audio_in(cough if 30 <= index < 60 else bytes(640))
                    await asyncio.sleep(0.02)
                self.assertGreater(LoudnessVAD.heard, 20)
                self.assertFalse(speaking.done())
                self.assertFalse(speech.speaking)
                socket.played(socket.commands[-1]["correlation_id"])
                self.assertEqual(await speaking, "played")

    async def test_words_interrupt_and_report_what_was_heard(self):
        socket = Socket()
        async with (
            asyncio.timeout(10),
            conversation(socket, SyntheticSTT, tone) as speech,
        ):
            speaking = asyncio.create_task(speech.say("Mensaje", interruptible=True))
            while len(socket.commands) < 2:
                await asyncio.sleep(0)
            socket.audio_in()
            self.assertEqual(await speaking, "interrupted")
            self.assertEqual(socket.commands[-1], {"command": "FLUSH_MEDIA"})
            # Still talking: the reply is withheld and it does not count as silence.
            sent = len(socket.commands)
            self.assertEqual(await speech.say("Tarde", interruptible=True), "unheard")
            waiting = asyncio.create_task(speech.next_turn(0.05))
            await asyncio.sleep(0.3)
            self.assertFalse(waiting.done())
            socket.audio_in()
            self.assertEqual(await waiting, "la prima")
            with self.assertRaises(TimeoutError):
                await speech.next_turn(0.05)
            # A turn that was already waiting predates the reply.
            speech.turns.put_nowait("otra cosa")
            self.assertEqual(await speech.say("Tarde", interruptible=True), "unheard")
            self.assertEqual(len(socket.commands), sent)

    async def test_the_agent_speaks_and_listens_while_the_recognizer_connects(self):
        socket, stt = Socket(), SlowSTT()
        async with (
            asyncio.timeout(10),
            conversation(socket, lambda: stt, tone) as speech,
        ):
            socket.event("MEDIA_XOFF")
            while speech.writable.is_set():
                await asyncio.sleep(0)
            speaking = asyncio.create_task(speech.say("Saludo"))
            await asyncio.sleep(0.05)
            self.assertEqual(socket.audio, [])
            socket.event("MEDIA_XON")
            while len(socket.commands) < 2:
                await asyncio.sleep(0)
            socket.played(socket.commands[-1]["correlation_id"])
            self.assertEqual(await speaking, "played")

            # The caller answers a deaf agent: it is not silence and nothing is lost.
            waiting = asyncio.create_task(speech.next_turn(0.5))
            said = [bytes([index]) * 640 for index in range(100)]
            for packet in said:
                socket.audio_in(packet)
            await asyncio.sleep(0.7)
            self.assertFalse(waiting.done())
            self.assertEqual(stt.heard, [])
            stt.connected.set()
            self.assertTrue((await waiting).startswith("la prima"))
            self.assertEqual(stt.heard, said)

    async def test_the_first_words_wait_for_the_listeners_audio(self):
        for sends_audio in (True, False):
            with self.subTest(sends_audio=sends_audio):
                socket = Socket()
                async with (
                    asyncio.timeout(10),
                    conversation(socket, WordlessSTT, tone) as speech,
                ):
                    speaking = asyncio.create_task(speech.say("Saludo"))
                    await asyncio.sleep(0.2)
                    self.assertEqual(socket.audio, [])
                    if sends_audio:
                        socket.audio_in()
                    await asyncio.sleep(0.1 if sends_audio else 0.5)
                    self.assertEqual(socket.audio, [bytes(640)])
                    socket.played(socket.commands[-1]["correlation_id"])
                    self.assertEqual(await speaking, "played")

    async def test_words_from_before_the_connection_interrupt_the_greeting(self):
        socket, stt = Socket(), SlowSTT()
        async with (
            asyncio.timeout(10),
            conversation(socket, lambda: stt, tone) as speech,
        ):
            speaking = asyncio.create_task(speech.say("Saludo", interruptible=True))
            while len(socket.commands) < 2:
                await asyncio.sleep(0)
            socket.audio_in()
            await asyncio.sleep(0.05)
            self.assertFalse(speaking.done())
            stt.connected.set()
            self.assertEqual(await speaking, "interrupted")
            self.assertEqual(socket.commands[-1], {"command": "FLUSH_MEDIA"})

    async def test_refusal_or_hangup_while_connecting_leaves_nothing_behind(self):
        async def call(stt, socket):
            async with conversation(socket, lambda: stt, tone) as speech:
                await speech.say("Saludo", interruptible=True)

        before = asyncio.all_tasks()
        for stt, error in (
            (RefusedSTT(), ExceptionGroup),
            (SlowSTT(), asyncio.CancelledError),
        ):
            with self.subTest(type(stt).__name__):
                socket = Socket()
                calling = asyncio.create_task(call(stt, socket))
                async with asyncio.timeout(3):
                    while len(socket.commands) < 2:
                        await asyncio.sleep(0)
                if isinstance(stt, RefusedSTT):
                    stt.connected.set()
                else:
                    calling.cancel()
                async with asyncio.timeout(3):
                    with self.assertRaises(error):
                        await calling
                await asyncio.sleep(0)
                self.assertEqual(asyncio.all_tasks(), before)
