"""Starts its own server. Needs DATABASE_URL of a test database."""

import asyncio, json, os, subprocess, sys
from pathlib import Path

import asyncpg, websockets

from testkit import Device, Telegram, launch_data, person, smartboard


def logins(tg, host):
    who = person()
    a = Device(host)
    assert a.call("rooms", {}) == 401
    t = a.call("telegram/start", {})
    check = {"secret": t["secret"]}
    assert a.call("telegram/check", check) == {"state": "wait"}
    assert t["link"].startswith("https://t.me/sinov_bot?start=")
    assert t["secret"] not in t["link"]
    tg.approve(who, t["link"], t["number"])
    assert a.call("telegram/check", check) == {"state": "ok"}
    assert "HttpOnly" in a.flags and "SameSite=lax" in a.flags
    assert Device(host).call("telegram/check", check) == {"state": "old"}
    user = a.call("me")["user"]
    assert user["telegram"] == who["id"] and user["active"] and user["plan"] == "trial"

    # Someone who did not see the screen picks a wrong number.
    b = Device(host)
    t = b.call("telegram/start", {})
    assert "bekor" in tg.approve(who, t["link"], "wrong")
    assert b.call("telegram/check", {"secret": t["secret"]}) == {"state": "no"}
    assert b.call("me")["user"] is None
    assert "eskirgan" in tg.write(who, "/start " + t["link"].split("=")[1])["text"]
    assert str(who["id"]) in tg.write(who, "/start")["text"]

    who["first_name"] = "Yangi"
    c = Device(host)
    data = launch_data(who)
    assert c.call("telegram/webapp", {"data": data.replace("Yangi", "Soxta")}) == 401
    assert c.call("telegram/webapp", {"data": launch_data(who, "2:other")}) == 401
    assert c.call("telegram/webapp", {"data": launch_data(who, age=7200)}) == 401
    assert c.call("telegram/webapp", {"data": data}) == {"ok": True}
    again = c.call("me")["user"]
    assert again["id"] == user["id"] and again["until"] == user["until"]
    assert again["name"] == "Yangi Ustoz"

    d = Device(host)
    many = [d.call("telegram/start", {}) for _ in range(41)]
    assert many[39] != 429 and many[40] == 429
    print("Telegram login, Mini App and limits: ok")
    return who, a, c


async def lessons(host, a, b):
    async def join(room):
        ws = await websockets.connect(f"ws://{host}/ws/{room['rid']}", proxy=None)
        await ws.send(json.dumps({"key": room["key"]}))
        return ws

    first = a.call("rooms", {})
    one = await join(first)
    assert "ready" in await one.recv()
    assert b.call("rooms", {}) == 409
    again = b.call("rooms", {"mode": "resume"})
    assert again["rid"] == first["rid"] and again["key"] != first["key"]
    old = await join(first)
    await old.wait_closed()
    assert old.close_code == 4403
    two = await join(again)
    assert "ready" in await two.recv()
    await one.wait_closed()
    assert one.close_code == 4409
    assert b.call("rooms", {"mode": "new"})["rid"] != first["rid"]
    await two.wait_closed()
    assert two.close_code == 4410
    print("One open lesson per account, resume and replace: ok")


async def subscription(who, a):
    db = await asyncpg.connect(os.environ["DATABASE_URL"])
    tid = who["id"]

    async def expire():
        await db.execute(
            """update users set paid_until = now() - interval '1 day'
               where telegram_id = $1""",
            tid,
        )

    for name in (str(tid), "@" + who["username"].upper()):
        await expire()
        assert a.call("rooms", {"mode": "new"}) == 402
        assert a.call("books", {"title": "x"}) == 402
        assert a.call("me")["user"]["active"] is False
        subprocess.run(
            [sys.executable, Path(__file__).parent / "manage.py", "grant", name, "30"],
            check=True,
            stdout=subprocess.DEVNULL,
        )
        assert isinstance(a.call("rooms", {"mode": "new"}), dict)
    left = await db.fetchval(
        "select extract(day from paid_until - now()) from users where telegram_id = $1",
        tid,
    )
    assert left == 29, left
    assert a.call("logout", {}) == {"ok": True}
    assert a.call("rooms", {}) == 401
    await db.execute("delete from users where telegram_id = $1", tid)
    await db.close()
    print("Expired subscription, grant and logout: ok")


if __name__ == "__main__":
    tg = Telegram()
    with smartboard(tg) as (host, _):
        who, a, b = logins(tg, host)
        asyncio.run(asyncio.wait_for(lessons(host, a, b), 20))
        asyncio.run(asyncio.wait_for(subscription(who, a), 20))
