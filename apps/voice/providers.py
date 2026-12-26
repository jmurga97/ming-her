"""Composition point for a Pipecat streaming STT and a 16 kHz PCM synthesizer."""

import os
import re
from collections.abc import AsyncIterator, Callable
from urllib.parse import quote

from aiohttp import ClientSession
from pipecat.services.deepgram.flux.stt import DeepgramFluxSTTService
from pipecat.services.deepgram.stt import DeepgramSTTService
from pipecat.transcriptions.language import Language

RATE = 16000
Synthesizer = Callable[[str], AsyncIterator[bytes]]


def deepgram():
    return DeepgramSTTService(
        api_key=os.environ["DEEPGRAM_API_KEY"],
        sample_rate=RATE,
        settings=DeepgramSTTService.Settings(
            model="nova-3",
            language=Language.ES,
            interim_results=True,
            punctuate=True,
        ),
    )


# Flux also decides when the person has finished, by what they say and not only by the pause.
def flux():
    return DeepgramFluxSTTService(
        api_key=os.environ["DEEPGRAM_API_KEY"],
        sample_rate=RATE,
        settings=DeepgramFluxSTTService.Settings(
            model="flux-general-multi", language_hints=[Language.ES]
        ),
    )


STT = {"nova-3": deepgram, "flux": flux}


def spoken_amounts(text: str) -> str:
    """Aura-2 ignores the decimal comma and reads 286,40 € as 28640."""

    def words(match):
        euros, cents = match[1].replace(".", ""), int(match[2])
        return f"{euros} euros" + (f" con {cents} céntimos" if cents else "")

    return re.sub(r"(\d[\d.]*),(\d{2})\s*(?:€|euros?\b)", words, text)


def aura(http: ClientSession) -> Synthesizer:
    headers = {"Authorization": f"Token {os.environ['DEEPGRAM_API_KEY']}"}
    params = {
        "model": os.getenv("DEEPGRAM_VOICE") or "aura-2-silvia-es",
        "encoding": "linear16",
        "sample_rate": str(RATE),
        # A WAV header would be heard as a click.
        "container": "none",
    }

    async def synthesize(text: str):
        async with http.post(
            "https://api.deepgram.com/v1/speak",
            headers=headers,
            params=params,
            json={"text": spoken_amounts(text)},
        ) as response:
            response.raise_for_status()
            async for chunk in response.content.iter_chunked(3200):
                yield chunk

    return synthesize


# Alternative voice: pass it instead of aura in main.py to compare both.
def elevenlabs(http: ClientSession) -> Synthesizer:
    voice = quote(os.environ["ELEVENLABS_VOICE_ID"], safe="")
    url = f"https://api.elevenlabs.io/v1/text-to-speech/{voice}/stream"
    headers = {"xi-api-key": os.environ["ELEVENLABS_API_KEY"]}

    async def synthesize(text: str):
        async with http.post(
            url,
            headers=headers,
            params={"output_format": "pcm_16000"},
            json={"text": text, "model_id": "eleven_flash_v2_5", "language_code": "es"},
        ) as response:
            response.raise_for_status()
            async for chunk in response.content.iter_chunked(3200):
                yield chunk

    return synthesize


class FixedLine(str):
    """Text the Worker marked as the same for every caller. Any edit gives a plain str."""


def remembered(synthesize: Synthesizer, limit=64) -> Synthesizer:
    """Keep the audio of fixed lines in memory. Other text can hold personal data."""
    recordings = {}

    async def play(text: str):
        if text in recordings:
            for chunk in recordings[text]:
                yield chunk
            return
        chunks = []
        async for chunk in synthesize(text):
            chunks.append(chunk)
            yield chunk
        # An error, a barge-in or a hangup leaves before this point.
        if isinstance(text, FixedLine) and any(chunks):
            if len(recordings) >= limit:
                recordings.pop(next(iter(recordings)))
            recordings[text] = chunks

    return play
