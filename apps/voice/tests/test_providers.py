import unittest

from providers import cached, spoken_amounts


class SpokenAmountsTest(unittest.TestCase):
    def test_decimal_amounts_are_spelled_out(self):
        for written, spoken in {
            "REC-4831 por 286,40 €. ¿Coinciden?": "REC-4831 por 286 euros con 40 céntimos. ¿Coinciden?",
            "1.286,05 €": "1286 euros con 5 céntimos",
            "50,00 euros": "50 euros",
            "En 15 minutos, 20 personas": "En 15 minutos, 20 personas",
        }.items():
            self.assertEqual(spoken_amounts(written), spoken)


class CachedSynthesizerTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.asked = []

    async def synthesize(self, text):
        self.asked.append(text)
        yield text.encode()
        yield text.encode()

    async def hear(self, synthesize, text):
        return b"".join([chunk async for chunk in synthesize(text)])

    async def test_a_repeated_line_is_synthesized_once(self):
        synthesize = cached(self.synthesize)
        first = await self.hear(synthesize, "hola")

        self.assertEqual(await self.hear(synthesize, "hola"), first)
        self.assertEqual(self.asked, ["hola"])

    async def test_the_line_unused_for_longest_is_dropped(self):
        synthesize = cached(self.synthesize, max_bytes=4)
        for text in ("a", "b", "a", "c", "a", "b"):
            await self.hear(synthesize, text)

        self.assertEqual(self.asked, ["a", "b", "c", "b"])

    async def test_a_line_cut_short_is_not_kept(self):
        synthesize = cached(self.synthesize)
        stream = synthesize("hola")
        await anext(stream)
        await stream.aclose()

        self.assertEqual(await self.hear(synthesize, "hola"), b"holahola")
        self.assertEqual(self.asked, ["hola", "hola"])
