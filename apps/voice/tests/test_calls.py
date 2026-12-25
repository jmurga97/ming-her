import asyncio
import unittest
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock

from aiohttp import ClientResponseError

from calls import Call


class PBX:
    def __init__(self):
        self.held = False
        self.peer = None
        self.bridged = None
        self.unavailable = False
        self.answered = asyncio.Event()
        self.answered.set()
        self.dials = []
        self.log = []

    async def request(self, method, path):
        if path.endswith("/moh"):
            self.held = method == "POST"
            self.log.append("music" if self.held else "music stopped")

    @asynccontextmanager
    async def dial(self, endpoint):
        self.dials.append((endpoint, self.held))
        self.log.append("ringing")
        try:
            await self.answered.wait()
            if self.unavailable:
                raise TimeoutError("No answer")
            self.log.append("answered")
            self.peer = SimpleNamespace(id=endpoint, ended=asyncio.Event())
            yield self.peer
        finally:
            # Releasing a channel is a request: whoever stops the call has to wait for it.
            await asyncio.sleep(0)
            self.peer = None
            self.log.append("released")

    @asynccontextmanager
    async def bridge(self, caller, peer):
        assert not self.held
        self.bridged = (caller, peer)
        self.log.append("bridged")
        try:
            yield
        finally:
            self.bridged = None


class CallTest(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.pbx = PBX()
        self.record = AsyncMock()
        self.record.id = "call"
        self.record.start.return_value = {"text": "Bienvenida"}
        self.lines = []
        self.interruptible = {}
        self.events = []
        self.during_notice = AsyncMock()
        self.record.event.side_effect = self.event
        self.call = Call(
            "cliente", self.pbx, self.record, None, None, "supervisor", "ventas"
        )
        self.call.talk = self.talk

    async def event(self, kind, detail=None):
        self.events.append(kind)
        self.pbx.log.append(kind)
        if kind == "transferred":
            self.assertEqual(self.pbx.bridged, ("cliente", "ventas"))
            self.pbx.peer.ended.set()
        if kind.endswith("_failed"):
            return {"command": {"type": "speak", "text": "No disponible"}}

    @asynccontextmanager
    async def talk(self, who):
        queue = asyncio.Queue()
        queue.put_nowait("Consulta" if who == "cliente" else "Sí, datos correctos")

        async def next_turn(silence):
            if queue.empty():
                raise TimeoutError
            return queue.get_nowait()

        async def finish_turns():
            while not queue.empty():
                yield queue.get_nowait()

        async def say(line, *, interruptible=False):
            if line:
                self.assertEqual(self.pbx.held, who == "supervisor")
                self.lines.append((who, line))
                self.interruptible[line] = interruptible
            if line == "Le paso con ventas":
                await self.during_notice()
                self.pbx.log.append("notice played")
            return "interrupted" if line == "Bienvenida" else "played"

        try:
            yield SimpleNamespace(
                wait_ms=700, turns=queue, say=say, next_turn=next_turn, finish_turns=finish_turns
            )
        finally:
            await asyncio.sleep(0)
            self.pbx.log.append("audio closed")

    async def test_private_review_and_resume_after_manual_decision(self):
        self.record.turn.side_effect = [
            {
                "type": "consult",
                "text": "Un momento",
                "brief": "Verifique el justificante",
            },
            {"type": "none", "text": "", "brief": "¿Es correcto?"},
            {"type": "end", "text": "Gracias"},
        ]
        self.record.call.side_effect = [
            {"status": "reviewing"},
            {"status": "approved", "lastReply": "Tramitaremos en quince minutos"},
        ]
        await self.call.run()
        self.assertEqual(self.events, ["held", "supervisor_contacted", "resumed"])
        self.assertEqual(self.pbx.dials, [("supervisor", True)])
        self.assertEqual(
            self.lines,
            [
                ("cliente", "Bienvenida"),
                ("cliente", "Un momento"),
                ("supervisor", "Verifique el justificante"),
                ("supervisor", "¿Es correcto?"),
                ("cliente", "Tramitaremos en quince minutos"),
                ("cliente", "Gracias"),
            ],
        )
        self.assertIn(
            (("Sí, datos correctos", "supervisor", "played", 700), {}),
            self.record.turn.await_args_list,
        )
        self.assertTrue(self.interruptible["Bienvenida"])
        self.assertFalse(self.interruptible["Tramitaremos en quince minutos"])
        self.assertFalse(self.pbx.held)
        self.assertIsNone(self.pbx.peer)

    async def test_lookup_waits_on_hold_and_comes_back_with_the_answer(self):
        async def lookup():
            self.assertTrue(self.pbx.held)
            return {"type": "speak", "text": "Hay tres modelos"}

        self.record.lookup.side_effect = lookup
        self.record.turn.side_effect = [
            {"type": "lookup", "text": "Déjeme consultarlo"},
            {"type": "end", "text": "Gracias"},
        ]
        await self.call.run()
        self.assertEqual(
            [line for _, line in self.lines],
            ["Bienvenida", "Déjeme consultarlo", "Hay tres modelos", "Gracias"],
        )
        self.assertFalse(self.pbx.held)

    async def test_timeout_and_approval_racing_timeout(self):
        self.pbx.unavailable = True
        self.pbx.held = True
        self.assertEqual(await self.call.review("Pregunta"), ("No disponible", False))
        self.assertEqual(self.events, ["consult_failed"])
        self.record.event.side_effect = ClientResponseError(None, (), status=409)
        self.record.call.return_value = {
            "status": "declined",
            "lastReply": "No validado",
        }
        self.assertEqual(await self.call.review("Pregunta"), ("No validado", True))

    async def test_transfer_acknowledged_after_bridge_and_cleaned_up(self):
        self.record.turn.return_value = {
            "type": "transfer",
            "destination": "sales",
            "text": "Le paso con ventas",
        }
        await self.call.run()
        self.assertEqual(self.events, ["transferred"])
        self.assertIsNone(self.pbx.bridged)
        self.assertIsNone(self.pbx.peer)
        self.assertTrue(self.call.transferred)

    def transfer_to_sales(self):
        self.record.turn.side_effect = [
            {
                "type": "transfer",
                "destination": "sales",
                "text": "Le paso con ventas",
            },
            {"type": "end", "text": "Gracias"},
        ]

    async def test_early_answer_waits_for_the_notice_and_skips_the_music(self):
        async def notice():
            while not self.pbx.peer:
                await asyncio.sleep(0)
            self.assertIsNone(self.pbx.bridged)
            self.assertEqual(self.events, [])

        self.during_notice.side_effect = notice
        self.transfer_to_sales()
        async with asyncio.timeout(1):
            await self.call.run()
        self.assertEqual(
            self.pbx.log,
            [
                "ringing",
                "answered",
                "notice played",
                "audio closed",
                "bridged",
                "transferred",
                "released",
            ],
        )

    async def test_late_answer_hears_music_only_after_the_notice(self):
        self.pbx.answered.clear()
        request = self.pbx.request

        async def answer_on_hold(method, path):
            await request(method, path)
            if self.pbx.held:
                self.pbx.answered.set()

        async def notice():
            while "ringing" not in self.pbx.log:
                await asyncio.sleep(0)

        self.pbx.request = answer_on_hold
        self.during_notice.side_effect = notice
        self.transfer_to_sales()
        async with asyncio.timeout(1):
            await self.call.run()
        self.assertEqual(
            self.pbx.log,
            [
                "ringing",
                "notice played",
                "audio closed",
                "music",
                "answered",
                "music stopped",
                "bridged",
                "transferred",
                "released",
            ],
        )

    async def test_answer_then_hangup_during_the_notice_rejoins_caller(self):
        async def notice():
            while not self.pbx.peer:
                await asyncio.sleep(0)
            self.pbx.peer.ended.set()

        self.during_notice.side_effect = notice
        self.transfer_to_sales()
        async with asyncio.timeout(1):
            await self.call.run()
        self.assertEqual(
            self.pbx.log[:6],
            [
                "ringing",
                "answered",
                "notice played",
                "audio closed",
                "released",
                "transfer_failed",
            ],
        )
        self.assertNotIn("bridged", self.pbx.log)
        self.assertIn(("cliente", "No disponible"), self.lines)
        self.assertFalse(self.call.transferred)

    async def test_failed_dial_during_the_notice_does_not_cut_it(self):
        async def notice():
            while "released" not in self.pbx.log:
                await asyncio.sleep(0)

        self.pbx.unavailable = True
        self.during_notice.side_effect = notice
        self.transfer_to_sales()
        async with asyncio.timeout(1):
            await self.call.run()
        self.assertEqual(
            self.pbx.log[:5],
            ["ringing", "released", "notice played", "audio closed", "transfer_failed"],
        )
        self.assertIn(("cliente", "No disponible"), self.lines)
        self.assertFalse(self.call.transferred)

    async def test_failed_bridge_releases_the_leg_before_rejoining_caller(self):
        self.pbx.bridge = Mock(side_effect=ConnectionError("Sin puente"))
        self.transfer_to_sales()
        await self.call.run()
        self.assertEqual(self.events, ["transfer_failed"])
        self.assertLess(
            self.pbx.log.index("released"), self.pbx.log.index("transfer_failed")
        )
        self.assertFalse(self.call.transferred)

    async def test_leaving_during_the_notice_stops_the_ringing(self):
        for exit_error in (asyncio.CancelledError, ConnectionError):
            for answered in (False, True):
                with self.subTest(exit=exit_error.__name__, answered=answered):
                    self.pbx.log.clear()
                    self.pbx.answered.clear()
                    if answered:
                        self.pbx.answered.set()
                    ready = asyncio.Event()

                    async def notice():
                        while ("answered" if answered else "ringing") not in self.pbx.log:
                            await asyncio.sleep(0)
                        ready.set()
                        if exit_error is ConnectionError:
                            raise ConnectionError("El canal de audio se cerró")
                        await asyncio.Future()

                    self.during_notice.side_effect = notice
                    self.transfer_to_sales()
                    task = asyncio.create_task(self.call.run())
                    await asyncio.wait_for(ready.wait(), timeout=1)
                    if exit_error is asyncio.CancelledError:
                        task.cancel()
                    with self.assertRaises(exit_error):
                        await task
                    # Already released when run() returns, before the operator fallback.
                    self.assertEqual(self.pbx.log[-1], "released")
                    self.assertNotIn("bridged", self.pbx.log)
                    self.assertEqual(self.events, [])

    async def test_hangup_on_hold_stops_the_ringing(self):
        self.pbx.answered.clear()
        self.transfer_to_sales()
        task = asyncio.create_task(self.call.run())
        async with asyncio.timeout(1):
            while not self.pbx.held:
                await asyncio.sleep(0)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertEqual(self.pbx.log[-2:], ["music stopped", "released"])
        self.assertEqual(self.events, [])

    async def test_operator_transfer_silence_and_delivery(self):
        self.record.turn.return_value = {
            "type": "speak",
            "text": "¿Quiere que le pase con una persona?",
        }
        silent = iter(
            [
                {"type": "speak", "text": "¿Sigue ahí?"},
                {"type": "transfer", "destination": "operator", "text": "Le paso"},
            ]
        )

        async def event(kind, detail=None):
            if kind == "silence":
                self.events.append(kind)
                return {"command": next(silent)}
            if kind == "transferred":
                self.assertEqual(self.pbx.bridged, ("cliente", "supervisor"))
                self.pbx.peer.ended.set()
            self.events.append(kind)

        self.record.event.side_effect = event
        await self.call.run()
        self.assertEqual(self.events, ["silence", "silence", "transferred"])
        self.record.turn.assert_awaited_once_with(
            "Consulta", "caller", "interrupted", 700
        )

    async def test_unanswered_transfer_rejoins_caller(self):
        self.pbx.unavailable = True
        self.record.turn.side_effect = [
            {"type": "transfer", "destination": "sales", "text": "Un momento"},
            {"type": "end", "text": "Gracias"},
        ]
        await self.call.run()
        self.assertEqual(self.events, ["transfer_failed"])
        self.assertIn(("cliente", "No disponible"), self.lines)
        self.assertFalse(self.call.transferred)

    async def test_hangup_during_private_consult_releases_both_legs(self):
        contacted = asyncio.Event()
        self.record.turn.return_value = {
            "type": "consult",
            "text": "Espere",
            "brief": "Verifique",
        }

        async def pending():
            contacted.set()
            await asyncio.Future()

        self.record.call.side_effect = pending
        task = asyncio.create_task(self.call.run())
        await asyncio.wait_for(contacted.wait(), timeout=1)
        self.assertTrue(self.pbx.held)
        self.assertIsNotNone(self.pbx.peer)
        task.cancel()
        with self.assertRaises(asyncio.CancelledError):
            await task
        self.assertIsNone(self.pbx.peer)
        self.assertFalse(self.pbx.held)
        self.assertNotIn("resumed", self.events)
