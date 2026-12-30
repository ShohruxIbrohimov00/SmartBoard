"use strict";
// A recorded lesson. The board gets the same messages as in the lesson, and the voice
// is one ordinary audio file, so the browser does pausing, seeking and speed itself.
let tape = null; // { audio, events: [{ ms, key, text }], next, total }
const OGG_TABLE = Uint32Array.from({ length: 256 }, (_, i) => {
  let r = i << 24;
  for (let k = 0; k < 8; k++) r = r & 0x80000000 ? (r << 1) ^ 0x04c11db7 : r << 1;
  return r >>> 0;
});
function oggPage(packets, flags, samples, number) {
  const lace = [];
  for (const p of packets) {
    for (let n = p.length; ; n -= 255) {
      lace.push(Math.min(n, 255));
      if (n < 255) break;
    }
  }
  const size = packets.reduce((n, p) => n + p.length, 0);
  const out = new Uint8Array(27 + lace.length + size),
    v = new DataView(out.buffer);
  out.set([79, 103, 103, 83, 0, flags]);
  v.setBigUint64(6, BigInt(samples), true);
  v.setUint32(14, 1, true);
  v.setUint32(18, number, true);
  out[26] = lace.length;
  out.set(lace, 27);
  let at = 27 + lace.length;
  for (const p of packets) {
    out.set(p, at);
    at += p.length;
  }
  let crc = 0;
  for (const b of out) crc = ((crc << 8) ^ OGG_TABLE[(crc >>> 24) ^ b]) >>> 0;
  v.setUint32(22, crc, true);
  return out;
}
// Every packet is 40 ms. Silence fills the time when the microphone was off.
function voiceLine(packets, total) {
  const quiet = new Uint8Array([0xf9, 0xff, 0xfe, 0xff, 0xfe]),
    line = [];
  const fill = (ms) => {
    while (line.length * 40 < ms) line.push(quiet);
  };
  for (const { ms, data } of packets) {
    const late = ms - line.length * 40;
    if (late > 160) fill(ms - 80);
    // Packets that waited in the network arrive together. Keep up to a second.
    if (late > -1000) line.push(data);
  }
  fill(Math.max(total, 40));
  return line;
}
function voiceFile(line) {
  const text = new TextEncoder(),
    head = new Uint8Array(19),
    tags = new Uint8Array(26);
  head.set(text.encode("OpusHead"));
  head.set([1, 1], 8);
  new DataView(head.buffer).setUint32(12, 48000, true);
  tags.set(text.encode("OpusTags"));
  tags[8] = 10;
  tags.set(text.encode("SmartBoard"), 12);
  const out = [oggPage([head], 2, 0, 0), oggPage([tags], 0, 0, 1)];
  for (let i = 0; i < line.length; i += 25) {
    const end = Math.min(i + 25, line.length);
    out.push(oggPage(line.slice(i, end), end === line.length ? 4 : 0, end * 1920, out.length));
  }
  return new Blob(out, { type: "audio/ogg; codecs=opus" });
}
async function readTape(raw) {
  const v = new DataView(raw.buffer),
    events = [],
    voice = [],
    text = new TextDecoder();
  // The last record may be cut if the server stopped suddenly.
  for (let at = 0; at + 9 <= raw.length; ) {
    const ms = v.getUint32(at, true),
      kind = raw[at + 4],
      end = at + 9 + v.getUint32(at + 5, true);
    if (end > raw.length) break;
    let data = raw.subarray(at + 9, end);
    at = end;
    if (kind === 1) {
      voice.push({ ms, data });
      continue;
    }
    if (kind & 2) {
      const plain = new Blob([data]).stream().pipeThrough(new DecompressionStream("deflate"));
      data = await new Response(plain).arrayBuffer();
    }
    events.push({ ms, key: !!(kind & 4), text: text.decode(data) });
  }
  return { events, voice };
}
function player(patch) {
  ui.set({ player: { ...ui.state.player, ...patch } });
}
function applyTape(ms, jump) {
  const { events } = tape;
  if (jump) {
    // The nearest whole page before the moment, unless playing on from here is shorter.
    let i = events.length;
    while (i-- > 0 && !(events[i].key && events[i].ms <= ms));
    const back = tape.next > 0 && events[tape.next - 1].ms > ms;
    if (back || i > tape.next) tape.next = Math.max(0, i);
    handle({ t: "cancelInk" });
  }
  while (tape.next < events.length && events[tape.next].ms <= ms) {
    const e = events[tape.next++],
      // Messages are changed while they are shown, so each run parses them again.
      m = JSON.parse(e.text);
    if (["preview", "laser"].includes(m.t) && (jump || ms - e.ms > 800)) continue;
    handle(m);
  }
}
function followTape() {
  const { audio, total } = tape,
    now = audio.currentTime * 1000;
  applyTape(now);
  const shown = Math.min(now, total);
  if (Math.abs(shown - ui.state.player.now) >= 200) player({ now: shown });
}
function seekTape(ms) {
  if (!tape) return;
  ms = Math.min(Math.max(0, ms), tape.total);
  tape.audio.currentTime = ms / 1000;
  applyTape(ms, true);
  player({ now: ms });
}
function playTape() {
  if (!tape) return;
  const { audio, total } = tape;
  if (!audio.paused) return audio.pause();
  if (audio.ended || audio.currentTime * 1000 >= total - 50) seekTape(0);
  audio.play().catch(() => toast("Ijro boshlanmadi. Qayta bosing."));
}
function rateTape(rate) {
  tape.audio.playbackRate = rate;
  player({ rate });
}
async function startReplay() {
  const base = "/record/" + location.pathname.split("/")[2];
  try {
    const r = await fetch(base + "/info");
    if (!r.ok)
      throw Error(
        r.status === 409
          ? "Dars hali yozib olinmoqda. Tugagach qayta oching."
          : "Yozuv topilmadi yoki o‘chirilgan.",
      );
    const info = await r.json();
    document.title = info.title + " · SmartBoard";
    player({ title: info.title, total: info.ms });
    const file = await fetch(base + "/log");
    if (!file.ok) throw Error("Yozuv ochilmadi. Sahifani yangilang.");
    const { events, voice } = await readTape(new Uint8Array(await file.arrayBuffer()));
    const audio = new Audio();
    if (!audio.canPlayType("audio/ogg; codecs=opus"))
      throw Error("Bu brauzer yozuvni ocholmaydi. Chrome yoki yangilangan Safari kerak.");
    audio.preload = "auto";
    const line = voiceLine(voice, info.ms);
    audio.src = URL.createObjectURL(voiceFile(line));
    tape = { audio, events, line, next: 0, total: info.ms };
    audio.onplay = audio.onpause = audio.onended = () => player({ playing: !audio.paused });
    audio.onerror = () => player({ note: "Ovoz faylini ochib bo‘lmadi." });
    applyTape(0, true);
    player({ note: "", ready: true });
    // Making a file drives the board by itself: no playing or seeking beside it.
    if (new URLSearchParams(location.search).has("mp4")) return downloadMP4(info.title);
    setInterval(() => audio.paused || followTape(), 40);
    addEventListener("keydown", (e) => {
      if (e.target.closest("button,input,[role=slider]")) return;
      const step = { ArrowLeft: -10000, ArrowRight: 10000 }[e.key];
      if (e.key === " ") playTape();
      else if (step) seekTape(audio.currentTime * 1000 + step);
      else return;
      e.preventDefault();
    });
  } catch (e) {
    const note = e.message || "Yozuv ochilmadi. Internetni tekshiring.";
    player({ note });
    if (new URLSearchParams(location.search).has("mp4"))
      ui.set({ mp4: { progress: 0, url: "", error: note } });
  }
}

// The teacher's side: the button and the list.
const RECORDS = "smartboard.records";
function recordKeys() {
  try {
    return JSON.parse(localStorage.getItem(RECORDS)) || [];
  } catch {
    return [];
  }
}
function storeRecordKeys(list) {
  try {
    localStorage.setItem(RECORDS, JSON.stringify(list.slice(-300)));
  } catch {}
}
function askRecord(on) {
  return send({ t: "rec", on, title: cloud.title || today().replace("Daftar", "Dars") });
}
async function pressRecord() {
  if (!room) {
    await begin(false);
    if (!room) return;
  }
  const on = !ui.state.recording;
  if (on && !mic) toast("Mikrofon o‘chiq. Ovoz yozilishi uchun uni yoqing.");
  // Not connected yet: the "ready" message starts it.
  if (!online) return ui.set({ recording: on });
  askRecord(on);
}
function receiveRecord(m) {
  if (m.on && !recordKeys().some((r) => r.id === m.id))
    storeRecordKeys([...recordKeys(), { id: m.id, key: room.key }]);
  ui.set({ recording: m.on });
  if (m.saved) openRecords();
}
async function openRecords() {
  ui.set({ records: null, recordsFailed: false, dialog: "records" });
  try {
    ui.set({ records: await api("records", { mine: recordKeys() }) });
  } catch {
    ui.set({ recordsFailed: true });
  }
}
async function deleteRecord(r) {
  if (
    !(await ui.ask({
      title: "Yozuv o‘chirilsinmi?",
      text: "Havola ham ishlamay qoladi. Yozuvni tiklab bo‘lmaydi.",
      yes: "O‘chirish",
      danger: true,
    }))
  )
    return;
  try {
    const key = recordKeys().find((k) => k.id === r.id)?.key;
    await api("records/delete", { id: r.id, key });
    storeRecordKeys(recordKeys().filter((k) => k.id !== r.id));
    openRecords();
  } catch {
    toast("Yozuv o‘chirilmadi. Qayta urining.");
  }
}
