"""Recorded lessons: the teacher's voice and board, replayed by the same page.

No video is made. A recording is the stream students get, with times. Questions,
names of students and the camera are never written.

FILES/<owner>/<token>/log holds records of <u32 ms><u8 kind><u32 length><data>.
Kind: 1 voice (one Opus packet), otherwise a JSON message; +2 zlib, +4 a whole page.
"""

import asyncio, json, logging, os, re, secrets, shutil, struct, time, zlib
from pathlib import Path

from fastapi import HTTPException, Request, Response
from fastapi.responses import FileResponse

import accounts
from channels import MIMES, file_path

log = logging.getLogger("smartboard")
FILES = Path(os.getenv("DATA_DIR") or Path(__file__).parent / "data") / "records"
QUOTA = int(os.getenv("RECORD_MB", "2048")) * 1024**2
ID = re.compile(r"(local|\d{1,18})-([\w-]{22})", re.ASCII)
AID = re.compile(r'"(?:aid|pdf)":"([a-f0-9]{32})"')
active = {}


def folder_of(rid):
    m = ID.fullmatch(str(rid))
    return FILES / m[1] / m[2] if m else None


def folder_size(path):
    return sum(f.stat().st_size for f in path.rglob("*") if f.is_file())


def read_meta(path):
    try:
        return json.loads((path / "meta.json").read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return None


class Recorder:
    def __init__(self, room, title):
        self.room = room
        self.id = f"{room.owner}-{secrets.token_urlsafe(16)}"
        self.folder = folder_of(self.id)
        self.meta = dict(
            id=self.id, title=title, created=int(time.time()), key=room.key
        )
        self.items = []
        self.wanted = set()
        self.copied = set()
        self.passed = 0
        self.since = time.monotonic()
        self.used = None
        self.size = 0
        self.closed = False
        self.wake = asyncio.Event()
        active[self.id] = self
        self.task = asyncio.create_task(self.run())

    def now(self):
        running = time.monotonic() - self.since if self.since else 0
        return int((self.passed + running) * 1000)

    def clock(self, on):
        """Time stands still while the teacher is away."""
        if on and not self.since:
            self.since = time.monotonic()
        elif not on and self.since:
            self.passed += time.monotonic() - self.since
            self.since = 0

    def write(self, msg, key=False):
        if self.closed or not self.since:
            return
        if isinstance(msg, bytes):
            self.items.append((self.now(), 1, msg))
            return
        self.wanted.update(AID.findall(msg))
        self.items.append((self.now(), 4 if key else 0, msg))

    async def run(self):
        try:
            last = False
            while not last:
                try:
                    await asyncio.wait_for(self.wake.wait(), 2)
                except TimeoutError:
                    pass
                # What arrived during a slow write still goes out in one more round.
                last = self.closed
                await self.flush()
                if not last and self.used + self.size > QUOTA:
                    self.fail("Yozuvlar uchun joy tugadi. Eski yozuvlarni o‘chiring.")
        except Exception:
            log.exception("recording %s failed", self.id[-6:])
            self.fail("Darsni yozib olish to‘xtadi. Serverda xato.")
        finally:
            active.pop(self.id, None)

    def fail(self, text):
        self.closed = True
        if self.room.rec is self:
            self.room.rec = None
        if self.room.host:
            self.room.host.send(json.dumps(dict(t="rec", on=False)))
            self.room.host.send(json.dumps(dict(t="notice", text=text)))

    async def flush(self):
        items, self.items = self.items, []
        files = {
            a: self.room.assets[a][1]
            for a in self.wanted - self.copied
            if a in self.room.assets
        }
        meta = dict(self.meta, ms=self.now())
        await asyncio.to_thread(self.save, items, files, meta)
        self.copied.update(files)

    def save(self, items, files, meta):
        if self.used is None:
            self.used = folder_size(self.folder.parent)
            self.folder.mkdir(parents=True)
        out = bytearray()
        for ms, kind, data in items:
            if kind != 1:
                data = data.encode()
                if len(data) > 2000:
                    data = zlib.compress(data)
                    kind += 2
            out += struct.pack("<IBI", ms, kind, len(data)) + data
        with open(self.folder / "log", "ab") as f:
            f.write(out)
        self.size += len(out)
        for aid, mime in files.items():
            source = file_path(self.room.rid, aid, mime)
            target = self.folder / source.name
            # The lesson's copy is deleted at its end. This one stays.
            try:
                os.link(source, target)
            except OSError:
                shutil.copyfile(source, target)
            self.size += target.stat().st_size
        part = self.folder / "meta.part"
        part.write_text(
            json.dumps(dict(meta, size=self.size), ensure_ascii=False), encoding="utf-8"
        )
        os.replace(part, self.folder / "meta.json")

    async def finish(self):
        self.clock(False)
        self.closed = True
        self.wake.set()
        await self.task
        if self.passed < 1:
            await asyncio.to_thread(shutil.rmtree, self.folder, True)


def start(room, title):
    """Begins with the whole picture that students see at this moment."""
    rec = Recorder(room, " ".join(str(title or "").split())[:80] or "Dars")
    dump = lambda m: json.dumps(m, ensure_ascii=False, separators=(",", ":"))
    if room.board:
        rec.write(dump(room.board), True)
    if room.sheet:
        rec.write(dump(room.sheet))
        if not room.front:
            rec.write('{"t":"front","on":false}')
    return rec


def register(app):
    def public(meta):
        fields = {k: meta.get(k) for k in ("id", "title", "created", "ms", "size")}
        return dict(fields, live=meta["id"] in active)

    async def finished(rid):
        folder = folder_of(rid)
        if folder and rid in active:
            raise HTTPException(409)
        meta = folder and await asyncio.to_thread(read_meta, folder)
        if not meta:
            raise HTTPException(404)
        return folder, meta

    def owns(meta, key):
        return secrets.compare_digest(accounts.digest(str(key)), meta["key"])

    @app.post("/api/records")
    async def records(request: Request, response: Response):
        response.headers["Cache-Control"] = "no-store"
        m = await accounts.body(request, 65536)
        user = await accounts.current(request)

        def collect():
            found = {}
            if user:
                for path in (FILES / str(user["id"])).glob("*/meta.json"):
                    meta = read_meta(path.parent)
                    if meta:
                        found[meta["id"]] = meta
            # Without accounts the browser that taught keeps the keys.
            mine = m.get("mine")
            for item in mine[:300] if isinstance(mine, list) else []:
                if not isinstance(item, dict):
                    continue
                folder = folder_of(item.get("id"))
                meta = folder and read_meta(folder)
                if meta and owns(meta, item.get("key")):
                    found[meta["id"]] = meta
            return sorted(found.values(), key=lambda a: -a["created"])

        rows = [public(a) for a in await asyncio.to_thread(collect)]
        return dict(records=rows, quota=QUOTA)

    @app.post("/api/records/delete")
    async def delete(request: Request):
        m = await accounts.body(request)
        folder, meta = await finished(m.get("id"))
        user = await accounts.current(request)
        if not (user and folder.parent.name == str(user["id"])) and not owns(
            meta, m.get("key")
        ):
            raise HTTPException(403)
        await asyncio.to_thread(shutil.rmtree, folder, True)
        return {"ok": True}

    headers = {"Cache-Control": "private,max-age=3600", "X-Content-Type-Options": "nosniff"}

    @app.get("/record/{rid}/info")
    async def info(rid: str, response: Response):
        response.headers["Cache-Control"] = "no-store"
        return public((await finished(rid))[1])

    @app.get("/record/{rid}/log")
    async def events(rid: str):
        folder, _ = await finished(rid)
        return FileResponse(
            folder / "log", media_type="application/octet-stream", headers=headers
        )

    @app.get("/record/{rid}/asset/{aid}")
    async def asset(rid: str, aid: str):
        folder, _ = await finished(rid)
        if re.fullmatch("[a-f0-9]{32}", aid):
            for suffix, mime in MIMES.items():
                if (folder / (aid + suffix)).is_file():
                    return FileResponse(
                        folder / (aid + suffix), media_type=mime, headers=headers
                    )
        raise HTTPException(404)
