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
        r = app.rooms[str(i)] = app.Room()
        r.used, r.last = used, now - age
    app.sweep()
    assert [str(i) in app.rooms for i in range(4)] == [c[2] for c in cases]
    print("Empty room expiry: ok")


if __name__ == "__main__":
    expiry()
    limits()
    asyncio.run(asyncio.wait_for(lesson(), 40))
