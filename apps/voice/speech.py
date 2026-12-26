import asyncio
import time
from contextlib import asynccontextmanager
from uuid import uuid4

from aiohttp import WSMsgType
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.frames.frames import (
    InputAudioRawFrame,
    VADUserStartedSpeakingFrame,
    VADUserStoppedSpeakingFrame,
)
from pipecat.pipeline.pipeline import Pipeline
from pipecat.pipeline.worker import PipelineParams, PipelineWorker
from pipecat.processors.aggregators.llm_context import LLMContext
from pipecat.processors.aggregators.llm_response_universal import (
    LLMUserAggregator,
    LLMUserAggregatorParams,
)
from pipecat.processors.frame_processor import FrameProcessor
from pipecat.services.deepgram.flux.stt import DeepgramFluxSTTService
from pipecat.turns.user_start.transcription_user_turn_start_strategy import (
    TranscriptionUserTurnStartStrategy,
)
from pipecat.turns.user_stop.speech_timeout_user_turn_stop_strategy import (
    SpeechTimeoutUserTurnStopStrategy,
)
from pipecat.turns.user_turn_strategies import (
    ExternalUserTurnStrategies,
    UserTurnStrategies,
)
from pipecat.workers.runner import WorkerRunner

from providers import RATE, Synthesizer

# A phone that sends nothing, as when muted, waits this long for the first words.
FIRST_AUDIO = 0.5


class Speech:
    def __init__(self, socket, synthesize: Synthesizer):
        self.socket = socket
        self.synthesize = synthesize
        self.turns = asyncio.Queue()
        # Set once the recognizer listens. The agent can already speak before.
        self.ready = asyncio.Event()
        # Set by the listener's first audio. Before it, a phone or its NAT can drop ours.
        self.audio_open = asyncio.Event()
        self.writable = asyncio.Event()
        self.writable.set()
        self.played = asyncio.Event()
        self.playback_id = None
        self.playback = None
        self.speaking = False
        self.interruptible = False
        self.audible = False
        self.quiet_at = None
        # Of the latest turn: from the last sound of speech to its final text.
        self.wait_ms = None

    async def receive(self, worker):
        asyncio.get_running_loop().call_later(FIRST_AUDIO, self.audio_open.set)
        async for message in self.socket:
            if message.type == WSMsgType.BINARY:
                self.audio_open.set()
                await worker.queue_frame(InputAudioRawFrame(message.data, RATE, 1))
            elif message.type == WSMsgType.TEXT:
                event = message.json()
                if event["event"] == "MEDIA_XOFF":
                    self.writable.clear()
                elif event["event"] == "MEDIA_XON":
                    self.writable.set()
                elif (
                    event["event"] == "MEDIA_BUFFERING_COMPLETED"
                    and event.get("correlation_id") == self.playback_id
                ):
                    self.played.set()
        raise ConnectionError("El canal de audio se cerró")

    def start_turn(self):
        self.speaking = True
        if self.interruptible and self.playback:
            self.playback.cancel()

    async def next_turn(self, silence):
        # Nobody is silent while the recognizer cannot hear them yet.
        await self.ready.wait()
        while True:
            try:
                return await asyncio.wait_for(self.turns.get(), timeout=silence)
            except TimeoutError:
                # A long sentence is not silence.
                if not self.speaking:
                    raise

    async def finish_turns(self):
        if self.speaking:
            try:
                yield await asyncio.wait_for(self.turns.get(), timeout=2)
            except TimeoutError:
                pass
        while not self.turns.empty():
            yield self.turns.get_nowait()

    async def say(self, text: str, *, interruptible=False):
        """Report what reached the listener: played, interrupted or unheard."""
        if interruptible and (self.speaking or not self.turns.empty()):
            return "unheard"
        if not text:
            return "played"
        self.interruptible = interruptible
        self.audible = False
        self.playback = asyncio.create_task(self.play(text))
        try:
            await self.playback
            return "played"
        except asyncio.CancelledError:
            if asyncio.current_task().cancelling():
                raise
            await self.socket.send_json({"command": "FLUSH_MEDIA"})
            return "interrupted" if self.audible else "unheard"
        finally:
            self.playback = None
            self.interruptible = False

    async def play(self, text):
        self.playback_id = str(uuid4())
        self.played.clear()
        async with asyncio.timeout(90):
            await self.socket.send_json({"command": "START_MEDIA_BUFFERING"})
            received = False
            async for chunk in self.synthesize(text):
                await self.audio_open.wait()
                await self.writable.wait()
                await self.socket.send_bytes(chunk)
                received |= bool(chunk)
                self.audible = received
            if not received:
                raise RuntimeError("El sintetizador devolvió audio vacío")
            await self.socket.send_json(
                {"command": "STOP_MEDIA_BUFFERING", "correlation_id": self.playback_id}
            )
            # Asterisk acknowledges playout. Closing the bridge at HTTP EOF clips the sentence.
            await self.played.wait()


class SpeechEnd(FrameProcessor):
    """Note when the voice stops, with the same detector for every recognizer."""

    def __init__(self, speech):
        super().__init__()
        self.speech = speech

    async def process_frame(self, frame, direction):
        await super().process_frame(frame, direction)
        if isinstance(frame, VADUserStartedSpeakingFrame):
            self.speech.quiet_at = None
        elif isinstance(frame, VADUserStoppedSpeakingFrame):
            self.speech.quiet_at = frame.timestamp - frame.stop_secs
        await self.push_frame(frame, direction)


def turn_rules(stt):
    # Speech cancels the playback itself. A pipeline interruption would also drop the
    # final text when it comes right behind the first words, as after a slow connection.
    if isinstance(stt, DeepgramFluxSTTService):
        return ExternalUserTurnStrategies(enable_interruptions=False)
    return UserTurnStrategies(
        # Words open a turn. With VAD a cough would cut the agent off.
        start=[TranscriptionUserTurnStartStrategy(enable_interruptions=False)],
        stop=[SpeechTimeoutUserTurnStopStrategy(user_speech_timeout=0.6)],
    )


@asynccontextmanager
async def conversation(socket, stt_factory, synthesize):
    speech = Speech(socket, synthesize)
    stt = stt_factory()
    user = LLMUserAggregator(
        LLMContext(),
        params=LLMUserAggregatorParams(
            vad_analyzer=SileroVADAnalyzer(sample_rate=RATE),
            user_turn_strategies=turn_rules(stt),
            empty_user_turn=None,
        ),
    )
    worker = PipelineWorker(
        Pipeline([stt, user, SpeechEnd(speech)]),
        params=PipelineParams(audio_in_sample_rate=RATE),
        enable_rtvi=False,
        idle_timeout_secs=None,
    )
    runner = WorkerRunner(handle_sigint=False)
    error = asyncio.Event()

    @user.event_handler("on_user_turn_started")
    async def on_start(_, strategy):
        speech.start_turn()

    @user.event_handler("on_user_turn_stopped")
    async def on_turn(_, strategy, message):
        speech.speaking = False
        if message.content and message.content.strip():
            quiet_at = speech.quiet_at
            # A bare "sí" can escape the detector: never time it from the sentence before.
            speech.quiet_at = None
            speech.wait_ms = quiet_at and max(0, round((time.time() - quiet_at) * 1000))
            speech.turns.put_nowait(message.content.strip())

    @worker.event_handler("on_pipeline_started")
    async def on_started(_, frame):
        speech.ready.set()

    @worker.event_handler("on_pipeline_error")
    async def on_error(_, frame):
        error.set()

    async def limit_start():
        async with asyncio.timeout(20):
            await speech.ready.wait()

    async def guard_pipeline():
        await error.wait()
        raise RuntimeError("Error del servicio de transcripción")

    await runner.add_workers(worker)
    async with asyncio.TaskGroup() as group:
        running = group.create_task(runner.run())
        helpers = [
            group.create_task(guard_pipeline()),
            group.create_task(limit_start()),
            # Until the recognizer connects, the worker keeps the audio in order.
            group.create_task(speech.receive(worker)),
        ]
        try:
            yield speech
        finally:
            for helper in helpers:
                helper.cancel()
            if not running.done():
                await runner.cancel()
