import asyncio
import logging
from uuid import uuid4

from aiohttp import (
    ClientConnectionError,
    ClientError,
    ClientResponseError,
    ClientTimeout,
)

# Ming Brain can take a while to reason. The Worker gives up first, at 75 seconds.
LOOKUP = ClientTimeout(total=85)
# Jev, the quick search and the writer can add up to 19 seconds.
TURN = ClientTimeout(total=25)
# These only touch D1: milliseconds, or about a second under heavy load.
RECORD = ClientTimeout(total=6)
# During a review the caller has music and the supervisor is on the line: about 75 seconds.
REVIEW = (RECORD,) * 10


class CallRecord:
    def __init__(self, http, url, call_id, stt, secret=None, scenario=None):
        self.http = http
        self.url = f"{url.rstrip('/')}/voice/calls"
        self.id = call_id
        self.stt = stt
        self.headers = {"Authorization": f"Bearer {secret}"} if secret else {}
        # None: the scenario chosen in the panel for 7000.
        self.scenario = scenario

    async def request(self, method, path, data=None, limits=(RECORD, RECORD)):
        # limits: how long to wait, each time the Worker never answers.
        # The same eventId on retry lets D1 recover a response lost after commit.
        hung = failed = 0
        while True:
            try:
                async with self.http.request(
                    method,
                    self.url + path,
                    json=data,
                    headers=self.headers,
                    timeout=limits[hung],
                ) as response:
                    response.raise_for_status()
                    return await response.json()
            except (ClientConnectionError, ClientResponseError, TimeoutError) as error:
                if isinstance(error, TimeoutError):
                    hung += 1
                else:
                    failed += 1
                if hung == len(limits) or failed == 3 or (
                    isinstance(error, ClientResponseError) and error.status < 500
                ):
                    raise
                await asyncio.sleep(0.25 * (hung + failed))

    async def start(self):
        data = {"id": self.id, "stt": self.stt}
        if self.scenario:
            data["scenario"] = self.scenario
        result = await self.request("POST", "", data)
        return result["command"]

    async def call(self):
        return (await self.request("GET", "/" + self.id, limits=REVIEW))["call"]

    async def turn(self, text, speaker, delivery="played", wait_ms=None):
        # delivery: how much of the agent's previous line this person heard.
        data = {
            "eventId": str(uuid4()),
            "text": text,
            "speaker": speaker,
            "delivery": delivery,
            "waitMs": wait_ms,
        }
        # The caller waits in silence: the second try is short. It is enough to
        # recover a saved answer. During a review they have music.
        limits = (TURN, RECORD) if speaker == "caller" else (TURN,) * 3
        result = await self.request("POST", f"/{self.id}/turns", data, limits)
        return result["command"]

    async def lookup(self):
        data = {"eventId": str(uuid4())}
        result = await self.request(
            "POST", f"/{self.id}/lookup", data, (LOOKUP, RECORD)
        )
        return result["command"]

    async def event(self, kind, detail=None):
        data = {"kind": kind, "eventId": str(uuid4())}
        if detail:
            data["detail"] = detail
        limits = (RECORD, RECORD)
        if kind in ("held", "supervisor_contacted"):
            limits = REVIEW
        elif kind in ("ended", "failed"):
            # The caller has already gone: this can wait for a Worker that recovers.
            limits = (TURN,) * 3
        try:
            return await self.request("POST", f"/{self.id}/events", data, limits)
        except (ClientError, TimeoutError):
            if kind != "transferred":
                raise
            # Two people are already talking: a lost record must not hang up on them.
            logging.exception("Transferencia de %s sin registrar", self.id)
