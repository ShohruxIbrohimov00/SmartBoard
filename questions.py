"""Live, named classroom questions. Only the teacher controls the clock."""

import asyncio
import json
import re
import secrets
import time
from collections import Counter


def packet(**fields):
    return json.dumps(dict(t="qa", **fields), ensure_ascii=False, separators=(",", ":"))


class Questions:
    def __init__(self, room):
        self.room = room
        self.round = 0
        self.limit = 1
        self.items = {}
        self.support = {}
        self.images = {}
        self.used = Counter()
        self.active = None
        self.mode = "closed"
        self.deadline = 0
        self.timer = self.batch = None
        self.changed = set()
        self.poll = 0
        self.answers = {}
        self.feedback = {}
        self.start = time.monotonic()

    def state(self):
        return dict(mode=self.mode, round=self.round, limit=self.limit,
                    seconds=max(0, self.deadline - time.monotonic()),
                    active=self.active, poll=self.poll)

    def broadcast(self, **fields):
        raw = packet(**fields)
        self.room.cast(raw, keep=False)
        if self.room.host:
            self.room.host.send(raw)

    def personal(self, peer, **extra):
        key = peer.student
        peer.send(packet(
            used=self.used[key],
            mine=[i for i, people in self.support.items() if key in people],
            answer=self.answers.get(key),
            feedback=[i for i, votes in self.feedback.items() if key in votes],
            **extra,
        ))

    def join(self, peer):
        peer.send(packet(state=self.state(), history=list(self.items.values())))
        if peer is self.room.host:
            self.results()
        else:
            self.personal(peer)

    def results(self):
        if self.room.host:
            counts = Counter(self.answers.values())
            scores = {i: [sum(v.values()), len(v)] for i, v in self.feedback.items()}
            self.room.host.send(packet(results=[counts[n] for n in range(3)], scores=scores))

    def schedule(self, item=None):
        # One fan-out per short burst, even if a whole class answers together.
        if item:
            self.changed.add(item)
        if not self.batch:
            self.batch = asyncio.get_running_loop().call_later(0.15, self.flush)

    def flush(self):
        self.batch = None
        if self.changed:
            self.broadcast(updates=[q for i, q in self.items.items() if i in self.changed])
            self.changed.clear()
        self.results()

    def switch(self, mode="closed", duration=0, active=None):
        if self.timer:
            self.timer.cancel()
        self.mode, self.active = mode, active
        self.deadline = time.monotonic() + duration if duration else 0
        self.timer = asyncio.get_running_loop().call_later(duration, self.switch) if duration else None
        self.broadcast(state=self.state())

    def teacher(self, m):
        action = m.get("action")
        i = m.get("id")
        if action == "open" and self.mode == "closed":
            duration, limit = m.get("duration"), m.get("limit")
            if duration not in (0, 30, 60, 180, 300) or limit not in (1, 2, 0):
                return
            self.round += 1
            self.limit = limit
            self.used.clear()
            self.switch("open", duration)
        elif action == "close":
            self.switch()
        elif action == "poll" and self.mode == "closed":
            self.poll += 1
            self.answers.clear()
            self.switch("poll", 10)
            self.results()
        elif i in self.items:
            q = self.items[i]
            if action == "show" and self.mode in ("closed", "show"):
                self.switch("show", active=i)
            elif action == "image" and i in self.images:
                self.room.host.send(packet(image=self.images[i], imageId=i))
            elif action == "delete":
                if i == self.active:
                    self.switch()
                for group in (self.items, self.support, self.feedback, self.images):
                    group.pop(i, None)
                self.broadcast(remove=i)
            elif action in ("done", "later", "pin"):
                if action == "pin":
                    q["pinned"] = not q.get("pinned")
                else:
                    q["status"] = action
                    if i == self.active:
                        self.switch()
                self.schedule(i)

    def pupil(self, peer, m):
        key, action, i = peer.student, m.get("action"), m.get("id")
        now = time.monotonic()
        if self.deadline and now >= self.deadline:
            self.switch()
        if action == "answer" and self.mode == "poll" and m.get("poll") == self.poll:
            if key not in self.answers and m.get("value") in (0, 1, 2):
                self.answers[key] = m["value"]
                self.personal(peer)
                self.schedule()
            return
        if action == "feedback":
            if (key in self.support.get(i, ()) and self.items[i]["status"] == "done"
                    and type(m.get("value")) is bool):
                self.feedback.setdefault(i, {}).setdefault(key, m["value"])
                self.personal(peer)
                self.schedule()
            return
        if action not in ("ask", "support"):
            return
        if not self.room.host or self.mode != "open" or m.get("round") != self.round:
            return peer.send(packet(error="Savol qabuli yopildi. Qoralama saqlandi."))
        if self.limit and self.used[key] >= self.limit:
            return peer.send(packet(error="Bu safar savol limitiga yetdingiz."))
        if now - peer.posted < 0.5:
            return peer.send(packet(error="Biroz kutib, qayta urinib ko‘ring."))
        if action == "support":
            if (i not in self.items or self.items[i]["round"] != self.round
                    or key in self.support[i] or self.items[i]["status"] == "done"):
                return
        else:
            text = str(m.get("text", "")).strip()[:350]
            if not text or not peer.name.strip():
                return peer.send(packet(error="Ism va savol matni kerak."))
            if len(self.items) >= 500:
                return peer.send(packet(error="Savollar ro‘yxati to‘ldi."))
            i = secrets.token_hex(8)
            q = dict(id=i, name=peer.name, text=text, round=self.round,
                     status="new", at=int(now - self.start))
            mark = m.get("mark")
            if isinstance(mark, dict) and all(
                type(mark.get(k)) is int and 0 <= mark[k] <= top
                for k, top in (("page", 10000), ("x", 1600), ("y", 100000))
            ):
                q["mark"] = {k: mark[k] for k in ("page", "x", "y")}
                for k in ("pid", "sheet"):
                    if isinstance(mark.get(k), str):
                        q["mark"][k] = mark[k][:100]
                image = mark.get("image")
                if isinstance(image, str) and re.fullmatch(r"data:image/jpeg;base64,/9j/[A-Za-z0-9+/=]{1,24000}", image):
                    self.images[i] = image
                    q["preview"] = True
            self.items[i] = q
            self.support[i] = set()
        self.support[i].add(key)
        self.items[i]["count"] = len(self.support[i])
        self.used[key] += 1
        peer.posted = now
        self.personal(peer, sent=action)
        self.schedule(i)
