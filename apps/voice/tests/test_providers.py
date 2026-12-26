import unittest
from contextlib import aclosing
from unittest.mock import AsyncMock, MagicMock

from control import CallRecord
from providers import FixedLine, remembered, spoken_amounts


class SpokenAmountsTest(unittest.TestCase):
    def test_decimal_amounts_are_spelled_out(self):
        for written, spoken in {
            "REC-4831 por 286,40 €. ¿Coinciden?": "REC-4831 por 286 euros con 40 céntimos. ¿Coinciden?",
            "1.286,05 €": "1286 euros con 5 céntimos",
            "50,00 euros": "50 euros",
            "En 15 minutos, 20 personas": "En 15 minutos, 20 personas",
        }.items():
            self.assertEqual(spoken_amounts(written), spoken)


class RememberedTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.requests = []
        self.cut = False

    async def synthesize(self, text):
        self.requests.append(text)
        yield b"a" + text.encode()
        if self.cut:
            raise ConnectionError("Corte a mitad")
        yield b"b"

    async def hear(self, play, text):
        return [chunk async for chunk in play(text)]

    async def test_only_marked_lines_are_kept(self):
        play = remembered(self.synthesize)
        for text in (FixedLine("Hola"), "Elena debe 286,40 €"):
            first = await self.hear(play, text)
            self.assertEqual(await self.hear(play, text), first)
        self.assertEqual(self.requests, ["Hola"] + ["Elena debe 286,40 €"] * 2)

    async def test_unfinished_audio_is_not_kept(self):
        play = remembered(self.synthesize)
        line = FixedLine("Hola")
        self.cut = True
        with self.assertRaises(ConnectionError):
            await self.hear(play, line)
        self.cut = False
        async with aclosing(play(line)) as audio:
            await anext(audio)
        self.assertEqual(await self.hear(play, line), [b"aHola", b"b"])
        self.assertEqual(len(self.requests), 3)

    async def test_the_oldest_line_leaves_when_full(self):
        play = remembered(self.synthesize, limit=2)
        for text in ("uno", "dos", "tres", "tres", "dos", "uno"):
            await self.hear(play, FixedLine(text))
        self.assertEqual(self.requests, ["uno", "dos", "tres", "uno"])

    async def test_the_mark_comes_from_the_worker(self):
        http = MagicMock()
        response = http.request.return_value.__aenter__.return_value
        response.raise_for_status = MagicMock()
        record = CallRecord(http, "http://worker", "id", "nova-3")
        for command, kept in (
            ({"text": "Hola", "brief": "Elena", "fixed": True}, True),
            ({"text": "Hola", "brief": "Elena"}, False),
        ):
            response.json = AsyncMock(return_value={"command": command})
            received = await record.turn("sí", "caller")
            self.assertEqual(received["text"], "Hola")
            self.assertEqual(isinstance(received["text"], FixedLine), kept)
            self.assertNotIsInstance(received["brief"], FixedLine)
