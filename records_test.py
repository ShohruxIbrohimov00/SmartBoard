"""Run with app.py on loopback. BOARD_TEST can override 127.0.0.1:8020."""

import asyncio, json, struct, urllib.error, urllib.request, zlib

import websockets

from reliability_test import HOST, address, post

AID = "ab" * 16
PNG = b"\x89PNG\r\n\x1a\n" + b"0" * 5000


def http(path, data=None, method=None, headers={}):
    body = json.dumps(data).encode() if isinstance(data, (dict, list)) else data
    r = urllib.request.Request("http://" + HOST + path, body, headers, method=method)
    try:
        with urllib.request.urlopen(r, timeout=8) as reply:
            return reply.status, reply.read()
    except urllib.error.HTTPError as e:
        return e.code, b""


def unpack(raw):
    at = 0
    while at < len(raw):
        ms, kind, size = struct.unpack_from("<IBI", raw, at)
        data = raw[at + 9 : at + 9 + size]
        at += 9 + size
        yield ms, kind & 4, data if kind == 1 else json.loads(
            zlib.decompress(data) if kind & 2 else data
        )


async def receive(ws, kind):
    async with asyncio.timeout(6):
        while True:
            raw = await ws.recv()
            if isinstance(raw, str) and json.loads(raw)["t"] == kind:
                return json.loads(raw)


async def test():
    room = post(address())
    url = "ws://" + HOST + "/ws/" + room["rid"]
    teacher = await websockets.connect(url, proxy=None)
    say = lambda **m: teacher.send(json.dumps(m))
    await teacher.send(json.dumps({"key": room["key"]}))
    assert not (await receive(teacher, "rec"))["on"]
    pupil = await websockets.connect(url, proxy=None)
    await pupil.send('{"name":"Secret Name","student":"x"}')
    stroke = lambda i: dict(id=i, k="pen", c="#000", w=5, p=[[1, 1], [2, 2]])
    await say(t="page", n=0, total=1, h=900, aid=AID, ink=[stroke("before")])
    # A student cannot start a recording.
    await pupil.send('{"t":"rec","on":true}')
    await say(t="rec", on=True, title="  Algebra  7 ")
    rec = await receive(teacher, "rec")
    assert rec["on"]
    status, _ = await asyncio.to_thread(
        http, f"/asset/{room['rid']}/{AID}", PNG, "PUT",
        {"x-teacher": room["key"], "Content-Type": "image/png"},
    )
    assert status == 200
    await say(t="mic", on=True)
    for i in range(20):
        await teacher.send(bytes([i]) * 60)
        await asyncio.sleep(0.04)
    await say(t="stroke", n=0, s=stroke("during"))
    await say(t="qa", action="open", duration=0, limit=1)
    await pupil.send(json.dumps(dict(t="qa", action="ask", round=1, text="Secret question")))
    await asyncio.sleep(0.5)
    path = "/record/" + rec["id"]
    get = lambda p, *a: asyncio.to_thread(http, p, *a)
    assert (await get(path + "/log"))[0] == 409
    # The clock stands still while the teacher is away, and the recording goes on.
    await teacher.close()
    await asyncio.sleep(2)
    teacher = await websockets.connect(url, proxy=None)
    say = lambda **m: teacher.send(json.dumps(m))
    await teacher.send(json.dumps({"key": room["key"]}))
    assert (await receive(teacher, "rec"))["id"] == rec["id"]
    await say(t="page", n=1, total=2, h=900, ink=[stroke(str(i)) for i in range(60)])
    await asyncio.sleep(0.2)
    await say(t="end")
    await teacher.wait_closed()

    info = json.loads((await get(path + "/info"))[1])
    assert info["title"] == "Algebra 7" and 1000 < info["ms"] < 2900, info
    raw = (await get(path + "/log"))[1]
    assert b"Secret" not in raw and len(raw) < info["size"]
    items = list(unpack(raw))
    voice = [d for _, _, d in items if isinstance(d, bytes)]
    assert voice == [bytes([i]) * 60 for i in range(20)]
    drawn = [(k, d) for _, k, d in items if not isinstance(d, bytes)]
    assert [d["t"] for _, d in drawn] == ["page", "stroke", "page"]
    assert drawn[0][0] and drawn[0][1]["ink"][0]["id"] == "before"
    assert len(drawn[2][1]["ink"]) == 60 and drawn[2][0]
    times = [ms for ms, _, _ in items]
    assert times == sorted(times) and times[-1] <= info["ms"]
    # The file outlives the lesson.
    assert (await get(f"/asset/{room['rid']}/{AID}"))[0] == 404
    assert (await get(f"{path}/asset/{AID}"))[1] == PNG
    for bad in ("local-" + "x" * 22, "..%2f..", "local-..%2f..%2fapp"):
        assert (await get(f"/record/{bad}/log"))[0] == 404
    print("Voice, board, files, privacy and the teacher's return: ok")

    mine = lambda key: get("/api/records", {"mine": [{"id": rec["id"], "key": key}]})
    assert len(json.loads((await mine(room["key"]))[1])["records"]) == 1
    assert json.loads((await mine("wrong"))[1])["records"] == []
    drop = lambda key: get("/api/records/delete", {"id": rec["id"], "key": key})
    assert (await drop("wrong"))[0] == 403
    assert (await drop(room["key"]))[0] == 200
    assert (await get(path + "/info"))[0] == 404
    print("List and removal only for the owner: ok")


if __name__ == "__main__":
    asyncio.run(test())
