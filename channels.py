"""Private room assets and low-latency camera relay independent of audio/ink."""

import asyncio
import json
import os
import re
import shutil
import time
from collections import deque
from pathlib import Path
from fastapi import Request, Response, WebSocket, WebSocketDisconnect, HTTPException
from fastapi.responses import FileResponse

FILES = Path(os.getenv("DATA_DIR") or Path(__file__).parent / "data") / "rooms"
KINDS = {"image/jpeg": ".jpg", "image/png": ".png", "model/gltf-binary": ".glb"}
MIMES = {v: k for k, v in KINDS.items()}


def file_path(rid, aid, mime):
    return FILES / rid / (aid + KINDS[mime])


def stored_files(rid):
    folder = FILES / rid
    if not folder.is_dir():
        return {}
    return {
        f.stem: (f.stat().st_size, MIMES[f.suffix])
        for f in folder.iterdir()
        if f.suffix in MIMES
    }


def drop_files(rid):
    shutil.rmtree(FILES / rid, ignore_errors=True)


def purge_files():
    """Leftovers of lessons that a stopped server never got to end."""
    if FILES.is_dir():
        for folder in FILES.iterdir():
            if time.time() - folder.stat().st_mtime > 86400:
                drop_files(folder.name)


def store_file(path, data):
    path.parent.mkdir(parents=True, exist_ok=True)
    part = path.with_suffix(".part")
    part.write_bytes(data)
    os.replace(part, path)


def check_origin(ws):
    origin = ws.headers.get("origin")
    return not origin or origin in (
        "http://" + ws.headers["host"],
        "https://" + ws.headers["host"],
    )


class Link:
    def __init__(self, ws, peer):
        self.ws = ws
        self.peer = peer
        self.sent = deque()
        self.layer = 0
        self.ceiling = 2
        self.stable = time.monotonic()
        self.key = True
        self.queue = asyncio.Queue(4)

    def down(self):
        self.layer = max(0, self.layer - 1)
        self.stable = time.monotonic()
        self.key = True

    def put(self, packet):
        # Start a fresh prediction chain after any loss or layer change.
        if packet[0] != self.layer:
            return
        now = time.monotonic()
        if (
            self.sent
            and now - self.sent[0] > 0.6
            or len(self.sent) >= 6
            or self.queue.full()
            or self.peer.q.qsize() > 5
        ):
            self.down()
            return
        if self.key and not packet[1]:
            return
        self.key = False
        self.sent.append(now)
        self.queue.put_nowait(packet)

    def ack(self):
        if not self.sent:
            return
        now = time.monotonic()
        latency = now - self.sent.popleft()
        if latency > 0.45:
            self.down()
        elif latency > 0.24:
            self.stable = now
        elif now - self.stable > 5 and self.layer < self.ceiling and len(self.sent) < 3:
            self.layer += 1
            self.key = True
            self.stable = now

    async def pump(self):
        try:
            while True:
                msg = await self.queue.get()
                await self.ws.send_bytes(msg)
        except (RuntimeError, OSError, WebSocketDisconnect):
            pass


def register(app, find):
    @app.put("/asset/{rid}/{aid}")
    async def upload(rid: str, aid: str, request: Request):
        room = await find(rid)
        if not room or not room.owns(request.headers.get("x-teacher", "")):
            raise HTTPException(403)
        mime = request.headers.get("content-type", "")
        if not re.fullmatch("[a-f0-9]{32}", aid) or mime not in (
            "image/jpeg",
            "image/png",
            "model/gltf-binary",
        ):
            raise HTTPException(400)
        data = bytearray()
        async for block in request.stream():
            if len(data) + len(block) > 30 * 1024**2:
                raise HTTPException(413)
            data.extend(block)
        if not data.startswith(
            b"glTF"
            if mime.startswith("model")
            else b"\x89PNG\r\n\x1a\n"
            if mime == "image/png"
            else b"\xff\xd8"
        ):
            raise HTTPException(400)
        if (
            aid not in room.assets
            and sum(v[0] for v in room.assets.values()) + len(data) > 256 * 1024**2
        ):
            raise HTTPException(413)
        await asyncio.to_thread(store_file, file_path(rid, aid, mime), data)
        if room.ended:
            await asyncio.to_thread(drop_files, rid)
            raise HTTPException(404)
        room.assets[aid] = (len(data), mime)
        room.cast(json.dumps({"t": "asset", "aid": aid}))
        return {"ok": True}

    @app.get("/asset/{rid}/{aid}")
    async def asset(rid: str, aid: str):
        room = await find(rid)
        if (
            room
            and room.board
            and room.board.get("aid") == aid
            and aid not in room.assets
        ):
            return Response(status_code=202, headers={"Cache-Control": "no-store"})
        if not room or aid not in room.assets:
            raise HTTPException(404)
        mime = room.assets[aid][1]
        return FileResponse(
            file_path(rid, aid, mime),
            media_type=mime,
            headers={
                "Cache-Control": "private,max-age=3600,immutable",
                "X-Content-Type-Options": "nosniff",
            },
        )

    @app.websocket("/video/{rid}")
    async def video(ws: WebSocket, rid: str):
        if not check_origin(ws):
            return await ws.close()
        await ws.accept()
        room = await find(rid)
        if not room:
            return await ws.close(4404)
        peer = link = writer = None
        try:
            ticket = await asyncio.wait_for(ws.receive_text(), 6)
            peer = next(
                (v for v in [room.host, *room.viewers] if v and v.ticket == ticket),
                None,
            )
            if not peer or room.ended:
                return await ws.close(4403)
            if peer.video:
                asyncio.create_task(peer.video.ws.close())
            link = peer.video = Link(ws, peer)
            if room.host is peer:
                last = None
                cap = 0
                while room.host is peer and peer.video is link:
                    pkt = await ws.receive_bytes()
                    if len(pkt) == 3 and pkt[0] == 3:
                        cap = min(2, pkt[1])
                        continue
                    if len(pkt) < 3 or len(pkt) > 180000 or pkt[0] > 2 or pkt[1] > 1:
                        raise ValueError()
                    if not room.cam.get("on"):
                        continue
                    layers = {0}
                    for v in room.viewers:
                        if v.video:
                            if v.video.layer > cap:
                                v.video.layer = cap
                                v.video.key = True
                                v.video.stable = time.monotonic()
                            v.video.put(pkt)
                            layers.add(v.video.layer)
                    mask = sum(1 << i for i in layers)
                    if mask != last:
                        await ws.send_text(str(mask))
                        last = mask
            else:
                writer = asyncio.create_task(link.pump())
                while peer in room.viewers and peer.video is link:
                    msg = await ws.receive_text()
                    if msg == "ok":
                        link.ack()
                    elif msg in ("0", "1", "2"):
                        link.ceiling = int(msg)
                        link.layer = min(link.layer, link.ceiling)
                        link.key = True
                    elif msg == "key":
                        link.key = True
        except (
            RuntimeError,
            WebSocketDisconnect,
            TimeoutError,
            OSError,
            ValueError,
            KeyError,
        ):
            pass
        finally:
            if writer:
                writer.cancel()
            if peer and peer.video is link:
                peer.video = None
            try:
                await ws.close()
            except (RuntimeError, OSError):
                pass
