import asyncio
import math
import random
import struct
import unittest
from unittest.mock import patch

from pipecat.audio.vad import silero
from pipecat.audio.vad.silero import SileroVADAnalyzer
from pipecat.audio.vad.vad_analyzer import VADState

from providers import RATE
from speech import SileroOnnxModel


def vowels(seed):
    """Four seconds of 20 ms packets: an "a" that comes and goes over faint noise."""
    noise = random.Random(seed)
    formants = [[hz, 0, 0] for hz in (700, 1200, 2600)]
    phase = 0
    samples = []
    for i in range(4 * RATE):
        phase += (110 + 20 * seed) * (1 + 0.1 * math.sin(i / 1500)) / RATE
        pulse = noise.gauss(0, 20)
        if phase >= 1:
            phase -= 1
            pulse += 8000 * ((i / RATE + seed / 4) % 1.5 < 0.8)
        for formant in formants:
            hz, last, older = formant
            ring = 2 * 0.98 * math.cos(2 * math.pi * hz / RATE)
            formant[1:] = pulse + ring * last - 0.98**2 * older, last
        level = int(sum(last for _, last, _ in formants))
        samples.append(max(-32768, min(32767, level)))
    pcm = struct.pack(f"<{len(samples)}h", *samples)
    return [pcm[i : i + 640] for i in range(0, len(pcm), 640)]


def detector():
    analyzer = SileroVADAnalyzer(sample_rate=RATE)
    analyzer.set_sample_rate(RATE)
    heard = []
    score = analyzer.voice_confidence

    def record(buffer):
        confidence = score(buffer)
        heard.append(float(confidence[0]))
        return confidence

    analyzer.voice_confidence = record
    return analyzer, heard


async def detect(packets):
    analyzer, heard = detector()
    states = [await analyzer.analyze_audio(packet) for packet in packets]
    await analyzer.cleanup()
    return heard, states


class DetectorTest(unittest.IsolatedAsyncioTestCase):
    async def test_calls_share_the_model_but_not_their_voice(self):
        # Fails if Pipecat stops taking its model from the name speech.py replaces.
        with patch.object(
            silero.onnxruntime, "InferenceSession", side_effect=AssertionError
        ):
            detector()
        # Calls of different length: some hang up while the others go on.
        calls = [vowels(seed)[: 200 - 40 * seed] for seed in range(4)]
        with patch.object(silero, "SileroOnnxModel", SileroOnnxModel):
            alone = [await detect(packets) for packets in calls]
        together = await asyncio.gather(*(detect(packets) for packets in calls))
        self.assertEqual(together, alone)
        self.assertTrue(any(VADState.SPEAKING in states for _, states in alone))
