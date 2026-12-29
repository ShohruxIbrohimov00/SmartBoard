"""Administrator commands. Needs the same DATABASE_URL as app.py.

python manage.py list
python manage.py grant 901234567 30 "Naqd to'lov"
python manage.py password 901234567
"""

import asyncio, getpass, sys

import accounts


async def main(args):
    if not accounts.URL:
        sys.exit("DATABASE_URL belgilanmagan")
    await accounts.start()
    db = accounts.pool
    try:
        if args == ["list"]:
            for u in await db.fetch(
                "select *, paid_until > now() as active from users order by id"
            ):
                print(
                    u["login"],
                    u["name"],
                    u["plan"],
                    f"{u['paid_until']:%Y-%m-%d}",
                    "faol" if u["active"] else "tugagan",
                    sep=" | ",
                )
            return
        if len(args) < 2 or args[0] not in ("grant", "password"):
            sys.exit(__doc__)
        uid = await db.fetchval(
            "select id from users where login = $1", accounts.normal_login(args[1])
        )
        if not uid:
            sys.exit("Foydalanuvchi topilmadi")
        if args[0] == "grant":
            days = int(args[2])
            async with db.acquire() as c, c.transaction():
                until = await c.fetchval(
                    """update users set plan = 'pro', paid_until =
                       greatest(paid_until, now()) + $2 * interval '1 day'
                       where id = $1 returning paid_until""",
                    uid,
                    days,
                )
                await c.execute(
                    "insert into grants (user_id, days, note) values ($1, $2, $3)",
                    uid,
                    days,
                    " ".join(args[3:]),
                )
            print(f"Obuna {until:%Y-%m-%d} gacha")
        else:
            password = getpass.getpass("Yangi parol: ")
            if len(password) < 8:
                sys.exit("Kamida 8 belgi kerak")
            hashed = await accounts.make_hash(password)
            async with db.acquire() as c, c.transaction():
                await c.execute(
                    "update users set password = $2 where id = $1", uid, hashed
                )
                await c.execute("delete from sessions where user_id = $1", uid)
            print("Parol almashtirildi, barcha qurilmalardan chiqarildi")
    finally:
        await accounts.stop()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
