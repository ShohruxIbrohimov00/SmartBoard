"""Administrator commands. Needs the same DATABASE_URL as app.py.

python manage.py list
python manage.py grant 123456789 30 "Naqd to'lov"
python manage.py grant @username 30
"""

import asyncio, sys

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
                    u["telegram_id"] or "-",
                    "@" + u["username"] if u["username"] else "-",
                    u["name"],
                    u["plan"],
                    f"{u['paid_until']:%Y-%m-%d}",
                    "faol" if u["active"] else "tugagan",
                    sep=" | ",
                )
            return
        if len(args) < 3 or args[0] != "grant" or not args[2].isdigit():
            sys.exit(__doc__)
        uid = await accounts.find_user(args[1])
        if not uid:
            sys.exit("Foydalanuvchi topilmadi. U avval botda ro'yxatdan o'tishi kerak.")
        async with db.acquire() as c, c.transaction():
            until = await c.fetchval(
                """update users set plan = 'pro', paid_until =
                   greatest(paid_until, now()) + $2 * interval '1 day'
                   where id = $1 returning paid_until""",
                uid,
                int(args[2]),
            )
            await c.execute(
                "insert into grants (user_id, days, note) values ($1, $2, $3)",
                uid,
                int(args[2]),
                " ".join(args[3:]),
            )
        print(f"Obuna {until:%Y-%m-%d} gacha")
    finally:
        await accounts.stop()


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1:]))
