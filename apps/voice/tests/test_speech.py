import asyncio
import random
import selectors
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
from speech import Speech, SpeechEnd, conversation, turn_rules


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

    def played(self, correlation_id):
        def message():
            return {
                "event": "MEDIA_BUFFERING_COMPLETED",
                "correlation_id": correlation_id,
            }

        self.incoming.put_nowait(SimpleNamespace(type=WSMsgType.TEXT, json=message))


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


class AsteriskSocket(Socket):
    """chan_websocket: plays a 20 ms frame at a time and drops those above 1000."""

    def __init__(self):
        super().__init__()
        self.clock = asyncio.get_running_loop().time
        self.empty_at = 0
        self.sent = 0
        self.kept = bytearray()
        self.paused = False

    def queued(self):
        return (self.empty_at - self.clock()) / 0.02

    def event(self, delay, **event):
        message = SimpleNamespace(type=WSMsgType.TEXT, json=lambda: event)
        loop = asyncio.get_running_loop()
        loop.call_later(delay, self.incoming.put_nowait, message)

    async def send_bytes(self, data):
        self.sent += len(data)
        for start in range(0, len(data), 640):
            if self.queued() < 1000:
                self.kept += data[start : start + 640]
                self.empty_at = max(self.empty_at, self.clock()) + 0.02
        if self.queued() >= 900 and not self.paused:
            self.paused = True
            self.event(0, event="MEDIA_XOFF")
            asyncio.get_running_loop().call_later(
                (self.queued() - 800) * 0.02, self.resume
            )

    def resume(self):
        self.paused = False
        self.event(0, event="MEDIA_XON")

    async def send_json(self, data):
        await super().send_json(data)
        if data["command"] == "STOP_MEDIA_BUFFERING":
            self.event(
                max(0, self.empty_at - self.clock()),
                event="MEDIA_BUFFERING_COMPLETED",
                correlation_id=data["correlation_id"],
            )


class SkipWaiting(selectors.DefaultSelector):
    """Jumps the clock to the next timer, so that minutes of speech take no time."""

    skipped = 0

    def select(self, timeout=None):
        self.skipped += max(0, timeout or 0)
        return super().select(0)


def without_waiting(test):
    selector = SkipWaiting()
    loop = asyncio.SelectorEventLoop(selector)
    clock = loop.time
    loop.time = lambda: clock() + selector.skipped
    with asyncio.Runner(loop_factory=lambda: loop) as runner:
        return runner.run(test)


class LongSpeechTest(unittest.TestCase):
    def test_every_byte_of_a_long_line_is_played(self):
        async def play(seconds, late):
            speech_audio = random.Random(0).randbytes(seconds * 32000)

            async def synthesize(_):
                for start in range(0, len(speech_audio), 3200):
                    # Speech that stalls must not count as heard.
                    if late and start == 32000:
                        await asyncio.sleep(late)
                    yield speech_audio[start : start + 3200]

            socket = AsteriskSocket()
            speech = Speech(socket, synthesize)
            receiver = asyncio.create_task(speech.receive(None))
            self.assertEqual(await speech.say("Mensaje"), "played")
            self.assertEqual(bytes(socket.kept), speech_audio)
            receiver.cancel()

        for seconds, late in ((9, 0), (30, 0), (80, 0), (40, 20)):
            with self.subTest(seconds=seconds, late=late):
                without_waiting(play(seconds, late))

    def test_interruption_while_the_line_is_held_back(self):
        async def interrupt():
            async def synthesize(_):
                for _ in range(600):
                    yield bytes(3200)

            socket = AsteriskSocket()
            speech = Speech(socket, synthesize)
            speaking = asyncio.create_task(speech.say("Mensaje", interruptible=True))
            await asyncio.sleep(5)
            # Five seconds heard, ten waiting in Asterisk and the rest still here.
            self.assertAlmostEqual(socket.sent / 32000, 15, delta=0.2)
            speech.start_turn()
            async with asyncio.timeout(0.1):
                self.assertEqual(await speaking, "interrupted")
            self.assertEqual(socket.commands[-1], {"command": "FLUSH_MEDIA"})

        without_waiting(interrupt())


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
