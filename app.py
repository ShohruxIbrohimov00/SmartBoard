"""One teacher per room. Audio and ink fan out through bounded queues."""

import asyncio, json, logging, mimetypes, os, secrets, time
from collections import deque
from contextlib import asynccontextmanager
from pathlib import Path
from fastapi import (
    FastAPI,
    WebSocket,
    WebSocketDisconnect,
    Header,
    HTTPException,
    Request,
)
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

log = logging.getLogger("smartboard")


@asynccontextmanager
async def lifespan(_):
    await accounts.start()
    if not PIN and not accounts.pool:
        log.warning("BOARD_PIN is not set: anyone who can reach this server can teach")
    await asyncio.to_thread(purge_files)
    tasks = [asyncio.create_task(housekeeping())]
    if accounts.pool:
        tasks.append(asyncio.create_task(telegram.run()))
    yield
    for task in tasks:
        task.cancel()
    await asyncio.gather(*tasks, return_exceptions=True)
    await accounts.stop()


app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)
web = Path(__file__).parent / "web"
mimetypes.add_type("application/manifest+json", ".webmanifest")
app.mount("/web", StaticFiles(directory=web))
rooms = {}
import accounts, books, telegram
from channels import drop_files, purge_files, register, stored_files


async def find(rid):
    """The room in memory, or one that was open before a server restart."""
    room = rooms.get(rid)
    if room:
        return room
    row = await accounts.find_room(rid)
    if not row:
        return rooms.get(rid)
    if rid not in rooms and len(rooms) >= MAX_ROOMS:
        raise HTTPException(503)
    files = await asyncio.to_thread(stored_files, rid)
    # Another connection may have restored it meanwhile.
    if rid not in rooms:
        room = rooms[rid] = Room(rid, row["key"])
        room.locked = row["locked"]
        room.assets = files
        room.used = True
        log.info("room %s restored", rid[:6])
    return rooms[rid]


register(app, find)
LIMIT = 200
PIN = os.getenv("BOARD_PIN", "")
MAX_ROOMS = int(os.getenv("MAX_ROOMS", "100"))
PAGE_LIMIT = 6_000_000
# Teachers in one school often share an address, so this is per address, not per person.
ROOMS_PER_IP = int(os.getenv("ROOMS_PER_IP", "20"))
PIN_TRIES = 10
WINDOW = 600


class Throttle:
    """At most `limit` hits per address in a sliding window."""

    def __init__(self, limit):
        self.limit = limit
        self.hits = {}

    def blocked(self, ip):
        q = self.hits.get(ip)
        while q and time.monotonic() - q[0] > WINDOW:
            q.popleft()
        if not q:
            self.hits.pop(ip, None)
            return False
        return len(q) >= self.limit

    def hit(self, ip):
        self.hits.setdefault(ip, deque()).append(time.monotonic())

    def prune(self):
        for ip in list(self.hits):
            self.blocked(ip)


creations = Throttle(ROOMS_PER_IP)
failures = Throttle(PIN_TRIES)
throttles = [creations, failures, *telegram.register(app, Throttle)]
accounts.register(app)
books.register(app)


async def close_room(rid):
    """Ends the lesson for everybody and forgets its files."""
    room = rooms.pop(rid, None)
    if room:
        room.ended = True
        for peer in [room.host, *room.viewers]:
            if peer:
                asyncio.create_task(peer.ws.close(4410))
    try:
        await accounts.end_room(rid)
    except Exception:
        log.exception("room %s could not be marked as ended", rid[:6])
    await asyncio.to_thread(drop_files, rid)
    log.info("room %s ended", rid[:6])


async def sweep():
    now = time.monotonic()
    for rid, r in list(rooms.items()):
        if r.host or r.viewers:
            continue
        # A room no teacher ever entered is dropped quickly. Others wait for a return.
        if now - r.last > (3600 if r.used else 120):
            await close_room(rid)


async def housekeeping():
    minute = 0
    while True:
        await asyncio.sleep(60)
        minute += 1
        try:
            await sweep()
            telegram.prune()
            if minute % 60 == 1:
                await books.collect_garbage()
            for t in throttles:
                t.prune()
            await accounts.touch_rooms(
                [k for k, r in rooms.items() if r.host or r.viewers]
            )
            if rooms:
                log.info(
                    "rooms=%d viewers=%d assets_mb=%d",
                    len(rooms),
                    sum(len(r.viewers) for r in rooms.values()),
                    sum(a[0] for r in rooms.values() for a in r.assets.values())
                    // 1024**2,
                )
        except Exception:
            log.exception("housekeeping failed")


@app.get("/health")
async def health():
    if not accounts.pool:
        return {"ok": True}
    return {"ok": True, "db": await accounts.healthy()}


@app.get("/sw.js")
async def shell_worker():
    return FileResponse(
        web.parent / "sw.js",
        media_type="application/javascript",
        headers={"Cache-Control": "no-cache"},
    )


@app.get("/.well-known/assetlinks.json")
async def asset_links():
    """Lets the Android app show this site without an address bar."""
    prints = os.getenv("ANDROID_CERT_SHA256", "").upper().replace(",", " ").split()
    if not prints:
        raise HTTPException(404)
    return [
        dict(
            relation=["delegate_permission/common.handle_all_urls"],
            target=dict(
                namespace="android_app",
                package_name="uz.smartboard.teacher",
                sha256_cert_fingerprints=prints,
            ),
        )
    ]


@app.get("/b/{token}")
async def shared_book():
    return FileResponse(
        web / "reader.html",
        headers={
            "Cache-Control": "no-store",
            "Referrer-Policy": "no-referrer",
            "X-Robots-Tag": "noindex",
        },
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
    def __init__(self, rid, key):
        self.rid = rid
        self.key = key  # SHA-256 of the teacher's key
        self.host = None
        self.viewers = set()
        self.board = None  # The page of the notebook.
        self.sheet = None  # The solution sheet open over it, if any.
        self.front = False  # True while the teacher works on the sheet.
        self.assets = {}
        self.cam = {"on": False}
        self.sizes = {}  # Characters of the page and of the sheet, by "n".
        self.mic = False
        self.last = time.monotonic()
        self.timer = None
        self.locked = False
        self.messages = []
        self.ended = False
        self.used = False

    def owns(self, key):
        return secrets.compare_digest(accounts.digest(str(key)), self.key)

    def surface(self, m):
        """What a message is about. Without a name it is what the teacher works on."""
        n = m.get("n")
        if n is None:
            return self.sheet if self.sheet and self.front else self.board
        for a in (self.sheet, self.board):
            if a and a.get("n") == n:
                return a

    def show(self, peer):
        """The whole current picture for somebody who has just joined."""
        if self.board:
            peer.send(encode(self.board))
        if self.sheet:
            peer.send(encode(self.sheet))
            if not self.front:
                peer.send('{"t":"front","on":false}')

    def edit(self, a, m, raw):
        """Remove strokes by id, then insert others at their final positions."""
        ink = a["ink"]
        gone = set(m.get("del", []))
        added = m.get("add", [])
        if not all(isinstance(o["i"], int) and isinstance(o["s"], dict) for o in added):
            raise ValueError()
        kept = [s for s in ink if s.get("id") not in gone]
        size = self.sizes[a["n"]] + sum(len(encode(o["s"])) for o in added)
        if len(kept) != len(ink):
            size -= sum(len(encode(s)) for s in ink if s.get("id") in gone)
        if size > PAGE_LIMIT or len(kept) + len(added) > 20000:
            # The teacher's page answers with as much of the page as fits.
            self.host.send('{"t":"full","resync":true}')
            return
        for o in added:
            kept.insert(max(0, o["i"]), o["s"])
        a["ink"] = kept
        self.sizes[a["n"]] = size
        self.cast(raw)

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
        a = self.surface(m)
        if kind == "edit":
            if a:
                self.edit(a, m, raw)
            return
        if kind == "focus":
            if a:
                a["focus"] = m["focus"]
                self.cast(raw)
            return
        if kind == "notes":
            if not isinstance(m["notes"], list) or len(m["notes"]) > 300:
                raise ValueError()
            if a:
                a["notes"] = m["notes"]
                self.cast(raw)
            return
        if kind == "box":
            if a and a is self.sheet:
                a.update(box=m["box"], h=m["h"], view=m["view"])
                self.cast(raw)
            return
        if kind == "front":
            self.front = bool(m["on"] and self.sheet)
            self.cast(raw)
            return
        if kind == "shut":
            self.sheet, self.front = None, False
            self.cast(raw)
            return
        if kind in ("solids", "solid", "motion"):
            if not a:
                return
            if kind == "solids":
                if not isinstance(m["solids"], list) or len(m["solids"]) > 100:
                    raise ValueError()
                a["solids"] = m["solids"]
            else:
                objs = a.get("solids", [])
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
        if kind in ("pose", "view"):
            if a and a.get("aid") == m.get("aid"):
                a[kind] = m[kind]
                self.cast(raw)
            return
        if kind == "chat":
            self.chat(self.host, m)
            return
        if kind == "lock":
            self.locked = bool(m["on"])
            asyncio.create_task(save_lock(self))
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
        if kind in ("page", "sheet"):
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
            if kind == "page":
                self.board, self.sheet, self.front = m, None, False
                self.sizes = {m.get("n"): len(raw)}
                m.setdefault("n", None)
            else:
                if not self.board or not isinstance(m["n"], str):
                    raise ValueError()
                self.sheet, self.front = m, True
                self.sizes = {
                    self.board["n"]: self.sizes[self.board["n"]],
                    m["n"]: len(raw),
                }
        elif kind == "mic":
            self.mic = bool(m["on"])
            self.cast(self.state())
            return
        elif kind == "reset":
            for v in self.viewers:
                v.slow = False
            self.counts()
        elif kind == "stroke" and a:
            if self.sizes[a["n"]] + len(raw) > PAGE_LIMIT:
                # Keep the lesson alive. Clear the live preview of the refused stroke.
                self.cast('{"t":"cancelInk"}')
                self.host.send('{"t":"full"}')
                return
            a["ink"].append(m["s"])
            self.sizes[a["n"]] += len(raw)
        elif kind == "cancelInk":
            self.cast(raw)
            return
        elif kind in ("preview", "laser"):
            self.cast(raw, True)
            return
        else:
            return
        self.cast(raw)


async def save_lock(room):
    try:
        await accounts.lock_room(room.rid, room.locked)
    except Exception:
        log.exception("chat lock was not saved")


@app.post("/api/rooms")
async def create(request: Request, x_pin: str = Header(default="")):
    # Read the body even when refusing. An unread one can reset the connection.
    options = await accounts.body(request)
    ip = request.client.host if request.client else "?"
    if failures.blocked(ip) or creations.blocked(ip):
        log.warning("room creation throttled")
        raise HTTPException(429)
    user = None
    if accounts.pool:
        user = await accounts.current(request)
        if not user:
            raise HTTPException(401)
        if not user["active"]:
            raise HTTPException(402)
    elif PIN and not secrets.compare_digest(PIN.encode(), x_pin.encode()):
        # The page first asks without a code. Only a wrong code counts as a try.
        if x_pin:
            failures.hit(ip)
            log.warning("wrong teacher code")
        raise HTTPException(403)
    await sweep()
    if len(rooms) >= MAX_ROOMS:
        log.error("room limit reached")
        raise HTTPException(503)
    rid = secrets.token_urlsafe(16)
    key = secrets.token_urlsafe(32)
    if user:
        mode = options.get("mode")
        new = rid
        rid, old = await accounts.claim_room(user["id"], rid, key, mode)
        for k in old:
            await close_room(k)
        if rid != new:
            if rid in rooms:
                rooms[rid].key = accounts.digest(key)
            return dict(rid=rid, key=key)
    creations.hit(ip)
    rooms[rid] = Room(rid, accounts.digest(key))
    log.info("room %s created", rid[:6])
    return dict(rid=rid, key=key)


@app.websocket("/ws/{rid}")
async def live(ws: WebSocket, rid: str):
    origin = ws.headers.get("origin")
    if origin and origin not in [
        "http://" + ws.headers["host"],
        "https://" + ws.headers["host"],
    ]:
        await ws.close()
        return
    await ws.accept()
    try:
        room = await find(rid)
    except Exception:
        # Database trouble is temporary, so let the page retry.
        log.exception("room lookup failed")
        return await ws.close(1013)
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
            if not room.owns(key):
                return await ws.close(4403)
            previous = room.host
            room.host = peer
            room.used = True
            log.info("room %s teacher joined", rid[:6])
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
            room.show(peer)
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
                    if len(raw) > PAGE_LIMIT:
                        peer.send('{"t":"full"}')
                        continue
                    m = json.loads(raw)
                    if m.get("t") == "end":
                        await close_room(rid)
                        break
                    try:
                        room.apply(m, raw)
                    except (TypeError, ValueError, KeyError, AttributeError):
                        # One bad message must not end the lesson for everybody.
                        log.exception("room %s rejected %r", rid[:6], m.get("t"))
                        peer.send(
                            encode(
                                dict(t="notice", text="Oxirgi amal uzatilmadi.")
                            )
                        )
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
    except (TypeError, ValueError, KeyError, AttributeError, TimeoutError) as e:
        log.warning("room %s closed a connection: %s", rid[:6], type(e).__name__)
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
            if not room.ended:
                log.info("room %s teacher left", rid[:6])
        room.viewers.discard(peer)
        room.last = time.monotonic()
        room.counts()


if __name__ == "__main__":
    import uvicorn

    logging.basicConfig(
        level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s %(message)s"
    )

    uvicorn.run(
        app,
        host=os.getenv("BOARD_HOST", "127.0.0.1"),
        port=int(os.getenv("PORT", "8020")),
        ws_max_size=6291456,
        access_log=False,
    )
