"use strict";
// Tools that work on finished strokes: eraser, lasso, laser, and pen sizes.
// A committed stroke is never changed. Edits replace it by strokes with new ids.
const SIZES = { laser: [2, 4, 8], pen: [2.5, 5, 9], marker: [16, 26, 42], erase: [10, 24, 60], text: [26, 40, 68] };
const toolPrefs = {
  pen: 5,
  marker: 26,
  erase: 24,
  text: 40,
  steady: true,
  whole: false,
  laser: 4,
  laserColor: "#ff2d2d",
  dash: 0,
  ends: 0,
  degrees: true,
};
const zoomNow = () => page().view?.[0] || 1;
const round2 = (n) => Math.round(n * 100) / 100;
const sizeKey = () => (["marker", "erase", "text", "laser"].includes(tool) ? tool : "pen");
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
// ---- School geometry
// Lines, compass, points and angles hold on to what is already there, so that a figure
// closes exactly and an angle is measured from the true vertex.
function snapPoint(x, y) {
  return Planimetry.snap(page().ink, x, y, px(1));
}
// The circle round the first point that goes through the last one.
function compassCircle(s) {
  const [x, y] = s.p,
    r = Math.hypot(s.p.at(-2) - x, s.p.at(-1) - y);
  return { ...s, k: "circle", p: [x - r, y - r, x + r, y + r].map(round2) };
}
const FIGURES = ["rect", "iso", "eq", "right", "square", "pgram", "rhombus", "trap", "quad"];
// What a drag with a drawing tool will leave on the page.
function asDrawn(s) {
  if (s.k === "compass") return compassCircle(s);
  // A number line lies level; a unit circle is drawn from its centre out.
  if (s.k === "axis" && s.p.length >= 2) {
    const [x, y] = s.p,
      u = s.p.at(-2);
    return { ...s, p: [Math.min(x, u), y, Math.max(x, u), y].map(round2) };
  }
  if (["sector", "arc", "ngon"].includes(s.k) && s.p.length >= 2) {
    const [x, y] = s.p,
      far = Math.hypot(s.p.at(-2) - x, s.p.at(-1) - y),
      r = far < px(12) ? 140 : Math.max(60, far),
      p = [x - r, y - r, x + r, y + r].map(round2);
    if (s.k === "ngon") return { ...s, n: 6, p };
    // The drag points at the first radius; the sector opens a quarter turn from it.
    const from = far < px(12) ? 0 : angleAt({ k: "unit", p }, s.p.at(-2), s.p.at(-1));
    return { ...s, from, sweep: 90, p };
  }
  if (s.k === "chart" && s.p.length >= 2) {
    const [x, y] = s.p,
      u = s.p.at(-2),
      v = s.p.at(-1);
    return { ...s, p: [Math.min(x, u), Math.min(y, v), Math.max(x, u), Math.max(y, v)].map(round2) };
  }
  if (s.k === "unit" && s.p.length >= 2) {
    const [x, y] = s.p,
      far = Math.hypot(s.p.at(-2) - x, s.p.at(-1) - y),
      r = far < px(12) ? 160 : Math.max(70, far);
    return { ...s, deg: 30, p: [x - r, y - r, x + r, y + r].map(round2) };
  }
  if (!FIGURES.includes(s.k) || s.p.length < 2) return s;
  const corners = Planimetry.template(s.k, s.p[0], s.p[1], s.p.at(-2), s.p.at(-1));
  // A free quadrilateral has no nature to keep.
  return { ...s, k: "poly", p: corners.flat().map(round2), ...(s.k === "quad" ? {} : { t: s.k }) };
}
function pointName() {
  const used = new Set(page().ink.filter((s) => s.k === "point").map((s) => s.text));
  for (let n = 0; ; n++) {
    const name = String.fromCharCode(65 + (n % 26)) + (n < 26 ? "" : Math.floor(n / 26));
    if (!used.has(name)) return name;
  }
}
function turnName(x, y) {
  const i = page().ink.findLastIndex((s) => s.k === "point" && Math.hypot(s.p[0] - x, s.p[1] - y) < px(14));
  if (i < 0) return false;
  const before = snapshot(),
    old = page().ink[i];
  remember();
  replaceStroke(i, [{ ...old, id: strokeID(), side: ((old.side || 0) + 1) % 4 }]);
  sendChanges(before);
  scheduleSave();
  return true;
}
// A side of a figure under the finger.
function sideAt(x, y) {
  let best = null,
    gap = px(16);
  for (const s of page().ink) {
    if (!["line", "rect", "tri", "poly"].includes(s.k)) continue;
    const pts = outline(s);
    for (let i = 1; i < pts.length; i++) {
      const d = pointGap([x, y], pts[i - 1], pts[i]);
      if (d < gap) [best, gap] = [[...pts[i - 1], ...pts[i]], d];
    }
  }
  return best;
}
function project(x, y, [ax, ay, bx, by]) {
  const w = bx - ax,
    h = by - ay,
    t = ((x - ax) * w + (y - ay) * h) / (w * w + h * h || 1);
  return [round2(ax + t * w), round2(ay + t * h)];
}
function sendStroke(s) {
  send({ t: "stroke", n: surfaceName(), s });
  growSheet();
  scheduleSave();
}
function addMark(stroke) {
  remember();
  stroke.id = strokeID();
  page().ink.push(stroke);
  shape(stroke, $("#strokes"));
  sendStroke(stroke);
}
// Perpendicular and parallel: first the side they refer to, then where they start.
let sideRef = null;
function dropSide() {
  sideRef = null;
  board.querySelector("#sideRef")?.remove();
}
function chooseSide(x, y) {
  const side = sideAt(x, y);
  if (!side) return toast("Avval asos bo‘ladigan kesma yoki tomonga teging");
  dropSide();
  sideRef = side;
  const [ax, ay, bx, by] = side;
  board.append(svgNode("path", { id: "sideRef", d: `M${ax} ${ay}L${bx} ${by}`, stroke: "#f59e0b", "stroke-width": px(8), "stroke-opacity": 0.5, "stroke-linecap": "round", "pointer-events": "none" }));
}
function dropPerpendicular(x, y) {
  if (!sideRef) return chooseSide(x, y);
  const from = snapPoint(x, y),
    foot = project(...from, sideRef);
  if (Math.hypot(foot[0] - from[0], foot[1] - from[1]) < px(10)) return toast("Nuqta chiziqdan tashqarida bo‘lsin");
  const before = snapshot();
  remember();
  addBuilt({ r: "alt", p: [...from, ...foot], q: [...sideRef] });
  dropSide();
  commitEdit(before);
}
// ---- Constructions: each keeps its property (see Planimetry.solve)
function addBuilt(s) {
  const stroke = {
    k: "line",
    c: color,
    w: strokeWidth(),
    id: strokeID(),
    m: 1,
    ...(toolPrefs.dash ? { d: toolPrefs.dash } : {}),
    ...s,
    p: s.p.map(round2),
    q: s.q.map(round2),
  };
  page().ink.push(stroke);
  shape(stroke, $("#strokes"));
}
// One mark, two, three: the next of its kind on the page.
const nextCount = (r) => (page().ink.filter((s) => s.r === r).length % 3) + 1;
// The corner that was tapped: its vertex and the far ends of its two sides.
function cornerAt(x, y, bare) {
  const ink = page().ink,
    list = Planimetry.sides(ink),
    joints = Planimetry.joints(ink),
    far = (p) => Math.hypot(p[0] - x, p[1] - y);
  const v = joints.filter((p) => far(p) < px(70) && Planimetry.ways(list, p).length > 1).sort((a, b) => far(a) - far(b))[0];
  if (!v) return null;
  const way = (p) => Math.atan2(p[1] - v[1], p[0] - v[0]),
    turned = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)),
    rays = Planimetry.ways(list, v),
    // Every corner or crossing along a way from the vertex.
    along = (ray) => joints.filter((p) => !close(p, v) && Math.abs(turned(ray.t, way(p))) < 0.01),
    found = [];
  for (let i = 0; i < rays.length; i++)
    for (let j = i + 1; j < rays.length; j++) {
      const angle = turned(rays[i].t, rays[j].t);
      if (Math.abs(angle) > Math.PI - 0.02) continue;
      // The tap chooses the corner it is in.
      const tap = turned(rays[i].t, way([x, y]));
      if (far(v) > px(10) && !(tap * angle >= 0 && Math.abs(tap) <= Math.abs(angle))) continue;
      let base = null;
      for (const b of along(rays[i]))
        for (const c of along(rays[j]))
          if (list.some((s) => !Planimetry.lies(v, s) && Planimetry.lies(b, s) && Planimetry.lies(c, s)))
            if (!base || Planimetry.gap(v, b) + Planimetry.gap(v, c) > Planimetry.gap(v, base[0]) + Planimetry.gap(v, base[1])) base = [b, c];
      const third = !!base;
      if (!base && bare) base = [rays[i].end, rays[j].end];
      if (base) found.push({ v, b: base[0], c: base[1], angle: Math.abs(angle), third });
    }
  // Tapped on the vertex itself the widest corner is meant, else the narrowest round the tap.
  return found.sort((a, b) => (far(v) > px(10) ? a.angle - b.angle : b.angle - a.angle))[0] || null;
}
// Median, bisector or midline: one tap inside a corner, near its vertex.
function cevian(r, x, y) {
  const at = cornerAt(x, y, r === "bis");
  if (!at) return toast(r === "bis" ? "Burchakning ichiga, uchiga yaqin joyga teging" : "Uchburchak burchagining ichiga, uchiga yaqin teging");
  const { v, b, c } = at,
    half = (p) => [(v[0] + p[0]) / 2, (v[1] + p[1]) / 2],
    ends = r === "mid" ? [...half(b), ...half(c)] : [...v, ...Planimetry.solve({ r }, v, b, c)],
    q = r === "mid" ? [...v, ...b, ...v, ...c] : [...b, ...c],
    before = snapshot(),
    old = page().ink.findIndex((s) => s.r === r && Planimetry.gap(s.p, ends) < 2 && Planimetry.gap(s.p.slice(-2), ends.slice(2)) < 2);
  remember();
  // The same tap again takes it away.
  if (old >= 0) replaceStroke(old, []);
  else addBuilt({ r, p: ends, q, m: nextCount(r) });
  commitEdit(before);
}
// One tap inside a corner marks that angle; again takes the mark away.
function markAngle(x, y) {
  const at = cornerAt(x, y, true);
  if (!at) return toast("Burchakning ichiga, uchiga yaqin joyga teging");
  const { v, b, c } = at,
    mark = withValue({ k: "angle", p: [...v, ...b, ...c].map(round2), c: color, w: strokeWidth(), ...(toolPrefs.degrees ? { n: 1 } : {}) }),
    old = page().ink.findIndex((s) => s.k === "angle" && close(s.p, v) && valueOf(s) === valueOf(mark) &&
      Math.hypot(angleMarks(s).label[0] - angleMarks(mark).label[0], angleMarks(s).label[1] - angleMarks(mark).label[1]) < 4),
    before = snapshot();
  remember();
  if (old >= 0) replaceStroke(old, []);
  else {
    mark.id = strokeID();
    page().ink.push(mark);
    shape(mark, $("#strokes"));
  }
  commitEdit(before);
}
// A tap inside a triangle: the circle in it, or round it.
function roundTriangle(kind, x, y) {
  const list = Planimetry.sides(page().ink),
    joints = Planimetry.joints(page().ink),
    joined = (a, b) => list.some((s) => Planimetry.lies(a, s) && Planimetry.lies(b, s)),
    turn = (a, b, p) => (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
  let best = null,
    size = 0;
  for (let i = 0; i < joints.length; i++)
    for (let j = i + 1; j < joints.length; j++)
      for (let k = j + 1; k < joints.length; k++) {
        const [a, b, c] = [joints[i], joints[j], joints[k]],
          area = Math.abs(turn(a, b, c));
        if (area <= size || area < 400 || !joined(a, b) || !joined(b, c) || !joined(c, a)) continue;
        const sides = [turn(a, b, [x, y]), turn(b, c, [x, y]), turn(c, a, [x, y])];
        if (sides.every((v) => v >= 0) || sides.every((v) => v <= 0)) [best, size] = [[a, b, c], area];
      }
  if (!best) return toast("Uchburchakning ichiga teging");
  const { o, r } = Planimetry.circleOf(kind, ...best),
    before = snapshot(),
    old = page().ink.findIndex((s) => s.r === kind && s.k === "circle" && Math.hypot((s.p[0] + s.p[2]) / 2 - o[0], (s.p[1] + s.p[3]) / 2 - o[1]) < 3);
  remember();
  if (old >= 0) replaceStroke(old, []);
  else addBuilt({ k: "circle", r: kind, p: [o[0] - r, o[1] - r, o[0] + r, o[1] + r], q: best.flat() });
  commitEdit(before);
}
// A tap on a circle: the tangent there. A tap away from it: both tangents from that point.
function tangent(x, y) {
  const circles = page().ink.filter((s) => s.k === "circle").map((s) => ({ o: [(s.p[0] + s.p[2]) / 2, (s.p[1] + s.p[3]) / 2], r: (s.p[2] - s.p[0]) / 2 })),
    off = (c) => Math.abs(Math.hypot(x - c.o[0], y - c.o[1]) - c.r),
    c = circles.sort((a, b) => off(a) - off(b))[0];
  if (!c) return toast("Avval aylana chizing");
  const far = Math.hypot(x - c.o[0], y - c.o[1]),
    before = snapshot();
  if (off(c) < px(18)) {
    const ux = (x - c.o[0]) / far,
      uy = (y - c.o[1]) / far,
      t = [c.o[0] + ux * c.r, c.o[1] + uy * c.r],
      half = Math.max(c.r, px(90));
    remember();
    addBuilt({ r: "tan", p: [t[0] + uy * half, t[1] - ux * half, t[0] - uy * half, t[1] + ux * half], q: [...c.o, ...t] });
  } else if (far > c.r) {
    const from = snapPoint(x, y),
      m = nextCount("tanx") > 1 ? 2 : 1;
    remember();
    for (const side of [1, -1])
      addBuilt({ r: "tanx", p: [...from, ...Planimetry.touch(from, c.o, c.r, side)], q: [...c.o], rr: round2(c.r), side, m });
  } else return toast("Aylananing o‘ziga yoki undan tashqariga teging");
  commitEdit(before);
}
// A tap on a side or on a part of it: its length, then x, then ?, then nothing.
function sideLength(x, y) {
  const at = [x, y],
    old = page().ink.findIndex((s) => s.k === "len" && Math.hypot(lengthMark(s).at[0] - x, lengthMark(s).at[1] - y) < px(16));
  let best = null,
    gap = px(16);
  const joints = Planimetry.joints(page().ink);
  for (const side of Planimetry.sides(page().ink)) {
    const stops = joints.filter((p) => Planimetry.lies(p, side)).sort((a, b) => Planimetry.along(a, side).t - Planimetry.along(b, side).t);
    for (let i = 1; i < stops.length; i++) {
      const d = pointGap(at, stops[i - 1], stops[i]);
      if (d < gap) [best, gap] = [[...stops[i - 1], ...stops[i]], d];
    }
  }
  const same = old >= 0 ? old : best ? page().ink.findIndex((s) => s.k === "len" && close(s.p, best) && close(s.p.slice(2), best.slice(2))) : -1;
  if (same < 0 && !best) return toast("Kesma yoki tomonga teging");
  const before = snapshot();
  remember();
  if (same < 0) {
    const mark = { k: "len", p: best.map(round2), c: color, w: strokeWidth(), id: strokeID() };
    page().ink.push(mark);
    shape(mark, $("#strokes"));
  } else {
    const { u, ...mark } = page().ink[same];
    replaceStroke(same, u === 2 ? [] : [{ ...mark, u: (u || 0) + 1, id: strokeID() }]);
  }
  commitEdit(before);
}

// What holds a new line to a direction: the ruler's edge, or the side it is parallel to.
function startRail(draft, at) {
  if (draft.k === "para") {
    if (!sideRef) {
      chooseSide(at.x, at.y);
      draft.k = "pick";
      return;
    }
    const [x, y] = snapPoint(at.x, at.y),
      [ax, ay, bx, by] = sideRef;
    draft.rail = [x, y, x + bx - ax, y + by - ay];
  } else if (["pen", "marker", "line"].includes(draft.k)) {
    const ruler = page().ink.findLast(
      (s) => s.k === "ruler" && pointGap([at.x, at.y], s.p.slice(0, 2), s.p.slice(2)) < px(18),
    );
    if (ruler) {
      draft.rail = ruler.p;
      delete draft.q;
    }
  }
}

// ---- Ruler and protractor
function instrumentOutline(s) {
  const [x, y, u, v] = s.p,
    long = Math.hypot(u - x, v - y) || 1,
    a = Math.atan2(v - y, u - x),
    to = (i, j) => [x + i * Math.cos(a) - j * Math.sin(a), y + i * Math.sin(a) + j * Math.cos(a)];
  if (s.k === "ruler") return [to(0, 0), to(long, 0), to(long, RULER_WIDE), to(0, RULER_WIDE), to(0, 0)];
  const arc = Array.from({ length: 19 }, (_, i) => to(long * Math.cos((i * Math.PI) / 18), -long * Math.sin((i * Math.PI) / 18)));
  return [...arc, to(long, 0)];
}
// Its own coordinates: along the base, and across it.
function onInstrument(s, at) {
  const [x, y, u, v] = s.p,
    a = Math.atan2(v - y, u - x),
    dx = at.x - x,
    dy = at.y - y;
  return [dx * Math.cos(a) + dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a), Math.hypot(u - x, v - y)];
}
function insertInstrument(kind) {
  const before = snapshot(),
    i = page().ink.findIndex((s) => s.k === kind);
  remember();
  // The button that brought it takes it away again.
  if (i >= 0) replaceStroke(i, []);
  else {
    const box = $("#paper").getBoundingClientRect(),
      stage = $("#stage").getBoundingClientRect(),
      mid = localPoint((Math.max(box.left, stage.left) + Math.min(box.right, stage.right)) / 2, (Math.max(box.top, stage.top) + Math.min(box.bottom, stage.bottom)) / 2),
      half = kind === "ruler" ? 320 : 0,
      x = round2(mid.x - half),
      y = round2(mid.y),
      s = { k: kind, id: strokeID(), c: "#334155", w: 2, p: [x, y, x + (kind === "ruler" ? 640 : 280), y] };
    page().ink.push(s);
    shape(s, $("#strokes"));
  }
  sendChanges(before);
  scheduleSave();
  refreshButtons();
}
// Its body moves it, the orange handle turns it, the cross puts it away. This listens first.
addEventListener(
  "pointerdown",
  (e) => {
    if (pupil || teacherPreview || e.button !== 0 || !e.target.closest?.("#paper")) return;
    const at = localPoint(e.clientX, e.clientY);
    let found = null;
    for (const s of page().ink.filter((s) => s.k === "ruler" || s.k === "protractor").reverse()) {
      const [i, j, long] = onInstrument(s, at),
        ruler = s.k === "ruler",
        near = (u, v) => Math.hypot(i - u, j - v) < Math.max(20, px(18));
      let act = null;
      if (near(long, 0)) act = "turn";
      else if (ruler ? near(16, RULER_WIDE - 18) : near(0, -long * 0.3)) act = "close";
      // Tools that measure or draw go through it. The edge of the ruler is for the pen.
      else if (!["line", "point", "angle", "compass", "erase", "para", "perp", "tick"].includes(tool) &&
        (ruler ? i > -14 && i < long + 14 && j > px(14) && j < RULER_WIDE : j < 0 && Math.hypot(i, j) < long && Math.hypot(i, j) > px(18)))
        act = "move";
      if (act) {
        found = { s, act };
        break;
      }
    }
    if (!found) return;
    e.stopPropagation();
    e.preventDefault();
    const { s, act } = found;
    if (act === "close") return insertInstrument(s.k);
    const id = e.pointerId,
      before = snapshot(),
      [x, y, u, v] = s.p;
    let now = s;
    const move = (m) => {
      if (m.pointerId !== id) return;
      const to = localPoint(m.clientX, m.clientY),
        i = page().ink.indexOf(now);
      if (i < 0) return;
      let p;
      if (act === "move") {
        const dx = to.x - at.x,
          dy = to.y - at.y;
        p = [x + dx, y + dy, u + dx, v + dy];
      } else {
        let angle = Math.atan2(to.y - y, to.x - x);
        // Close to level or upright it settles there.
        const quarter = Math.round(angle / (Math.PI / 2)) * (Math.PI / 2);
        if (Math.abs(angle - quarter) < 0.035) angle = quarter;
        const long = limit(Math.hypot(to.x - x, to.y - y), 160, s.k === "ruler" ? 1200 : 420);
        p = [x, y, x + long * Math.cos(angle), y + long * Math.sin(angle)];
      }
      if (now === s) remember();
      now = { ...s, id: strokeID(), p: p.map(round2) };
      replaceStroke(i, [now]);
    };
    const end = (m) => {
      if (m.pointerId !== id) return;
      removeEventListener("pointermove", move, true);
      removeEventListener("pointerup", end, true);
      removeEventListener("pointercancel", end, true);
      if (now !== s) {
        sendChanges(before);
        scheduleSave();
        refreshButtons();
      }
    };
    addEventListener("pointermove", move, true);
    addEventListener("pointerup", end, true);
    addEventListener("pointercancel", end, true);
  },
  true,
);

// ---- Adjusting a figure by its corners
const pairs = (p) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
const close = (a, b) => Planimetry.gap(a, b) < 1.5;
const corners = (s) => Planimetry.corners(s);
// A circle is adjusted by its radius.
const radiusHandle = (s) => {
  const [x, y, u, v] = s.p;
  return [(x + u) / 2 + Math.min(Math.abs(u - x), Math.abs(v - y)) / 2, (y + v) / 2];
};
// Ends of sides are dragged; where sides only cross, a tap shows the angles.
function handles() {
  const ink = page().ink,
    ends = ink.flatMap(corners),
    out = [];
  for (const at of [...ends, ...Planimetry.joints(ink)])
    if (!out.some((h) => close(h.at, at))) out.push({ at, end: ends.some((c) => close(c, at)) });
  // A circle drawn for a triangle has the size that the triangle gives it.
  for (const s of ink) if (s.k === "circle" && !s.r) out.push({ at: radiusHandle(s), circle: s, end: true });
  for (const s of ink)
    if (s.k === "axis") out.push({ at: [s.p[2], s.p[1]], sign: s, end: true });
    else if (s.k === "sector" || s.k === "arc") sectorParts(s).ends.forEach((at, end) => out.push({ at, turn: s, which: end, end: true }));
    else if (s.k === "ngon") out.push({ at: ngonPoints(s)[0], sign: s, end: true });
    else if (s.k === "chart") out.push({ at: [s.p[2], s.p[3]], sign: s, end: true });
    else if (s.k === "unit") out.push({ at: [unitParts(s).px, unitParts(s).py], unit: s, end: true });
  // The roof of a root is pulled by its end, an integral and the brackets by their feet.
  for (const s of ink)
    if (s.k === "root") out.push({ at: [s.p[2], s.p[1]], sign: s, end: true });
    else if (["integral", "brace", "paren", "bracket"].includes(s.k)) out.push({ at: SIGNS[s.k](s).at(-1), sign: s, end: true });
  return out;
}
function drawShapeHandles() {
  if (pupil) return;
  board.querySelector("#shapeHandles")?.remove();
  if (tool !== "lasso") return;
  const group = svgNode("g", { id: "shapeHandles", "pointer-events": "none" });
  for (const h of handles())
    group.append(svgNode("circle", { cx: h.at[0], cy: h.at[1], r: px(h.end ? 8 : 6), fill: "white", stroke: h.end ? "#f59e0b" : "#64748b", "stroke-width": px(2.5) }));
  board.append(group);
}
// The exact value of an angle mark, so that neighbours still add up after rounding.
function valueOf(mark, known = Planimetry.angles(page().ink)) {
  const [x, y, ax, ay, bx, by] = mark.p,
    way = (p) => Math.atan2(p[1] - y, p[0] - x),
    apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))),
    one = way([ax, ay]),
    two = way([bx, by]);
  return known.find(
    (o) => close(o.v, [x, y]) &&
      ((apart(way(o.a), one) < 0.01 && apart(way(o.b), two) < 0.01) || (apart(way(o.a), two) < 0.01 && apart(way(o.b), one) < 0.01)),
  )?.deg;
}
function withValue(mark, known) {
  const { t, ...rest } = mark,
    deg = valueOf(mark, known);
  return deg === undefined ? rest : { ...rest, t: deg };
}
function commitEdit(before) {
  sendChanges(before);
  scheduleSave();
  refreshButtons();
}
// Tap a corner or a crossing: its angles stay on the page. Tap again: they go.
function pinAngles(v) {
  const ink = page().ink,
    here = ink.map((s, i) => (s.k === "angle" && close(s.p.slice(0, 2), v) ? i : -1)).filter((i) => i >= 0),
    found = Planimetry.angles(ink).filter((o) => close(o.v, v));
  if (!here.length && !found.length) return toast("Bu uchda burchak yo‘q: ikkita tomon kerak");
  const before = snapshot();
  remember();
  if (here.length) for (const i of here.reverse()) replaceStroke(i, []);
  else
    for (const o of found) {
      const mark = { k: "angle", p: [...o.v, ...o.a, ...o.b].map(round2), c: color, w: strokeWidth(), n: 1, t: o.deg, id: strokeID() };
      page().ink.push(mark);
      shape(mark, $("#strokes"));
    }
  commitEdit(before);
}
// Tap a written value: degrees, x, ?, the arc alone, degrees again.
function askAngle(i) {
  const { u, n, ...mark } = page().ink[i],
    old = page().ink[i],
    next = old.u === 1 ? { u: 2, n: 1 } : old.u === 2 ? {} : old.n ? { u: 1, n: 1 } : { n: 1 },
    before = snapshot();
  remember();
  replaceStroke(i, [{ ...mark, ...next, id: strokeID() }]);
  commitEdit(before);
}
// Values shown while dragging: every angle of the figures that move.
function measures(ids) {
  const ink = page().ink,
    size = px(15),
    out = [],
    pinned = ink.filter((s) => s.k === "angle").map((s) => s.p.slice(0, 2)),
    moving = Planimetry.sides(ids.map((i) => ink[i]));
  const onMoving = (v) => moving.some(([a, b]) => Planimetry.gap(a, v) + Planimetry.gap(v, b) - Planimetry.gap(a, b) < 0.5);
  for (const o of Planimetry.angles(ink))
    if (onMoving(o.v) && !pinned.some((p) => close(p, o.v)))
      out.push([o.v[0] + size * 2.4 * Math.cos(o.mid), o.v[1] + size * 2.4 * Math.sin(o.mid), o.deg + "°"]);
  for (const s of ids.map((i) => ink[i])) {
    if (s.k === "circle") {
      const [x, y] = radiusHandle(s),
        r = (s.p[2] - s.p[0]) / 2;
      out.push([x - r / 2, y - size, "r = " + Math.round((r / CELL) * 10) / 10 + " katak"]);
    } else if (s.k === "line" && !out.length && !pinned.length) {
      const [[ax, ay], [bx, by]] = corners(s);
      out.push([(ax + bx) / 2, (ay + by) / 2 - size, Math.round((Math.atan2(Math.abs(by - ay), Math.abs(bx - ax)) * 180) / Math.PI) + "°"]);
    }
  }
  return { k: "measure", p: [], w: size, t: out.slice(0, 40) };
}
// Where a dragged corner settles: on another figure, or on a crossing of the squares.
function settle(x, y, dragged) {
  const others = page().ink.filter((s, i) => !dragged.has(i)),
    held = Planimetry.snap(others, x, y, px(0.8));
  if (held[0] !== x || held[1] !== y) return held;
  if (page().grid === true && !page().aid) {
    const u = Math.round(x / CELL) * CELL,
      v = Math.round(y / CELL) * CELL;
    if (Math.hypot(u - x, v - y) < px(8)) return [u, v];
  }
  return [round2(x), round2(y)];
}
// ---- Number line and unit circle
// A change of one stroke that the students see at once.
function changeStroke(i, patch) {
  const before = snapshot(),
    s = page().ink[i];
  remember();
  replaceStroke(i, [{ ...s, ...patch, id: strokeID() }]);
  commitEdit(before);
}
// What a tap on a number line does depends on where it lands: on the line a point (full,
// empty, gone), above it the sign of the interval, below a point its number, else shading.
async function axisTap(x, y) {
  const ink = page().ink,
    i = ink.findLastIndex((s) => s.k === "axis" && x > s.p[0] - px(10) && x < s.p[2] + px(10) && y > s.p[1] - 80 && y < s.p[1] + 70);
  if (i < 0) return toast("Son o‘qini chizish uchun torting");
  const s = ink[i],
    { dots, spans, y: line } = axisParts(s),
    signs = spans.map((_, k) => s.signs?.[k] || 0),
    fill = spans.map((_, k) => s.fill?.[k] || 0),
    list = (s.dots || []).map((d) => [...d]),
    near = dots.findIndex((d) => Math.abs(d.x - x) < Math.max(px(16), 16)),
    span = Math.max(0, spans.findIndex(([a, b], k) => x < b || k === spans.length - 1));
  if (Math.abs(y - line) < 16) {
    if (near < 0) {
      if (list.length >= 12) return toast("O‘qda nuqtalar yetarli");
      // The interval splits in two that are alike.
      list.splice(span, 0, [Math.round(((x - s.p[0]) / (s.p[2] - s.p[0])) * 1000) / 1000, 0, ""]);
      signs.splice(span, 0, signs[span]);
      fill.splice(span, 0, fill[span]);
    } else if (!list[near][1]) list[near][1] = 1;
    else {
      list.splice(near, 1);
      signs.splice(near, 1);
      fill.splice(near, 1);
    }
  } else if (y < line) signs[span] = signs[span] === 1 ? -1 : signs[span] === -1 ? 0 : 1;
  else if (near >= 0) {
    const text = await ui.ask({ title: "Nuqtadagi son", field: list[near][2], yes: "Yozish" });
    if (typeof text !== "string" || page().ink[i] !== s) return;
    list[near][2] = text.trim().slice(0, 8);
  } else fill[span] = fill[span] ? 0 : 1;
  changeStroke(i, { dots: list, signs, fill });
}
// The angle towards a place, settling on the angles that are taught.
function angleAt(s, x, y) {
  const { cx, cy } = unitParts(s),
    raw = ((Math.atan2(cy - y, x - cx) * 180) / Math.PI + 360) % 360,
    taught = [0, 30, 45, 60, 90, 120, 135, 150, 180, 210, 225, 240, 270, 300, 315, 330, 360].find((d) => Math.abs(d - raw) < 4);
  return Math.round(taught ?? raw) % 360;
}
// What turns under the hand on a figure: the point of a unit circle, an end of an arc.
// Returns a function from the place of the hand to what changes, or null.
function turnOf(s, at) {
  if (s.k === "unit") {
    const u = unitParts(s),
      grab = tool === "unit" ? Math.hypot(at.x - u.cx, at.y - u.cy) < u.r * 1.25 : tool === "lasso" && Math.hypot(at.x - u.px, at.y - u.py) < px(20);
    return grab ? (o, to) => ({ deg: angleAt(o, to.x, to.y) }) : null;
  }
  if (s.k !== "sector" && s.k !== "arc") return null;
  if (tool !== s.k && tool !== "lasso") return null;
  const end = sectorParts(s).ends.findIndex(([x, y]) => Math.hypot(at.x - x, at.y - y) < px(22));
  if (end < 0) return null;
  return (o, to) => {
    const { from, sweep } = sectorParts(o),
      deg = angleAt(o, to.x, to.y),
      // The other end stays where it is.
      kept = end ? from : (from + sweep) % 360,
      next = ((end ? deg - kept : kept - deg) + 360) % 360 || 360;
    return end ? { sweep: next } : { from: deg, sweep: next };
  };
}
addEventListener(
  "pointerdown",
  (e) => {
    if (pupil || teacherPreview || !["unit", "sector", "arc", "lasso"].includes(tool) || e.button !== 0 || !e.target.closest?.("#paper")) return;
    const at = localPoint(e.clientX, e.clientY),
      found = page().ink.findLastIndex((s) => turnOf(s, at));
    if (found < 0) return;
    const turn = turnOf(page().ink[found], at);
    e.stopImmediatePropagation();
    e.preventDefault();
    unpick();
    const before = snapshot(),
      id = e.pointerId;
    let sent = before,
      last = 0;
    remember();
    const set = (m) => {
      const s = page().ink[found],
        patch = turn(s, localPoint(m.clientX, m.clientY));
      if (Object.entries(patch).every(([k, v]) => s[k] === v)) return;
      replaceStroke(found, [{ ...s, ...patch, id: strokeID() }]);
      drawShapeHandles();
      if (performance.now() - last < 90) return;
      last = performance.now();
      sendChanges(sent);
      sent = snapshot();
    };
    const move = (m) => m.pointerId === id && set(m);
    const end = (m) => {
      if (m.pointerId !== id) return;
      removeEventListener("pointermove", move, true);
      removeEventListener("pointerup", end, true);
      removeEventListener("pointercancel", end, true);
      sendChanges(sent);
      scheduleSave();
      refreshButtons();
    };
    addEventListener("pointermove", move, true);
    addEventListener("pointerup", end, true);
    addEventListener("pointercancel", end, true);
    set(e);
  },
  true,
);

// ---- Regular polygons and charts: a tap on one changes it.
function ngonTap(x, y) {
  const i = page().ink.findLastIndex((s) => s.k === "ngon" && Math.hypot(x - (s.p[0] + s.p[2]) / 2, y - (s.p[1] + s.p[3]) / 2) < (s.p[2] - s.p[0]) / 2);
  if (i < 0) return toast("Muntazam ko‘pburchak: markazdan torting");
  const n = page().ink[i].n || 6;
  changeStroke(i, { n: n >= 12 ? 3 : n + 1 });
}
const chartText = (data) => data.map(([name, value]) => `${name}=${String(value).replace(".", ",")}`).join("; ");
async function askChart(old) {
  const text = await ui.ask({ title: "Ma’lumotlar (masalan: A=5; B=8; C=3)", field: old ? chartText(old) : "", yes: "Chizish" });
  if (typeof text !== "string") return null;
  const data = chartData(text);
  if (!data) toast("Tushunmadim. Masalan: A=5; B=8; C=3 (ko‘pi bilan 12 ta)");
  return data;
}
// A tap on a chart: its top right corner turns bars into a pie and back, elsewhere the data.
async function chartTap(x, y) {
  const i = page().ink.findLastIndex((s) => s.k === "chart" && x > s.p[0] && x < s.p[2] && y > s.p[1] && y < s.p[3]);
  if (i < 0) return toast("Diagramma: joyini torting");
  const s = page().ink[i];
  if (x > s.p[2] - px(56) && y < s.p[1] + px(56)) return changeStroke(i, { pie: !s.pie });
  const data = await askChart(s.data);
  if (data && page().ink[i] === s) changeStroke(i, { data });
}
// A new chart asks for its data and is added when it has them.
async function addChart(s) {
  const at = page(),
    data = await askChart();
  if (!data || page() !== at) return;
  const before = snapshot();
  remember();
  const stroke = { ...s, data, id: strokeID() };
  page().ink.push(stroke);
  shape(stroke, $("#strokes"));
  sendChanges(before);
  scheduleSave();
  refreshButtons();
  toast("O‘ng yuqori burchak: ustunli ⇄ doiraviy");
}

addEventListener(
  "pointerdown",
  (e) => {
    if (pupil || teacherPreview || tool !== "lasso" || e.button !== 0 || !e.target.closest?.("#paper")) return;
    const at = localPoint(e.clientX, e.clientY),
      away = (p) => Math.hypot(p[0] - at.x, p[1] - at.y);
    let grab = null,
      gapNow = px(18);
    for (const h of handles()) if (away(h.at) < gapNow) [grab, gapNow] = [h, away(h.at)];
    const asked = grab ? -1 : page().ink.findLastIndex((s) => s.k === "angle" && away(angleMarks(s).label) < px(16));
    if (!grab && asked < 0) return;
    e.stopPropagation();
    e.preventDefault();
    unpick();
    if (asked >= 0) return askAngle(asked);
    const circle = grab.circle ? page().ink.indexOf(grab.circle) : -1,
      sign = grab.sign ? page().ink.indexOf(grab.sign) : -1,
      state = circle < 0 && sign < 0 && grab.end ? Planimetry.hold(page().ink, grab.at) : null,
      id = e.pointerId;
    // Strokes with a point that the drag moves.
    // Every point that some rule may move when this one does.
    const touched = (r) =>
        r.type === "shape" ? (r.ids.includes(state.grabbed) ? r.ids : [])
        : r.type === "mid" ? r.ends
        : r.type === "tan" ? [...r.ends, r.t]
        : [r.n],
      moved = new Set(state ? [state.grabbed, ...state.rules.flatMap(touched)].flatMap((n) => state.nodes[n].refs.map((r) => r.i)) : []),
      held = new Set(state ? state.nodes[state.grabbed].refs.map((r) => r.i) : []),
      ids = circle >= 0 ? [circle] : sign >= 0 ? [] : [...moved].filter((i) => corners(page().ink[i]).length);
    let before = null,
      sent = null,
      last = 0,
      trail = 0;
    const tell = (values) => {
      last = performance.now();
      sendChanges(sent);
      sent = snapshot();
      send({ t: "preview", start: 0, n: surfaceName(), s: values });
    };
    const show = () => {
      const values = measures(ids);
      board.querySelector("#shapeMeasure")?.remove();
      const group = svgNode("g", { id: "shapeMeasure" });
      shape(values, group);
      board.append(group);
      return values;
    };
    const move = (m) => {
      if (m.pointerId !== id) return;
      // A crossing is not a corner of anything: it moves with its sides.
      if (!state && circle < 0 && sign < 0) return;
      const to = localPoint(m.clientX, m.clientY);
      if (!before) {
        if (Math.hypot(to.x - at.x, to.y - at.y) < px(4)) return;
        before = snapshot();
        sent = before;
        remember();
      }
      if (sign >= 0) {
        const s = page().ink[sign],
          [x, y, u, v] = s.p,
          far = Math.max(60, Math.hypot(to.x - (x + u) / 2, to.y - (y + v) / 2)),
          next =
            s.k === "ngon"
              ? [(x + u) / 2 - far, (y + v) / 2 - far, (x + u) / 2 + far, (y + v) / 2 + far]
              : s.k === "chart"
              ? [x, y, Math.max(x + 160, to.x), Math.max(y + 140, to.y)]
              : s.k === "axis"
              ? [x, y, limit(to.x, x + 120, 1600), v]
              : s.k === "root"
              ? [x, y, limit(to.x, x + (v - y) * 0.9, 1600), v]
              : [x, y, u, limit(to.y, y + Math.abs(u - x) * 2, page().h || 900)];
        replaceStroke(sign, [{ ...s, id: strokeID(), p: next.map(round2) }]);
      } else if (circle >= 0) {
        const s = page().ink[circle],
          cx = (s.p[0] + s.p[2]) / 2,
          cy = (s.p[1] + s.p[3]) / 2,
          r = Math.max(px(6), Math.hypot(to.x - cx, to.y - cy));
        const was = (s.p[2] - s.p[0]) / 2;
        replaceStroke(circle, [{ ...s, id: strokeID(), p: [cx - r, cy - r, cx + r, cy + r].map(round2) }]);
        // Chords, radii and marks that end on the circle stay on it.
        page().ink.forEach((t, i) => {
          if (t.r || t.k === "circle" || !Planimetry.vertices(t).length) return;
          let moved = false;
          const list = Planimetry.vertices(t).map(([x, y]) => {
            if (Math.abs(Math.hypot(x - cx, y - cy) - was) > 1.5) return [x, y];
            moved = true;
            return [cx + ((x - cx) * r) / was, cy + ((y - cy) * r) / was];
          });
          if (moved) replaceStroke(i, [{ ...t, k: t.k === "rect" || t.k === "tri" ? "poly" : t.k, id: strokeID(), p: list.flat().map(round2) }]);
        });
        // Its tangents stay tangents.
        page().ink.forEach((t, i) => {
          if (!["tan", "tanx"].includes(t.r) || Math.hypot(t.q[0] - cx, t.q[1] - cy) > 2) return;
          if (t.r === "tanx") {
            const from = t.p.slice(0, 2),
              to = Planimetry.touch(from, [cx, cy], r, t.side);
            if (to) replaceStroke(i, [{ ...t, id: strokeID(), rr: round2(r), p: [...from, ...to].map(round2) }]);
          } else if (Math.abs(Math.hypot(t.q[2] - cx, t.q[3] - cy) - was) < 2) {
            const dx = (t.q[2] - cx) * (r / was - 1),
              dy = (t.q[3] - cy) * (r / was - 1),
              shift = (v, k) => round2(v + (k % 2 ? dy : dx));
            replaceStroke(i, [{ ...t, id: strokeID(), p: t.p.map(shift), q: [...t.q.slice(0, 2), ...t.q.slice(2).map(shift)] }]);
          }
        });
      } else {
        const spot = settle(limit(to.x, 0, 1600), limit(to.y, 0, page().h || 900), held),
          places = Planimetry.drag(state, spot),
          changed = new Map();
        state.nodes.forEach((node, n) => {
          if (close(places[n], node.at) && n !== state.grabbed) return;
          for (const { i, j } of node.refs) {
            if (!changed.has(i)) changed.set(i, []);
            changed.get(i).push([j, places[n]]);
          }
        });
        // Positions go back to where the drag began before the new ones are set.
        for (const i of moved) {
          const s = page().ink[i],
            list = Planimetry.vertices(s);
          for (const node of state.nodes.keys())
            for (const ref of state.nodes[node].refs) if (ref.i === i) list[ref.j] = places[node];
          // A rectangle or triangle with a corner pulled away is a polygon from then on.
          const k = (s.k === "rect" || s.k === "tri") && changed.has(i) ? "poly" : s.k;
          if (k === "rect" || k === "tri") continue;
          if (s.k === "circle") {
            const [a, b, c] = [list.slice(0, 1), list.slice(1, 2), list.slice(2, 3)].map((x) => x[0]),
              { o, r } = Planimetry.circleOf(s.r, a, b, c);
            replaceStroke(i, [{ ...s, id: strokeID(), q: list.flat().map(round2), p: [o[0] - r, o[1] - r, o[0] + r, o[1] + r].map(round2) }]);
            continue;
          }
          const own = s.r ? list.length - s.q.length / 2 : list.length,
            next = { ...s, k, id: strokeID(), p: list.slice(0, own).flat().map(round2) };
          if (s.r) next.q = list.slice(own).flat().map(round2);
          // A parallel pulled by its end keeps the new length from then on.
          if (s.r === "par") {
            const [ax, ay, dx, dy] = next.p,
              [bx, by, cx, cy] = next.q;
            next.ratio = ((dx - ax) * (cx - bx) + (dy - ay) * (cy - by)) / ((cx - bx) ** 2 + (cy - by) ** 2 || 1);
          }
          replaceStroke(i, [next]);
        }
        // Written values follow the figure.
        const known = Planimetry.angles(page().ink);
        for (const i of moved) {
          const s = page().ink[i];
          if (s.k === "angle") replaceStroke(i, [{ ...withValue(s, known), id: strokeID() }]);
        }
      }
      drawShapeHandles();
      const values = show();
      // The students must also see where a hand comes to rest.
      clearTimeout(trail);
      if (performance.now() - last > 90) tell(values);
      else trail = setTimeout(tell, 90, values);
    };
    const end = (m) => {
      if (m.pointerId !== id) return;
      removeEventListener("pointermove", move, true);
      removeEventListener("pointerup", end, true);
      removeEventListener("pointercancel", end, true);
      clearTimeout(trail);
      board.querySelector("#shapeMeasure")?.remove();
      if (!before) {
        if (m.type === "pointerup" && circle < 0 && sign < 0) pinAngles(grab.at);
        return;
      }
      sendChanges(sent);
      send({ t: "cancelInk", n: surfaceName() });
      scheduleSave();
      refreshButtons();
    };
    addEventListener("pointermove", move, true);
    addEventListener("pointerup", end, true);
    addEventListener("pointercancel", end, true);
  },
  true,
);
// A level line drawn on from the end of a root's roof makes the roof longer.
function lengthenRoot(s) {
  if (s.k !== "pen" && s.k !== "line") return false;
  const xs = s.p.filter((_, i) => i % 2 === 0),
    ys = s.p.filter((_, i) => i % 2 === 1),
    [x, u] = [s.p[0], s.p.at(-2)],
    ink = page().ink;
  const i = ink.findLastIndex((r) => {
    if (r.k !== "root") return false;
    const [, y, end, bottom] = r.p,
      near = (bottom - y) * 0.2;
    return Math.abs(x - end) < Math.max(near, px(12)) && u - end > px(8) && ys.every((v) => Math.abs(v - y) < near) && Math.min(...xs) > end - Math.max(near, px(12));
  });
  if (i < 0) return false;
  const before = snapshot(),
    r = ink[i];
  remember();
  replaceStroke(i, [{ ...r, id: strokeID(), p: [r.p[0], r.p[1], round2(Math.max(...xs)), r.p[3]] }]);
  commitEdit(before);
  return true;
}
function outline(s) {
  const p = s.p,
    [x, y] = p,
    u = p.at(-2),
    v = p.at(-1);
  switch (s.k) {
    case "img":
    case "text":
    case "graph":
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
    case "poly":
      return [...pairs(p), [x, y]];
    case "angle":
      return angleMarks(s).line;
    case "tick":
      return tickLines(s).flat();
    case "len":
      return [lengthMark(s).at];
    case "axis":
      return [[x, y], [u, y]];
    case "ngon":
      return [...ngonPoints(s), ngonPoints(s)[0]];
    case "sector":
    case "arc": {
      const { cx, cy, from, sweep, at } = sectorParts(s),
        curve = Array.from({ length: 33 }, (_, i) => at(from + (sweep * i) / 32));
      return s.k === "sector" ? [[cx, cy], ...curve, [cx, cy]] : curve;
    }
    case "chart":
      return [[x, y], [u, y], [u, v], [x, v], [x, y]];
    case "unit": {
      const { cx, cy, r } = unitParts(s);
      return Array.from({ length: 65 }, (_, i) => [cx + r * Math.cos((i * Math.PI) / 32), cy + r * Math.sin((i * Math.PI) / 32)]);
    }
    case "root":
    case "integral":
    case "brace":
    case "sum":
    case "paren":
    case "bracket":
      return SIGNS[s.k](s);
    case "ruler":
    case "protractor":
      return instrumentOutline(s);
    case "point":
      return [[x, y]];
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
// For text, pictures and graphs the inside counts, not only the border.
function covers(s, [x, y]) {
  if (s.k !== "img" && s.k !== "text" && s.k !== "graph") return false;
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
      const { q: _, gain, e, r: rule, m: count, t: nature, ...rest } = s;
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
    // Pictures and graphs are removed with the lasso, never by accident.
    if (["img", "graph", "ruler", "protractor"].includes(s.k) || !near(s, from, at, r)) continue;
    const parts = toolPrefs.whole || ["text", "point", "angle", "tick", "len", "root", "integral", "brace", "sum", "paren", "bracket", "axis", "unit", "sector", "arc", "ngon", "chart"].includes(s.k) || s.r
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
    // A construction moves together with the points it was built on.
    ...(s.r ? { q: s.q.map((v, i) => round2(v * k + (i % 2 ? dy : dx))), ...(s.rr ? { rr: round2(s.rr * k) } : {}) } : {}),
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
  setTool("lasso");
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

// Laser: a beam of light, not ink. A bright head with a tail that thins away behind it.
// Nothing is stored. The MP4 export paints the same shapes by the lesson's clock.
const LASER_LIFE = 900;
function addLaser(list, p, w, c, now) {
  if (!Array.isArray(p) || p.length < 2) return;
  const color = /^#[0-9a-f]{6}$/i.test(c) ? c : "#ff2d2d",
    width = Number(w) || 4,
    points = [];
  for (let i = 0; i + 1 < p.length; i += 2) points.push([+p[i], +p[i + 1]]);
  const same = (a, b) => a.x === b[0] && a.y === b[1];
  let trail = list.findLast(
    (t) => t.c === color && t.w === width && same(t.pts.at(-1), points[0]) && now - t.pts.at(-1).t < 500,
  );
  if (!trail) list.push((trail = { c: color, w: width, pts: [] }));
  // A bunch from the network covers a moment of time: its points are spread over it.
  const last = trail.pts.at(-1),
    since = last ? Math.max(last.t, now - 80) : now;
  points.forEach(([x, y], i) => {
    const end = trail.pts.at(-1),
      t = since + ((now - since) * (i + 1)) / points.length;
    if (end && end.x === x && end.y === y) end.t = t;
    else trail.pts.push({ x, y, t });
  });
}
// The outline of the beam: one path, so that where it crosses itself it is no darker.
function cometPath(pts, now, w, grow, head) {
  const n2 = (n) => Math.round(n * 100) / 100,
    dot = (x, y, r) =>
      "M" + n2(x - r) + " " + n2(y) + "a" + n2(r) + " " + n2(r) + " 0 1 0 " + n2(2 * r) + " 0a" +
      n2(r) + " " + n2(r) + " 0 1 0 " + n2(-2 * r) + " 0z",
    radius = (q) => (w / 2) * grow * Math.sqrt(Math.max(0, 1 - (now - q.t) / LASER_LIFE));
  let d = "";
  for (let i = 0; i < pts.length; i++) {
    const b = pts[i],
      rb = radius(b);
    if (rb <= 0) continue;
    d += dot(b.x, b.y, rb);
    const a = pts[i - 1];
    if (!a) continue;
    const ra = radius(a),
      long = Math.hypot(b.x - a.x, b.y - a.y) || 1,
      nx = -(b.y - a.y) / long,
      ny = (b.x - a.x) / long,
      at = (q, r) => n2(q.x + nx * r) + " " + n2(q.y + ny * r);
    d += "M" + at(a, ra) + "L" + at(b, rb) + "L" + at(b, -rb) + "L" + at(a, -ra) + "z";
  }
  const tip = pts.at(-1);
  if (tip && head && radius(tip) > 0) d += dot(tip.x, tip.y, radius(tip) * head);
  return d;
}
// Halo, colour and white heart, from the outside in.
const LASER_LAYERS = [
  { grow: 3.2, head: 1.5, alpha: 0.22 },
  { grow: 1.5, head: 1.9, alpha: 0.95 },
  { grow: 0.55, head: 2.1, alpha: 1, white: true },
];
const laserTrails = [];
let laserFrame = 0;
function drawLasers() {
  const now = performance.now(),
    layer = $("#laserLayer");
  for (let i = laserTrails.length - 1; i >= 0; i--) {
    const t = laserTrails[i];
    while (t.pts.length && now - t.pts[0].t >= LASER_LIFE) t.pts.shift();
    if (!t.pts.length) laserTrails.splice(i, 1);
  }
  layer.replaceChildren();
  for (const t of laserTrails)
    for (const look of LASER_LAYERS) {
      const node = svgNode("path", {
        d: cometPath(t.pts, now, t.w, look.grow, look.head),
        fill: look.white ? "#ffffff" : t.c,
        "fill-opacity": look.alpha,
        "pointer-events": "none",
      });
      if (!look.white && look.alpha > 0.5) node.style.filter = `drop-shadow(0 0 ${round2(t.w)}px ${t.c})`;
      layer.append(node);
    }
  laserFrame = laserTrails.length ? requestAnimationFrame(drawLasers) : 0;
}
function laserTrail(p, w, c) {
  addLaser(laserTrails, p, w, c, performance.now());
  if (!laserFrame) laserFrame = requestAnimationFrame(drawLasers);
}
// Held still, the pointer keeps shining where it is.
let laserHeld = 0;
function holdLaser() {
  clearInterval(laserHeld);
  let was = 0;
  laserHeld = setInterval(() => {
    if (draft?.k !== "laser" || draft.p.length < 2) return clearInterval(laserHeld);
    // Only while it rests: a moving beam reports itself, in order.
    if (draft.p.length !== was) return void (was = draft.p.length);
    if (from < was) return laserStep(true);
    const at = draft.p.slice(-2),
      p = [...at, ...at],
      w = onScreen(toolPrefs.laser),
      c = toolPrefs.laserColor;
    laserTrail(p, w, c);
    send({ t: "laser", n: surfaceName(), w, c, p });
  }, 200);
}
function laserStep(final = false) {
  const p = draft.p,
    w = onScreen(toolPrefs.laser),
    c = toolPrefs.laserColor;
  const seen = draft.seen ?? 0;
  if (p.length > seen) {
    laserTrail(p.slice(Math.max(0, seen - 2)), w, c);
    draft.seen = p.length;
  }
  if (final || performance.now() - lastDraw > 65) {
    if (p.length > from) {
      send({ t: "laser", n: surfaceName(), w, c, p: p.slice(Math.max(0, from - 2)) });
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
  ui.set({
    sizeKey: key,
    size: toolPrefs[key],
    penSize: toolPrefs.pen,
    steady: toolPrefs.steady,
    whole: toolPrefs.whole,
    laserColor: toolPrefs.laserColor,
    dash: toolPrefs.dash,
    ends: toolPrefs.ends,
    degrees: toolPrefs.degrees,
  });
}
function contextUI() {
  ui.set({ picked: pickedStrokes().length > 0, clip: clipboard.length > 0 });
}
function setToolPref(name, value) {
  toolPrefs[name] = value;
  savePrefs();
  sizeUI();
}
function twinPicked() {
  if (!picked) return;
  const [dx, dy] = stayInside(picked.box, px(30), px(30));
  addStrokes(pickedStrokes().map((s) => mapped(s, 1, dx, dy)));
}
function toolChanged() {
  commitText();
  unpick();
  sizeUI();
  contextUI();
  drawShapeHandles();
}
function setupInk() {
  if (pupil) return;
  try {
    const saved = JSON.parse(localStorage.getItem("smartboard.tools")) || {};
    if (/^#[0-9a-f]{6}$/i.test(saved.laserColor)) toolPrefs.laserColor = saved.laserColor;
    for (const k of ["pen", "marker", "erase", "text", "laser"])
      if (saved[k] > 0 && saved[k] <= 80) toolPrefs[k] = saved[k];
    // A thickness remembered from the older, wider set.
    if (toolPrefs.laser === 9) toolPrefs.laser = 4;
    if ([1, 2].includes(saved.dash)) toolPrefs.dash = saved.dash;
    if ([1, 2, 3].includes(saved.ends)) toolPrefs.ends = saved.ends;
    for (const k of ["steady", "whole", "degrees"])
      if (typeof saved[k] === "boolean") toolPrefs[k] = saved[k];
  } catch {}
  setupSelection();
  window.addEventListener("keydown", (e) => {
    if (
      teacherPreview ||
      ui.busy() ||
      e.target.matches("input,select,textarea")
    )
      return;
    const key = e.key.toLowerCase(),
      act =
        e.ctrlKey || e.metaKey
          ? {
              z: () => (e.shiftKey ? redoStep() : undoStep()),
              y: () => redoStep(),
              c: () => picked && copyPicked(),
              d: () => twinPicked(),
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
