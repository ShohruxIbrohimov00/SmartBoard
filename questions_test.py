"""Run with app.py on loopback. BOARD_TEST can override 127.0.0.1:8020."""

import asyncio
import json
from contextlib import AsyncExitStack

import websockets

from reliability_test import HOST, address, post


async def receive(ws, match, timeout=6):
    async def read():
        async for raw in ws:
            message = json.loads(raw)
            if message["t"] == "qa" and match(message):
                return message
        raise AssertionError("Socket closed")

    return await asyncio.wait_for(read(), timeout)


async def send(ws, action, **data):
    await ws.send(json.dumps(dict(t="qa", action=action, **data)))


async def test():
    room = post(address())
    url = "ws://" + HOST + "/ws/" + room["rid"]
    async with AsyncExitStack() as stack:
        async def connect(**auth):
            ws = await stack.enter_async_context(websockets.connect(url, proxy=None))
            await ws.send(json.dumps(auth))
            return ws

        teacher = await connect(key=room["key"])
        first = await receive(teacher, lambda m: "history" in m)
        assert first["state"]["mode"] == "closed"
        students = []
        for batch in range(0, 100, 20):
            students.extend(await asyncio.gather(*(
                connect(name=f"Student {i}", student=str(i)) for i in range(batch, batch+20)
            )))
        a, b = students[:2]
        await send(a, "open", duration=0, limit=0)
        await send(a, "ask", round=0, text="Not allowed")
        await receive(a, lambda m: "error" in m)
        await send(teacher, "open", duration=30, limit=1)
        await receive(a, lambda m: m.get("state", {}).get("mode") == "open")
        await send(a, "ask", round=1, text="Why?", name="Fake")
        item = (await receive(teacher, lambda m: "updates" in m))["updates"][0]
        assert item["name"] == "Student 0" and item["count"] == 1
        await asyncio.gather(*(send(ws, "support", round=1, id=item["id"]) for ws in students[1:]))
        await receive(teacher, lambda m: any(q["count"] == 100 for q in m.get("updates", [])))
        await send(b, "ask", round=1, text="Extra")
        await receive(b, lambda m: "error" in m)
        await b.close()
        back = await connect(name="Student 1", student="1")
        assert (await receive(back, lambda m: "mine" in m))["used"] == 1
        print("Closed by default, named questions, 100 participants, limits and reconnect OK", flush=True)
        await receive(teacher, lambda m: m.get("state", {}).get("mode") == "closed", 34)
        await send(teacher, "show", id=item["id"])
        await receive(a, lambda m: m.get("state", {}).get("active") == item["id"])
        await send(teacher, "done", id=item["id"])
        await receive(a, lambda m: any(q["status"] == "done" for q in m.get("updates", [])))
        await send(a, "feedback", id=item["id"], value=True)
        await receive(teacher, lambda m: m.get("scores", {}).get(item["id"]) == [1, 1])
        await send(teacher, "poll")
        await receive(a, lambda m: m.get("state", {}).get("mode") == "poll")
        await send(a, "answer", poll=1, value=0)
        await send(a, "answer", poll=1, value=2)
        await send(back, "answer", poll=1, value=1)
        await receive(teacher, lambda m: m.get("results") == [1, 1, 0])
        await receive(teacher, lambda m: m.get("state", {}).get("mode") == "closed", 14)
        await send(teacher, "open", duration=0, limit=2)
        await receive(a, lambda m: m.get("state", {}).get("round") == 2)
        await send(a, "ask", round=1, text="Delayed")
        await receive(a, lambda m: "error" in m)
        await teacher.close()
        await receive(a, lambda m: m.get("state", {}).get("mode") == "closed")
        print("Timed closing, answer feedback, poll, stale round and disconnect OK")
        again = await connect(key=room["key"])
        await again.send('{"t":"end"}')


if __name__ == "__main__":
    asyncio.run(test())
