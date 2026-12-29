"""Teachers' notebooks on the server.

Pages are immutable: a changed page is uploaded under a new name, and only the commit
makes it part of the notebook. An interrupted or outdated upload changes nothing.
"""

import asyncio, json, logging, os, re, zlib
from pathlib import Path

from fastapi import HTTPException, Request, Response
from fastapi.responses import FileResponse

import accounts
from channels import KINDS

log = logging.getLogger("smartboard")
FILES = Path(os.getenv("DATA_DIR") or Path(__file__).parent / "data") / "books"
QUOTA = int(os.getenv("QUOTA_MB", "1024")) * 1024**2
MAX_BOOKS = 300
MAX_PAGES = 2000
MAX_FILE = 30 * 1024**2
# Compressed and plain size of one page.
MAX_PACKED = 4 * 1024**2
MAX_PLAIN = 24 * 1024**2
NAME = re.compile("[a-f0-9]{32}")
MAGIC = {
    "image/jpeg": b"\xff\xd8",
    "image/png": b"\x89PNG\r\n\x1a\n",
    "model/gltf-binary": b"glTF",
}


def file_path(uid, aid, mime):
    return FILES / str(uid) / (aid + KINDS[mime])


def page_asset(packed):
    """Checks one gzipped page. Returns the name of the file it shows, if any."""
    d = zlib.decompressobj(31)
    plain = d.decompress(packed, MAX_PLAIN)
    if not d.eof or d.unused_data:
        raise ValueError()
    page = json.loads(plain)
    aid = page.get("aid")
    if not isinstance(page.get("ink"), list) or not (
        aid is None or NAME.fullmatch(aid)
    ):
        raise ValueError()
    return aid


async def teacher(request, write=False):
    if not accounts.pool:
        raise HTTPException(404)
    user = await accounts.current(request)
    if not user:
        raise HTTPException(401)
    # Without a subscription notebooks can still be opened and deleted.
    if write and not user["active"]:
        raise HTTPException(402)
    return user["id"]


def named(*values):
    if not all(NAME.fullmatch(v) for v in values):
        raise HTTPException(404)


async def used(uid):
    return await accounts.pool.fetchval(
        """select (select coalesce(sum(size), 0) from files where owner = $1)
                + (select coalesce(sum(length(data)), 0)
                   from pages p join books b on b.id = p.book where b.owner = $1)""",
        uid,
    )


def title_of(m):
    return " ".join(str(m.get("title", "")).split())[:80] or "Daftar"


async def collect_garbage():
    """Uploads that no notebook uses after a day."""
    if not accounts.pool:
        return
    db = accounts.pool
    await db.execute(
        """delete from books where version = 0
           and updated_at < now() - interval '1 day'"""
    )
    await db.execute(
        """delete from pages p using books b where b.id = p.book
           and not p.rev = any(b.pages) and p.created_at < now() - interval '1 day'"""
    )
    rows = await db.fetch(
        """delete from files f where created_at < now() - interval '1 day'
           and not exists (select 1 from pages p join books b on b.id = p.book
                           where b.owner = f.owner and p.aid = f.aid)
           returning owner, aid, mime"""
    )
    for r in rows:
        path = file_path(r["owner"], r["aid"], r["mime"])
        await asyncio.to_thread(path.unlink, True)
    if rows:
        log.info("removed %d unused notebook files", len(rows))


def register(app):
    @app.get("/api/books")
    async def books(request: Request, response: Response):
        uid = await teacher(request)
        response.headers["Cache-Control"] = "no-store"
        rows = await accounts.pool.fetch(
            """select id, title, version, cardinality(pages) as pages, updated_at
               from books where owner = $1 and version > 0
               order by updated_at desc""",
            uid,
        )
        return dict(
            books=[{**r, "updated_at": r["updated_at"].isoformat()} for r in rows],
            used=int(await used(uid)),
            quota=QUOTA,
        )

    @app.post("/api/books")
    async def new_book(request: Request):
        m = await accounts.body(request)
        uid = await teacher(request, write=True)
        n = await accounts.pool.fetchval(
            "select count(*) from books where owner = $1", uid
        )
        if n >= MAX_BOOKS:
            raise HTTPException(413)
        return dict(
            id=await accounts.pool.fetchval(
                """insert into books (id, owner, title)
                   values (replace(gen_random_uuid()::text, '-', ''), $1, $2)
                   returning id""",
                uid,
                title_of(m),
            )
        )

    @app.get("/api/books/{book}")
    async def open_book(book: str, request: Request, response: Response):
        named(book)
        uid = await teacher(request)
        response.headers["Cache-Control"] = "no-store"
        row = await accounts.pool.fetchrow(
            """select title, version, pages from books
               where id = $1 and owner = $2 and version > 0""",
            book,
            uid,
        )
        if not row:
            raise HTTPException(404)
        return dict(row)

    @app.put("/api/books/{book}")
    async def commit(book: str, request: Request):
        named(book)
        m = await accounts.body(request, 128 * 1024)
        uid = await teacher(request, write=True)
        pages, base = m.get("pages"), m.get("base")
        if (
            not isinstance(base, int)
            or not isinstance(pages, list)
            or not 1 <= len(pages) <= MAX_PAGES
            or len(set(map(str, pages))) != len(pages)
            or not all(isinstance(p, str) and NAME.fullmatch(p) for p in pages)
        ):
            raise HTTPException(400)
        async with accounts.pool.acquire() as c, c.transaction():
            version = await c.fetchval(
                "select version from books where id = $1 and owner = $2 for update",
                book,
                uid,
            )
            if version is None:
                raise HTTPException(404)
            if version != base:
                raise HTTPException(409)
            ready = await c.fetchval(
                """select count(*) from pages p where book = $1 and rev = any($2)
                   and (aid is null or exists (select 1 from files f
                        where f.owner = $3 and f.aid = p.aid))""",
                book,
                pages,
                uid,
            )
            if ready != len(pages):
                raise HTTPException(424)
            await c.execute(
                """update books set pages = $2, title = $3, version = version + 1,
                   updated_at = now() where id = $1""",
                book,
                pages,
                title_of(m),
            )
            await c.execute(
                "delete from pages where book = $1 and not rev = any($2)", book, pages
            )
        return dict(version=version + 1)

    @app.delete("/api/books/{book}")
    async def remove(book: str, request: Request):
        named(book)
        uid = await teacher(request)
        await accounts.pool.execute(
            "delete from books where id = $1 and owner = $2", book, uid
        )
        return {"ok": True}

    @app.put("/api/books/{book}/pages/{rev}")
    async def save_page(book: str, rev: str, request: Request):
        named(book, rev)
        packed = await accounts.read(request, MAX_PACKED)
        uid = await teacher(request, write=True)
        try:
            aid = await asyncio.to_thread(page_asset, packed)
        except (ValueError, zlib.error, AttributeError, TypeError, RecursionError):
            raise HTTPException(400)
        if await used(uid) + len(packed) > QUOTA:
            raise HTTPException(413, "quota")
        done = await accounts.pool.execute(
            """insert into pages (book, rev, aid, data)
               select id, $2, $3, $4 from books where id = $1 and owner = $5
               on conflict do nothing""",
            book,
            rev,
            aid,
            packed,
            uid,
        )
        if done.endswith(" 0") and not await accounts.pool.fetchval(
            "select 1 from books where id = $1 and owner = $2", book, uid
        ):
            raise HTTPException(404)
        return {"ok": True}

    @app.get("/api/books/{book}/pages/{rev}")
    async def load_page(book: str, rev: str, request: Request):
        named(book, rev)
        uid = await teacher(request)
        data = await accounts.pool.fetchval(
            """select data from pages p join books b on b.id = p.book
               where p.book = $1 and p.rev = $2 and b.owner = $3""",
            book,
            rev,
            uid,
        )
        if data is None:
            raise HTTPException(404)
        return Response(
            data,
            media_type="application/json",
            headers={"Content-Encoding": "gzip", "Cache-Control": "no-store"},
        )

    @app.put("/api/files/{aid}")
    async def save_file(aid: str, request: Request):
        named(aid)
        data = await accounts.read(request, MAX_FILE)
        uid = await teacher(request, write=True)
        mime = request.headers.get("content-type", "")
        if mime not in KINDS or not data.startswith(MAGIC[mime]):
            raise HTTPException(400)
        if await used(uid) + len(data) > QUOTA:
            raise HTTPException(413, "quota")
        path = file_path(uid, aid, mime)

        def store():
            path.parent.mkdir(parents=True, exist_ok=True)
            part = path.with_suffix(".part")
            part.write_bytes(data)
            os.replace(part, path)

        await asyncio.to_thread(store)
        await accounts.pool.execute(
            """insert into files (owner, aid, mime, size) values ($1, $2, $3, $4)
               on conflict (owner, aid) do update
               set mime = $3, size = $4, created_at = now()""",
            uid,
            aid,
            mime,
            len(data),
        )
        return {"ok": True}

    @app.get("/api/files/{aid}")
    async def load_file(aid: str, request: Request):
        named(aid)
        uid = await teacher(request)
        mime = await accounts.pool.fetchval(
            "select mime from files where owner = $1 and aid = $2", uid, aid
        )
        path = mime and file_path(uid, aid, mime)
        if not path or not path.is_file():
            raise HTTPException(404)
        return FileResponse(
            path,
            media_type=mime,
            headers={
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
            },
        )
