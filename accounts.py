"""Teacher accounts, subscriptions and room records. Enabled by DATABASE_URL."""

import asyncio, hashlib, json, logging, os, re, secrets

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


# Each hash takes 16 MB, so a login burst must not run them all at once.
hashing = asyncio.Semaphore(4)


def scrypt(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=2**14, r=8, p=1).hex()


async def make_hash(password):
    salt = secrets.token_bytes(16)
    async with hashing:
        return salt.hex() + ":" + await asyncio.to_thread(scrypt, password, salt)


async def check_hash(password, stored):
    salt, _, value = (stored or "00" * 16 + ":").partition(":")
    async with hashing:
        got = await asyncio.to_thread(scrypt, password, bytes.fromhex(salt))
    return secrets.compare_digest(got, value)


def normal_login(value):
    """Email address, or a phone number. Nine digits are an Uzbek number."""
    value = str(value or "").strip().lower()
    if "@" in value:
        ok = len(value) <= 120 and re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", value)
        return value if ok else None
    if re.search(r"[^\d+()\-\s]", value):
        return None
    digits = re.sub(r"\D", "", value)
    if len(digits) == 9:
        digits = "998" + digits
    return "+" + digits if 11 <= len(digits) <= 15 else None


async def current(request):
    token = request.cookies.get(COOKIE)
    if not pool or not token:
        return None
    return await pool.fetchrow(
        """select u.id, u.login, u.name, u.plan, u.paid_until,
                  u.paid_until > now() as active
           from sessions s join users u on u.id = s.user_id
           where s.token = $1 and s.expires_at > now()""",
        digest(token),
    )


def public(user):
    return user and dict(
        login=user["login"],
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


async def body(request):
    raw = bytearray()
    async for block in request.stream():
        raw.extend(block)
        if len(raw) > 4096:
            raise HTTPException(413)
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


def register(app, throttle):
    failures = throttle(10)
    by_address = throttle(40)
    signups = throttle(20)

    def address(request):
        return request.client.host if request.client else "?"

    def enabled():
        if not pool:
            raise HTTPException(404)

    @app.get("/api/me")
    async def me(request: Request, response: Response):
        response.headers["Cache-Control"] = "no-store"
        return dict(
            accounts=bool(pool), user=public(await current(request)), contact=CONTACT
        )

    @app.post("/api/register")
    async def signup(request: Request, response: Response):
        enabled()
        m = await body(request)
        ip = address(request)
        if signups.blocked(ip):
            raise HTTPException(429)
        login, password = normal_login(m.get("login")), str(m.get("password", ""))
        name = " ".join(str(m.get("name", "")).split())[:60]
        if not login:
            raise HTTPException(400, "login")
        if not 8 <= len(password) <= 200:
            raise HTTPException(400, "password")
        if not name:
            raise HTTPException(400, "name")
        signups.hit(ip)
        uid = await pool.fetchval(
            """insert into users (login, name, password, paid_until)
               values ($1, $2, $3, now() + $4 * interval '1 day')
               on conflict (login) do nothing returning id""",
            login,
            name,
            await make_hash(password),
            TRIAL_DAYS,
        )
        if not uid:
            raise HTTPException(409)
        await open_session(uid, request, response)
        log.info("user %d registered", uid)
        return {"ok": True}

    @app.post("/api/login")
    async def enter(request: Request, response: Response):
        enabled()
        ip = address(request)
        m = await body(request)
        login = normal_login(m.get("login")) or ""
        pair = ip + " " + login
        if failures.blocked(pair) or by_address.blocked(ip):
            raise HTTPException(429)
        user = await pool.fetchrow(
            "select id, password from users where login = $1", login
        )
        # Unknown logins cost the same time as wrong passwords.
        ok = await check_hash(
            str(m.get("password", ""))[:200], user and user["password"]
        )
        if not user or not ok:
            failures.hit(pair)
            by_address.hit(ip)
            raise HTTPException(401)
        await open_session(user["id"], request, response)
        return {"ok": True}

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

    return failures, by_address, signups
