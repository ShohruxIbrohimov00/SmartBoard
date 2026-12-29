"use strict";
// Solids are editable page objects. Only their parameters cross the wire.
const solidNames = new Map([
  ["cube", "Kub"],
  ["box", "To‘g‘ri burchakli parallelepiped"],
  ["skew", "Qiya parallelepiped"],
  ["prism-3", "Uchburchakli prizma"],
  ["pyramid-4", "To‘rtburchakli piramida"],
  ["frustum-4", "Kesik piramida (4)"],
  ["cylinder", "Silindr"],
  ["cone", "Konus"],
  ["cutcone", "Kesik konus"],
  ["sphere", "Shar"],
  ["hemisphere", "Yarim shar"],
  ["ellipsoid", "Ellipsoid"],
  ["tetra", "Tetraedr"],
  ["octa", "Oktaedr"],
  ["dodeca", "Dodekaedr"],
  ["icosa", "Ikosaedr"],
]);
const solidGroups = {
  Asosiy: [
    "cube",
    "box",
    "skew",
    "prism-3",
    "pyramid-4",
    "frustum-4",
    "cylinder",
    "cone",
    "cutcone",
    "sphere",
  ],
};
for (const [kind, title, name] of [
  ["prism", "Prizmalar", "prizma"],
  ["pyramid", "Piramidalar", "piramida"],
  ["frustum", "Kesik piramidalar", "kesik piramida"],
]) {
  solidGroups[title] = [3, 4, 5, 6, 8, 10, 12].map((n) => {
    const key = kind + "-" + n;
    solidNames.set(key, n + " burchakli " + name);
    return key;
  });
}
solidGroups["Aylanish jismlari"] = [
  "cylinder",
  "cone",
  "cutcone",
  "sphere",
  "hemisphere",
  "ellipsoid",
];
solidGroups["Muntazam"] = ["tetra", "cube", "octa", "dodeca", "icosa"];
let solidSelected = -1,
  solidMode = "turn",
  solidDrag = null,
  spinFrame = 0,
  lastPoseTime = 0,
  cubeTimer,
  wheelTimer;
const solidSwatches = ["#5499fc", "#2bbd9e", "#9f7bf5", "#fca443", "#f67a80"];
function solidDefault(kind, color = 0) {
  return { kind, color, rx: 0.39, ry: -0.56, hidden: true };
}
function openGallery(group = "Asosiy") {
  const gallery = $("#gallery");
  gallery.replaceChildren();
  for (const b of $("#shapeFilter").children)
    b.setAttribute("aria-pressed", b.textContent === group);
  solidGroups[group].forEach((kind, i) => {
    const b = el("button"),
      s = solidDefault(kind, [0, 1, 2, 3, 0, 2, 1, 4, 3, 0][i]);
    s.hidden = false;
    b.dataset.kind = kind;
    b.innerHTML =
      '<svg viewBox="-104 -104 208 208" aria-hidden="true">' +
      SpaceMath.graphic(s) +
      "</svg><span></span>";
    b.lastChild.textContent = solidNames.get(kind);
    b.onclick = () => {
      $("#solidsDialog").close();
      insertSolid(kind, s.color);
    };
    gallery.append(b);
  });
  gallery.scrollTop = 0;
}
function placeSolid(s, g) {
  g.setAttribute(
    "transform",
    "translate(" + s.x + " " + s.y + ") scale(" + s.size / 200 + ")",
  );
  g.innerHTML = SpaceMath.graphic(s);
}
function drawSolids(a, target) {
  if (target.id === "solidLayer") target.replaceChildren();
  (a.solids || []).forEach((s, i) => {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    g.dataset.solid = i;
    if (solidNames.has(s.kind)) placeSolid(s, g);
    target.append(g);
  });
}
function paintSolid(i) {
  const s = page().solids?.[i],
    g = $("#solidLayer").children[i];
  if (s && g && solidNames.has(s.kind)) placeSolid(s, g);
}
function selectedObject() {
  return page().solids?.[solidSelected];
}
function solidBar() {
  const s = selectedObject();
  $("#solidTools").hidden = !s;
  $("#geometry").classList.toggle("active", !!s);
  for (const g of $("#solidLayer").children)
    g.classList.toggle("editing", +g.dataset.solid === solidSelected);
  if (!s) return;
  $("#solidTitle").textContent = solidNames.get(s.kind);
  $("#tintSolid em").style.background = solidSwatches[s.color];
  for (const [id, value] of [
    ["hiddenSolid", s.hidden],
    ["rotateSolid", solidMode === "turn"],
    ["moveSolid", solidMode === "move"],
    ["spinSolid", !!spinFrame],
  ]) {
    const b = $("#" + id);
    b.classList.toggle("active", value);
    b.setAttribute("aria-pressed", value);
  }
  icon($("#spinSolid"), spinFrame ? "pause" : "play");
  $("#spinSolid").title = spinFrame
    ? "Aylanishni to‘xtatish"
    : "Avtomatik aylanish";
  board.classList.toggle("solidMove", solidMode === "move");
}
function resetGeometryUI() {
  clearTimeout(cubeTimer);
  clearTimeout(wheelTimer);
  wheelTimer = null;
  cancelAnimationFrame(spinFrame);
  spinFrame = 0;
  solidDrag = null;
  solidSelected = -1;
  solidMode = "turn";
  solidBar();
}
function finishSolid() {
  if (selectedObject()) sendSolid(true);
  resetGeometryUI();
}
function selectSolid(i) {
  if (solidSelected !== i) {
    finishSolid();
    solidSelected = i;
    moving = false;
    turning = false;
    modeUI();
  }
  solidBar();
}
function solidBounds(s) {
  const h = page().h || 900;
  s.size = limit(s.size, Math.min(65, h), Math.min(1600, h));
  const r = s.size / 2;
  s.x = limit(s.x, r, 1600 - r);
  s.y = limit(s.y, r, h - r);
}
function localPoint(x, y) {
  return new DOMPoint(x, y).matrixTransform(board.getScreenCTM().inverse());
}
function insertSolid(kind, color, sketch = null) {
  const a = page();
  if (a.solids?.length >= 100) {
    toast("Bu varaq to‘ldi. Yangi varaq qo‘shing.");
    return;
  }
  finishSolid();
  const before = snapshot();
  remember();
  const box = board.getBoundingClientRect(),
    frame = stage.getBoundingClientRect();
  const tl = localPoint(box.left, Math.max(box.top, frame.top)),
    br = localPoint(box.right, Math.min(box.bottom, frame.bottom));
  const s = solidDefault(kind, color);
  s.size = 0.69 * Math.min(br.x - tl.x, br.y - tl.y);
  s.x = (tl.x + br.x) / 2;
  s.y = (tl.y + br.y) / 2;
  a.solids ??= [];
  if (sketch) {
    s.x = sketch.x;
    s.y = sketch.y;
    s.size = sketch.size;
    a.ink.splice(-sketch.count);
    $("#strokes").replaceChildren();
    for (const stroke of a.ink) shape(stroke, $("#strokes"));
  } else if (a.solids.length) {
    s.size *= 0.78;
    // Choose the most open visible position, without rearranging earlier objects.
    let best = -Infinity;
    for (const x of [br.x - s.size * 0.53, tl.x + s.size * 0.53, s.x])
      for (const y of [s.y, tl.y + s.size * 0.53, br.y - s.size * 0.53]) {
        const gap =
          Math.min(
            ...a.solids.map(
              (v) => Math.hypot(v.x - x, v.y - y) - v.size * 0.48,
            ),
          ) -
          0.32 * Math.abs(y - (tl.y + br.y) / 2);
        if (gap > best) {
          best = gap;
          s.x = x;
          s.y = y;
        }
      }
  }
  solidBounds(s);
  a.solids.push(s);
  drawSolids(a, $("#solidLayer"));
  selectSolid(a.solids.length - 1);
  if (sketch) {
    sendChanges(before);
    toast("Kub tanildi. Eskizga qaytish uchun ↶ ni bosing.");
  } else send({ t: "solids", n: pageNo, solids: a.solids });
  refreshButtons();
  scheduleSave();
}
function sendSolid(final = false) {
  const s = selectedObject();
  if (!s) return;
  const now = performance.now();
  if (
    final ||
    (now - lastPoseTime > 62 && (!online || ws?.bufferedAmount < 24000))
  ) {
    lastPoseTime = now;
    // Drop intermediate frames on congested connections. Always finish at full precision.
    if (final) send({ t: "solid", i: solidSelected, n: pageNo, s });
    else
      send({
        t: "motion",
        i: solidSelected,
        n: pageNo,
        p: [s.x, s.y, s.size, s.rx, s.ry].map((v) => +v.toFixed(4)),
      });
  }
  if (final) {
    refreshButtons();
    scheduleSave();
  }
}
function modifySolid(fn) {
  const s = selectedObject();
  if (!s) return;
  remember();
  fn(s);
  solidBounds(s);
  paintSolid(solidSelected);
  solidBar();
  sendSolid(true);
}
function stopSpin() {
  if (!spinFrame) return;
  cancelAnimationFrame(spinFrame);
  spinFrame = 0;
  sendSolid(true);
  solidBar();
}
function toggleSpin() {
  if (spinFrame) return stopSpin();
  const s = selectedObject();
  if (!s) return;
  remember();
  refreshButtons();
  let last = performance.now();
  function spin(now) {
    if (s !== selectedObject()) return;
    if (now - last >= 32) {
      s.ry = (s.ry + Math.min(now - last, 90) * 0.00094) % (Math.PI * 2);
      last = now;
      paintSolid(solidSelected);
      sendSolid();
    }
    spinFrame = requestAnimationFrame(spin);
  }
  spinFrame = requestAnimationFrame(spin);
  solidBar();
}
function solidContact(e) {
  if (pointer !== null || swipe || moving || turning || e.button !== 0)
    return false;
  const hit = e.target.closest("[data-solid]");
  if (!solidDrag && !hit) {
    if (solidSelected >= 0) {
      finishSolid();
      if (e.pointerType !== "touch") {
        e.stopPropagation();
        e.preventDefault();
        return true;
      }
    }
    return false;
  }
  if (!solidDrag && (e.shiftKey || (["erase", "lasso", "laser"].includes(tool) && solidSelected < 0)))
    return false;
  e.preventDefault();
  e.stopPropagation();
  if (!solidDrag) {
    stopSpin();
    selectSolid(+hit.dataset.solid);
    solidDrag = { points: new Map(), edited: false };
  }
  if (solidDrag.points.size >= 2) return true;
  board.setPointerCapture(e.pointerId);
  solidDrag.points.set(e.pointerId, [e.clientX, e.clientY]);
  return true;
}
function solidMotion(e) {
  const d = solidDrag,
    s = selectedObject();
  if (!d || !s || !d.points.has(e.pointerId)) return;
  e.stopImmediatePropagation();
  if (e.type !== "pointermove") {
    d.points.delete(e.pointerId);
    if (!d.points.size) {
      solidDrag = null;
      sendSolid(true);
    }
    return;
  }
  const [x, y] = d.points.get(e.pointerId),
    dx = e.clientX - x,
    dy = e.clientY - y;
  if (!dx && !dy) return;
  if (!d.edited) {
    remember();
    d.edited = true;
    refreshButtons();
  }
  if (d.points.size === 2) {
    const [a, b] = [...d.points].find(([id]) => id !== e.pointerId)[1];
    s.size *=
      Math.max(5, Math.hypot(a - e.clientX, b - e.clientY)) /
      Math.max(5, Math.hypot(a - x, b - y));
  } else if (solidMode === "move") {
    const p = localPoint(x, y),
      q = localPoint(e.clientX, e.clientY);
    s.x += q.x - p.x;
    s.y += q.y - p.y;
  } else {
    const k = 3.5 / Math.max(125, s.size * board.getScreenCTM().a);
    s.ry += dx * k;
    s.rx += dy * k;
  }
  d.points.set(e.pointerId, [e.clientX, e.clientY]);
  solidBounds(s);
  paintSolid(solidSelected);
  sendSolid();
}
function setupSolids() {
  if (pupil) return;
  for (const group of Object.keys(solidGroups)) {
    const b = el("button");
    b.textContent = group;
    b.onclick = () => openGallery(group);
    $("#shapeFilter").append(b);
  }
  $("#geometry").onclick = () => {
    clearTimeout(cubeTimer);
    stopSpin();
    openGallery();
    $("#solidsDialog").showModal();
  };
  $("#exitShapes").onclick = () => $("#solidsDialog").close();
  $("#trySketch").onclick = () => {
    $("#example").hidden = !$("#example").hidden;
    if (!$("#example").hidden)
      $("#example").scrollIntoView({ block: "nearest" });
  };
  $("#recognize").onchange = () => {
    try {
      localStorage.setItem("smartboard.cube", String($("#recognize").checked));
    } catch {}
  };
  try {
    $("#recognize").checked =
      localStorage.getItem("smartboard.cube") !== "false";
  } catch {}
  $("#rotateSolid").onclick = () => {
    solidMode = "turn";
    solidBar();
  };
  $("#moveSolid").onclick = () => {
    stopSpin();
    solidMode = "move";
    solidBar();
  };
  $("#growSolid").onclick = () => modifySolid((s) => (s.size *= 1.15));
  $("#shrinkSolid").onclick = () => modifySolid((s) => (s.size /= 1.15));
  $("#hiddenSolid").onclick = () => modifySolid((s) => (s.hidden = !s.hidden));
  $("#tintSolid").onclick = () =>
    modifySolid((s) => (s.color = (s.color + 1) % solidSwatches.length));
  $("#resetSolid").onclick = () => {
    stopSpin();
    modifySolid((s) => {
      s.rx = 0.39;
      s.ry = -0.56;
    });
  };
  $("#spinSolid").onclick = toggleSpin;
  $("#finishSolid").onclick = finishSolid;
  $("#trashSolid").onclick = () => {
    const i = solidSelected;
    if (i < 0) return;
    finishSolid();
    remember();
    page().solids.splice(i, 1);
    drawSolids(page(), $("#solidLayer"));
    send({ t: "solids", n: pageNo, solids: page().solids });
    scheduleSave();
    refreshButtons();
  };
  for (const selector of [
    "#pens",
    "#colors",
    "#pan",
    "#orbit",
    "#finger",
    "#more",
    "#book",
  ]) {
    $(selector)?.addEventListener("click", () => {
      if (solidSelected >= 0) finishSolid();
    });
  }
  for (const event of [
    "pointermove",
    "pointerup",
    "pointercancel",
    "lostpointercapture",
  ])
    board.addEventListener(event, solidMotion, true);
  board.addEventListener(
    "wheel",
    (e) => {
      const hit = e.target.closest("[data-solid]");
      if (!hit || +hit.dataset.solid !== solidSelected || watching()) return;
      e.preventDefault();
      if (!wheelTimer) remember();
      clearTimeout(wheelTimer);
      const s = selectedObject();
      s.size *= Math.exp(
        limit(-e.deltaY * (e.deltaMode ? 0.04 : 0.0016), -0.3, 0.3),
      );
      solidBounds(s);
      paintSolid(solidSelected);
      sendSolid();
      wheelTimer = setTimeout(() => {
        wheelTimer = null;
        sendSolid(true);
      }, 140);
    },
    { passive: false },
  );
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("dialog[open]") && solidSelected >= 0)
      finishSolid();
  });
}
// Match a cube's edge graph, including the usual nine-edge visible projection.
// A pair of rectangles alone must never trigger a conversion.
function sketchSegments({ k, p }) {
  if (!["line", "rect", "pen"].includes(k) || p.length < 4 || p.length > 6000)
    return null;
  const [x, y] = p,
    X = p.at(-2),
    Y = p.at(-1);
  let points = [];
  if (k === "rect")
    points = [
      [x, y],
      [X, y],
      [X, Y],
      [x, Y],
      [x, y],
    ];
  else {
    for (let i = 0; i < p.length; i += 2) points.push([p[i], p[i + 1]]);
    const span = Math.max(...points.map((q) => inkDistance(points[0], q)));
    points = simplifyInk(points, span * 0.049);
    if (points.length > 16) return null;
  }
  return points.slice(1).map((b, i) => [points[i], b]);
}
function matchCube(edges, count) {
  const all = edges.flat(),
    xs = all.map((p) => p[0]),
    ys = all.map((p) => p[1]);
  const l = Math.min(...xs),
    r = Math.max(...xs),
    t = Math.min(...ys),
    b = Math.max(...ys);
  const span = Math.max(r - l, b - t);
  if (span < 90 || Math.min(r - l, b - t) < 0.58 * span) return;
  const verts = [],
    pairs = new Set(),
    directions = [];
  function vertex(p) {
    let v = verts.find((v) => inkDistance(p, v.p) < 0.085 * span);
    if (!v) {
      v = { p, id: verts.length, dirs: new Set() };
      verts.push(v);
    }
    return v;
  }
  for (const [u, v] of edges) {
    const a = vertex(u),
      z = vertex(v);
    if (verts.length > 8) return;
    const key = Math.min(a.id, z.id) + ":" + Math.max(a.id, z.id);
    if (pairs.has(key) || a === z) continue;
    pairs.add(key);
    const len = inkDistance(a.p, z.p),
      dx = (a.p[0] - z.p[0]) / len,
      dy = (a.p[1] - z.p[1]) / len;
    if (len < span * 0.15) return;
    let d = directions.find((o) => Math.abs(o.x * dy - o.y * dx) < 0.29);
    if (!d) {
      d = { x: dx, y: dy, len, n: 0 };
      directions.push(d);
    }
    if (
      directions.length > 3 ||
      len < 0.63 * d.len ||
      len > 1.55 * d.len ||
      a.dirs.has(d) ||
      z.dirs.has(d)
    )
      return;
    d.n++;
    a.dirs.add(d);
    z.dirs.add(d);
  }
  if (directions.length !== 3) return;
  const full =
    verts.length === 8 &&
    pairs.size === 12 &&
    directions.every((d) => d.n === 4);
  const visible =
    verts.length === 7 &&
    pairs.size === 9 &&
    directions.every((d) => d.n === 3) &&
    verts.every((v) => v.dirs.size >= 2);
  if (full || visible)
    return { count, x: (l + r) / 2, y: (t + b) / 2, size: span * 1.16 };
}
function detectCube(ink) {
  const edges = [];
  for (let count = 1; count <= Math.min(ink.length, 14); count++) {
    const seg = sketchSegments(ink.at(-count));
    if (!seg) return;
    edges.unshift(...seg);
    if (edges.length > 16) return;
    if (edges.length >= 9) {
      const result = matchCube(edges, count);
      if (result) return result;
    }
  }
}
function queueCube() {
  clearTimeout(cubeTimer);
  if (!$("#recognize").checked) return;
  const a = page(),
    last = a.ink.at(-1);
  cubeTimer = setTimeout(() => {
    if (
      a !== page() ||
      a.ink.at(-1) !== last ||
      pointer !== null ||
      watching() ||
      solidDrag ||
      !$("#recognize").checked ||
      $("dialog[open]")
    )
      return;
    const match = detectCube(a.ink);
    if (match) insertSolid("cube", 0, match);
  }, 620);
}
// Reuse the projected paths so PDF pages retain vector faces and outlines.
function exportSolids(a, sheet, scale, h) {
  const { rgb, LineCapStyle } = window.PDFLib;
  const readColor = (value) =>
    rgb(...value.match(/\d+/g).map((n) => Number(n) / 255));
  for (const s of a.solids) {
    const g = document.createElementNS("http://www.w3.org/2000/svg", "g");
    placeSolid(s, g);
    for (const path of g.querySelectorAll("path")) {
      const d = path.getAttribute("d");
      if (!d) continue;
      const fill = path.getAttribute("fill"),
        stroke =
          path.getAttribute("stroke") || path.parentNode.getAttribute("stroke");
      const opts = {
        x: s.x * scale,
        y: (h - s.y) * scale,
        scale: (s.size / 200) * scale,
        borderWidth: Number(path.getAttribute("stroke-width")),
        borderColor: readColor(stroke),
        borderOpacity: Number(path.getAttribute("opacity") || 1),
        borderLineCap: LineCapStyle.Round,
      };
      if (path.hasAttribute("stroke-dasharray")) opts.borderDashArray = [3, 3];
      if (fill) opts.color = readColor(fill);
      sheet.drawSvgPath(d, opts);
    }
  }
}
