import json
import unittest
from contextlib import asynccontextmanager
from types import SimpleNamespace
from unittest.mock import AsyncMock, Mock, patch

from aiohttp import ClientResponseError, ServerDisconnectedError

from control import CallRecord


def refused(status):
    return ClientResponseError(None, (), status=status)


class RequestTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        self.sent = []
        sleep = patch("control.asyncio.sleep", AsyncMock())
        sleep.start()
        self.addCleanup(sleep.stop)

    def record(self, *answers):
        """A Worker that gives these answers in order, then a good one."""
        answers = iter(answers)

        @asynccontextmanager
        async def request(method, url, json, headers, timeout):
            self.sent.append((timeout.total, json))
            answer = next(answers, None)
            if answer:
                raise answer
            result = {"call": {"status": "reviewing"}, "command": {"type": "speak"}}
            yield SimpleNamespace(
                raise_for_status=Mock(), json=AsyncMock(return_value=result)
            )

        return CallRecord(SimpleNamespace(request=request), "http://worker", "id", "stt")

    async def test_a_worker_that_never_answers(self):
        cases = {
            "open": (lambda record: record.start(), [6, 6]),
            "caller turn": (lambda record: record.turn("Hola", "caller"), [25, 6]),
            "lookup": (lambda record: record.lookup(), [85, 6]),
            "event": (lambda record: record.event("silence"), [6, 6]),
            "held": (lambda record: record.event("held"), [6] * 10),
            "contacted": (lambda record: record.event("supervisor_contacted"), [6] * 10),
            "closing": (lambda record: record.event("ended"), [25, 25, 25]),
            "supervisor turn": (lambda record: record.turn("Sí", "supervisor"), [25, 25, 25]),
            "poll": (lambda record: record.call(), [6] * 10),
        }
        for name, (send, limits) in cases.items():
            with self.subTest(name):
                self.sent.clear()
                with self.assertRaises(TimeoutError):
                    await send(self.record(*[TimeoutError()] * 10))
                self.assertEqual([limit for limit, _ in self.sent], limits)

    async def test_one_hung_request_is_recovered_with_the_same_event(self):
        for send in (
            lambda record: record.start(),
            lambda record: record.turn("Hola", "caller"),
            lambda record: record.lookup(),
            lambda record: record.call(),
            lambda record: record.turn("Sí", "supervisor"),
            lambda record: record.event("supervisor_contacted"),
        ):
            self.sent.clear()
            await send(self.record(TimeoutError()))
            first, second = self.sent
            self.assertEqual(json.dumps(first[1]), json.dumps(second[1]))

    async def test_drops_and_server_errors_retry_with_the_same_event(self):
        for failure in (ServerDisconnectedError(), refused(500)):
            for send in (
                lambda record: record.start(),
                lambda record: record.turn("Hola", "caller"),
                lambda record: record.lookup(),
                lambda record: record.event("silence"),
            ):
                self.sent.clear()
                await send(self.record(failure, failure))
                self.assertEqual(len(self.sent), 3)
                self.assertEqual(len({json.dumps(sent) for sent in self.sent}), 1)

    async def test_rejected_requests_are_not_retried(self):
        with self.assertRaises(ClientResponseError):
            await self.record(refused(409)).event("silence")
        self.assertEqual(len(self.sent), 1)

    async def test_a_lost_record_does_not_end_a_transferred_call(self):
        for failure in (TimeoutError(), ServerDisconnectedError(), refused(500), refused(409)):
            with self.subTest(repr(failure)), self.assertLogs(level="ERROR"):
                await self.record(*[failure] * 3).event("transferred")
