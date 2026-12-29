"""Starts its own server. Needs DATABASE_URL of a test database."""

import asyncio, gzip, json, os, secrets
from pathlib import Path

import asyncpg

from testkit import Device, Telegram, person, smartboard

PNG = b"\x89PNG\r\n\x1a\n" + bytes(400_000)


def name():
    return secrets.token_hex(16)


def packed(**page):
    return gzip.compress(json.dumps({"ink": [], **page}).encode())


async def cleanup(tids):
    """Ages unused uploads, runs the collector, then removes the test accounts."""
    import accounts, books

    await accounts.start()
    db = accounts.pool
    await db.execute("update files set created_at = now() - interval '2 days'")
    await books.collect_garbage()
    left = await db.fetchval("select count(*) from files where mime = 'image/png'")
    await db.execute("delete from users where telegram_id = any($1::bigint[])", tids)
    await accounts.stop()
    return left


def main(host):
    tg_a, tg_b = person(), person()
    a, b = Device(host).login(tg, tg_a), Device(host).login(tg, tg_b)
    put = lambda d, path, raw, mime="": d.call(path, method="PUT", raw=raw, mime=mime)

    book = a.call("books", {"title": "Algebra"})["id"]
    commit = lambda d, base, pages: d.call(
        "books/" + book, dict(base=base, title="Algebra", pages=pages), "PUT"
    )
    assert a.call("books")["books"] == []
    r1, r2, aid = name(), name(), name()
    assert put(a, f"books/{book}/pages/{r1}", b"not gzip") == 400
    assert put(a, f"books/{book}/pages/{r1}", gzip.compress(b"[]")) == 400
    bomb = gzip.compress(b'{"ink":["' + bytes(30_000_000) + b'"]}')
    assert put(a, f"books/{book}/pages/{r1}", bomb) == 400
    assert b"ok" in put(a, f"books/{book}/pages/{r1}", packed(pid="1"))
    assert b"ok" in put(a, f"books/{book}/pages/{r2}", packed(pid="2", aid=aid))
    # A page is not accepted before the file it shows.
    assert commit(a, 0, [r1, r2]) == 424
    assert put(a, "files/" + aid, b"<html>", "image/png") == 400
    assert b"ok" in put(a, "files/" + aid, PNG, "image/png")
    assert commit(a, 0, [r1, r1]) == 400
    assert commit(a, 0, [r1, r2]) == {"version": 1}
    # An older copy cannot overwrite a newer one.
    assert commit(a, 0, [r1]) == 409
    got = a.call("books/" + book)
    assert got == {"title": "Algebra", "version": 1, "pages": [r1, r2]}, got
    page = a.call(f"books/{book}/pages/{r2}", method="GET", raw=None)
    assert json.loads(gzip.decompress(page))["pid"] == "2"
    assert a.call("files/" + aid) == PNG
    print("Upload, commit and conflict: ok")

    for path in (f"books/{book}", f"books/{book}/pages/{r1}", f"files/{aid}"):
        assert b.call(path) == 404 and Device(host).call(path) == 401
    assert commit(b, 1, [r1]) == 404
    assert put(b, f"books/{book}/pages/{name()}", packed()) == 404
    b.call("books/" + book, method="DELETE")
    assert a.call("books/" + book)["version"] == 1
    print("Notebooks are private: ok")

    # The server allows 1 MB here. The third file does not fit.
    assert b"ok" in put(a, "files/" + name(), PNG, "image/png")
    assert put(a, "files/" + name(), PNG, "image/png") == 413
    assert commit(a, 1, [r1]) == {"version": 2}
    assert a.call(f"books/{book}/pages/{r2}") == 404
    assert asyncio.run(cleanup([tg_a["id"], tg_b["id"]])) == 0
    print("Space limit and removal of unused files: ok")


if __name__ == "__main__":
    tg = Telegram()
    with smartboard(tg, QUOTA_MB="1") as (host, folder):
        os.environ["DATA_DIR"] = folder
        main(host)
        assert not [f for f in Path(folder).rglob("*") if f.is_file()]
