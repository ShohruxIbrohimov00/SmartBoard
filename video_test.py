"""Run with app.py on loopback. Real sockets, synthetic camera and Opus-sized packets."""

import asyncio, json, os, urllib.request, websockets
from contextlib import AsyncExitStack

HOST = os.getenv("BOARD_TEST", "127.0.0.1:8020")


async def main():
    req = urllib.request.Request(
        "http://" + HOST + "/api/rooms",
        method="POST",
        headers={"X-Pin": os.getenv("BOARD_PIN", "")},
    )
    room = json.load(urllib.request.urlopen(req))
    async with AsyncExitStack() as stack:

        async def connect(kind):
            return await stack.enter_async_context(
                websockets.connect(
                    "ws://" + HOST + "/" + kind + "/" + room["rid"], proxy=None
                )
            )

        async def pair(auth):
            main = await connect("ws")
            await main.send(json.dumps(auth))
            while True:
                msg = json.loads(await main.recv())
                if msg.get("ticket"):
                    break
            cam = await connect("video")
            await cam.send(msg["ticket"])
            return main, cam

        h, c = await pair({"key": room["key"]})
        await h.send('{"t":"page","ink":[],"h":900}')
        await h.send('{"t":"mic","on":true}')
        await h.send('{"t":"camera","cam":{"on":true}}')
        viewers = []
        for i in range(0, 200, 20):
            viewers.extend(
                await asyncio.gather(
                    *(pair({"name": str(j)}) for j in range(i, i + 20))
                )
            )

        async def listen_audio(sock):
            packets = 0
            async for data in sock:
                if isinstance(data, bytes):
                    packets += 1
                elif json.loads(data)["t"] == "stroke":
                    return packets

        async def listen_camera(sock, num):
            levels = []
            async for pkt in sock:
                levels.append(pkt[0])
                if num == 0 and (levels[-1] > 0):
                    await asyncio.sleep(0.58)
                try:
                    await sock.send("ok")
                except websockets.ConnectionClosedOK:
                    break
            return levels

        jobs = [
            asyncio.create_task(listen_camera(v, i)) for i, (_, v) in enumerate(viewers)
        ]
        audios = [asyncio.create_task(listen_audio(a)) for a, _ in viewers]
        await c.send(bytes([3, 2, 0]))
        await asyncio.sleep(0.3)
        for i in range(215):
            await h.send(os.urandom(120))
            if i % 5 == 0:
                for layer in range(3):
                    await c.send(
                        bytes([layer, 1]) + os.urandom([340, 720, 1150][layer])
                    )
            await asyncio.sleep(0.04)
        await h.send(
            '{"t":"stroke","s":{"k":"pen","w":4,"c":"#121212","p":[11,23,40,33]}}'
        )
        a = await asyncio.gather(*audios)
        await h.send('{"t":"end"}')
        results = await asyncio.gather(*jobs)
        print(
            "Audio packets",
            sum(a),
            "of",
            215 * len(a),
            "ink recipients",
            len(a),
            "video recipients",
            sum(bool(x) for x in results),
        )
        print("Delayed viewer", results[0], "fast viewer", results[1])
        assert (
            min(a) == 215
            and all(results)
            and max(results[0]) > 0
            and results[0][-1] == 0
            and results[1][-1] > 0
        )


if __name__ == "__main__":
    asyncio.run(asyncio.wait_for(main(), 60))
