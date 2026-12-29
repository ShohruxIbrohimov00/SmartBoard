"""Run with app.py on loopback. Room limits, full pages, bad messages, teacher return."""

import asyncio, json, os, secrets, time, urllib.error, urllib.request, websockets

HOST = os.getenv("BOARD_TEST", "127.0.0.1:8020")
PIN = os.getenv("BOARD_PIN", "")


def post(ip, pin=PIN):
    # Loopback is a trusted proxy, so each check can use an address of its own.
    req = urllib.request.Request(
        "http://" + HOST + "/api/rooms",
        method="POST",
        headers={"X-Pin": pin, "X-Forwarded-For": ip},
    )
    try:
        with urllib.request.urlopen(req) as r:
            return json.load(r)
    except urllib.error.HTTPError as e:
        return e.code


def address():
    return "2001:db8::" + secrets.token_hex(2) + ":" + secrets.token_hex(2)


async def until(ws, kind):
    while True:
        m = await asyncio.wait_for(ws.recv(), 5)
        if isinstance(m, str) and json.loads(m)["t"] == kind:
            return json.loads(m)


async def lesson():
    room = post(address())
    url = "ws://" + HOST + "/ws/" + room["rid"]
    async with websockets.connect(url, proxy=None) as h, websockets.connect(
        url, proxy=None
    ) as v:
        await h.send(json.dumps({"key": room["key"]}))
        await until(h, "ready")
        await h.send('{"t":"page","n":0,"total":1,"ink":[]}')
        await v.send('{"name":"viewer"}')
        await until(v, "page")
        big = dict(k="pen", c="#112233", w=5, p=[1234.25] * 30000)
        for _ in range(23):
            await h.send(json.dumps({"t": "stroke", "s": big}))
        await until(h, "full")
        await until(v, "cancelInk")
        await h.send('{"t":"solids","n":0,"solids":5}')
        await until(h, "notice")
        await h.send('{"t":"page","n":1,"total":2,"ink":[]}')
        assert (await until(v, "page"))["n"] == 1
        await h.close()
        assert (await until(v, "state"))["host"] is False
        async with websockets.connect(url, proxy=None) as again:
            await again.send(json.dumps({"key": room["key"]}))
            await until(again, "ready")
            assert (await until(v, "state"))["host"] is True
            await again.send('{"t":"end"}')
            await again.wait_closed()
            assert again.close_code == 4410
    print("Full page, bad message and teacher return: ok")


async def edits():
    room = post(address())
    url = "ws://" + HOST + "/ws/" + room["rid"]
    line = lambda i: dict(id=str(i), k="pen", c="#112233", w=5, p=[i, i, 9, 9])
    async with websockets.connect(url, proxy=None) as h:
        await h.send(json.dumps({"key": room["key"]}))
        await until(h, "ready")
        ink = [line(i) for i in range(5)]
        await h.send(json.dumps(dict(t="page", n=0, total=1, ink=ink)))
        # The final order is 7 0 2 4 8. An edit for another page is ignored.
        add = [dict(i=0, s=line(7)), dict(i=4, s=line(8))]
        await h.send(json.dumps(dict(t="edit", n=0, add=add, **{"del": ["1", "3"]})))
        await h.send(json.dumps(dict(t="edit", n=9, add=[], **{"del": ["0"]})))
        # Two of these do not fit on one page. The second is refused as a whole.
        for i in (5, 6):
            huge = [dict(i=i, s={**line(i + 4), "p": [1234.25] * 400000})]
            await h.send(json.dumps(dict(t="edit", n=0, add=huge, **{"del": []})))
        assert (await until(h, "full"))["resync"] is True
        async with websockets.connect(
            url, proxy=None, max_size=None
        ) as late:
            await late.send('{"name":"late"}')
            got = [s["id"] for s in (await until(late, "page"))["ink"]]
        assert got == ["7", "0", "2", "4", "8", "9"], got
        await h.send('{"t":"end"}')
        await h.wait_closed()
    print("Stroke edits: ok")


def limits():
    ip = address()
    made = [post(ip) for _ in range(21)]
    assert all(isinstance(r, dict) for r in made[:20]) and made[20] == 429, made[-1]
    assert isinstance(post(address()), dict)
    if PIN:
        ip = address()
        assert [post(ip, "wrong") for _ in range(11)] == [403] * 10 + [429]
    print("Room limit" + (" and teacher code limit" if PIN else "") + ": ok")


def expiry():
    import app

    now = time.monotonic()
    cases = [(False, 100, True), (False, 130, False), (True, 3500, True), (True, 3700, False)]
    for i, (used, age, _) in enumerate(cases):
        r = app.rooms[str(i)] = app.Room(str(i), "")
        r.used, r.last = used, now - age
    asyncio.run(app.sweep())
    assert [str(i) in app.rooms for i in range(4)] == [c[2] for c in cases]
    print("Empty room expiry: ok")


if __name__ == "__main__":
    expiry()
    limits()
    asyncio.run(asyncio.wait_for(lesson(), 40))
    asyncio.run(asyncio.wait_for(edits(), 20))
