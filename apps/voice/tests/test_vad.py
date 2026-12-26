import unittest

from speech import RATE, silero


class SharedVADTest(unittest.TestCase):
    def test_analyzers_share_the_session_but_not_the_state(self):
        first = silero.SileroVADAnalyzer(sample_rate=RATE)
        second = silero.SileroVADAnalyzer(sample_rate=RATE)
        for analyzer in (first, second):
            analyzer.set_sample_rate(RATE)
        tone = b"\x00\x40\x00\xc0" * (first.num_frames_required() // 2)
        heard = [float(first.voice_confidence(tone)[0]) for _ in range(3)]

        self.assertIs(first._model.session, second._model.session)
        self.assertIsNot(first._model, second._model)
        # What the first channel heard does not colour what the second one hears.
        again = [float(second.voice_confidence(tone)[0]) for _ in range(3)]
        self.assertEqual(heard, again)


if __name__ == "__main__":
    unittest.main()
