import unittest

from providers import spoken_amounts


class SpokenAmountsTest(unittest.TestCase):
    def test_decimal_amounts_are_spelled_out(self):
        for written, spoken in {
            "REC-4831 por 286,40 €. ¿Coinciden?": "REC-4831 por 286 euros con 40 céntimos. ¿Coinciden?",
            "1.286,05 €": "1286 euros con 5 céntimos",
            "50,00 euros": "50 euros",
            "En 15 minutos, 20 personas": "En 15 minutos, 20 personas",
        }.items():
            self.assertEqual(spoken_amounts(written), spoken)
