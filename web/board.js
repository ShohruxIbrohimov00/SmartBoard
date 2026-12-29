"use strict";
document.body.classList.toggle("student", pupil);
const icons = {
  stylus: "M4 15L16 3a2.8 2.8 0 0 1 4 4L8 19l-6 2zM14 5l4 4M4 15l4 4M13 21h9",
  hand5:
    "M7 12V5a1.6 1.6 0 0 1 3.2 0v5V3a1.6 1.6 0 0 1 3.2 0v7-5a1.6 1.6 0 0 1 3.2 0v6-3a1.6 1.6 0 0 1 3.2 0v6c0 10-10 10-13 6l-5-7a1.7 1.7 0 0 1 2.5-2L7 14Z",
  cube: "M3 6.5l9-5 9 5V17l-9 5-9-5ZM3 6.5l9 5 9-5M12 11.5V22",
  turn: "M7 7C-2 10 2 17 12 17S26 10 17 7M8 13l4 4-4 4M12 3v10",
  play: "M6 3l14 9-14 9z",
  pause: "M8 4v16M16 4v16",
  hiddenEdge: "M2 12h3m4 0h5m4 0h4M6 6l6-4 6 4v12l-6 4-6-4z",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  reset3: "M4 10a8 8 0 1 1 1 7M4 4v6h6",
  eye: "M2 12Q12 -3 22 12Q12 27 2 12ZM15 12a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  scroll: "M12 3v18M7 8l5-5 5 5M7 16l5 5 5-5",
  cam: "M3 5h12v14H3z M15 10l6-4v12l-6-4",
  book: "M3 4h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 6v15",
  import: "M14 3H4v18h16V9zM14 3v6h6M8 14h8m-4-4v8",
  pan: "M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3",
  link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2 M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  more: "M5 12h.1m6.9 0h.1m6.9 0h.1",
  pen: "M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4",
  marker: "M18 2l4 4-11 12-6-5zM6 15l-3 4h6l1-2M3 22h15",
  text: "M4 7V4h16v3M12 4v16M8 20h8",
  note: "M12 22C5 14 4 12 4 9a8 8 0 0 1 16 0c0 3-1 5-8 13zM12 6v6M9 9h6",
  share: "M12 3v12M8 7l4-4 4 4M5 12v9h14v-9",
  lasso: "M8 17C-1 14 2 3 12 3s13 10 4 13c-4 1.500-9 .5-9 3 0 2 3 2 3 4",
  laser: "M3 21l9-9M14 10h.1M14 3v3M21 10h-3M19 5l-2 2M9 5l2 2M19 15l-2-2",
  erase: "M4 17l-2-2L14 3l8 8-10 10H8zM7 10l8 8m-4 3h11",
  line: "M4 20L20 4",
  rect: "M3 5h18v14H3z",
  tri: "M12 3l10 17H2z",
  circle: "M21 12a9 9 0 1 1-18 0a9 9 0 1 1 18 0",
  undo: "M9 4L3 10l6 6M3 10h11a7 7 0 0 1 7 7v2",
  redo: "M15 4l6 6-6 6m6-6H10a7 7 0 0 0-7 7v2",
  image: "M3 3h18v18H3zM3 17l5-5 4 4 4-6 5 6M8 8h.1",
  prev: "M15 6l-6 6 6 6",
  next: "M9 6l6 6-6 6",
  plus: "M12 5v14M5 12h14",
  close: "M5 5l14 14M5 19L19 5",
  mic: "M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0zM5 10v2a7 7 0 0 0 14 0v-2M12 19v3",
  mute: "M3 3l18 18M9 5a3 3 0 0 1 6 0v6M9 9v3a3 3 0 0 0 4 3M5 10v2a7 7 0 0 0 12 5M19 13v-3M12 19v3",
  users:
    "M14 8a4 4 0 1 1-8 0a4 4 0 1 1 8 0M2 21v-2q0-4 8-4t8 4v2M17 4q6 4 0 8M20 16q3 1 2 5",
  chat: "M3 4h18v13h-9l-6 4v-4H3zM8 9h8m-8 4h5",
  hand: "M8 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7a7 7 0 0 1-13 4L3 12q0-3 3-1l2 3z",
  slow: "M11 6l-7 6 7 6M20 6l-7 6 7 6",
  exit: "M10 4H4v16h6M10 12h12m-6-6 6 6-6 6",
  send: "M2 3l20 9-20 9 4-9zM6 12h16",
  speaker: "M3 9h4l5-5v16l-5-5H3zM16 8q4 4 0 8M19 5q6 7 0 14",
};
function icon(node, id) {
  node.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' +
    (id === "more" ? 3.8 : 1.9) +
    '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[id] +
    '"/></svg>';
}
document.querySelectorAll("[data-i]").forEach((n) => icon(n, n.dataset.i));
let toastTimer;
function toast(text) {
  $("#toast").hidden = false;
  $("#toast").textContent = text;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#toast").hidden = true), 3400);
}
function toolButton(parent, label, fn) {
  const b = el("button");
  b.title = label;
  b.setAttribute("aria-label", label);
  b.onclick = fn;
  $(parent).append(b);
  return b;
}
let toolsReady = false,
  tool = "pen",
  color = "#182c50";
function choose(group, b, cls = "active") {
  for (const item of $(group).children) {
    item.classList.toggle(cls, item === b);
    item.setAttribute("aria-pressed", String(item === b));
  }
}
for (const [id, label] of Object.entries({
  pen: "Qalam",
  marker: "Marker",
  erase: "O‘chirg‘ich",
  lasso: "Belgilash: yozuvni surish, kattalashtirish, nusxalash",
  laser: "Lazer ko‘rsatkich",
  text: "Matn yozish",
  note: "Yechim varag‘i: misol yoniga metka qo‘yish",
  line: "Kesma",
  rect: "To‘rtburchak",
  tri: "Uchburchak",
  circle: "Aylana",
})) {
  const b = toolButton("#pens", label, () => {
    tool = id;
    choose("#pens", b);
    if (toolsReady) toolChanged();
  });
  b.id = "tool-" + id;
  icon(b, id);
  if (id === tool) b.click();
}
for (const [c, label] of Object.entries({
  "#182c50": "Qora",
  "#235bf5": "Ko‘k",
  "#e44249": "Qizil",
  "#059675": "Yashil",
  "#f8b82b": "Sariq",
  "#7c3aed": "Binafsha",
})) {
  const b = toolButton("#colors", label, () => {
    choose("#colors", b, "chosen");
    useColor(c);
  });
  b.style.setProperty("--c", c);
  b.append(el("em"));
  if (c === color) b.click();
}
function useColor(c) {
  color = c;
  if (!toolsReady) return;
  if (picked) changePicked((s) => ({ ...s, c }));
  else if (["erase", "lasso", "laser", "note"].includes(tool)) $("#tool-pen").click();
}
{
  const b = el("label"),
    own = el("input");
  own.type = "color";
  own.value = "#e86f1c";
  b.id = "ownColor";
  b.title = "Boshqa rang";
  own.setAttribute("aria-label", "Boshqa rang");
  own.oninput = () => b.style.setProperty("--c", own.value);
  own.onchange = own.onclick = () => {
    b.style.setProperty("--c", own.value);
    choose("#colors", b, "chosen");
    useColor(own.value);
  };
  b.append(own, el("em"));
  b.style.setProperty("--c", own.value);
  $("#colors").append(b);
}
const blank = () => ({ grid: true, ink: [], h: 900 });
let pages = [blank()],
  pageNo = 0,
  undo = [],
  redo = [],
  room = null,
  ws = null,
  online = false,
  ended = false;
let saveTimer,
  preview = null,
  pointer = null,
  from = 0,
  draft = null;
// The surface in work: a page of the notebook or the solution sheet over it.
const page = () => (front ? sheets.get(front) : pages[pageNo]);
if (!pupil) {
  try {
    room = JSON.parse(sessionStorage.getItem("smartboard.live"));
  } catch {}
}
// A copy outlives the tab, so the teacher can return after closing it.
const LAST_ROOM = "smartboard.lastRoom";
function lastRoom() {
  try {
    const r = JSON.parse(localStorage.getItem(LAST_ROOM));
    return r?.rid && r.key && Date.now() - r.start < 12 * 3600e3 ? r : null;
  } catch {
    return null;
  }
}
function rememberRoom(r) {
  sessionStorage.setItem("smartboard.live", JSON.stringify(r));
  try {
    localStorage.setItem(LAST_ROOM, JSON.stringify(r));
  } catch {}
}
function forgetRoom(everywhere) {
  sessionStorage.removeItem("smartboard.live");
  // Another tab may have taken over or started a newer lesson.
  if (everywhere && lastRoom()?.rid === room?.rid)
    localStorage.removeItem(LAST_ROOM);
}
function inviteLabel() {
  $("#invite span").textContent = room
    ? "Taklif qilish"
    : lastRoom()
      ? "Darsga qaytish"
      : "Jonli dars";
}
function scheduleSave() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(save, 300);
  queuePush();
}
window.addEventListener("pagehide", save);
function send(data) {
  if (!online || ws?.readyState !== 1) return false;
  ws.send(JSON.stringify(data));
  return true;
}
function refreshButtons() {
  $("#undo").disabled = !undo.length;
  $("#redo").disabled = !redo.length;
  $("#prev").disabled = pageNo === 0;
  $("#next").disabled = pageNo === pages.length - 1;
  $("#hint").hidden = !!(
    page().aid ||
    page().sheet ||
    page().grid === "axes" ||
    page().solids?.length ||
    page().ink.length ||
    draft ||
    preview
  );
}
function render(n = pageNo, total = pages.length) {
  preview = null;
  $("#temp").replaceChildren();
  $("#strokes").replaceChildren();
  const a = page();
  unpick();
  resetGeometryUI();
  prepareStack();
  showMedia(a);
  drawSolids(a, $("#solidLayer"));
  $("#paperKind").value = a.grid === true ? "grid" : a.grid || "plain";
  for (const s of a.ink) shape(s, $("#strokes"));
  $("#counter").textContent = n + 1 + " / " + total;
  redrawMarks();
  refreshButtons();
}
const strokeID = () => assetID().slice(0, 10);
// Notebooks from older versions have strokes without ids.
function nameStrokes(ink) {
  for (const s of ink) s.id ??= strokeID();
}
// Server refuses pages over 6,000,000 characters. Leave room for the envelope.
const PAGE_LIMIT = 5900000;
let fullWarned = 0,
  clipped = null; // The surface that is only partly on the server.
function warnFull() {
  if (Date.now() - fullWarned < 8000) return;
  fullWarned = Date.now();
  toast(
    "Bet to‘ldi. Yangi yozuvlar o‘quvchilarga ko‘rinmaydi. Yangi varaq oching.",
  );
}
// Sends what the teacher works on. `all` also sends the page under a solution.
function publish(all) {
  if (!online || ws?.readyState !== 1) return;
  if (!front || all) publishSurface(parent(), pageNo);
  if (!openNote) return;
  publishSurface(sheets.get(openNote), openNote);
  if (!front) send({ t: "front", on: false });
}
function publishSurface(a, n) {
  const m = {
    ...a,
    t: a.sheet ? "sheet" : "page",
    n,
    total: pages.length,
    focus: focusRange(),
  };
  nameStrokes(m.ink);
  if (clipped === n) clipped = null;
  let raw = JSON.stringify(m);
  if (raw.length > PAGE_LIMIT) {
    // Send what fits. Everything stays in the teacher's own notebook.
    let left = PAGE_LIMIT - JSON.stringify({ ...m, ink: [] }).length;
    let n = 0;
    for (const s of m.ink) {
      left -= JSON.stringify(s).length + 1;
      if (left < 0) break;
      n++;
    }
    raw = JSON.stringify({ ...m, ink: m.ink.slice(0, n) });
    clipped = n;
    warnFull();
  }
  ws.send(raw);
  uploadFiles(a);
}
// Send what differs from an earlier state instead of the whole page.
function sendChanges(before) {
  if (!online || ws?.readyState !== 1) return;
  const now = page(),
    same = (k) => JSON.stringify(before[k]) === JSON.stringify(now[k]);
  const known = ["ink", "solids", "view", "focus"];
  const others = Object.keys({ ...before, ...now }).filter(
    (k) => !known.includes(k),
  );
  if (clipped === surfaceName() || !others.every(same)) return publish();
  nameStrokes(now.ink);
  const was = new Set(before.ink.map((s) => s.id)),
    is = new Set(now.ink.map((s) => s.id));
  const del = before.ink.filter((s) => !is.has(s.id)).map((s) => s.id),
    add = [];
  now.ink.forEach((s, i) => {
    if (!was.has(s.id)) add.push({ i, s });
  });
  const kept = before.ink.filter((s) => is.has(s.id)),
    stays = now.ink.filter((s) => was.has(s.id));
  // Ids and order must line up, or the students' copy would drift.
  if (
    was.size !== before.ink.length ||
    is.size !== now.ink.length ||
    kept.some((s, i) => s.id !== stays[i].id)
  )
    return publish();
  if (del.length || add.length) {
    const raw = JSON.stringify({ t: "edit", n: surfaceName(), del, add });
    if (raw.length > PAGE_LIMIT) return publish();
    ws.send(raw);
  }
  if ((before.solids?.length || now.solids?.length) && !same("solids"))
    send({ t: "solids", n: surfaceName(), solids: now.solids || [] });
}
function applyEdit({ del, add }) {
  const ink = page().ink,
    root = $("#strokes"),
    gone = new Set(del);
  for (let i = ink.length - 1; i >= 0; i--)
    if (gone.has(ink[i].id)) {
      ink.splice(i, 1);
      root.children[i].remove();
    }
  for (const { i, s } of add) {
    const next = root.children[i] || null;
    ink.splice(i, 0, s);
    root.insertBefore(shape(s, root), next);
  }
}
function syncFrom(before) {
  render();
  scheduleSave();
  sendChanges(before);
}
function sync() {
  render();
  scheduleSave();
  publish();
}
function snapshot() {
  return {
    ...page(),
    ink: page().ink.slice(),
    solids: (page().solids || []).map((s) => ({ ...s })),
  };
}
function remember() {
  if (historyPage === null) openHistory();
  undo.push(snapshot());
  if (undo.length > 40) undo.shift();
  redo = [];
}
function changePage(n) {
  if (pupil || n < 0 || n >= pages.length) return;
  if (pages[pageNo]) leavePage();
  scrollTarget = n;
  pageNo = n;
  openHistory();
  sync();
}
// Undo is about content. It does not move the view, the window or the marks.
function restoreState(old) {
  const now = page(),
    a = { ...old };
  for (const k of ["view", "focus", "notes", "box", "h"])
    if (k in now) a[k] = now[k];
    else delete a[k];
  setPage(a);
}
$("#undo").onclick = () => {
  commitText();
  if (undo.length) {
    const before = snapshot();
    redo.push(before);
    restoreState(undo.pop());
    syncFrom(before);
  }
};
$("#redo").onclick = () => {
  if (redo.length) {
    const before = snapshot();
    undo.push(before);
    restoreState(redo.pop());
    syncFrom(before);
  }
};
$("#prev").onclick = () => changePage(pageNo - 1);
$("#next").onclick = () => changePage(pageNo + 1);
$("#plus").onclick = () => {
  pages.push({ ...blank(), grid: parent().grid });
  changePage(pages.length - 1);
};
$("#more").onclick = () => $("#menu").showModal();
$("#paperKind").onchange = (e) => {
  const v = e.target.value;
  remember();
  page().grid = v === "grid" || (v !== "plain" && v);
  sync();
};
$("#clear").onclick = () => {
  const before = snapshot();
  remember();
  page().ink = [];
  page().solids = [];
  syncFrom(before);
  $("#menu").close();
};
$("#newBoard").onclick = () => newBook();
const board = $("#board");
function addPoint(e, inverse = board.getScreenCTM().inverse()) {
  const loc = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
  const precision = pointPrecision(e.pointerType);
  const x =
      Math.round(Math.max(0, Math.min(1600, loc.x)) * precision) / precision,
    y =
      Math.round(Math.max(0, Math.min(page().h || 900, loc.y)) * precision) /
      precision;
  if (draft.k === "erase") {
    eraseTo(x, y);
    return;
  }
  const a = draft.p;
  if (a.length && a.at(-2) === x && a.at(-1) === y) return;
  if (!["pen", "marker", "lasso", "laser"].includes(draft.k) && a.length > 2)
    a.length = 2;
  if (a.length < 30000) {
    a.push(x, y);
    if (draft.q) {
      const prev = draft.q.at(-1);
      const q = e.pressure > 0 ? Math.round(e.pressure * 100) : (prev ?? 50);
      draft.q.push(prev === undefined ? q : Math.round(prev * 0.34 + q * 0.66));
    }
  }
}
let lastDraw = 0,
  snapTimer,
  anchor = null,
  snapped = null;
function hold() {
  if (draft.k !== "pen" || !$("#smart").checked) return;
  const point = draft.p.slice(-2);
  if (anchor && Math.hypot(point[0] - anchor[0], point[1] - anchor[1]) < px(4))
    return;
  anchor = point;
  if (snapped) {
    snapped = null;
    from = 0;
  }
  clearTimeout(snapTimer);
  snapTimer = setTimeout(() => {
    if (!draft) return;
    snapped = snapInk(draft, 50 / inkScale());
    if (!snapped) return;
    delete snapped.q;
    delete snapped.gain;
    clearWet();
    $("#temp").replaceChildren();
    shape(snapped, $("#temp"));
    send({ t: "preview", start: 0, s: snapped });
  }, 450);
}
function paint() {
  if (!draft || ["erase", "note", "text"].includes(draft.k)) return;
  if (draft.k === "lasso") return drawLoop(draft.p);
  if (draft.k === "laser") return laserStep();
  hold();
  if (snapped) return;
  $("#temp").replaceChildren();
  if (draft.k === "pen") paintWet(draft);
  else shape(draft, $("#temp"));
  if (
    performance.now() - lastDraw > 65 &&
    online &&
    ws.bufferedAmount < 12000
  ) {
    const start = ["pen", "marker"].includes(draft.k) ? from : 0;
    const delta = draft.p.slice(start);
    if (
      delta.length &&
      send({
        t: "preview",
        start,
        s: { ...draft, p: delta, q: draft.q?.slice(start / 2) },
      })
    )
      from = draft.p.length;
    lastDraw = performance.now();
  }
}
// The other end of a stylus, or its side button.
const penEraser = (e) => e.pointerType === "pen" && [2, 5].includes(e.button);
if (!pupil) {
  board.addEventListener("contextmenu", (e) => e.preventDefault());
  board.onpointerdown = (e) => {
    if (
      pointer !== null ||
      (e.button !== 0 && !penEraser(e)) ||
      (!fingerInk && e.pointerType === "touch")
    )
      return;
    if (moving || turning || solidDrag) return;
    commitText();
    pointer = e.pointerId;
    board.setPointerCapture(pointer);
    draft = {
      k: penEraser(e) ? "erase" : tool,
      c: color,
      w: strokeWidth(),
      p: [],
    };
    if (e.pointerType === "pen" && draft.k === "pen" && tabletPrefs.pressure) {
      draft.q = [];
      draft.gain = tabletPrefs.gain;
    }
    unpick();
    inputKind = e.pointerType;
    beginWet();
    from = 0;
    $("#hint").hidden = true;
    addPoint(e);
    requestPaint();
  };
  board.onpointermove = (e) => {
    if (e.pointerId !== pointer) return;
    const events = e.getCoalescedEvents?.();
    const inverse = board.getScreenCTM().inverse();
    for (const sample of events?.length ? events : [e])
      addPoint(sample, inverse);
    requestPaint();
  };
  board.onpointerup =
    board.onpointercancel =
    board.onlostpointercapture =
      (e) => {
        if (e.pointerId !== pointer) return;
        if (e.type === "pointerup") addPoint(e);
        clearTimeout(snapTimer);
        clearWet();
        inputKind = null;
        if (draft.k === "laser") laserStep(true);
        const s = snapped || draft;
        anchor = null;
        snapped = null;
        draft = null;
        pointer = null;
        $("#temp").replaceChildren();
        if (s.k === "erase") {
          if (s.hit) {
            sendChanges(s.before);
            scheduleSave();
          }
          refreshButtons();
          return;
        }
        if (s.k === "laser") return;
        if (s.k === "note" || s.k === "text") {
          refreshButtons();
          if (e.type === "pointerup")
            (s.k === "note" ? addNote : openText)(...s.p.slice(-2));
          return;
        }
        if (s.k === "lasso") {
          if (e.type === "pointerup") finishLoop(s.p);
          return;
        }
        remember();
        s.id = strokeID();
        page().ink.push(s);
        shape(s, $("#strokes"));
        send({ t: "stroke", n: surfaceName(), s });
        growSheet();
        queueCube();
        scheduleSave();
        refreshButtons();
      };
}
$("#full").onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Brauzer to‘liq ekran rejimini qo‘llamaydi");
  }
};
setupInk();
toolsReady = true;
setupTablet();
setupSolids();
setupStack();
setupObjects();
setupWindow();
setupNotebook();
setupCamera();
render();

let students = [],
  panel = "",
  unread = 0,
  slow = false,
  hand = false,
  locked = false,
  studentName = "",
  hasHost = false,
  voice = false,
  started = 0;
function status(text, ok = false) {
  $("#status").textContent = text;
  $("#status").classList.toggle("live", ok);
}
function panelOpen(next) {
  panel = panel === next ? "" : next;
  $("aside").hidden = !panel;
  $("#people").hidden = panel !== "members";
  $("#chatbox").hidden = panel !== "chat";
  $("#panelTitle").textContent =
    panel === "members" ? "Ishtirokchilar" : "Dars chati";
  for (const id of ["chat", "members"])
    $("#" + id).classList.toggle("active", id === panel);
  if (panel === "chat") {
    unread = 0;
    $("#chat b").hidden = true;
    $("#messages").scrollTop = $("#messages").scrollHeight;
  }
}
$("#close").onclick = () => panelOpen("");
$("#chat").onclick = () => panelOpen("chat");
$("#members").onclick = () => panelOpen("members");
function renderPeople() {
  const root = $("#people");
  root.replaceChildren();
  if (!students.length) root.textContent = "Hozircha o‘quvchi yo‘q.";
  students.sort(
    (a, b) => Number(b.hand) - Number(a.hand) || a.name.localeCompare(b.name),
  );
  for (const user of students) {
    const row = el("div");
    row.className = "row";
    const label = el("span");
    label.textContent = user.name;
    row.append(label);
    if (user.hand) {
      const btn = el("button");
      btn.textContent = "Qo‘lni tushirish";
      btn.className = "active";
      btn.onclick = () => send({ t: "lower", id: user.id });
      row.append(btn);
    }
    root.append(row);
  }
  const raised = students.filter((s) => s.hand).length;
  $("#members b").textContent =
    students.length + (raised ? " · ✋" + raised : "");
  $("#members").classList.toggle("alert", raised > 0);
}
function chatState() {
  $("#lock").textContent = locked ? "Chatni ochish" : "Chatni yopish";
  $("#lock").disabled = !online;
  const enabled = online && !(pupil && locked);
  $("#send").disabled = $("#text").disabled = !enabled;
  $("#text").placeholder = !online
    ? "Dars boshlanmagan"
    : !enabled
      ? "Chat yopilgan"
      : "Xabar yozing…";
}
function message(m, history = false) {
  const root = $("#messages"),
    row = el("article"),
    label = el("small");
  label.textContent = m.name;
  if (m.master) label.className = "teacher";
  row.dataset.id = m.id;
  if (!pupil) {
    const remove = el("button");
    remove.textContent = "O‘chirish";
    remove.onclick = () => send({ t: "delete", id: m.id });
    label.append(remove);
  }
  row.append(label, document.createTextNode(m.text));
  root.append(row);
  while (root.children.length > 50) root.firstChild.remove();
  if (panel === "chat") root.scrollTop = root.scrollHeight;
  else if (!history) {
    $("#chat b").hidden = false;
    $("#chat b").textContent = ++unread;
  }
}
$("#lock").onclick = () => send({ t: "lock", on: !locked });
$("#chatForm").onsubmit = (e) => {
  e.preventDefault();
  const field = $("#text");
  if (pupil && ["/hand", "/slow"].includes(field.value.trim())) {
    $(field.value.trim() === "/hand" ? "#hand" : "#slow").click();
    field.value = "";
    return;
  }
  if (field.value.trim() && send({ t: "chat", text: field.value.trim() }))
    field.value = "";
};
function feedback() {
  $("#hand").classList.toggle("active", hand);
  $("#hand span").textContent = hand ? "Qo‘lni tushirish" : "Qo‘l ko‘tarish";
  $("#slow").classList.toggle("active", slow);
}
$("#hand").onclick = () => {
  if (send({ t: "hand", on: !hand })) {
    hand = !hand;
    feedback();
  }
};
$("#slow").onclick = () => {
  if (!pupil) {
    if (send({ t: "reset" })) toast("Sekinroq so‘rovlari tozalandi");
    return;
  }
  if (send({ t: "slow", on: !slow })) {
    slow = !slow;
    feedback();
    if (slow) toast("So‘rov ustozga yuborildi");
  }
};
function audioUI() {
  const on = !!(pupil ? receiver : mic);
  $("#audio").classList.toggle("active", on);
  icon($("#audio i"), pupil ? "speaker" : on ? "mic" : "mute");
  $("#audio span").textContent = pupil
    ? on
      ? "Ovoz bor"
      : "Ovozni yoqish"
    : on
      ? "Mikrofon yoqilgan"
      : "Mikrofon";
  $("#audio").setAttribute("aria-pressed", String(on));
}
function failedVoice(msg) {
  stopMic();
  silence();
  send({ t: "mic", on: false });
  audioUI();
  toast(msg);
}
async function toggleAudio() {
  $("#audio").disabled = true;
  try {
    if (pupil) {
      if (receiver) silence();
      else await listen(failedVoice);
    } else {
      if (mic) stopMic();
      else
        await startMic((data) => {
          if (online && ws.readyState === 1 && ws.bufferedAmount < 64000)
            ws.send(data);
        }, failedVoice);
      send({ t: "mic", on: !!mic });
    }
  } catch (e) {
    failedVoice(
      e.name === "NotAllowedError"
        ? "Brauzerda mikrofonga ruxsat bering"
        : e.message,
    );
  } finally {
    $("#audio").disabled = false;
    audioUI();
  }
}
$("#audio").onclick = async () => {
  if (!pupil && !room) {
    await begin(false);
    if (!room) return;
  }
  await toggleAudio();
};
function handle(m) {
  switch (m.t) {
    case "focus":
      if (pupil && m.n === parent().n) {
        parent().focus = m.focus;
        fit();
      }
      break;
    case "asset":
      if (assets.has(m.aid)) break;
      if (page().aid === m.aid) showMedia(page());
      else if (document.querySelector('image[data-aid="' + m.aid + '"]'))
        loadPicture(m.aid);
      break;
    case "motion":
      if (page().n === m.n && page().solids?.[m.i]) {
        const [x, y, size, rx, ry] = m.p;
        Object.assign(page().solids[m.i], { x, y, size, rx, ry });
        paintSolid(m.i);
      }
      break;
    case "solids":
      if (page().n === m.n) {
        page().solids = m.solids;
        drawSolids(page(), $("#solidLayer"));
        refreshButtons();
      }
      break;
    case "solid":
      if (page().n === m.n && page().solids?.[m.i]) {
        page().solids[m.i] = m.s;
        paintSolid(m.i);
      }
      break;
    case "pose":
      parent().pose = m.pose;
      applyPose();
      break;
    case "view":
      if (m.n === undefined || m.n === page().n) page().view = m.view;
      else if (m.n === parent().n) parent().view = m.view;
      applyView();
      break;
    case "notes":
      if (m.n !== parent().n) break;
      parent().notes = m.notes;
      drawStill();
      redrawMarks();
      break;
    case "box": {
      const s = sheets.get(m.n);
      if (!s) break;
      Object.assign(s, { box: m.box, h: m.h, view: m.view });
      applyView();
      break;
    }
    case "sheet":
      if (openNote !== m.n) resetPhone();
      sheets = new Map([[m.n, m]]);
      openNote = front = m.n;
      showSurfaces();
      break;
    case "front":
      front = m.on ? openNote : null;
      showSurfaces();
      break;
    case "shut":
      openNote = front = null;
      sheets.clear();
      resetPhone();
      showSurfaces();
      break;
    case "full":
      clipped = surfaceName();
      warnFull();
      if (m.resync) publish();
      break;
    case "ready":
      online = true;
      publish(true);
      send({ t: "mic", on: !!mic });
      announceCamera();
      started = room.start;
      status("Jonli", true);
      chatState();
      break;
    case "state":
      online = true;
      if (pupil) {
        receiveCamera(m.cam);
        hasHost = m.host;
        voice = m.mic;
        status(
          !hasHost ? "Ustoz kutilmoqda" : voice ? "Jonli" : "Mikrofon o‘chiq",
          hasHost,
        );
      }
      locked = m.locked;
      chatState();
      break;
    case "page":
      if (m.n !== parent().n || m.aid !== parent().aid) resetPhone();
      pages = [m];
      pageNo = 0;
      sheets.clear();
      openNote = front = null;
      showSurfaces();
      break;
    case "cancelInk":
      preview = null;
      $("#temp").replaceChildren();
      refreshButtons();
      break;
    case "preview":
      if (!m.start) preview = m.s;
      else if (preview && preview.p.length === m.start) {
        preview.p.push(...m.s.p);
        if (preview.q && m.s.q) preview.q.push(...m.s.q);
      } else break;
      $("#hint").hidden = true;
      $("#temp").replaceChildren();
      shape(preview, $("#temp"));
      break;
    case "laser":
      if (page().n === m.n) laserTrail(m.p, m.w);
      break;
    case "edit":
      if (page().n !== m.n) break;
      applyEdit(m);
      refreshButtons();
      break;
    case "stroke":
      preview = null;
      $("#temp").replaceChildren();
      page().ink.push(m.s);
      shape(m.s, $("#strokes"));
      refreshButtons();
      break;
    case "count":
      students = m.users;
      renderPeople();
      $("#slow b").textContent = m.slow;
      $("#slow").classList.toggle("active", m.slow > 0);
      break;
    case "history":
      setTicket(m.ticket);
      locked = m.locked;
      chatState();
      $("#messages").replaceChildren();
      m.items.forEach((item) => message(item, true));
      break;
    case "chat":
      message(m);
      break;
    case "delete":
      for (const n of $("#messages").children)
        if (n.dataset.id === m.id) n.remove();
      break;
    case "reset":
      slow = false;
      feedback();
      break;
    case "lower":
      hand = false;
      feedback();
      break;
    case "notice":
      toast(m.text);
      break;
  }
}
function closeRoom(reason, code) {
  online = false;
  ended = true;
  stopCamera();
  setTicket(null);
  uploaded.clear();
  stopMic();
  silence();
  audioUI();
  chatState();
  started = 0;
  if (teacherPreview) togglePreview();
  status("Dars tugadi");
  $("#time").textContent = "";
  if (!pupil) {
    forgetRoom([4403, 4404, 4410].includes(code));
    room = null;
    inviteLabel();
    students = [];
    renderPeople();
    $("#slow b").textContent = "0";
    $("#slow").classList.remove("active");
    $("#messages").replaceChildren();
    $("#chat b").hidden = true;
    unread = 0;
    panelOpen("");
    $("#share").close();
    toast(reason);
    return;
  }
  $("#finish").textContent = reason;
  $("#bye").textContent = "Bu oynani yopishingiz mumkin.";
  if (!$("#done").open) $("#done").showModal();
}
let retry = 0;
function connect() {
  if (!room || ended) return;
  status("Ulanmoqda…");
  const socket = (ws = new WebSocket(
    (location.protocol === "https:" ? "wss://" : "ws://") +
      location.host +
      "/ws/" +
      room.rid,
  ));
  socket.binaryType = "arraybuffer";
  socket.onopen = () => {
    if (ws !== socket) return socket.close();
    socket.send(
      JSON.stringify(pupil ? { name: studentName } : { key: room.key }),
    );
  };
  socket.onmessage = (e) => {
    if (ws !== socket || ended) return;
    retry = 0;
    if (typeof e.data === "string") handle(JSON.parse(e.data));
    else if (pupil) hear(e.data);
  };
  socket.onclose = (e) => {
    if (ws !== socket || ended) return;
    online = false;
    setTicket(null);
    chatState();
    if ([4400, 4403, 4404, 4409, 4410, 4429].includes(e.code)) {
      closeRoom(
        {
          4400: "Sahifa yoki xabar hajmini kichraytiring",
          4403: "Ruxsat yo‘q",
          4404: "Xona topilmadi",
          4409: "Dars boshqa oynada ochildi",
          4410: "Dars tugadi",
          4429: "Xona to‘ldi",
        }[e.code],
        e.code,
      );
      return;
    }
    status("Qayta ulanmoqda…");
    if (pupil) toast("Aloqa tiklanmoqda…");
    slow = hand = false;
    feedback();
    setTimeout(
      () => {
        if (ws === socket) connect();
      },
      Math.min(7000, 700 * 2 ** retry++),
    );
  };
}
function invite() {
  $("#link").value = location.origin + "/s/" + room.rid;
  $("#copy").textContent = "Havolani nusxalash";
  $("#share").showModal();
}
function resumeRoom(r) {
  room = r;
  ended = false;
  rememberRoom(room);
  inviteLabel();
}
async function begin(show = true, mode = "") {
  if (location.protocol === "file:") {
    toast("Jonli dars uchun SmartBoard serverini ishga tushiring.");
    return;
  }
  if (room) {
    if (show) invite();
    return;
  }
  if ($("#invite").disabled) return;
  const previous = !mode && lastRoom();
  if (previous) {
    resumeRoom(previous);
    await restored;
    connect();
    return;
  }
  $("#invite").disabled = true;
  try {
    const body = JSON.stringify({ mode });
    let resp = await fetch("/api/rooms", { method: "POST", body });
    if (resp.status === 401) {
      openAccount("Jonli dars uchun Telegram orqali kiring.", () => begin(show));
      return;
    }
    if (resp.status === 402) {
      await loadAccount();
      openAccount();
      return;
    }
    if (resp.status === 409) {
      const next = confirm(
        "Tugatilmagan darsingiz bor. Uni shu qurilmada davom ettirasizmi?",
      )
        ? "resume"
        : confirm("Eski dars tugatilib, yangisi boshlansinmi?") && "new";
      $("#invite").disabled = false;
      if (next) await begin(show, next);
      return;
    }
    if (resp.status === 403) {
      const pin = prompt("Ustoz uchun kirish kodi");
      if (!pin) return;
      resp = await fetch("/api/rooms", {
        method: "POST",
        headers: { "X-Pin": pin },
        body,
      });
    }
    if (!resp.ok)
      throw Error(
        {
          403: "Kirish kodi xato",
          429: "Juda ko‘p urinish. 10 daqiqadan keyin qayta urining.",
          503: "Server band. Birozdan keyin urining.",
        }[resp.status] || "Xona yaratilmadi",
      );
    resumeRoom({ ...(await resp.json()), start: Date.now() });
    connect();
    if (show) invite();
  } catch (e) {
    toast(e.message);
  } finally {
    $("#invite").disabled = false;
  }
}
$("#invite").onclick = () => begin();
$("#copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("#link").value);
    $("#copy").textContent = "Nusxalandi";
  } catch {
    $("#link").select();
    $("#copy").textContent = "Havolani qo‘lda nusxalang";
  }
};
$("#end").onclick = () => {
  if (pupil) {
    if (!confirm("Darsdan chiqasizmi?")) return;
    closeRoom("Darsdan chiqdingiz");
    ws?.close();
    return;
  }
  if (!room) {
    toast("Jonli dars boshlanmagan");
    return;
  }
  if (!online) {
    toast("Ulanish tiklangach, darsni tugating.");
    return;
  }
  if (
    confirm(
      "Barcha o‘quvchilar uchun dars tugatilsinmi? Daftar shu qurilmada qoladi.",
    )
  )
    send({ t: "end" });
};
$("#join").oncancel = $("#done").oncancel = (e) => e.preventDefault();
$("#joinForm").onsubmit = (e) => {
  e.preventDefault();
  studentName = $("#name").value.trim();
  if (!studentName) return;
  mutedVideo = $("#noVideo").checked;
  $("#join").close();
  room = { rid: location.pathname.split("/")[2] };
  connect();
  toggleAudio();
};
if (location.protocol === "file:") {
  document.body.classList.add("offline");
  for (const n of document.querySelectorAll("footer button:not(#camButton)"))
    n.hidden = true;
  $("#invite").hidden = true;
  status("Mustaqil doska");

  room = null;
}
if (pupil) {
  $("#hint").textContent = "Ustoz doskasi";
  $("#end span").textContent = "Chiqish";
  $("#join").showModal();
  for (const item of document.querySelectorAll("header,footer,.tools,#pages")) {
    item.inert = true;
    item.hidden = true;
  }
} else {
  inviteLabel();
  if (location.protocol !== "file:") setupAccount();
  if (room) restored.then(connect);
}
setInterval(() => {
  if (started) {
    const s = Math.floor((Date.now() - started) / 1000);
    $("#time").textContent =
      Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  }
}, 1000);
audioUI();
chatState();
renderPeople();
