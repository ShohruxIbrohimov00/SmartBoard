"""One teacher per room. Audio and ink fan out through bounded queues."""

import asyncio, json, os, secrets, time
from pathlib import Path
from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Header, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
web = Path(__file__).parent / "web"
app.mount("/web", StaticFiles(directory=web))
rooms = {}
from channels import register

register(app, rooms)
LIMIT = 200
PIN = os.getenv("BOARD_PIN", "")


@app.get("/sw.js")
async def shell_worker():
    return FileResponse(
        web.parent / "sw.js",
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/")
@app.get("/s/{rid}")
async def index():
    return FileResponse(
        web / "index.html",
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )


def encode(m):
    return json.dumps(m, ensure_ascii=False, separators=(",", ":"))


class Peer:
    def __init__(self, ws):
        self.ws = ws
        self.q = asyncio.Queue(maxsize=96)
        self.slow = False
        self.hand = False
        self.name = ""
        self.video = None
        self.ticket = secrets.token_urlsafe(24)
        self.uid = secrets.token_hex(6)
        self.posted = 0
        self.closing = False

    def send(self, msg, lossy=False):
        if self.closing or (lossy and self.q.qsize() > 12):
            return
        if self.q.full():
            self.closing = True
            asyncio.create_task(self.ws.close(code=1013))
        else:
            self.q.put_nowait(msg)

    async def writer(self):
        try:
            while True:
                data = await self.q.get()
                if isinstance(data, bytes):
                    await self.ws.send_bytes(data)
                else:
                    await self.ws.send_text(data)
        except (RuntimeError, WebSocketDisconnect, OSError):
            pass


class Room:
    def __init__(self):
        self.key = secrets.token_urlsafe(32)
        self.host = None
        self.viewers = set()
        self.board = None
        self.assets = {}
        self.cam = {"on": False}
        self.size = 0
        self.mic = False
        self.last = time.monotonic()
        self.timer = None
        self.locked = False
        self.messages = []
        self.ended = False

    def cast(self, msg, lossy=False):
        for peer in self.viewers:
            peer.send(msg, lossy)

    def counts(self):
        if not self.timer:
            self.timer = asyncio.get_running_loop().call_later(0.18, self.report)

    def report(self):
        self.timer = None
        if self.host:
            users = [dict(id=p.uid, name=p.name, hand=p.hand) for p in self.viewers]
            self.host.send(
                encode(
                    dict(t="count", users=users, slow=sum(p.slow for p in self.viewers))
                )
            )

    def state(self):
        return encode(
            dict(
                t="state",
                host=bool(self.host),
                mic=self.mic,
                locked=self.locked,
                cam=self.cam,
            )
        )

    def chat(self, peer, m):
        master = peer is self.host
        if not master and (self.locked or time.monotonic() - peer.posted < 2):
            peer.send(encode(dict(t="notice", text="Xabar yuborilmadi. Biroz kuting.")))
            return
        body = str(m.get("text", "")).strip()[:350]
        if not body:
            return
        peer.posted = time.monotonic()
        item = dict(
            t="chat",
            name="Ustoz" if master else peer.name,
            text=body,
            master=master,
            id=secrets.token_hex(8),
        )
        self.messages = (self.messages + [item])[-50:]
        msg = encode(item)
        self.cast(msg)
        if self.host:
            self.host.send(msg)

    def apply(self, m, raw):
        kind = m["t"]
        if kind == "focus" and self.board:
            if m.get("n") == self.board.get("n"):
                self.board["focus"] = m["focus"]
                self.cast(raw)
            return
        if kind in ("solids", "solid", "motion") and self.board:
            if m.get("n") != self.board.get("n"):
                return
            if kind == "solids":
                if not isinstance(m["solids"], list) or len(m["solids"]) > 100:
                    raise ValueError()
                self.board["solids"] = m["solids"]
            else:
                objs = self.board.get("solids", [])
                if not isinstance(m["i"], int) or not 0 <= m["i"] < len(objs):
                    return
                if kind == "motion":
                    pose = m.get("p")
                    if (
                        not isinstance(pose, list)
                        or len(pose) != 5
                        or not all(isinstance(k, (float, int)) for k in pose)
                    ):
                        return
                    objs[m["i"]].update(zip(("x", "y", "size", "rx", "ry"), pose))
                else:
                    objs[m["i"]] = m["s"]
            self.cast(raw, kind == "motion")
            return
        if kind == "camera":
            self.cam = m["cam"]
            self.cast(self.state())
            return
        if kind in ("pose", "view") and self.board:
            if self.board.get("aid") == m.get("aid"):
                self.board[kind] = m[kind]
                self.cast(raw)
            return
        if kind == "chat":
            self.chat(self.host, m)
            return
        if kind == "lock":
            self.locked = bool(m["on"])
            self.cast(self.state())
            self.host.send(self.state())
            return
        if kind == "delete":
            self.messages = [a for a in self.messages if a["id"] != m["id"]]
            self.host.send(raw)
            self.cast(raw)
            return
        if kind == "lower":
            for v in self.viewers:
                if v.uid == m["id"]:
                    v.hand = False
                    v.send('{"t":"lower"}')
            self.counts()
            return
        if kind == "page":
            if m.get("image") and not str(m["image"]).startswith(
                "data:image/jpeg;base64,"
            ):
                raise ValueError()
            if not isinstance(m.get("ink"), list) or len(m["ink"]) > 20000:
                raise ValueError()
            if (
                not isinstance(m.get("solids", []), list)
                or len(m.get("solids", [])) > 100
            ):
                raise ValueError()
            self.board = m
            self.size = len(raw)
        elif kind == "mic":
            self.mic = bool(m["on"])
            self.cast(self.state())
            return
        elif kind == "reset":
            for v in self.viewers:
                v.slow = False
            self.counts()
        elif kind == "stroke" and self.board:
            if self.size + len(raw) > 6_000_000:
                raise ValueError()
            self.board["ink"].append(m["s"])
            self.size += len(raw)
        elif kind == "cancelInk":
            self.cast(raw)
            return
        elif kind == "preview":
            self.cast(raw, True)
            return
        else:
            return
        self.cast(raw)


@app.post("/api/rooms")
async def create(x_pin: str = Header(default="")):
    if PIN and not secrets.compare_digest(PIN.encode(), x_pin.encode()):
        raise HTTPException(403)
    now = time.monotonic()
    for k, r in list(rooms.items()):
        if not r.host and not r.viewers and now - r.last > 3600:
            rooms.pop(k, None)
    if len(rooms) >= 100:
        raise HTTPException(503)
    rid = secrets.token_urlsafe(16)
    room = rooms[rid] = Room()
    return dict(rid=rid, key=room.key)


@app.websocket("/ws/{rid}")
async def live(ws: WebSocket, rid: str):
    room = rooms.get(rid)
    origin = ws.headers.get("origin")
    if origin and origin not in [
        "http://" + ws.headers["host"],
        "https://" + ws.headers["host"],
    ]:
        await ws.close()
        return
    await ws.accept()
    if not room or room.ended:
        return await ws.close(4404)
    peer = Peer(ws)
    writer = None
    try:
        auth = await asyncio.wait_for(ws.receive_json(), 8)
        if room.ended:
            return await ws.close(4404)
        key = auth.get("key")
        if key is not None:
            if key != room.key:
                return await ws.close(4403)
            previous = room.host
            room.host = peer
            if previous:
                asyncio.create_task(previous.ws.close(4409))
            room.mic = False
            room.cam = {"on": False}
            peer.send('{"t":"ready"}')
            room.cast(room.state())
        else:
            if len(room.viewers) >= LIMIT:
                return await ws.close(4429)
            peer.name = str(auth.get("name", "")).strip()[:32] or "Mehmon"
            room.viewers.add(peer)
            peer.send(room.state())
            if room.board:
                peer.send(encode(room.board))
        peer.send(
            encode(
                dict(
                    t="history",
                    items=room.messages,
                    locked=room.locked,
                    ticket=peer.ticket,
                )
            )
        )
        writer = asyncio.create_task(peer.writer())
        room.counts()
        window = time.monotonic()
        rate = 0
        while True:
            pkt = await ws.receive()
            if pkt["type"] == "websocket.disconnect":
                break
            if time.monotonic() - window >= 1:
                window = time.monotonic()
                rate = 0
            rate += 1
            if room.host is peer:
                if rate > 300:
                    raise ValueError()
                if pkt.get("bytes") is not None:
                    audio = pkt["bytes"]
                    if room.mic and 0 < len(audio) <= 1500:
                        room.cast(audio, True)
                else:
                    raw = pkt["text"]
                    if len(raw) > 6_000_000:
                        raise ValueError()
                    m = json.loads(raw)
                    if m.get("t") == "end":
                        room.ended = True
                        rooms.pop(rid, None)
                        for viewer in list(room.viewers):
                            asyncio.create_task(viewer.ws.close(4410))
                        await ws.close(4410)
                        break
                    room.apply(m, raw)
            elif peer in room.viewers:
                if rate > 12 or len(pkt.get("text") or "") > 2400:
                    raise ValueError()
                m = json.loads(pkt["text"])
                if m.get("t") == "chat":
                    room.chat(peer, m)
                elif m.get("t") == "hand":
                    peer.hand = bool(m["on"])
                    room.counts()
                elif m.get("t") == "slow":
                    peer.slow = bool(m["on"])
                    room.counts()
            else:
                break
    except (WebSocketDisconnect, RuntimeError, OSError):
        pass
    except (TypeError, ValueError, KeyError, AttributeError, TimeoutError):
        await ws.close(4400)
    finally:
        if peer.video:
            asyncio.create_task(peer.video.ws.close())
        if writer:
            writer.cancel()
        if peer is room.host:
            room.host = None
            room.mic = False
            room.cam = {"on": False}
            room.cast(room.state())
        room.viewers.discard(peer)
        room.last = time.monotonic()
        room.counts()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(
        app,
        host=os.getenv("BOARD_HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8020")),
        ws_max_size=6291456,
        access_log=False,
    )
