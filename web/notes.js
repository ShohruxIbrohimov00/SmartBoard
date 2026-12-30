"use strict";
// Solution sheets. A mark on a page (page.notes: id, x, y, label) opens a sheet: a page
// of its own, shown in a window over the book. Sheets are saved and sent one by one, so
// a book page with many solutions stays small.
// A recorded lesson is watched like a live one, without a connection.
const replay = location.pathname.startsWith("/r/");
const pupil = replay || location.pathname.startsWith("/s/");
let sheets = new Map(),
  openNote = null, // The sheet in the window.
  front = null; // The same id while the teacher works in the window, else null.
const HEAD = pupil ? 32 : 46;
const parent = () => pages[pageNo];
const surfaceName = () => (pupil ? page().n : (front ?? pageNo));
function setPage(a) {
  if (front) sheets.set(front, a);
  else pages[pageNo] = a;
}
// Everything in the notebook: pages first, then their sheets.
function allPages() {
  const list = pages.slice();
  for (const a of pages)
    for (const note of a.notes || []) {
      const s = sheets.get(note.id);
      if (s) list.push(s);
    }
  return list;
}
function useSheets(list) {
  sheets = new Map(list.map((s) => [s.pid, s]));
  openNote = front = null;
}
function newSheet(id) {
  return {
    pid: id,
    sheet: true,
    grid: true,
    ink: [],
    solids: [],
    h: 900,
    view: [1, 0, 0],
  };
}
// Copies of a page get copies of its solutions.
function cloneWithSheets(a) {
  const copy = structuredClone(a);
  for (const note of copy.notes || []) {
    const s = sheets.get(note.id);
    note.id = assetID();
    if (s) sheets.set(note.id, { ...structuredClone(s), pid: note.id });
  }
  return copy;
}

// Where things are. Boxes are { x, y, w, h } in pixels of #track.
let pageBox = null,
  sheetBox = null,
  slotWidth = 1,
  shownHeight = 0;
function setOrigin(a, x0, y0) {
  const [z, , , w, h] = a.view,
    H = a.h || 900;
  a.view = [
    z,
    w < 1 ? limit(x0 / ((1 - w) * 1600), 0, 1) : 0.5,
    h < 1 ? limit(y0 / ((1 - h) * H), 0, 1) : a.sheet ? 0 : 0.5,
    w,
    h,
  ];
}
// The share of the page that fits into a box, keeping the visible corner in place.
function frameView(a, box, width) {
  const [x0, y0] = visible(a),
    z = a.view?.[0] || 1,
    share = (n) => Math.min(1, Math.round(n * 1e5) / 1e5);
  a.view = [
    z,
    0,
    0,
    share(box.w / (z * width)),
    share(box.h / ((z * width * (a.h || 900)) / 1600)),
  ];
  setOrigin(a, x0, y0);
}
function setHeight(a, h) {
  const [x0, y0] = visible(a),
    v = a.view || [1, 0, 0, 1, 1];
  a.view = [v[0], 0, 0, v[3] ?? 1, ((v[4] ?? 1) * a.h) / h];
  a.h = h;
  setOrigin(a, x0, y0);
}
// An enlarged page grows out of its place until it fills the screen.
function pageFrame(a) {
  const s = slots[pageNo],
    z = a.view?.[0] || 1,
    W = scroller.clientWidth,
    H = scroller.clientHeight;
  const w = limit(z * slotWidth, slotWidth, Math.max(W, slotWidth)),
    h = s.height >= H ? s.height : Math.min(H, z * s.height);
  return {
    x: (slotWidth - w) / 2,
    y: Math.max(0, s.top + (s.height - h) / 2),
    w,
    h,
  };
}
// sheet.box is in units of 1/1600 of the page frame, so it means the same on any screen.
function windowBox(s) {
  const u = pageBox.w / 1600,
    [x, y, w, h] = s.box;
  return { x: pageBox.x + x * u, y: pageBox.y + y * u, w: w * u, h: h * u };
}
function setBox(node, b) {
  node.style.left = b.x + "px";
  node.style.top = b.y + "px";
  node.style.width = b.w + "px";
  node.style.height = b.h + "px";
}
function measure() {
  const a = parent(),
    s = openNote && sheets.get(openNote);
  sheetBox = null;
  if (watching()) return measureViewer(a, s);
  pageBox = pageFrame(a);
  frameView(a, pageBox, slotWidth);
  slots[pageNo].source = a;
  if (!s) return;
  s.box ??= firstBox(s);
  sheetBox = windowBox(s);
  const least = Math.ceil((sheetBox.h / sheetBox.w) * 1600);
  if (s.h < least) setHeight(s, least);
  frameView(s, sheetBox, sheetBox.w);
}
// Fits what the teacher sees into any screen. A phone held upright gets the solution
// at full width under the book page.
function measureViewer(a, s) {
  const [from, to] = focusRange(),
    W = stage.clientWidth,
    H = stage.clientHeight,
    docked = !!s && H > W * 1.1,
    room = docked ? Math.round(H * 0.4) : H;
  const [, , vw, vh] = visible(a),
    ratio = vw / vh,
    w = Math.min(W, (room * ratio) / Math.max(0.025, to - from)),
    h = w / ratio;
  pageBox = {
    x: 0,
    y:
      h <= room
        ? (room - h) / 2
        : limit(room / 2 - ((from + to) * h) / 2, room - h, 0),
    w,
    h,
  };
  track.style.width = w + "px";
  track.style.height = H + "px";
  scroller.scrollTop = 0;
  if (pupil && phoneScale > 1) transformPhone();
  if (!s) return;
  if (docked)
    sheetBox = { x: (w - W) / 2, y: room + HEAD, w: W, h: H - room - HEAD };
  else {
    const b = windowBox(s);
    b.h = Math.min(b.h, H - HEAD);
    b.y = limit(b.y, HEAD, H - b.h);
    sheetBox = b;
  }
}
function paperBox() {
  if (!front) return pageBox;
  if (!watching()) return sheetBox;
  const [, , w, h] = visible(page()),
    wide = Math.min(sheetBox.w, (sheetBox.h * w) / h);
  return {
    x: sheetBox.x + (sheetBox.w - wide) / 2,
    y: sheetBox.y,
    w: wide,
    h: (wide * h) / w,
  };
}
function drawBackground(a) {
  const h = (shownHeight = a.h || 900);
  for (const n of board.querySelectorAll(":scope>rect, #picture"))
    n.setAttribute("height", h);
  drawPaper(a, $("#gridBg"));
}
function placeSurfaces() {
  if (!stage || (!watching() && !slots[pageNo])) return;
  measure();
  const a = page(),
    box = paperBox();
  if (shownHeight !== (a.h || 900)) drawBackground(a);
  $("#paper").classList.toggle("onSheet", !!front);
  setBox($("#paper"), box);
  board.setAttribute("viewBox", visible(a).join(" "));
  placeUnder($("#model"), a);
  const open = !!sheetBox;
  for (const id of ["sheetHead", "sheetBody"]) $("#" + id).hidden = !open;
  for (const n of document.querySelectorAll(".sheetGrip"))
    n.hidden = !open || watching();
  if (open) {
    const { x, y, w, h } = sheetBox;
    setBox($("#sheetHead"), { x, y: y - HEAD, w, h: HEAD });
    setBox($("#sheetBody"), sheetBox);
    setBox($("#gripRight"), { x: x + w - 7, y, w: 20, h: h - 16 });
    setBox($("#gripBottom"), { x, y: y + h - 7, w: w - 16, h: 20 });
    setBox($("#gripCorner"), { x: x + w - 20, y: y + h - 20, w: 36, h: 36 });
  }
  // While a window is closing, its picture is still there but no longer wanted.
  if (stillNode && openNote) {
    if (front) setBox(stillNode, pageBox);
    placeStill(stillNode, front ? parent() : sheets.get(openNote));
  }
  placeMarks();
  placeText();
}
let markSize = 0;
function placeMarks(force) {
  if (front) return;
  const size = limit(px(pupil ? 24 : 30), 6, 150);
  if (!force && Math.abs(size / markSize - 1) < 0.01) return;
  markSize = size;
  drawMarks(page(), $("#marks"), size);
}
function redrawMarks() {
  if (front) $("#marks").replaceChildren();
  else placeMarks(true);
}

// A picture of the surface the teacher is not working on.
let stillNode = null;
function makeStill(a, markPx) {
  const node = el("div"),
    content = el("div"),
    svg = svgNode("svg", {});
  node.className = "still";
  content.className = "leafContent";
  node.append(content, svg);
  if (a.model) {
    if (model && shownAid === a.aid) {
      const img = el("img");
      img.src = model.canvas.toDataURL("image/jpeg", 0.9);
      content.append(img);
    } else {
      const label = el("span");
      label.textContent = "3D · " + (a.name || "Model");
      node.append(label);
    }
  } else if (assets.has(a.aid)) {
    const img = el("img");
    img.draggable = false;
    img.alt = "";
    img.decoding = "sync";
    img.src = pageURL(a.aid);
    content.append(img);
  } else if (a.aid) {
    // Somebody who joins while a solution is open does not have the page yet.
    fetchFile(a.aid).then(
      (file) => file && node.isConnected && !front === !!a.sheet && drawStill(),
      () => {},
    );
  }
  const paper = svgNode("g", {}),
    marks = svgNode("g", {});
  drawPaper(a, paper);
  svg.append(paper);
  if (a.aid && a.aid === shownAid && $("#sharp").hasAttribute("href")) {
    const n = $("#sharp").cloneNode();
    n.removeAttribute("id");
    n.style.display = "";
    svg.append(n);
  }
  drawSolids(a, svg);
  for (const s of a.ink) shape(s, svg);
  svg.append(marks);
  if (a.notes?.length) drawMarks(a, marks, markPx);
  return { node };
}
function placeStill(node, a) {
  node.querySelector("svg").setAttribute("viewBox", visible(a).join(" "));
  placeUnder(node.querySelector(".leafContent"), a);
}
function drawStill() {
  stillNode?.remove();
  stillNode = null;
  if (!openNote) return;
  const a = front ? parent() : sheets.get(openNote);
  const made = makeStill(a, markSize || 40);
  stillNode = made.node;
  if (front) {
    stillNode.id = "pageStill";
    stillNode.classList.add("leaf");
    track.append(stillNode);
  } else $("#sheetBody").append(stillNode);
  const label = parent().notes?.find((o) => o.id === openNote)?.label ?? "";
  $("#sheetTitle").textContent = "Yechim " + label;
  placeSurfaces();
}

// Opening, closing, switching
function showSurfaces() {
  render(pupil ? parent().n : undefined, pupil ? parent().total : undefined);
  drawStill();
}
function openSheet(id) {
  if (openNote === id) return setFront(id);
  commitText();
  if (!sheets.has(id)) sheets.set(id, newSheet(id));
  openNote = front = id;
  const s = sheets.get(id);
  measure();
  if (s.box) revealBox(s);
  openHistory();
  if (["lasso", "note", "laser"].includes(tool)) setTool("pen");
  showSurfaces();
  publish();
  scheduleSave();
}
function closeSheet() {
  if (!openNote) return;
  commitText();
  finishSolid();
  openNote = front = null;
  openHistory();
  showSurfaces();
  send({ t: "shut" });
  scheduleSave();
}
// Before another page or another notebook is shown.
function dropSheet() {
  if (!openNote) return;
  commitText();
  finishSolid();
  openNote = front = null;
  send({ t: "shut" });
  drawStill();
}
function setFront(id) {
  if (front === id || pointer !== null) return;
  commitText();
  finishSolid();
  front = id;
  openHistory();
  showSurfaces();
  send({ t: "front", on: !!id });
}
function sendNotes() {
  send({ t: "notes", n: pageNo, notes: parent().notes });
  scheduleSave();
}
function addNote(x, y) {
  if (front) {
    toast("Metka kitob betiga qo‘yiladi. Avval betga teging.");
    return;
  }
  const a = parent();
  a.notes ??= [];
  if (a.notes.length >= 300) return toast("Bu betda metkalar juda ko‘p.");
  const last = Math.max(0, ...a.notes.map((o) => parseInt(o.label) || 0));
  const note = {
    id: assetID(),
    x: Math.round(x),
    y: Math.round(y),
    label: String(last + 1),
  };
  a.notes.push(note);
  redrawMarks();
  sendNotes();
  openSheet(note.id);
  // The solution is written on squares, in the colour of the sheet under it.
  if (a.tone && page().sheet && !page().ink.length) {
    page().tone = a.tone;
    sync();
  }
}
async function renameNote() {
  const note = parent().notes.find((o) => o.id === openNote);
  const label = (
    await ui.ask({ title: "Misol raqami", field: note.label, yes: "Saqlash" })
  )
    ?.trim()
    .slice(0, 12);
  if (!label) return;
  note.label = label;
  drawStill();
  redrawMarks();
  sendNotes();
}
async function deleteNote() {
  const id = openNote;
  if (
    !(await ui.ask({
      title: "Yechim o‘chirilsinmi?",
      text: "Metka va uning yechimi butunlay o‘chadi.",
      yes: "O‘chirish",
      danger: true,
    })) ||
    openNote !== id
  )
    return;
  closeSheet();
  parent().notes = parent().notes.filter((o) => o.id !== id);
  sheets.delete(id);
  redrawMarks();
  sendNotes();
}

// The window
let lastBox = 0;
function sendBox(final = true) {
  const s = sheets.get(openNote),
    now = performance.now();
  if (!s || (!final && now - lastBox < 60)) return;
  lastBox = now;
  send({ t: "box", n: openNote, box: s.box, h: s.h, view: s.view });
  if (final) scheduleSave();
}
// The part of the page frame on the screen, in box units: [top, bottom].
function screenRange() {
  const u = pageBox.w / 1600;
  return [
    Math.max(0, (scroller.scrollTop - pageBox.y) / u),
    Math.min(pageBox.h, scroller.scrollTop + scroller.clientHeight - pageBox.y) /
      u,
  ];
}
function clampBox([x, y, w, h]) {
  const u = pageBox.w / 1600,
    tall = pageBox.h / u,
    head = HEAD / u;
  w = limit(w, Math.min(1600, 260 / u), 1600);
  h = limit(h, Math.min(tall - head, 140 / u), tall - head);
  return [
    limit(x, 0, 1600 - w),
    limit(y, head, Math.max(head, tall - h)),
    w,
    h,
  ].map(round2);
}
// Beside or under the problem, so that its text stays readable.
function firstBox(s) {
  const u = pageBox.w / 1600,
    [top, bottom] = screenRange(),
    tall = bottom - top,
    note = parent().notes.find((o) => o.id === s.pid) || { x: 0, y: 0 },
    [vx, vy, vw] = visible(parent()),
    x = ((note.x - vx) * 1600) / vw,
    y = ((note.y - vy) * 1600) / vw;
  const w = Math.max(780, 340 / u),
    h = Math.min(tall * 0.55, w * 0.8),
    below = y + 150 + HEAD / u;
  return clampBox([
    x < 800 ? 1580 - w : 20,
    below + h < bottom ? below : y - h - 60 > top ? y - h - 60 : bottom - h - 10,
    w,
    h,
  ]);
}
function revealBox(s) {
  const [top, bottom] = screenRange(),
    [x, y, w, h] = s.box,
    head = (HEAD * 1600) / pageBox.w;
  const low = Math.min(h, bottom - top - head);
  s.box = clampBox([x, limit(y, top + head, Math.max(top + head, bottom - low)), w, h]);
}
// Paper never ends: writing near the bottom adds more.
function growSheet() {
  const s = front && sheets.get(front),
    last = s && s.ink.at(-1);
  if (!last || s.h >= 20000) return;
  const low = strokeBox(last)[3];
  if (low < s.h - 170) return;
  setHeight(s, Math.ceil(low + 700));
  applyView();
  sendBox();
}
const fullBoxes = new Map();
function toggleFull() {
  const s = sheets.get(openNote),
    old = fullBoxes.get(openNote);
  if (old) {
    s.box = clampBox(old);
    fullBoxes.delete(openNote);
  } else {
    fullBoxes.set(openNote, s.box);
    const [top, bottom] = screenRange(),
      head = (HEAD * 1600) / pageBox.w;
    s.box = clampBox([0, top + head, 1600, bottom - top - head]);
  }
  applyView();
  sendBox();
}
function setupWindow() {
  if (pupil) return;
  let drag = null;
  function begin(e, kind) {
    if (watching() || drag || e.button !== 0 || e.target.closest("button")) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      kind,
      x: e.clientX,
      y: e.clientY,
      box: sheets.get(openNote).box,
    };
  }
  function move(e) {
    if (!drag || drag.id !== e.pointerId || !openNote) return;
    const u = pageBox.w / 1600,
      dx = (e.clientX - drag.x) / u,
      dy = (e.clientY - drag.y) / u,
      [x, y, w, h] = drag.box,
      k = drag.kind,
      s = sheets.get(openNote);
    fullBoxes.delete(openNote);
    // Keep the whole window on the screen, or its corner could not be reached again.
    const [top, bottom] = screenRange(),
      head = HEAD / u;
    if (k === "move")
      s.box = clampBox([
        x + dx,
        limit(y + dy, top + head, Math.max(top + head, bottom - h - 8 / u)),
        w,
        h,
      ]);
    else {
      // The left and top edges stay.
      s.box = clampBox([
        x,
        y,
        k === "tall" ? w : Math.min(w + dx, 1600 - x),
        k === "wide" ? h : Math.min(h + dy, bottom - y - 8 / u),
      ]);
    }
    applyView();
    sendBox(false);
  }
  function end(e) {
    if (!drag || drag.id !== e.pointerId) return;
    drag = null;
    sendBox();
  }
  for (const [id, kind] of [
    ["#sheetHead", "move"],
    ["#gripRight", "wide"],
    ["#gripBottom", "tall"],
    ["#gripCorner", "both"],
  ]) {
    const n = $(id);
    n.addEventListener("pointerdown", (e) => begin(e, kind));
    n.addEventListener("pointermove", move);
    for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
      n.addEventListener(name, end);
  }
  $("#sheetClose").onclick = closeSheet;
  $("#sheetFull").onclick = toggleFull;
  $("#sheetName").onclick = renameNote;
  $("#sheetDelete").onclick = deleteNote;

  // Marks: a tap opens the solution, a drag moves the mark.
  const root = $("#marks");
  let held = null;
  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || held) return;
    const id = e.target.closest("[data-note]").dataset.note;
    e.stopPropagation();
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    held = {
      id: e.pointerId,
      note: parent().notes.find((o) => o.id === id),
      x: e.clientX,
      y: e.clientY,
      moved: false,
    };
  });
  root.addEventListener("pointermove", (e) => {
    if (!held || held.id !== e.pointerId) return;
    if (Math.hypot(e.clientX - held.x, e.clientY - held.y) > 10)
      held.moved = true;
    if (!held.moved) return;
    const p = localPoint(e.clientX, e.clientY);
    held.note.x = Math.round(limit(p.x, 0, 1600));
    held.note.y = Math.round(limit(p.y, 0, page().h || 900));
    redrawMarks();
  });
  for (const name of ["pointerup", "pointercancel"])
    root.addEventListener(name, (e) => {
      if (!held || held.id !== e.pointerId) return;
      const { note, moved } = held;
      held = null;
      if (moved) sendNotes();
      else if (e.type === "pointerup") openSheet(note.id);
    });
}
// A tap on a page that has just come to the front may have been meant for a mark.
function tapMark(e) {
  const hit = document
    .elementFromPoint(e.clientX, e.clientY)
    ?.closest("#marks [data-note]");
  if (hit) openSheet(hit.dataset.note);
  return !!hit;
}
