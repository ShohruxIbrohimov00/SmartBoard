"use strict";
document.body.classList.toggle("student", pupil);
document.body.classList.toggle("replay", replay);
// Buttons on the solution window. Everything else is drawn by the interface.
const icons = {
  pen: "M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  full: "M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6",
  close: "M5 5l14 14M19 5L5 19",
};
for (const n of document.querySelectorAll("[data-i]"))
  n.innerHTML =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' +
    icons[n.dataset.i] +
    '"/></svg>';
const toast = ui.toast;
let tool = "pen",
  color = "#182c50";
const toolHints = {
  sector: "Sektor: markazdan torting, keyin uchlarini suring",
  arc: "Yoy: markazdan torting, keyin uchlarini suring",
  ngon: "Muntazam ko‘pburchak: markazdan torting. Ichiga teging: tomonlar soni",
  chart: "Diagramma: joyini torting va sonlarni yozing. Ichiga teging: o‘zgartirish",
  axis: "Son o‘qi: torting. Keyin o‘qqa teging — nuqta, ustiga — ishora, ostiga — son yoki shtrix",
  unit: "Birlik aylana: markazdan torting, keyin nuqtani suring",
  angle: "Burchak: ichiga, uchiga yaqin teging",
  mid: "O‘rta chiziq: uchburchak burchagi ichiga, uchiga yaqin teging",
  in: "Ichki chizilgan aylana: uchburchak ichiga teging",
  out: "Tashqi chizilgan aylana: uchburchak ichiga teging",
  perp: "Balandlik: asos tomonga, keyin uchga teging",
  med: "Mediana: burchak ichiga, uchiga yaqin teging",
  bis: "Bissektrisa: burchak ichiga, uchiga yaqin teging",
  tan: "Urinma: aylanaga teging yoki undan tashqaridagi nuqtaga",
  len: "Tomonga teging: uzunlik, x, ?, o‘chadi",
  para: "Asos tomonga teging, keyin nuqtadan torting",
  lasso: "Uchdan torting · uchga teging: burchaklar · gradusga teging: x, ?",
};
const toldHints = new Set();
function setTool(id) {
  finishSolid();
  dropSide();
  tool = id;
  // Said once: a hint that returns at every change of tool only gets in the way.
  if (toolHints[id] && !toldHints.has(id)) {
    toldHints.add(id);
    toast(toolHints[id]);
  }
  moving = turning = false;
  ui.set({ tool });
  modeUI();
  toolChanged();
}
function useColor(c) {
  finishSolid();
  color = c;
  ui.set({ color });
  if (picked) changePicked((s) => ({ ...s, c }));
  else if (["erase", "lasso", "laser", "note"].includes(tool)) setTool("pen");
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
  ui.set({
    inviteLabel: room
      ? "Taklif qilish"
      : lastRoom()
        ? "Darsga qaytish"
        : "Jonli dars",
  });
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
  if (!pupil) {
    drawGraphFrame();
    drawShapeHandles();
  }
  ui.set({ canUndo: undo.length > 0, canRedo: redo.length > 0 });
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
  for (const s of a.ink) shape(s, $("#strokes"));
  ui.set({
    paper: a.grid === true ? "grid" : a.grid || "plain",
    paperTone: a.tone || "",
    paperFixed: !!a.aid,
    pageNo: n,
    total,
    bookTitle: cloud.title,
    bookID: cloud.book,
  });
  redrawMarks();
  drawQuestionMark();
  refreshButtons();
  if (!pupil) checkGraph();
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
  a.pid ||= assetID();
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
function undoStep() {
  commitText();
  if (undo.length) {
    const before = snapshot();
    redo.push(before);
    restoreState(undo.pop());
    syncFrom(before);
  }
}
function redoStep() {
  if (redo.length) {
    const before = snapshot();
    undo.push(before);
    restoreState(redo.pop());
    syncFrom(before);
  }
}
function addPage() {
  // After a PDF page the new sheet is an ordinary squared one.
  pages.push(parent().aid ? blank() : { ...blank(), grid: parent().grid, tone: parent().tone });
  changePage(pages.length - 1);
}
function setPaper(kind) {
  if (page().aid) return;
  remember();
  page().grid = kind === "grid" || (kind !== "plain" && kind);
  sync();
}
function setTone(tone) {
  if (page().aid) return;
  remember();
  if (tone) page().tone = tone;
  else delete page().tone;
  sync();
}
function clearPage() {
  const before = snapshot();
  remember();
  page().ink = [];
  page().solids = [];
  syncFrom(before);
}
const board = $("#board");
function addPoint(e, inverse = board.getScreenCTM().inverse()) {
  const loc = new DOMPoint(e.clientX, e.clientY).matrixTransform(inverse);
  const precision = pointPrecision(e.pointerType);
  let x =
      Math.round(Math.max(0, Math.min(1600, loc.x)) * precision) / precision,
    y =
      Math.round(Math.max(0, Math.min(page().h || 900, loc.y)) * precision) /
      precision;
  if (draft.k === "erase") {
    eraseTo(x, y);
    return;
  }
  if (draft.rail) [x, y] = project(x, y, draft.rail);
  else if (draft.k === "line" || draft.k === "compass") [x, y] = snapPoint(x, y);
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
  if (draft.k !== "pen" || draft.rail || !ui.state.smart) return;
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
  if (!draft || ["erase", "note", "text", "point", "angle", "perp", "pick", "med", "bis", "mid", "in", "out", "tan", "len"].includes(draft.k)) return;
  if (draft.k === "lasso") return drawLoop(draft.p);
  if (draft.k === "laser") return laserStep();
  hold();
  if (snapped) return;
  $("#temp").replaceChildren();
  const drawn = asDrawn(draft);
  if (draft.k === "pen") paintWet(draft);
  else shape(drawn, $("#temp"));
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
        s: drawn !== draft ? drawn : { ...draft, p: delta, q: draft.q?.slice(start / 2) },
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
    if (toolPrefs.dash && ["line", "tri", "circle", "compass", "para", ...FIGURES].includes(draft.k)) draft.d = toolPrefs.dash;
    if (toolPrefs.ends && ["line", "para"].includes(draft.k)) draft.e = toolPrefs.ends;
    if (e.pointerType === "pen" && draft.k === "pen" && tabletPrefs.pressure) {
      draft.q = [];
      draft.gain = tabletPrefs.gain;
    }
    unpick();
    inputKind = e.pointerType;
    beginWet();
    from = 0;
    $("#hint").hidden = true;
    startRail(draft, localPoint(e.clientX, e.clientY));
    addPoint(e);
    if (draft.k === "laser") holdLaser();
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
        let s = snapped || draft;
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
        if (s.k === "laser" || s.k === "pick") return;
        delete s.rail;
        if (lengthenRoot(s)) {
          send({ t: "cancelInk" });
          return refreshButtons();
        }
        const onTap = {
          angle: markAngle,
          mid: (x, y) => cevian("mid", x, y),
          in: (x, y) => roundTriangle("in", x, y),
          out: (x, y) => roundTriangle("out", x, y),
          perp: dropPerpendicular,
          med: (x, y) => cevian("med", x, y),
          bis: (x, y) => cevian("bis", x, y),
          tan: tangent,
          len: sideLength,
        }[s.k];
        if (onTap) {
          if (e.type === "pointerup") onTap(...s.p.slice(-2));
          return refreshButtons();
        }
        if (s.k === "para") {
          if (s.p.length < 4 || Math.hypot(s.p.at(-2) - s.p[0], s.p.at(-1) - s.p[1]) < px(8)) return refreshButtons();
          s.k = "line";
          Object.assign(s, { r: "par", q: [...sideRef], ratio: ((s.p.at(-2) - s.p[0]) * (sideRef[2] - sideRef[0]) + (s.p.at(-1) - s.p[1]) * (sideRef[3] - sideRef[1])) / ((sideRef[2] - sideRef[0]) ** 2 + (sideRef[3] - sideRef[1]) ** 2 || 1), m: 1, p: [...s.p.slice(0, 2), ...s.p.slice(-2)] });
          dropSide();
        }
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
        const dropped = () => {
          send({ t: "cancelInk" });
          refreshButtons();
        };
        if (s.k === "axis") {
          // A tap works on the line that is there, a drag draws a new one.
          if (s.p.length < 4 || Math.abs(s.p.at(-2) - s.p[0]) < 60) {
            if (e.type === "pointerup") axisTap(...s.p.slice(-2));
            return dropped();
          }
          s = asDrawn(s);
        }
        if (s.k === "unit" || s.k === "sector" || s.k === "arc") s = asDrawn(s);
        if (s.k === "ngon" || s.k === "chart") {
          // A tap changes the one that is there, a drag makes a new one.
          const long = s.p.length < 4 ? 0 : Math.hypot(s.p.at(-2) - s.p[0], s.p.at(-1) - s.p[1]);
          if (long < 40) {
            if (e.type === "pointerup") (s.k === "ngon" ? ngonTap : chartTap)(...s.p.slice(-2));
            return dropped();
          }
          s = asDrawn(s);
          if (s.k === "chart") {
            if (s.p[2] - s.p[0] < 160 || s.p[3] - s.p[1] < 140) s.p = [s.p[0], s.p[1], s.p[0] + 420, s.p[1] + 280];
            if (e.type === "pointerup") addChart(s);
            return dropped();
          }
        }
        if (s.k === "compass" || FIGURES.includes(s.k)) {
          // A tap is neither a circle nor a figure.
          if (s.p.length < 4 || Math.hypot(s.p.at(-2) - s.p[0], s.p.at(-1) - s.p[1]) < px(8)) return dropped();
          s = asDrawn(s);
        }
        if (s.k === "point") {
          if (e.type !== "pointerup") return;
          const [x, y] = s.p.slice(-2);
          if (turnName(x, y)) return refreshButtons();
          s = { k: "point", p: snapPoint(x, y), c: s.c, w: s.w, text: pointName() };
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
async function toggleFullScreen() {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    toast("Brauzer to‘liq ekran rejimini qo‘llamaydi");
  }
}
setupInk();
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
  studentName = "",
  hasHost = false,
  voice = false,
  started = 0;
function status(text, live = false) {
  ui.set({ status: { text, live } });
}
function panelOpen(next) {
  panel = panel === next ? "" : next;
  ui.set({ panel });
}
function renderPeople() {
  students = [...students].sort((a, b) => a.name.localeCompare(b.name));
  ui.set({ students });
}
function audioUI() {
  ui.set({ sound: !!(pupil ? receiver : mic) });
}
function failedVoice(msg) {
  stopMic();
  silence();
  send({ t: "mic", on: false });
  audioUI();
  toast(msg);
}
async function toggleAudio() {
  ui.set({ soundBusy: true });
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
    ui.set({ soundBusy: false });
    audioUI();
  }
}
async function pressAudio() {
  if (!pupil && !room) {
    await begin(false);
    if (!room) return;
  }
  await toggleAudio();
}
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
        const [x, y, size, rx, ry, open = 0] = m.p;
        Object.assign(page().solids[m.i], { x, y, size, rx, ry, open });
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
      // After a server restart the recording goes on as a new one.
      if (ui.state.recording) askRecord(true);
      started = room.start;
      status("Jonli", true);
      ui.set({ online });
      break;
    case "state":
      online = true;
      if (pupil) {
        hasHost = m.host;
        voice = m.mic;
        status(
          !hasHost ? "Ustoz kutilmoqda" : voice ? "Jonli" : "Mikrofon o‘chiq",
          hasHost,
        );
      }
      ui.set({ online });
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
      if (page().n === m.n) laserTrail(m.p, m.w, m.c);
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
      break;
    case "history":
      break;
    case "qa":
      receiveQuestions(m);
      break;
    case "rec":
      receiveRecord(m);
      break;
    case "notice":
      toast(m.text);
      break;
  }
}
function closeRoom(reason, code) {
  online = false;
  ended = true;
  resetQuestions();
  stopCamera();
  uploaded.clear();
  stopMic();
  silence();
  audioUI();
  ui.set({ online });
  started = 0;
  if (teacherPreview) togglePreview();
  status("Dars tugadi");
  ui.set({ time: "" });
  if (!pupil) {
    forgetRoom([4403, 4404, 4410].includes(code));
    room = null;
    inviteLabel();
    students = [];
    renderPeople();
    panel = "";
    ui.set({ panel });
    ui.close("invite");
    toast(reason);
    if (ui.state.recording) {
      ui.set({ recording: false });
      if (code === 4410) openRecords();
    }
    return;
  }
  ui.set({ finish: reason, dialog: "done" });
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
      JSON.stringify(pupil ? { name: studentName, student: studentSession() } : { key: room.key }),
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
    ui.set({ online });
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
    setTimeout(
      () => {
        if (ws === socket) connect();
      },
      Math.min(7000, 700 * 2 ** retry++),
    );
  };
}
function invite() {
  ui.set({ lessonLink: location.origin + "/s/" + room.rid, dialog: "invite" });
}
function resumeRoom(r) {
  room = r;
  ended = false;
  rememberRoom(room);
  inviteLabel();
}
async function begin(show = true, mode = "") {
  if (room) {
    if (show) invite();
    return;
  }
  if (ui.state.inviting) return;
  const previous = !mode && lastRoom();
  if (previous) {
    resumeRoom(previous);
    await restored;
    connect();
    return;
  }
  ui.set({ inviting: true });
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
      const next = (await ui.ask({
        title: "Tugatilmagan darsingiz bor",
        text: "Uni shu qurilmada davom ettirasizmi?",
        yes: "Davom ettirish",
      }))
        ? "resume"
        : (await ui.ask({
            title: "Yangi dars boshlansinmi?",
            text: "Eski dars tugatiladi, undagi o‘quvchilar chiqariladi.",
            yes: "Yangi dars",
          })) && "new";
      ui.set({ inviting: false });
      if (next) await begin(show, next);
      return;
    }
    if (resp.status === 403) {
      const pin = await ui.ask({
        title: "Ustoz uchun kirish kodi",
        field: "",
        secret: true,
        yes: "Kirish",
      });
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
    ui.set({ inviting: false });
  }
}
async function endLesson() {
  if (pupil) {
    if (!(await ui.ask({ title: "Darsdan chiqasizmi?", yes: "Chiqish", danger: true })))
      return;
    closeRoom("Darsdan chiqdingiz");
    ws?.close();
    return;
  }
  if (!room) return toast("Jonli dars boshlanmagan");
  if (!online) return toast("Ulanish tiklangach, darsni tugating.");
  if (
    await ui.ask({
      title: "Dars tugatilsinmi?",
      text: "Barcha o‘quvchilar chiqariladi. Daftar shu qurilmada qoladi.",
      yes: "Tugatish",
      danger: true,
    })
  )
    send({ t: "end" });
}
function joinLesson(name) {
  studentName = name.trim();
  if (!studentName) return;
  ui.close("join");
  room = { rid: location.pathname.split("/")[2] };
  loadQuestionDraft();
  connect();
  toggleAudio();
}
if (replay) {
  $("#hint").textContent = "";
  startReplay();
} else if (pupil) {
  $("#hint").textContent = "Ustoz doskasi";
  ui.open("join");
} else {
  inviteLabel();
  setupAccount();
  if (room) restored.then(connect);
}
setInterval(() => {
  if (started) {
    const s = Math.floor((Date.now() - started) / 1000);
    ui.set({
      time: Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0"),
    });
  }
}, 1000);
audioUI();
ui.set({ online });
renderPeople();
