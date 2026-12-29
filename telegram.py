"""Teacher login through a Telegram bot. The Telegram ID is the account.

Browser and app: the page shows a two-digit number and opens the bot. The teacher
picks the same number there, so a forwarded login link cannot capture an account.
Mini App: Telegram signs the launch data, and the server checks the signature.
"""

import asyncio, hashlib, hmac, json, logging, os, secrets, time
from urllib.parse import parse_qsl

import httpx
from fastapi import HTTPException, Request, Response

import accounts

log = logging.getLogger("smartboard")
# Request logs would contain the bot token as part of the address.
logging.getLogger("httpx").setLevel(logging.WARNING)

TOKEN = os.getenv("TELEGRAM_BOT_TOKEN", "")
API = os.getenv("TELEGRAM_API", "https://api.telegram.org")
PUBLIC_URL = os.getenv("PUBLIC_URL", "").rstrip("/")
LIFETIME = 300
MAX_PENDING = 5000


class Login:
    def __init__(self):
        self.code = secrets.token_urlsafe(12)
        self.secret = secrets.token_urlsafe(32)
        self.number = secrets.randbelow(90) + 10
        self.expires = time.monotonic() + LIFETIME
        self.state = "wait"
        self.user = None


by_code = {}
by_secret = {}
bot_name = ""
client = None


def forget(login):
    by_code.pop(login.code, None)
    by_secret.pop(login.secret, None)


def prune():
    for login in list(by_code.values()):
        if time.monotonic() > login.expires:
            forget(login)


def pending(table, key):
    login = table.get(key)
    return login if login and time.monotonic() <= login.expires else None


async def call(method, **data):
    r = await client.post(f"{API}/bot{TOKEN}/{method}", json=data)
    reply = r.json()
    if not reply.get("ok"):
        raise BotError(reply.get("error_code"), reply.get("description"))
    return reply["result"]


class BotError(Exception):
    def __init__(self, code, text):
        super().__init__(f"{code} {text}")
        self.code = code


def keyboard(*rows):
    return {"inline_keyboard": list(rows)}


async def greet(chat, user):
    row = await accounts.by_telegram(user["id"])
    if row:
        text = f"{row['name']}, obuna {row['paid_until']:%d.%m.%Y} " + (
            "gacha faol." if row["active"] else "da tugagan."
        )
    else:
        text = "SmartBoard — ustozlar uchun jonli doska."
    if accounts.CONTACT:
        text += "\nObuna uchun: " + accounts.CONTACT
    text += f"\nTelegram ID: {user['id']}"
    extra = {}
    if PUBLIC_URL.startswith("https://"):
        extra["reply_markup"] = keyboard(
            [{"text": "Doskani ochish", "web_app": {"url": PUBLIC_URL + "/"}}],
            [{"text": "Brauzerda ochish", "url": PUBLIC_URL + "/"}],
        )
    await call("sendMessage", chat_id=chat, text=text, **extra)


async def ask_number(chat, code):
    login = pending(by_code, code)
    if not login or login.state != "wait":
        await call(
            "sendMessage",
            chat_id=chat,
            text="Bu kirish havolasi eskirgan. SmartBoardda qaytadan urining.",
        )
        return
    numbers = {login.number}
    while len(numbers) < 3:
        numbers.add(secrets.randbelow(90) + 10)
    row = [
        {"text": str(n), "callback_data": f"in:{code}:{n}"}
        for n in sorted(numbers, key=lambda _: secrets.randbelow(1000))
    ]
    await call(
        "sendMessage",
        chat_id=chat,
        text="SmartBoardga kirish. Ekraningizda ko‘ringan raqamni tanlang.\n\n"
        "Kirishni o‘zingiz boshlamagan bo‘lsangiz, «Bekor qilish»ni bosing.",
        reply_markup=keyboard(
            row, [{"text": "Bekor qilish", "callback_data": f"in:{code}:0"}]
        ),
    )


async def answer(query):
    parts = str(query.get("data", "")).split(":")
    login = pending(by_code, parts[1]) if len(parts) == 3 else None
    if not login or login.state != "wait":
        text = "Bu kirish havolasi eskirgan."
    elif parts[2] == str(login.number):
        login.user = await accounts.telegram_user(query["from"])
        login.state = "ok"
        text = "Kirdingiz. SmartBoard oynasiga qayting."
    else:
        # One guess only.
        login.state = "no"
        text = "Kirish bekor qilindi."
    await call("answerCallbackQuery", callback_query_id=query["id"])
    message = query.get("message")
    if message:
        await call(
            "editMessageText",
            chat_id=message["chat"]["id"],
            message_id=message["message_id"],
            text=text,
        )


async def update(u):
    if "callback_query" in u:
        await answer(u["callback_query"])
        return
    m = u.get("message") or {}
    if m.get("chat", {}).get("type") != "private" or "from" not in m:
        return
    words = str(m.get("text", "")).split()
    if len(words) == 2 and words[0] == "/start":
        await ask_number(m["chat"]["id"], words[1])
    else:
        await greet(m["chat"]["id"], m["from"])


async def run():
    """Long polling, so the bot also works on a computer without a public address."""
    global bot_name, client
    if not TOKEN:
        log.warning("TELEGRAM_BOT_TOKEN is not set: teachers cannot log in")
        return
    offset = 0
    async with httpx.AsyncClient(timeout=httpx.Timeout(15, read=40)) as client:
        while True:
            try:
                if not bot_name:
                    bot_name = (await call("getMe"))["username"]
                    log.info("bot @%s is running", bot_name)
                for u in await call(
                    "getUpdates",
                    offset=offset,
                    timeout=25,
                    allowed_updates=["message", "callback_query"],
                ):
                    offset = u["update_id"] + 1
                    try:
                        await update(u)
                    except Exception as e:
                        log.warning("bot update failed: %s %s", type(e).__name__, e)
            except BotError as e:
                if e.code in (401, 404):
                    log.error("Telegram rejected TELEGRAM_BOT_TOKEN")
                    return
                # 409 means another server or a webhook uses the same bot.
                log.error("Telegram error: %s", e)
                await asyncio.sleep(5)
            except Exception as e:
                log.warning("Telegram is unreachable: %s", type(e).__name__)
                await asyncio.sleep(5)


def signed_user(data):
    """The user in Mini App launch data, or None if the signature is wrong."""
    try:
        fields = dict(parse_qsl(data, keep_blank_values=True, strict_parsing=True))
        given = fields.pop("hash")
        text = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
        key = hmac.new(b"WebAppData", TOKEN.encode(), hashlib.sha256).digest()
        good = hmac.new(key, text.encode(), hashlib.sha256).hexdigest()
        if not hmac.compare_digest(good.encode(), given.encode()):
            return None
        if abs(time.time() - int(fields["auth_date"])) > 3600:
            return None
        user = json.loads(fields["user"])
        return user if isinstance(user["id"], int) else None
    except (KeyError, ValueError, TypeError):
        return None


def register(app, throttle):
    starts = throttle(40)

    def ready():
        if not accounts.pool:
            raise HTTPException(404)

    @app.post("/api/telegram/start")
    async def start(request: Request):
        ready()
        await accounts.body(request)
        ip = request.client.host if request.client else "?"
        if starts.blocked(ip):
            raise HTTPException(429)
        if not bot_name or len(by_code) >= MAX_PENDING:
            raise HTTPException(503)
        starts.hit(ip)
        login = Login()
        by_code[login.code] = by_secret[login.secret] = login
        return dict(
            secret=login.secret,
            number=login.number,
            link=f"https://t.me/{bot_name}?start={login.code}",
            seconds=LIFETIME,
        )

    @app.post("/api/telegram/check")
    async def check(request: Request, response: Response):
        ready()
        m = await accounts.body(request)
        login = pending(by_secret, str(m.get("secret", "")))
        if not login:
            return {"state": "old"}
        if login.state != "wait":
            forget(login)
        if login.state == "ok":
            await accounts.open_session(login.user, request, response)
        return {"state": login.state}

    @app.post("/api/telegram/webapp")
    async def webapp(request: Request, response: Response):
        ready()
        m = await accounts.body(request)
        user = TOKEN and signed_user(str(m.get("data", "")))
        if not user:
            raise HTTPException(401)
        uid = await accounts.telegram_user(user)
        await accounts.open_session(uid, request, response)
        return {"ok": True}

    return [starts]
