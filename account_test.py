"""Run with app.py on loopback, both with the same DATABASE_URL. Use a test database."""

import asyncio, json, os, secrets, subprocess, sys, urllib.error, urllib.request
from pathlib import Path

import asyncpg, websockets

HOST = os.getenv("BOARD_TEST", "127.0.0.1:8020")


def address():
    return "2001:db8::" + secrets.token_hex(2) + ":" + secrets.token_hex(2)


class Device:
    def __init__(self):
        self.ip = address()
        self.cookie = self.flags = ""

    def call(self, path, data=None):
        req = urllib.request.Request(
            "http://" + HOST + "/api/" + path,
            data=None if data is None else json.dumps(data).encode(),
            headers={"X-Forwarded-For": self.ip, "Cookie": self.cookie},
        )
        try:
            with urllib.request.urlopen(req) as r:
                if r.headers["Set-Cookie"]:
                    self.flags = r.headers["Set-Cookie"]
                    self.cookie = self.flags.split(";")[0]
                return json.load(r)
        except urllib.error.HTTPError as e:
            return e.code


async def join(room, auth):
    ws = await websockets.connect("ws://" + HOST + "/ws/" + room["rid"], proxy=None)
    await ws.send(json.dumps(auth))
    return ws


async def main():
    phone = "9" + "".join(secrets.choice("0123456789") for _ in range(8))
    person = dict(login=phone, password="sinov-parol", name="Sinov Ustoz")
    a = Device()
    assert a.call("rooms", {}) == 401
    assert a.call("register", {**person, "login": "abc"}) == 400
    assert a.call("register", {**person, "password": "qisqa"}) == 400
    assert a.call("register", person) == {"ok": True}
    assert "HttpOnly" in a.flags and "SameSite=lax" in a.flags
    user = a.call("me")["user"]
    assert user["login"] == "+998" + phone and user["active"], user
    assert user["plan"] == "trial"
    assert Device().call("register", person) == 409

    b = Device()
    assert b.call("login", {**person, "password": "xato"}) == 401
    # The same number in another notation is the same account.
    spaced = "+998 " + phone[:2] + " " + phone[2:]
    assert b.call("login", {**person, "login": spaced}) == {"ok": True}
    guess = Device()
    tries = [guess.call("login", {**person, "password": "x"}) for _ in range(11)]
    assert tries == [401] * 10 + [429], tries
    print("Registration, login and guessing limit: ok")

    first = a.call("rooms", {})
    host = await join(first, {"key": first["key"]})
    assert "ready" in await host.recv()
    assert b.call("rooms", {}) == 409
    again = b.call("rooms", {"mode": "resume"})
    assert again["rid"] == first["rid"] and again["key"] != first["key"]
    old = await join(first, {"key": first["key"]})
    await old.wait_closed()
    assert old.close_code == 4403
    second = await join(again, {"key": again["key"]})
    assert "ready" in await second.recv()
    await host.wait_closed()
    assert host.close_code == 4409
    fresh = b.call("rooms", {"mode": "new"})
    assert fresh["rid"] != first["rid"]
    await second.wait_closed()
    assert second.close_code == 4410
    print("One open lesson per account, resume and replace: ok")

    db = await asyncpg.connect(os.environ["DATABASE_URL"])
    await db.execute(
        "update users set paid_until = now() - interval '1 day' where login = $1",
        user["login"],
    )
    assert a.call("rooms", {"mode": "new"}) == 402
    assert a.call("me")["user"]["active"] is False
    subprocess.run(
        [sys.executable, Path(__file__).parent / "manage.py", "grant", phone, "30"],
        check=True,
        stdout=subprocess.DEVNULL,
    )
    assert isinstance(a.call("rooms", {"mode": "new"}), dict)
    left = await db.fetchval(
        "select extract(day from paid_until - now()) from users where login = $1",
        user["login"],
    )
    assert left == 29, left
    stored = await db.fetchval("select password from users where login = $1", user["login"])
    assert person["password"] not in stored
    assert a.call("logout", {}) == {"ok": True}
    assert a.call("rooms", {}) == 401
    await db.execute("delete from users where login = $1", user["login"])
    await db.close()
    print("Expired subscription, grant and logout: ok")


if __name__ == "__main__":
    asyncio.run(asyncio.wait_for(main(), 40))
