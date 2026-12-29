"""Teacher accounts, subscriptions and room records. Enabled by DATABASE_URL."""

import hashlib, json, logging, os, re, secrets

import asyncpg
from fastapi import HTTPException, Request, Response

log = logging.getLogger("smartboard")
URL = os.getenv("DATABASE_URL", "")
TRIAL_DAYS = int(os.getenv("TRIAL_DAYS", "14"))
CONTACT = os.getenv("SUPPORT_CONTACT", "")
COOKIE = "smartboard_session"
SESSION_DAYS = 60
# An abandoned lesson can be resumed for this long.
RESUME = "1 hour"
pool = None

# Append only. Each entry runs once, in order.
MIGRATIONS = [
    """
    create table users (
        id bigint generated always as identity primary key,
        login text not null unique,
        name text not null,
        password text not null,
        plan text not null default 'trial',
        paid_until timestamptz not null,
        created_at timestamptz not null default now()
    );
    create table sessions (
        token text primary key,
        user_id bigint not null references users on delete cascade,
        expires_at timestamptz not null
    );
    create index on sessions (user_id);
    create table grants (
        id bigint generated always as identity primary key,
        user_id bigint not null references users on delete cascade,
        days int not null,
        note text not null default '',
        created_at timestamptz not null default now()
    );
    create table rooms (
        id text primary key,
        owner bigint not null references users on delete cascade,
        key text not null,
        locked boolean not null default false,
        created_at timestamptz not null default now(),
        last_seen timestamptz not null default now(),
        ended_at timestamptz
    );
    create index on rooms (owner) where ended_at is null;
    """,
    # Teachers are identified by Telegram instead of a login and password.
    """
    alter table users add telegram_id bigint unique, add username text,
        alter login drop not null, drop column password;
    create index on users (lower(username));
    """,
    """
    create table books (
        id text primary key,
        owner bigint not null references users on delete cascade,
        title text not null,
        version int not null default 0,
        pages text[] not null default '{}',
        updated_at timestamptz not null default now()
    );
    create index on books (owner);
    create table pages (
        book text not null references books on delete cascade,
        rev text not null,
        aid text,
        data bytea not null,
        created_at timestamptz not null default now(),
        primary key (book, rev)
    );
    create table files (
        owner bigint not null references users on delete cascade,
        aid text not null,
        mime text not null,
        size int not null,
        created_at timestamptz not null default now(),
        primary key (owner, aid)
    );
    """,
    # Pages with several files, solution sheets, and links for students.
    """
    alter table pages add aids text[] not null default '{}',
        add pid text, add sheet boolean not null default false;
    update pages set aids = array[aid] where aid is not null;
    alter table pages drop column aid;
    alter table books add share text unique;
    """,
]


def digest(token):
    return hashlib.sha256(token.encode()).hexdigest()


async def start():
    global pool
    if not URL:
        return
    pool = await asyncpg.create_pool(URL, min_size=1, max_size=10, command_timeout=10)
    async with pool.acquire() as c, c.transaction():
        await c.execute("select pg_advisory_xact_lock(720511)")
        await c.execute("create table if not exists migrations (n int primary key)")
        done = await c.fetchval("select count(*) from migrations")
        for n, sql in enumerate(MIGRATIONS[done:], done + 1):
            await c.execute(sql)
            await c.execute("insert into migrations values ($1)", n)


async def stop():
    if pool:
        await pool.close()


async def telegram_user(person):
    """The account of a Telegram user. The first visit starts the free trial."""
    name = " ".join(
        f"{person.get('first_name', '')} {person.get('last_name', '')}".split()
    )
    username = person.get("username")
    async with pool.acquire() as c, c.transaction():
        # Usernames move between people. The ID never does.
        await c.execute(
            """update users set username = null
               where lower(username) = lower($1) and telegram_id <> $2""",
            username,
            person["id"],
        )
        return await c.fetchval(
            """insert into users (telegram_id, name, username, paid_until)
               values ($1, $2, $3, now() + $4 * interval '1 day')
               on conflict (telegram_id) do update set name = $2, username = $3
               returning id""",
            person["id"],
            name[:60] or "Ustoz",
            username,
            TRIAL_DAYS,
        )


async def by_telegram(tid):
    return await pool.fetchrow(
        """select id, name, paid_until, paid_until > now() as active
           from users where telegram_id = $1""",
        tid,
    )


async def find_user(who):
    """By Telegram ID or @username."""
    if who.lstrip("-").isdigit():
        return await pool.fetchval(
            "select id from users where telegram_id = $1", int(who)
        )
    return await pool.fetchval(
        "select id from users where lower(username) = lower($1)", who.lstrip("@")
    )


async def current(request):
    token = request.cookies.get(COOKIE)
    if not pool or not token:
        return None
    return await pool.fetchrow(
        """select u.id, u.telegram_id, u.username, u.name, u.plan, u.paid_until,
                  u.paid_until > now() as active
           from sessions s join users u on u.id = s.user_id
           where s.token = $1 and s.expires_at > now()""",
        digest(token),
    )


def public(user):
    return user and dict(
        id=user["id"],
        telegram=user["telegram_id"],
        username=user["username"],
        name=user["name"],
        plan=user["plan"],
        until=user["paid_until"].isoformat(),
        active=user["active"],
    )


async def open_session(uid, request, response):
    token = secrets.token_urlsafe(32)
    await pool.execute(
        "insert into sessions values ($1, $2, now() + $3 * interval '1 day')",
        digest(token),
        uid,
        SESSION_DAYS,
    )
    response.set_cookie(
        COOKIE,
        token,
        max_age=SESSION_DAYS * 86400,
        httponly=True,
        samesite="lax",
        secure=request.url.scheme == "https",
    )


async def read(request, limit):
    raw = bytearray()
    async for block in request.stream():
        raw.extend(block)
        if len(raw) > limit:
            raise HTTPException(413)
    return bytes(raw)


async def body(request, limit=4096):
    raw = await read(request, limit)
    try:
        data = json.loads(raw or b"{}")
    except ValueError:
        raise HTTPException(400)
    if not isinstance(data, dict):
        raise HTTPException(400)
    return data


# Room records. Drawings stay on the teacher's device, which resends the page.
async def claim_room(uid, rid, key, mode):
    """Returns (rid, rooms to end). One open lesson per account."""
    async with pool.acquire() as c, c.transaction():
        await c.execute("select 1 from users where id = $1 for update", uid)
        old = [
            r["id"]
            for r in await c.fetch(
                f"""select id from rooms where owner = $1 and ended_at is null
                    and last_seen > now() - interval '{RESUME}'
                    order by created_at desc""",
                uid,
            )
        ]
        if old and mode == "resume":
            await c.execute(
                "update rooms set key = $2, last_seen = now() where id = $1",
                old[0],
                digest(key),
            )
            return old[0], []
        if old and mode != "new":
            raise HTTPException(409)
        await c.execute(
            "update rooms set ended_at = now() where owner = $1 and ended_at is null",
            uid,
        )
        await c.execute(
            "insert into rooms (id, owner, key) values ($1, $2, $3)",
            rid,
            uid,
            digest(key),
        )
        return rid, old


async def find_room(rid):
    if not pool or not re.fullmatch(r"[\w-]{22}", rid):
        return None
    return await pool.fetchrow(
        f"""select key, locked from rooms where id = $1 and ended_at is null
            and last_seen > now() - interval '{RESUME}'""",
        rid,
    )


async def end_room(rid):
    if pool:
        await pool.execute("update rooms set ended_at = now() where id = $1", rid)


async def lock_room(rid, on):
    if pool:
        await pool.execute("update rooms set locked = $2 where id = $1", rid, on)


async def touch_rooms(ids):
    if pool:
        await pool.execute(
            "update rooms set last_seen = now() where id = any($1::text[])", ids
        )
        await pool.execute("delete from sessions where expires_at < now()")


async def healthy():
    try:
        await pool.fetchval("select 1", timeout=2)
        return True
    except Exception:
        return False


def register(app):
    def enabled():
        if not pool:
            raise HTTPException(404)

    @app.get("/api/me")
    async def me(request: Request, response: Response):
        response.headers["Cache-Control"] = "no-store"
        return dict(
            accounts=bool(pool), user=public(await current(request)), contact=CONTACT
        )

    @app.post("/api/logout")
    async def leave(request: Request, response: Response):
        enabled()
        await body(request)
        await pool.execute(
            "delete from sessions where token = $1",
            digest(request.cookies.get(COOKIE, "")),
        )
        response.delete_cookie(COOKIE)
        return {"ok": True}
