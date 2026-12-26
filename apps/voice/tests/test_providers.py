import asyncio
import unittest
from unittest.mock import patch

from aiohttp import ClientSession, ClientTimeout
from aiohttp.test_utils import TestServer
from aiohttp.web import Application, StreamResponse, post

from providers import aura, elevenlabs, spoken_amounts


class SpokenAmountsTest(unittest.TestCase):
    def test_decimal_amounts_are_spelled_out(self):
        for written, spoken in {
            "REC-4831 por 286,40 €. ¿Coinciden?": "REC-4831 por 286 euros con 40 céntimos. ¿Coinciden?",
            "1.286,05 €": "1286 euros con 5 céntimos",
            "50,00 euros": "50 euros",
            "En 15 minutos, 20 personas": "En 15 minutos, 20 personas",
        }.items():
            self.assertEqual(spoken_amounts(written), spoken)


class SlowDownloadTest(unittest.IsolatedAsyncioTestCase):
    async def test_speech_can_outlast_the_session_limit(self):
        async def speak(request):
            response = StreamResponse()
            await response.prepare(request)
            for _ in range(10):
                await response.write(bytes(3200))
                await asyncio.sleep(0.05)
            return response

        app = Application()
        app.add_routes([post("/", speak)])
        keys = {
            "DEEPGRAM_API_KEY": "test",
            "ELEVENLABS_API_KEY": "test",
            "ELEVENLABS_VOICE_ID": "test",
        }
        async with (
            TestServer(app) as server,
            ClientSession(timeout=ClientTimeout(total=0.2)) as http,
        ):
            to_server = http.post
            with (
                patch.dict("os.environ", keys),
                patch.object(
                    ClientSession,
                    "post",
                    lambda _, url, **options: to_server(server.make_url("/"), **options),
                ),
            ):
                for provider in (aura, elevenlabs):
                    with self.subTest(provider=provider.__name__):
                        received = 0
                        async for chunk in provider(http)("Mensaje"):
                            received += len(chunk)
                        self.assertEqual(received, 32000)
