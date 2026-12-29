"""A stand-in for Telegram and a private SmartBoard server for the tests."""

import contextlib, hashlib, hmac, json, os, queue, secrets, shutil, socket
import subprocess, sys, tempfile, threading, time, urllib.error, urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlencode

TOKEN = "1:test"


class Telegram:
    """Answers the bot and lets a test act as a person writing to it."""

    def __init__(self):
        self.updates = queue.Queue()
        self.sent = queue.Queue()
        self.n = 0
        fake = self

        class Handler(BaseHTTPRequestHandler):
            def do_POST(self):
                m = json.loads(self.rfile.read(int(self.headers["Content-Length"])))
                method = self.path.rsplit("/", 1)[1]
                result = True
                if not self.path.startswith("/bot" + TOKEN + "/"):
                    method, result = "", None
                if method == "getMe":
                    result = {"username": "sinov_bot"}
                elif method == "getUpdates":
                    try:
                        result = [fake.updates.get(timeout=0.5)]
                    except queue.Empty:
                        result = []
                elif method:
                    fake.sent.put((method, m))
                body = json.dumps({"ok": result is not None, "result": result})
                self.send_response(200)
                self.send_header("Content-Length", str(len(body)))
                self.end_headers()
                self.wfile.write(body.encode())

            def log_message(self, *_):
                pass

        self.server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
        self.url = f"http://127.0.0.1:{self.server.server_port}"
        threading.Thread(target=self.server.serve_forever, daemon=True).start()

    def push(self, **update):
        self.n += 1
        self.updates.put({"update_id": self.n, **update})

    def write(self, person, text):
        chat = {"id": person["id"], "type": "private"}
        self.push(message={"from": person, "chat": chat, "text": text})
        return self.reply("sendMessage")

    def press(self, person, data):
        message = {"chat": {"id": person["id"]}, "message_id": 1}
        self.push(
            callback_query={
                "id": "1",
                "from": person,
                "data": data,
                "message": message,
            }
        )
        return self.reply("editMessageText")

    def reply(self, method):
        while True:
            got, m = self.sent.get(timeout=5)
            if got == method:
                return m

    def approve(self, person, link, number):
        """Follow a login link and pick a number, as the teacher does."""
        asked = self.write(person, "/start " + link.split("start=")[1])
        row = asked["reply_markup"]["inline_keyboard"][0]
        assert len(row) == 3
        data = next(
            (b["callback_data"] for b in row if b["text"] == str(number)),
            row[0]["callback_data"].rsplit(":", 1)[0] + ":0",
        )
        return self.press(person, data)["text"]


def person(name="Sinov"):
    return {
        "id": 7_000_000_000 + secrets.randbelow(10**9),
        "first_name": name,
        "last_name": "Ustoz",
        "username": "u" + secrets.token_hex(6),
    }


def launch_data(who, token=TOKEN, age=0):
    """Mini App data signed the way Telegram does it."""
    fields = {
        "auth_date": str(int(time.time()) - age),
        "query_id": "x",
        "user": json.dumps(who),
    }
    text = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    key = hmac.new(b"WebAppData", token.encode(), hashlib.sha256).digest()
    fields["hash"] = hmac.new(key, text.encode(), hashlib.sha256).hexdigest()
    return urlencode(fields)


class Device:
    """A browser with its own address and cookies."""

    def __init__(self, host):
        self.host = host
        self.ip = "2001:db8::" + secrets.token_hex(2) + ":" + secrets.token_hex(2)
        self.cookie = self.flags = ""

    def call(self, path, data=None, method=None, raw=None, mime="application/json"):
        body = raw if raw is not None else data and json.dumps(data).encode()
        if data == {}:
            body = b"{}"
        req = urllib.request.Request(
            "http://" + self.host + "/api/" + path,
            data=body,
            method=method,
            headers={
                "X-Forwarded-For": self.ip,
                "Cookie": self.cookie,
                "Content-Type": mime,
            },
        )
        try:
            with urllib.request.urlopen(req) as r:
                if r.headers["Set-Cookie"]:
                    self.flags = r.headers["Set-Cookie"]
                    self.cookie = self.flags.split(";")[0]
                got = r.read()
                return json.loads(got) if raw is None and got[:1] in b"{[" else got
        except urllib.error.HTTPError as e:
            return e.code

    def login(self, telegram, who):
        t = self.call("telegram/start", {})
        telegram.approve(who, t["link"], t["number"])
        assert self.call("telegram/check", {"secret": t["secret"]}) == {"state": "ok"}
        return self


def free_port():
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@contextlib.contextmanager
def smartboard(telegram, port=None, data=None, **env):
    """Runs app.py. Yields its address and file folder."""
    if not os.getenv("DATABASE_URL"):
        sys.exit("DATABASE_URL kerak. Haqiqiy baza emas, sinov bazasini bering.")
    port = port or free_port()
    folder = data or tempfile.mkdtemp()
    p = subprocess.Popen(
        [sys.executable, str(Path(__file__).parent / "app.py")],
        env={
            **os.environ,
            "PORT": str(port),
            "DATA_DIR": folder,
            "TELEGRAM_API": telegram.url,
            "TELEGRAM_BOT_TOKEN": TOKEN,
            **env,
        },
    )
    host = f"127.0.0.1:{port}"
    try:
        for _ in range(150):
            assert p.poll() is None, "server stopped"
            with contextlib.suppress(OSError):
                if isinstance(Device(host).call("telegram/start", {}), dict):
                    break
            time.sleep(0.1)
        yield host, folder
    finally:
        p.terminate()
        p.wait()
        if not data:
            shutil.rmtree(folder, ignore_errors=True)
