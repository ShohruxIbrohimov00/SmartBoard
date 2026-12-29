"""Loopback delivery check, with 200 WebSocket clients and synthetic Opus-sized payloads."""

import asyncio, json, os, urllib.request, websockets, struct
from contextlib import AsyncExitStack

HOST = os.getenv("BOARD_TEST", "127.0.0.1:8020")


async def test():
    req = urllib.request.Request(
        "http://" + HOST + "/api/rooms",
        method="POST",
        headers={"X-Pin": os.getenv("BOARD_PIN", "")},
    )
    with urllib.request.urlopen(req) as response:
        room = json.load(response)
    url = "ws://" + HOST + "/ws/" + room["rid"]
    async with AsyncExitStack() as stack:

        async def enter(auth):
            conn = await stack.enter_async_context(websockets.connect(url, proxy=None))
            await conn.send(json.dumps(auth))
            return conn

        host = await enter({"key": room["key"]})
        assert "ready" in await host.recv()
        await host.send('{"t":"page","ink":[],"n":0,"total":1,"grid":true,"image":""}')
        await host.send('{"t":"mic","on":true}')
        viewers = []
        for i in range(0, 200, 25):
            viewers.extend(
                await asyncio.gather(
                    *(enter({"name": str(j)}) for j in range(i, i + 25))
                )
            )

        async def verify(v):
            count = 0
            ink = 0
            frames = 0
            async for data in v:
                if isinstance(data, bytes):
                    count += 1
                elif json.loads(data)["t"] == "motion":
                    frames += 1
                elif json.loads(data)["t"] == "stroke":
                    ink += 1
                    if ink == 10:
                        return count, frames

        jobs = [asyncio.create_task(verify(v)) for v in viewers]
        await asyncio.sleep(0.5)
        extra = await enter({"name": "extra"})
        await extra.wait_closed()
        assert extra.close_code == 4429
        await host.send(
            json.dumps(
                dict(
                    t="solids",
                    n=0,
                    solids=[
                        dict(
                            kind="cube",
                            color=0,
                            x=800,
                            y=450,
                            size=550,
                            rx=0.39,
                            ry=-0.56,
                            hidden=True,
                        )
                    ],
                )
            )
        )
        for j in range(100):
            await host.send(struct.pack("<I", j) + bytes(116))
            if j % 2 == 0:
                await host.send(
                    json.dumps(
                        dict(t="motion", n=0, i=0, p=[800, 450, 550, 0.39, j / 40])
                    )
                )
                await host.send(
                    '{"t":"preview","start":0,"s":{"k":"pen","c":"#123","w":4,"p":[1,2]}}'
                )
            if j % 10 == 9:
                await host.send(
                    '{"t":"stroke","s":{"k":"pen","c":"#123","w":4,"p":[1,2,10,20]}}'
                )
            await asyncio.sleep(0.04)
        result, frames = zip(*await asyncio.gather(*jobs))
        print(
            "3D motion packets:",
            sum(frames),
            "/ 10000, minimum per student:",
            min(frames),
        )
        assert min(frames) > 0
        print(
            "Students:",
            len(result),
            "strokes each: 10, audio packets:",
            sum(result),
            "/ 20000, minimum:",
            min(result),
        )
        await host.send('{"t":"end"}')
        await host.wait_closed()
        assert host.close_code == 4410


if __name__ == "__main__":
    asyncio.run(asyncio.wait_for(test(), 40))
