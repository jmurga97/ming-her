import asyncio
from uuid import uuid4

from aiohttp import ClientConnectionError, ClientResponseError, ClientTimeout

from providers import FixedLine

# Ming Brain can take a while to reason. The Worker gives up first, at 75 seconds.
LOOKUP = ClientTimeout(total=85)


class CallRecord:
    def __init__(self, http, url, call_id, stt, secret=None, scenario=None):
        self.http = http
        self.url = f"{url.rstrip('/')}/voice/calls"
        self.id = call_id
        self.stt = stt
        self.headers = {"Authorization": f"Bearer {secret}"} if secret else {}
        # None: the scenario chosen in the panel for 7000.
        self.scenario = scenario

    async def request(self, method, path, data=None, **options):
        # The same eventId on retry lets D1 recover a response lost after commit.
        for attempt in range(3):
            try:
                async with self.http.request(
                    method, self.url + path, json=data, headers=self.headers, **options
                ) as response:
                    response.raise_for_status()
                    result = await response.json()
                command = result.get("command") or {}
                if command.get("fixed"):
                    command["text"] = FixedLine(command["text"])
                return result
            except (ClientConnectionError, ClientResponseError, TimeoutError) as error:
                if attempt == 2 or (
                    isinstance(error, ClientResponseError) and error.status < 500
                ):
                    raise
                await asyncio.sleep(0.25 * (attempt + 1))

    async def start(self):
        data = {"id": self.id, "stt": self.stt}
        if self.scenario:
            data["scenario"] = self.scenario
        result = await self.request("POST", "", data)
        return result["command"]

    async def call(self):
        return (await self.request("GET", "/" + self.id))["call"]

    async def turn(self, text, speaker, delivery="played", wait_ms=None):
        # delivery: how much of the agent's previous line this person heard.
        data = {
            "eventId": str(uuid4()),
            "text": text,
            "speaker": speaker,
            "delivery": delivery,
            "waitMs": wait_ms,
        }
        result = await self.request("POST", f"/{self.id}/turns", data)
        return result["command"]

    async def lookup(self):
        data = {"eventId": str(uuid4())}
        result = await self.request(
            "POST", f"/{self.id}/lookup", data, timeout=LOOKUP
        )
        return result["command"]

    async def event(self, kind, detail=None):
        data = {"kind": kind, "eventId": str(uuid4())}
        if detail:
            data["detail"] = detail
        return await self.request("POST", f"/{self.id}/events", data)
