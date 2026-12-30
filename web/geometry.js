"use strict";
// Solids are editable page objects. Only their parameters cross the wire.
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
solidGroups["Tekislik va chiziq"] = ["perp", "three", "pierce", "dihedral", "cross", "parallel", "skew", "axes"].map((n) => "space-" + n);
let solidSelected = -1,
  solidMode = "turn",
  solidDrag = null,
  spinFrame = 0,
  lastPoseTime = 0,
  cubeTimer,
  wheelTimer;
function solidDefault(kind, color = 0) {
  const s = { kind, color, rx: 0.39, ry: -0.56, hidden: true };
  // A figure of space is read by its letters.
  return kind.startsWith("space-") ? { ...s, show: { names: 1 } } : s;
}
function paintSolid(i) {
  const s = page().solids?.[i],
    g = $("#solidLayer").children[i];
  if (!s || !g || !solidNames.has(s.kind)) return;
  placeSolid(s, g);
  if (solidMode === "shape" && i === solidSelected) drawStretch(s, g);
  if (pointMode && i === solidSelected && !s.open) drawHandles(s, g);
}
function drawStretch(s, g) {
  for (const h of SpaceMath.stretch(s)) {
    const n = svgNode("g", {});
    n.dataset.stretch = h.axes.join("");
    n.append(
      svgNode("circle", { cx: h.x, cy: h.y, r: 16, fill: "#ffffff01" }),
      svgNode("circle", { cx: h.x, cy: h.y, r: 8, fill: "#f59e0b", stroke: "white", "stroke-width": 2.5 }),
    );
    g.append(n);
  }
}
// Properties of the selected solid: views, unfolding, drawings inside, own segments.
let propsOpen = false,
  pointMode = null, // "seg" or "cut" while points are being chosen
  chosen = [],
  poseFrame = 0;
const solidViews = [
  ["Burchakdan", 0.39, -0.56],
  ["Old", 0, 0],
  ["Yon", 0, -Math.PI / 2],
  ["Tepa", Math.PI / 2, 0],
];
function drawHandles(s, g) {
  for (const p of SpaceMath.points(s).sort((a, b) => a.z - b.z)) {
    const n = svgNode("g", {}),
      on = chosen.includes(p.id);
    n.dataset.point = p.id;
    n.append(
      svgNode("circle", { cx: p.x, cy: p.y, r: 10, fill: "#ffffff01" }),
      svgNode("circle", {
        cx: p.x,
        cy: p.y,
        r: on ? 5.5 : 4,
        fill: on ? "#d62839" : "white",
        stroke: on ? "white" : "#3159e9",
        "stroke-width": 1.8,
      }),
    );
    g.append(n);
  }
}
function setPointMode(mode) {
  pointMode = pointMode === mode ? null : mode;
  chosen = [];
  if (pointMode) {
    stopSpin();
    if (selectedObject()?.open) movePose({ open: 0 });
  }
  if (selectedObject()) paintSolid(solidSelected);
  propsUI();
}
function choosePoint(id) {
  chosen = chosen.includes(id)
    ? chosen.filter((k) => k !== id)
    : [...chosen, id];
  const need = pointMode === "seg" ? 2 : 3;
  if (chosen.length < need) {
    paintSolid(solidSelected);
    return propsUI();
  }
  const pick = chosen;
  chosen = [];
  if (pointMode === "seg")
    modifySolid((s) => {
      const key = pick.slice().sort().join(),
        rest = (s.seg || []).filter((p) => p.slice().sort().join() !== key);
      // Joining the same two points again removes the segment.
      s.seg =
        rest.length < (s.seg || []).length ? rest : [...rest, pick].slice(-60);
    });
  else {
    const fits = SpaceMath.section(selectedObject().kind, pick, selectedObject().dim);
    pointMode = null;
    if (fits) modifySolid((s) => (s.cut = pick));
    else {
      paintSolid(solidSelected);
      toast("Bu uch nuqta kesim hosil qilmaydi. Boshqasini tanlang.");
    }
  }
  propsUI();
}
// Moves the solid smoothly to another view or stage of unfolding.
function stopPose() {
  if (!poseFrame) return;
  cancelAnimationFrame(poseFrame);
  poseFrame = 0;
  sendSolid(true);
}
function movePose(to, ms = 700) {
  stopSpin();
  stopPose();
  const s = selectedObject();
  if (!s) return;
  remember();
  const from = { rx: s.rx, ry: s.ry, open: s.open || 0 },
    goal = { ...from, ...to },
    full = Math.PI * 2;
  // The short way round.
  goal.ry = from.ry + ((((goal.ry - from.ry + Math.PI) % full) + full) % full) - Math.PI;
  const start = performance.now();
  const step = (now) => {
    if (s !== selectedObject()) return;
    const t = limit((now - start) / ms, 0, 1),
      k = t * t * (3 - 2 * t);
    for (const name of ["rx", "ry", "open"])
      s[name] = from[name] + (goal[name] - from[name]) * k;
    paintSolid(solidSelected);
    if (t < 1) {
      sendSolid();
      poseFrame = requestAnimationFrame(step);
    } else {
      poseFrame = 0;
      sendSolid(true);
    }
    // The slider follows the movement.
    propsUI();
  };
  poseFrame = requestAnimationFrame(step);
}
// What the interface shows about the selected solid.
function propsUI() {
  const s = selectedObject();
  ui.set({
    propsOpen,
    solid: s
      ? {
          kind: s.kind,
          title: solidNames.get(s.kind),
          color: s.color,
          hidden: s.hidden,
          open: s.open || 0,
          show: s.show || {},
          own: !!(s.seg?.length || s.cut),
          mode: solidMode,
          stretchable: SpaceMath.stretch({ ...s, open: 0 }).length > 0,
          spinning: !!spinFrame,
          points: pointMode,
          chosen: chosen.length,
        }
      : null,
  });
}
function toggleProps() {
  propsOpen = !propsOpen;
  pointMode = null;
  chosen = [];
  paintSolid(solidSelected);
  propsUI();
}
function toggleFeature(f) {
  modifySolid((s) => {
    const next = { ...s.show },
      now = next[f.id] || 0;
    // Off, one, all, off.
    if (now < (f.double ? 2 : 1)) next[f.id] = now + 1;
    else delete next[f.id];
    s.show = next;
  });
}
function unfold() {
  const s = selectedObject();
  if (!s) return;
  pointMode = null;
  chosen = [];
  if (s.open > 0.5) movePose({ open: 0, rx: 0.39, ry: -0.56 }, 1600);
  else movePose({ open: 1, ...SpaceMath.openPose(s.kind) }, 2200);
}
let unfolding = false;
function unfoldTo(open, final) {
  const s = selectedObject();
  if (!s) return;
  if (!unfolding) {
    stopSpin();
    stopPose();
    remember();
    unfolding = true;
    pointMode = null;
    chosen = [];
  }
  s.open = open;
  paintSolid(solidSelected);
  sendSolid(final);
  if (final) unfolding = false;
  propsUI();
}
function clearPoints() {
  modifySolid((s) => {
    delete s.seg;
    delete s.cut;
  });
}
function selectedObject() {
  return page().solids?.[solidSelected];
}
function solidBar() {
  const s = selectedObject();
  propsUI();
  for (const g of $("#solidLayer").children)
    g.classList.toggle("editing", +g.dataset.solid === solidSelected);
  $("#solidLayer")
    .querySelectorAll("[data-stretch]")
    .forEach((n) => n.remove());
  if (solidMode === "shape" && s && !spinFrame) drawStretch(s, $("#solidLayer").children[solidSelected]);
  board.classList.toggle("solidMove", solidMode === "move");
}
function resetGeometryUI() {
  clearTimeout(cubeTimer);
  clearTimeout(wheelTimer);
  wheelTimer = null;
  cancelAnimationFrame(spinFrame);
  spinFrame = 0;
  solidDrag = null;
  pointMode = null;
  chosen = [];
  cancelAnimationFrame(poseFrame);
  poseFrame = 0;
  solidSelected = -1;
  solidMode = "turn";
  solidBar();
}
function finishSolid() {
  const last = solidSelected,
    handles = pointMode;
  if (selectedObject()) sendSolid(true);
  resetGeometryUI();
  if (handles) paintSolid(last);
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
  } else send({ t: "solids", n: surfaceName(), solids: a.solids });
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
    if (final) send({ t: "solid", i: solidSelected, n: surfaceName(), s });
    else
      send({
        t: "motion",
        i: solidSelected,
        n: surfaceName(),
        p: [s.x, s.y, s.size, s.rx, s.ry, s.open || 0].map((v) => +v.toFixed(4)),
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
  if (!solidDrag && (e.shiftKey || (["erase", "lasso", "laser", "note", "text"].includes(tool) && solidSelected < 0)))
    return false;
  e.preventDefault();
  e.stopPropagation();
  const spot = pointMode && e.target.closest("[data-point]");
  if (spot && !solidDrag) {
    choosePoint(spot.dataset.point);
    return true;
  }
  if (!solidDrag) {
    stopSpin();
    stopPose();
    // Read before the drawing is made again.
    const grip = e.target.closest("[data-stretch]");
    selectSolid(+hit.dataset.solid);
    solidDrag = { points: new Map(), edited: false };
    const s = selectedObject(),
      axes = grip && [...grip.dataset.stretch].map(Number),
      h = axes && SpaceMath.stretch(s).find((x) => x.axes.join("") === grip.dataset.stretch);
    if (h) solidDrag.stretch = { axes, h, dim: [...(s.dim || [1, 1, 1])], from: localPoint(e.clientX, e.clientY) };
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
      clearTimeout(d.trail);
      if (s.measure) {
        delete s.measure;
        paintSolid(solidSelected);
      }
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
  if (d.stretch) {
    const { axes, h, dim, from } = d.stretch,
      at = localPoint(e.clientX, e.clientY),
      scale = 200 / s.size,
      // How far along the face's own direction, as a share of its distance from the centre.
      share = 1 + (((at.x - from.x) * h.x + (at.y - from.y) * h.y) * scale) / (h.x * h.x + h.y * h.y);
    s.dim = dim.map((v, i) => (axes.includes(i) ? Math.round(limit(v * share, 0.3, 3) * 50) / 50 : v));
    s.measure = true;
    paintSolid(solidSelected);
    // The students must also see where a hand comes to rest.
    const tell = () => {
      lastPoseTime = performance.now();
      send({ t: "solid", i: solidSelected, n: surfaceName(), s });
    };
    clearTimeout(d.trail);
    if (performance.now() - lastPoseTime > 90) tell();
    else d.trail = setTimeout(tell, 90);
    d.points.set(e.pointerId, [e.clientX, e.clientY]);
    return;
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
function openSolids() {
  clearTimeout(cubeTimer);
  stopSpin();
  ui.open("solids");
}
// Whether a drawn cube becomes a solid.
function setCube(cube) {
  ui.set({ cube });
  try {
    localStorage.setItem("smartboard.cube", String(cube));
  } catch {}
}
function setSolidMode(mode) {
  if (mode !== "turn") stopSpin();
  solidMode = mode;
  solidBar();
}
function tintSolid(color) {
  modifySolid((s) => (s.color = color));
}
function resetSolid() {
  stopSpin();
  modifySolid((s) => {
    s.rx = 0.39;
    s.ry = -0.56;
  });
}
function trashSolid() {
  const i = solidSelected;
  if (i < 0) return;
  finishSolid();
  remember();
  page().solids.splice(i, 1);
  drawSolids(page(), $("#solidLayer"));
  send({ t: "solids", n: surfaceName(), solids: page().solids });
  scheduleSave();
  refreshButtons();
}
function setupSolids() {
  if (pupil) return;
  try {
    ui.set({ cube: localStorage.getItem("smartboard.cube") !== "false" });
  } catch {}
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
    if (e.key === "Escape" && !ui.busy() && solidSelected >= 0)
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
  if (!ui.state.cube) return;
  const a = page(),
    last = a.ink.at(-1);
  cubeTimer = setTimeout(() => {
    if (
      a !== page() ||
      a.ink.at(-1) !== last ||
      pointer !== null ||
      watching() ||
      solidDrag ||
      !ui.state.cube ||
      ui.busy()
    )
      return;
    const match = detectCube(a.ink);
    if (match) insertSolid("cube", 0, match);
  }, 620);
}
// Reuse the projected paths so PDF pages retain vector faces and outlines.
function exportSolids(a, sheet, scale, h) {
  const { rgb, LineCapStyle } = window.PDFLib;
  const chalk = darkTone(a.tone) && !a.aid,
    lighter = new Map(chalk ? SpaceMath.chalked() : []),
    readColor = (value, figure) => {
      const shown = chalk && value === "rgb(24,44,80)" ? "rgb(244,246,251)" : (figure && lighter.get(value)) || value;
      return rgb(...shown.match(/\d+/g).map((n) => Number(n) / 255));
    };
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
        opacity: Number(path.getAttribute("fill-opacity") || 1),
        borderOpacity: Number(path.getAttribute("opacity") || 1),
        borderLineCap: LineCapStyle.Round,
      };
      if (stroke)
        Object.assign(opts, {
          borderWidth: Number(path.getAttribute("stroke-width")),
          borderColor: readColor(stroke, s.kind.startsWith("space-")),
        });
      if (path.hasAttribute("stroke-dasharray")) opts.borderDashArray = [3, 3];
      if (fill) opts.color = readColor(fill);
      sheet.drawSvgPath(d, opts);
    }
    for (const t of g.querySelectorAll("text")) {
      const size = (Number(t.getAttribute("font-size")) * s.size * scale) / 200,
        greek = /[α-ω]/.test(t.textContent),
        face = greek ? "Symbol" : "TimesRomanBold",
        font = (sheet[face] ||= sheet.doc.embedStandardFont(window.PDFLib.StandardFonts[face])),
        text = t.textContent.replace("₁", "1");
      sheet.drawText(text, {
        x:
          (s.x + (t.getAttribute("x") * s.size) / 200) * scale -
          font.widthOfTextAtSize(text, size) / 2,
        y: (h - s.y - (t.getAttribute("y") * s.size) / 200) * scale,
        size,
        font,
        color: readColor(t.getAttribute("fill"), s.kind.startsWith("space-")),
      });
    }
  }
}
