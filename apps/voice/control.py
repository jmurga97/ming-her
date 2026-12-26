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


class CallRecord:
    def __init__(self, http, url, call_id, stt, secret=None, scenario=None):
        self.http = http
        self.url = f"{url.rstrip('/')}/voice/calls"
        self.id = call_id
        self.stt = stt
        self.headers = {"Authorization": f"Bearer {secret}"} if secret else {}
        # None: the scenario chosen in the panel for 7000.
        self.scenario = scenario

    async def request(self, method, path, data=None, timeout=RECORD, waits=2):
        # waits: how many times to sit through a Worker that never answers.
        # The same eventId on retry lets D1 recover a response lost after commit.
        for attempt in range(3):
            try:
                async with self.http.request(
                    method,
                    self.url + path,
                    json=data,
                    headers=self.headers,
                    timeout=timeout,
                ) as response:
                    response.raise_for_status()
                    return await response.json()
            except (ClientConnectionError, ClientResponseError, TimeoutError) as error:
                waits -= isinstance(error, TimeoutError)
                if attempt == 2 or not waits or (
                    isinstance(error, ClientResponseError) and error.status < 500
                ):
                    raise
                await asyncio.sleep(0.25 * (attempt + 1))

    async def start(self):
        data = {"id": self.id, "stt": self.stt}
        if self.scenario:
            data["scenario"] = self.scenario
        # The phone is still ringing: the operator is better than a second wait.
        result = await self.request("POST", "", data, waits=1)
        return result["command"]

    async def call(self):
        # A slow poll must not end a consultation with the supervisor on the line.
        return (await self.request("GET", "/" + self.id, waits=3))["call"]

    async def turn(self, text, speaker, delivery="played", wait_ms=None):
        # delivery: how much of the agent's previous line this person heard.
        data = {
            "eventId": str(uuid4()),
            "text": text,
            "speaker": speaker,
            "delivery": delivery,
            "waitMs": wait_ms,
        }
        # The caller waits in silence. During a review they have music.
        waits = 1 if speaker == "caller" else 2
        result = await self.request(
            "POST", f"/{self.id}/turns", data, timeout=TURN, waits=waits
        )
        return result["command"]

    async def lookup(self):
        data = {"eventId": str(uuid4())}
        result = await self.request(
            "POST", f"/{self.id}/lookup", data, timeout=LOOKUP, waits=1
        )
        return result["command"]

    async def event(self, kind, detail=None):
        data = {"kind": kind, "eventId": str(uuid4())}
        if detail:
            data["detail"] = detail
        # The caller has already gone: the closing record can wait for a Worker that recovers.
        closing = kind in ("ended", "failed")
        limits = {"timeout": TURN, "waits": 3} if closing else {}
        try:
            return await self.request("POST", f"/{self.id}/events", data, **limits)
        except (ClientError, TimeoutError):
            if kind != "transferred":
                raise
            # Two people are already talking: a lost record must not hang up on them.
            logging.exception("Transferencia de %s sin registrar", self.id)
