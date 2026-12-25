import asyncio
import gc
import unittest
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock

from aiohttp import ClientResponseError

from calls import Call


class PBX:
    def __init__(self):
        self.held = False
        self.peer = None
        self.bridged = None
        self.unavailable = False

    async def request(self, method, path):
        if path.endswith("/moh"):
            self.held = method == "POST"

    @asynccontextmanager
    async def dial(self, endpoint):
        assert self.held
        if self.unavailable:
            raise TimeoutError("No answer")
        self.peer = SimpleNamespace(id=endpoint, ended=asyncio.Event())
        try:
            yield self.peer
        finally:
            self.peer = None

    @asynccontextmanager
    async def bridge(self, caller, peer):
        assert not self.held
        self.bridged = (caller, peer)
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
            if line == "Déjeme consultarlo":
                await self.during_notice()
            return "interrupted" if line == "Bienvenida" else "played"

        yield SimpleNamespace(
            wait_ms=700, turns=queue, say=say, next_turn=next_turn, finish_turns=finish_turns
        )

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
            await asyncio.sleep(0.01)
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

    async def test_lookup_starts_during_the_notice_and_can_skip_the_music(self):
        answered = asyncio.Event()

        async def lookup():
            answered.set()
            return {"type": "speak", "text": "Hay tres modelos"}

        async def notice():
            await asyncio.wait_for(answered.wait(), timeout=1)

        self.record.lookup.side_effect = lookup
        self.during_notice.side_effect = notice
        self.pbx.request = AsyncMock()
        self.record.turn.side_effect = [
            {"type": "lookup", "text": "Déjeme consultarlo"},
            {"type": "end", "text": "Gracias"},
        ]
        await self.call.run()
        self.assertIn(("cliente", "Hay tres modelos"), self.lines)
        self.assertFalse(self.interruptible["Déjeme consultarlo"])
        self.record.lookup.assert_awaited_once_with()
        self.pbx.request.assert_awaited_once_with("POST", "channels/cliente/answer")

    async def test_failed_lookup_surfaces_after_the_notice(self):
        finished = []

        async def notice():
            await asyncio.sleep(0.01)
            finished.append(True)

        self.record.lookup.side_effect = TimeoutError("Ming Brain")
        self.during_notice.side_effect = notice
        self.record.turn.return_value = {
            "type": "lookup",
            "text": "Déjeme consultarlo",
        }
        with self.assertRaisesRegex(TimeoutError, "Ming Brain"):
            await self.call.run()
        self.assertEqual(finished, [True])
        self.assertFalse(self.pbx.held)

    async def test_leaving_during_the_notice_cancels_the_lookup(self):
        self.record.turn.return_value = {
            "type": "lookup",
            "text": "Déjeme consultarlo",
        }
        leaks = []
        asyncio.get_running_loop().set_exception_handler(
            lambda _, context: leaks.append(context["message"])
        )
        for exit_error in (asyncio.CancelledError, ConnectionError):
            for failed in (False, True):
                with self.subTest(exit=exit_error.__name__, lookup_failed=failed):
                    started = asyncio.Event()
                    cancelled = []

                    async def lookup():
                        started.set()
                        if failed:
                            raise TimeoutError("Ming Brain")
                        try:
                            await asyncio.Future()
                        except asyncio.CancelledError:
                            cancelled.append(True)
                            raise

                    async def notice():
                        await started.wait()
                        if exit_error is ConnectionError:
                            raise ConnectionError("El canal de audio se cerró")
                        await asyncio.Future()

                    self.record.lookup.side_effect = lookup
                    self.during_notice.side_effect = notice
                    task = asyncio.create_task(self.call.run())
                    await asyncio.wait_for(started.wait(), timeout=1)
                    if exit_error is asyncio.CancelledError:
                        task.cancel()
                    with self.assertRaises(exit_error):
                        await task
                    self.assertEqual(cancelled, [] if failed else [True])
                    self.assertFalse(self.pbx.held)
                    self.call.lookup = None
                    gc.collect()
        self.assertEqual(leaks, [])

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
