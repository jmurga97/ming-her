"""Composition point for a Pipecat streaming STT and a 16 kHz PCM synthesizer."""

import asyncio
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


def cached(synthesize: Synthesizer, max_bytes=8_000_000) -> Synthesizer:
    """Keep the audio of repeated lines, so greetings and notices are synthesized once per process."""
    # A dict keeps insertion order: the first entry is the one unused for longest.
    lines: dict[str, list[bytes]] = {}
    held = 0

    async def replay(text: str):
        nonlocal held
        if chunks := lines.get(text):
            lines[text] = lines.pop(text)
            for chunk in chunks:
                # Let the media socket report a full queue between chunks.
                await asyncio.sleep(0)
                yield chunk
            return
        chunks = []
        async for chunk in synthesize(text):
            chunks.append(chunk)
            yield chunk
        # Only reached when the whole line arrived: a cut or failed one is not kept.
        size = sum(map(len, chunks))
        if not 0 < size <= max_bytes or text in lines:
            return
        lines[text] = chunks
        held += size
        while held > max_bytes:
            held -= sum(map(len, lines.pop(next(iter(lines)))))

    return replay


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
