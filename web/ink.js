"use strict";
// Tools that work on finished strokes: eraser, lasso, laser, and pen sizes.
// A committed stroke is never changed. Edits replace it by strokes with new ids.
const SIZES = { pen: [2.5, 5, 9], marker: [16, 26, 42], erase: [10, 24, 60], text: [26, 40, 68] };
const toolPrefs = {
  pen: 5,
  marker: 26,
  erase: 24,
  text: 40,
  steady: true,
  whole: false,
};
const zoomNow = () => page().view?.[0] || 1;
const round2 = (n) => Math.round(n * 100) / 100;
const sizeKey = () => (["marker", "erase", "text"].includes(tool) ? tool : "pen");
// Board units for a size that looks the same on screen at every zoom.
const onScreen = (n) => Math.max(0.5, round2(n / inkScale()));
// A narrow solution window shows its paper smaller, so there the pen must be wider.
const inkScale = () =>
  zoomNow() * (front && sheetBox ? sheetBox.w / slotWidth : 1);
function strokeWidth() {
  const w = toolPrefs[sizeKey()];
  return toolPrefs.steady ? onScreen(w) : w;
}
// Fine writing on an enlarged page needs finer coordinates.
function pointPrecision(type) {
  const z = zoomNow();
  if (z >= 3) return 20;
  if (z >= 1.5) return 10;
  return type === "pen" ? 4 : 2;
}

// Geometry
function outline(s) {
  const p = s.p,
    [x, y] = p,
    u = p.at(-2),
    v = p.at(-1);
  switch (s.k) {
    case "img":
    case "text":
    case "rect":
      return [
        [x, y],
        [u, y],
        [u, v],
        [x, v],
        [x, y],
      ];
    case "tri":
      return [
        [(x + u) / 2, y],
        [x, v],
        [u, v],
        [(x + u) / 2, y],
      ];
    case "circle": {
      const r = Math.min(Math.abs(u - x), Math.abs(v - y)) / 2;
      return Array.from({ length: 65 }, (_, i) => [
        (x + u) / 2 + r * Math.cos((i * Math.PI) / 32),
        (y + v) / 2 + r * Math.sin((i * Math.PI) / 32),
      ]);
    }
  }
  const pts = [];
  for (let i = 0; i < p.length; i += 2) pts.push([p[i], p[i + 1]]);
  return pts;
}
const boxes = new WeakMap();
function strokeBox(s) {
  let b = boxes.get(s);
  if (!b) {
    b = [Infinity, Infinity, -Infinity, -Infinity];
    for (const [x, y] of outline(s)) {
      b[0] = Math.min(b[0], x);
      b[1] = Math.min(b[1], y);
      b[2] = Math.max(b[2], x);
      b[3] = Math.max(b[3], y);
    }
    boxes.set(s, b);
  }
  return b;
}
function pointGap(p, a, b) {
  const w = b[0] - a[0],
    h = b[1] - a[1];
  const t = limit(
    ((p[0] - a[0]) * w + (p[1] - a[1]) * h) / (w * w + h * h || 1),
    0,
    1,
  );
  return Math.hypot(p[0] - a[0] - t * w, p[1] - a[1] - t * h);
}
function segmentGap(a, b, c, d) {
  const side = (p, q, r) =>
    (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  if (side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0)
    return 0;
  return Math.min(
    pointGap(a, c, d),
    pointGap(b, c, d),
    pointGap(c, a, b),
    pointGap(d, a, b),
  );
}
function near(s, a, b, r) {
  const [x, y, X, Y] = strokeBox(s),
    m = r + s.w / 2;
  return (
    Math.max(a[0], b[0]) + m >= x &&
    Math.min(a[0], b[0]) - m <= X &&
    Math.max(a[1], b[1]) + m >= y &&
    Math.min(a[1], b[1]) - m <= Y
  );
}
function touches(s, a, b, r) {
  const pts = outline(s),
    m = r + s.w / 2;
  if (pts.length === 1) return pointGap(pts[0], a, b) <= m;
  for (let i = 1; i < pts.length; i++)
    if (segmentGap(pts[i - 1], pts[i], a, b) <= m) return true;
  return false;
}
// For text and pictures the inside counts, not only the border.
function covers(s, [x, y]) {
  if (s.k !== "img" && s.k !== "text") return false;
  const [a, b, c, d] = strokeBox(s);
  return x >= a && x <= c && y >= b && y <= d;
}
// The parts of a stroke outside an eraser of radius r moved from a to b.
// Null means that the eraser missed.
function cutStroke(s, a, b, r) {
  if (!touches(s, a, b, r)) return null;
  const pts = outline(s),
    q = variablePen(s) ? s.q : null,
    step = r / 4,
    m = r + s.w / 2;
  const pieces = [];
  let piece = null,
    missed = true;
  function add(x, y, press) {
    if (pointGap([x, y], a, b) <= m) {
      missed = false;
      piece = null;
      return;
    }
    if (!piece) pieces.push((piece = { p: [], q: [] }));
    piece.p.push(round2(x), round2(y));
    piece.q.push(Math.round(press));
  }
  add(...pts[0], q?.[0] ?? 50);
  for (let i = 1; i < pts.length; i++) {
    const [x, y] = pts[i - 1],
      [u, v] = pts[i];
    const n =
      segmentGap(pts[i - 1], pts[i], a, b) <= m
        ? Math.ceil(Math.hypot(u - x, v - y) / step) || 1
        : 1;
    for (let j = 1; j <= n; j++) {
      const t = j / n;
      add(
        x + (u - x) * t,
        y + (v - y) * t,
        q ? q[i - 1] + (q[i] - q[i - 1]) * t : 50,
      );
    }
  }
  if (missed) return null;
  return pieces
    .filter((o) => o.p.length > 2)
    .map((o) => {
      const { q: _, gain, ...rest } = s;
      const part = {
        ...rest,
        id: strokeID(),
        k: s.k === "marker" ? "marker" : "pen",
        p: o.p,
      };
      if (q) Object.assign(part, { q: o.q, gain });
      return part;
    });
}

// Eraser
function replaceStroke(i, parts) {
  const root = $("#strokes"),
    old = root.children[i];
  page().ink.splice(i, 1, ...parts);
  for (const s of parts) root.insertBefore(shape(s, root), old);
  old.remove();
}
function eraseTo(x, y) {
  const ink = page().ink,
    at = [x, y],
    from = draft.at || at,
    r = onScreen(toolPrefs.erase) / 2;
  draft.at = at;
  for (let i = ink.length - 1; i >= 0; i--) {
    const s = ink[i];
    // Pictures are removed with the lasso, never by accident.
    if (s.k === "img" || !near(s, from, at, r)) continue;
    const parts = toolPrefs.whole || s.k === "text"
      ? covers(s, at) || touches(s, from, at, r)
        ? []
        : null
      : cutStroke(s, from, at, r);
    if (!parts) continue;
    if (!draft.hit) {
      draft.before = snapshot();
      remember();
      draft.hit = true;
    }
    replaceStroke(i, parts);
  }
  const ring = svgNode("circle", {
    cx: x,
    cy: y,
    r,
    fill: "#ffffff99",
    stroke: "#596886",
    "stroke-width": px(1.5),
  });
  $("#temp").replaceChildren(ring);
}

// Lasso
let picked = null,
  clipboard = [];
// Board units for a number of screen pixels.
function px(n) {
  return (
    (n * board.viewBox.baseVal.width) /
    Math.max(1, board.getBoundingClientRect().width)
  );
}
function drawLoop(p) {
  $("#temp").replaceChildren(
    svgNode("path", {
      d: "M" + p.join(" ") + "Z",
      fill: "#3159e914",
      stroke: "#3159e9",
      "stroke-width": px(2),
      "stroke-dasharray": px(6) + " " + px(5),
    }),
  );
}
function inside([x, y], poly) {
  let odd = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [a, b] = poly[i],
      [c, d] = poly[j];
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) odd = !odd;
  }
  return odd;
}
// Points at equal distances, so a long side counts more than a corner.
function samples(pts, n = 24) {
  const len = [0];
  for (let i = 1; i < pts.length; i++)
    len.push(
      len[i - 1] +
        Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]),
    );
  const all = len.at(-1);
  if (!all) return [pts[0]];
  const out = [];
  let i = 1;
  for (let k = 0; k <= n; k++) {
    const d = (all * k) / n;
    while (i < pts.length - 1 && len[i] < d) i++;
    const t = (d - len[i - 1]) / (len[i] - len[i - 1] || 1);
    out.push([
      pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * t,
      pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t,
    ]);
  }
  return out;
}
function finishLoop(p) {
  const ink = page().ink,
    loop = outline({ k: "pen", p }),
    [x, y, X, Y] = strokeBox({ k: "pen", p, w: 0 });
  nameStrokes(ink);
  let hits;
  if (Math.max(X - x, Y - y) < px(14)) {
    // A tap takes the topmost stroke under it.
    const one = ink.findLast(
      (s) => covers(s, loop[0]) || touches(s, loop[0], loop[0], px(10)),
    );
    hits = one ? [one] : [];
  } else
    hits = ink.filter((s) => {
      const pts = samples(outline(s));
      return pts.filter((o) => inside(o, loop)).length >= pts.length * 0.6;
    });
  pick(hits);
}
function pick(strokes) {
  picked = strokes.length ? { ids: new Set(strokes.map((s) => s.id)) } : null;
  drawPicked();
}
function unpick() {
  if (!picked) return;
  picked = null;
  drawPicked();
}
function pickedStrokes() {
  return picked ? page().ink.filter((s) => picked.ids.has(s.id)) : [];
}
function drawPicked() {
  const root = $("#selection");
  root.replaceChildren();
  const list = pickedStrokes();
  contextUI();
  if (!list.length) return;
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of list) {
    const o = strokeBox(s);
    b[0] = Math.min(b[0], o[0] - s.w / 2);
    b[1] = Math.min(b[1], o[1] - s.w / 2);
    b[2] = Math.max(b[2], o[2] + s.w / 2);
    b[3] = Math.max(b[3], o[3] + s.w / 2);
  }
  picked.box = b;
  const pad = px(8);
  root.append(
    svgNode("rect", {
      x: b[0] - pad,
      y: b[1] - pad,
      width: b[2] - b[0] + 2 * pad,
      height: b[3] - b[1] + 2 * pad,
      rx: px(5),
      fill: "#3159e90f",
      stroke: "#3159e9",
      "stroke-width": px(1.5),
      "stroke-dasharray": px(6) + " " + px(4),
    }),
  );
  const grip = svgNode("circle", {
    cx: b[2] + pad,
    cy: b[3] + pad,
    r: px(11),
    fill: "#3159e9",
    stroke: "white",
    "stroke-width": px(2.5),
  });
  grip.dataset.grip = "1";
  root.append(grip);
}
// fn returns a changed copy, or null to delete the stroke.
function changePicked(fn) {
  const list = pickedStrokes();
  if (!list.length) return;
  const before = snapshot(),
    ids = new Set();
  remember();
  for (let i = page().ink.length - 1; i >= 0; i--) {
    const s = page().ink[i];
    if (!picked.ids.has(s.id)) continue;
    const next = fn(s);
    if (next) {
      next.id = strokeID();
      ids.add(next.id);
    }
    replaceStroke(i, next ? [next] : []);
  }
  picked = ids.size ? { ids } : null;
  finishEdit(before);
}
function finishEdit(before) {
  drawPicked();
  sendChanges(before);
  scheduleSave();
  refreshButtons();
}
function mapped(s, k, dx, dy) {
  return {
    ...s,
    w: round2(s.w * k),
    p: s.p.map((v, i) => round2(v * k + (i % 2 ? dy : dx))),
  };
}
function addStrokes(list) {
  if (!list.length) return;
  const before = snapshot();
  remember();
  for (const s of list) {
    s.id = strokeID();
    page().ink.push(s);
    shape(s, $("#strokes"));
  }
  picked = { ids: new Set(list.map((s) => s.id)) };
  finishEdit(before);
}
function copyPicked() {
  clipboard = pickedStrokes();
  if (clipboard.length) toast("Nusxalandi. Boshqa betda «Qo‘yish»ni bosing.");
  contextUI();
}
function pastePicked() {
  if (!clipboard.length) return;
  $("#tool-lasso").click();
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  for (const s of clipboard) {
    const o = strokeBox(s);
    for (const i of [0, 1]) {
      b[i] = Math.min(b[i], o[i]);
      b[i + 2] = Math.max(b[i + 2], o[i + 2]);
    }
  }
  // Into the middle of what the teacher sees now.
  const r = board.getBoundingClientRect(),
    f = stage.getBoundingClientRect();
  const mid = localPoint(
    (Math.max(r.left, f.left) + Math.min(r.right, f.right)) / 2,
    (Math.max(r.top, f.top) + Math.min(r.bottom, f.bottom)) / 2,
  );
  const [dx, dy] = stayInside(
    b,
    mid.x - (b[0] + b[2]) / 2,
    mid.y - (b[1] + b[3]) / 2,
  );
  addStrokes(clipboard.map((s) => mapped(s, 1, dx, dy)));
}
function stayInside(b, dx, dy) {
  const h = page().h || 900,
    fix = (lo, hi, max, d) =>
      hi - lo >= max ? -lo : limit(d, -lo, max - hi);
  return [fix(b[0], b[2], 1600, dx), fix(b[1], b[3], h, dy)];
}
function setupSelection() {
  const root = $("#selection");
  let drag = null;
  const spot = (e) => localPoint(e.clientX, e.clientY);
  root.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || drag) return;
    e.stopPropagation();
    e.preventDefault();
    root.setPointerCapture(e.pointerId);
    drag = {
      id: e.pointerId,
      at: spot(e),
      grip: !!e.target.dataset.grip,
      k: 1,
      dx: 0,
      dy: 0,
      nodes: page()
        .ink.map((s, i) => picked.ids.has(s.id) && $("#strokes").children[i])
        .filter(Boolean),
    };
  });
  root.addEventListener("pointermove", (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const p = spot(e),
      b = picked.box;
    if (drag.grip) {
      const w = b[2] - b[0],
        h = b[3] - b[1];
      const k =
        ((p.x - b[0]) * w + (p.y - b[1]) * h) /
        ((drag.at.x - b[0]) * w + (drag.at.y - b[1]) * h || 1);
      drag.k = limit(
        k,
        0.1,
        Math.min(
          10,
          (1600 - b[0]) / (w || 1),
          ((page().h || 900) - b[1]) / (h || 1),
        ),
      );
      drag.dx = b[0] * (1 - drag.k);
      drag.dy = b[1] * (1 - drag.k);
    } else
      [drag.dx, drag.dy] = stayInside(b, p.x - drag.at.x, p.y - drag.at.y);
    const t = `translate(${drag.dx} ${drag.dy}) scale(${drag.k})`;
    drag.nodes.forEach((n) => n.setAttribute("transform", t));
    root.setAttribute("transform", t);
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const { k, dx, dy, nodes } = drag;
    drag = null;
    root.removeAttribute("transform");
    nodes.forEach((n) => n.removeAttribute("transform"));
    if (e.type === "pointerup" && (k !== 1 || dx || dy))
      changePicked((s) => mapped(s, k, dx, dy));
  };
  for (const name of ["pointerup", "pointercancel", "lostpointercapture"])
    root.addEventListener(name, end);
}

// Laser: students see a trail that fades. Nothing is stored.
function laserTrail(p, w) {
  if (!Array.isArray(p) || p.length < 2) return;
  const node = svgNode("path", {
    d: "M" + p.map(Number).join(" ") + (p.length === 2 ? "l.1 0" : ""),
    "stroke-width": Number(w) || 8,
  });
  $("#laserLayer").append(node);
  setTimeout(() => node.remove(), 1300);
}
function laserStep(final = false) {
  const p = draft.p,
    w = onScreen(9);
  const seen = draft.seen ?? 0;
  if (p.length > seen) {
    laserTrail(p.slice(Math.max(0, seen - 2)), w);
    draft.seen = p.length;
  }
  if (final || performance.now() - lastDraw > 65) {
    if (p.length > from) {
      send({ t: "laser", n: surfaceName(), w, p: p.slice(Math.max(0, from - 2)) });
      from = p.length;
    }
    lastDraw = performance.now();
  }
}

// Toolbar
function savePrefs() {
  try {
    localStorage.setItem("smartboard.tools", JSON.stringify(toolPrefs));
  } catch {}
}
function sizeUI() {
  const key = sizeKey();
  // Keep the space, so the other buttons do not move under the hand.
  $("#sizes").style.visibility = ["lasso", "laser", "note"].includes(tool)
    ? "hidden"
    : "";
  [...$("#sizes").children].forEach((b, i) => {
    const on = SIZES[key][i] === toolPrefs[key];
    b.classList.toggle("active", on);
    b.setAttribute("aria-pressed", String(on));
  });
  $("#width").value = toolPrefs.pen;
}
function contextUI() {
  const many = pickedStrokes().length;
  $("#context").hidden = pupil || !["erase", "lasso"].includes(tool);
  $("#eraseOptions").hidden = tool !== "erase";
  $("#lassoOptions").hidden = tool !== "lasso";
  $("#lassoHint").hidden = many > 0;
  for (const n of document.querySelectorAll("#lassoOptions .needsPick"))
    n.hidden = !many;
  $("#pasteInk").hidden = !clipboard.length;
  $("#erasePart").classList.toggle("active", !toolPrefs.whole);
  $("#eraseWhole").classList.toggle("active", toolPrefs.whole);
}
function toolChanged() {
  commitText();
  unpick();
  sizeUI();
  contextUI();
}
function setupInk() {
  if (pupil) return;
  try {
    const saved = JSON.parse(localStorage.getItem("smartboard.tools")) || {};
    for (const k of ["pen", "marker", "erase", "text"])
      if (saved[k] > 0 && saved[k] <= 80) toolPrefs[k] = saved[k];
    for (const k of ["steady", "whole"])
      if (typeof saved[k] === "boolean") toolPrefs[k] = saved[k];
  } catch {}
  ["Ingichka", "O‘rtacha", "Yo‘g‘on"].forEach((label, i) => {
    const b = toolButton("#sizes", label, () => {
      toolPrefs[sizeKey()] = SIZES[sizeKey()][i];
      savePrefs();
      sizeUI();
    });
    const dot = el("em");
    dot.style.width = dot.style.height = 5 + i * 5 + "px";
    b.append(dot);
  });
  $("#width").oninput = (e) => {
    toolPrefs.pen = Number(e.target.value);
    savePrefs();
    sizeUI();
  };
  $("#steady").checked = toolPrefs.steady;
  $("#steady").onchange = (e) => {
    toolPrefs.steady = e.target.checked;
    savePrefs();
  };
  for (const [id, whole] of [
    ["#erasePart", false],
    ["#eraseWhole", true],
  ])
    $(id).onclick = () => {
      toolPrefs.whole = whole;
      savePrefs();
      contextUI();
    };
  $("#deleteInk").onclick = () => changePicked(() => null);
  $("#copyInk").onclick = copyPicked;
  $("#pasteInk").onclick = pastePicked;
  $("#twinInk").onclick = () => {
    if (!picked) return;
    const [dx, dy] = stayInside(picked.box, px(30), px(30));
    addStrokes(pickedStrokes().map((s) => mapped(s, 1, dx, dy)));
  };
  setupSelection();
  window.addEventListener("keydown", (e) => {
    if (
      teacherPreview ||
      document.querySelector("dialog[open]") ||
      e.target.matches("input,select,textarea")
    )
      return;
    const key = e.key.toLowerCase(),
      act =
        e.ctrlKey || e.metaKey
          ? {
              z: () => $(e.shiftKey ? "#redo" : "#undo").click(),
              y: () => $("#redo").click(),
              c: () => picked && copyPicked(),
              d: () => picked && $("#twinInk").click(),
            }[key]
          : {
              delete: () => changePicked(() => null),
              backspace: () => changePicked(() => null),
              escape: unpick,
            }[key];
    if (!act) return;
    if (key !== "escape") e.preventDefault();
    act();
  });
  toolChanged();
}

// Undo survives moving to another page and back.
const histories = new Map();
let historyPage = null;
function openHistory() {
  namePages();
  const pid = page().pid;
  if (pid === historyPage) return;
  if (historyPage) {
    histories.delete(historyPage);
    histories.set(historyPage, [undo, redo]);
    if (histories.size > 12) histories.delete(histories.keys().next().value);
  }
  if (historyPage || histories.has(pid))
    [undo, redo] = histories.get(pid) || [[], []];
  historyPage = pid;
}
function forgetHistory() {
  histories.clear();
  historyPage = null;
  undo = [];
  redo = [];
}
