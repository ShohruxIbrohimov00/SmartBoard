"use strict";
// Draws pages. Shared by the lesson board and by the students' notebook.
const $ = (s) => document.querySelector(s),
  el = (tag) => document.createElement(tag);
const limit = (n, a, b) => Math.max(a, Math.min(b, n));
function svgNode(name, attrs) {
  const n = document.createElementNS("http://www.w3.org/2000/svg", name);
  for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
  return n;
}
function variablePen(s) {
  return s.k === "pen" && s.q?.length > 0 && s.q.length * 2 === s.p.length;
}
function penWidth(s, i) {
  if (!s.q) return s.w;
  const q = limit((s.q[i] ?? 50) / 100, 0, 1);
  return s.w * limit(1 + (q - 0.5) * (0.6 + 0.29 * (s.gain || 3)), 0.25, 2.1);
}
function pressureShape(s, target) {
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  const left = [],
    right = [],
    p = s.p,
    n = s.q.length;
  const fmt = (x) => Math.round(x * 100) / 100;
  const xy = (x, y) => fmt(x) + " " + fmt(y);
  let tail, head;
  for (let i = 0; i < n; i++) {
    const j = i * 2,
      a = Math.max(0, j - 2),
      b = Math.min(j + 2, p.length - 2);
    let dx = p[b] - p[a],
      dy = p[b + 1] - p[a + 1];
    if (dx === 0 && dy === 0) dx = 1;
    const r = penWidth(s, i) / 2,
      k = r / Math.hypot(dx, dy),
      x = p[j],
      y = p[j + 1];
    dx *= k;
    dy *= k;
    left.push(xy(x - dy, y + dx));
    right.push(xy(x + dy, y - dx));
    if (i === 0)
      head =
        "C" +
        xy(x + dy - 1.33 * dx, y - dx - 1.33 * dy) +
        " " +
        xy(x - dy - 1.33 * dx, y + dx - 1.33 * dy) +
        " " +
        left[0];
    if (i === n - 1)
      tail =
        "C" +
        xy(x - dy + 1.33 * dx, y + dx + 1.33 * dy) +
        " " +
        xy(x + dy + 1.33 * dx, y - dx + 1.33 * dy) +
        " " +
        right[i];
  }
  path.setAttribute(
    "d",
    "M" +
      left.join("L") +
      tail +
      right
        .reverse()
        .slice(1)
        .map((t) => "L" + t)
        .join("") +
      head +
      "Z",
  );
  path.dataset.pressure = "1";
  path.setAttribute("fill", s.c);
  path.setAttribute("stroke", "none");
  target.append(path);
  return path;
}
function shape(s, target) {
  if (variablePen(s)) return pressureShape(s, target);
  if (s.k === "img") return pictureShape(s, target);
  if (s.k === "text") return textShape(s, target);
  if (s.k === "graph") return graphShape(s, target);
  if (s.k === "point") return pointShape(s, target);
  if (s.k === "angle") return angleShape(s, target);
  if (s.k === "tick") return tickShape(s, target);
  if (s.k === "axis") return numberLine(s, target);
  if (s.k === "unit") return unitCircle(s, target);
  if (s.k === "sector" || s.k === "arc") return sectorShape(s, target);
  if (s.k === "ngon") return ngonShape(s, target);
  if (s.k === "chart") return chartShape(s, target);
  if (s.k === "measure") return measureShape(s, target);
  if (s.k === "len") return lengthShape(s, target);
  if (SIGNS[s.k]) {
    const node = svgNode("path", { d: "M" + SIGNS[s.k](s).map((q) => q.join(" ")).join("L"), fill: "none", stroke: s.c, "stroke-width": s.w, "stroke-linecap": "round", "stroke-linejoin": "round" });
    target.append(node);
    return node;
  }
  if (s.t && s.k === "poly") {
    const group = svgNode("g", {});
    target.append(group);
    const { t, ...plain } = s;
    shape(plain, group);
    group.append(svgNode("path", { d: figureMarks(s), fill: "none", stroke: s.c, "stroke-width": s.w * 0.75, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    return group;
  }
  if (s.r && s.k === "circle") {
    const group = svgNode("g", {});
    target.append(group);
    const { r, ...plain } = s;
    shape(plain, group);
    group.append(svgNode("circle", { cx: (s.p[0] + s.p[2]) / 2, cy: (s.p[1] + s.p[3]) / 2, r: s.w * 0.9, fill: s.c }));
    return group;
  }
  if (s.r && s.k === "line") {
    const group = svgNode("g", {});
    target.append(group);
    const { r, ...plain } = s;
    shape(plain, group);
    const marks = constructionMarks(s),
      pen = { fill: "none", stroke: s.c, "stroke-linecap": "round", "stroke-linejoin": "round" };
    group.append(svgNode("path", { ...pen, d: marks.solid, "stroke-width": s.w * 0.75 }));
    if (marks.dashed)
      group.append(svgNode("path", { ...pen, d: marks.dashed, "stroke-width": s.w * 0.6, "stroke-dasharray": `${s.w * 2} ${s.w * 2.5}` }));
    return group;
  }
  if (s.e && s.k === "line") {
    const group = svgNode("g", {});
    target.append(group);
    const { e, ...plain } = s;
    shape(plain, group);
    group.append(svgNode("path", { d: lineEnds(s), fill: "none", stroke: s.c, "stroke-width": s.w, "stroke-linecap": "round", "stroke-linejoin": "round" }));
    return group;
  }
  if (s.k === "ruler") return rulerShape(s, target);
  if (s.k === "protractor") return protractorShape(s, target);
  const p = s.p,
    [x, y] = p,
    u = p.at(-2),
    v = p.at(-1);
  const node = document.createElementNS(
    "http://www.w3.org/2000/svg",
    s.k === "circle" ? "circle" : "path",
  );
  const attrs = {
    stroke: s.c,
    fill: "none",
    "stroke-width": s.w,
    "stroke-linecap": "round",
    "stroke-linejoin": "round",
  };
  switch (s.k) {
    case "circle":
      Object.assign(attrs, {
        cx: (x + u) / 2,
        cy: (y + v) / 2,
        r: Math.min(Math.abs(u - x), Math.abs(v - y)) / 2,
      });
      break;
    case "rect":
      attrs.d = "M" + x + " " + y + "H" + u + "V" + v + "H" + x + "Z";
      break;
    case "tri":
      attrs.d = "M" + (x + u) / 2 + " " + y + "L" + x + " " + v + "H" + u + "Z";
      break;
    case "poly":
      attrs.d = "M" + p.join(" ") + "Z";
      break;
    case "line":
      attrs.d = "M" + x + " " + y + "L" + u + " " + v;
      break;
    default:
      attrs.d = "M" + p.join(" ") + (p.length === 2 ? "l.1 0" : "");
      if (s.k === "marker") attrs.opacity = 0.32;
  }
  if (s.d) attrs["stroke-dasharray"] = dashes(s).join(" ");
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  target.append(node);
  return node;
}
// 1 is dashed (a hidden edge), 2 is dash and dot (an axis).
const dashes = (s) => (s.d === 2 ? [s.w * 5, s.w * 2.2, s.w * 0.5, s.w * 2.2] : [s.w * 2, s.w * 2.8]);
// How a segment ends: 1 a vector's arrow, 2 arrows both ways, 3 a ray from a dot.
function lineEnds(s) {
  const [x, y] = s.p,
    u = s.p.at(-2),
    v = s.p.at(-1),
    a = Math.atan2(v - y, u - x),
    size = s.w * 4,
    n = (value) => Math.round(value * 100) / 100,
    head = (px, py, angle) =>
      "M" + [angle + 2.7, null, angle - 2.7]
        .map((t) => (t === null ? n(px) + " " + n(py) : n(px + size * Math.cos(t)) + " " + n(py + size * Math.sin(t))))
        .join("L");
  if (s.e === 1) return head(u, v, a);
  if (s.e === 2) return head(u, v, a) + head(x, y, a + Math.PI);
  const r = s.w * 0.9;
  return `M${n(x - r)} ${y}a${r} ${r} 0 1 0 ${n(2 * r)} 0a${r} ${r} 0 1 0 ${n(-2 * r)} 0`;
}
// Values shown while a figure is being adjusted.
function measureShape(s, target) {
  const node = svgNode("g", { "pointer-events": "none" });
  for (const [x, y, value] of s.t || []) {
    const text = svgNode("text", {
      x,
      y,
      fill: "#b45309",
      "font-size": s.w,
      "font-weight": 700,
      "font-family": TEXT_FONT,
      "text-anchor": "middle",
      "dominant-baseline": "central",
      stroke: "white",
      "stroke-width": s.w / 4,
      "paint-order": "stroke",
    });
    text.textContent = value;
    node.append(text);
  }
  target.append(node);
  return node;
}
// School geometry: a named point, and the mark of an angle.
// The name stands up-right of its point; a tap on the point moves it round.
function pointLabel(s) {
  const side = s.side || 0,
    left = side === 1 || side === 2;
  return { x: s.p[0] + (left ? -1 : 1) * s.w * 1.8, y: s.p[1] + (side < 2 ? -s.w * 1.8 : s.w * 6), left };
}
function pointShape(s, target) {
  const [x, y] = s.p,
    node = svgNode("g", {}),
    name = svgNode("text", {
      x: pointLabel(s).x,
      y: pointLabel(s).y,
      "text-anchor": pointLabel(s).left ? "end" : "start",
      fill: s.c,
      "font-size": s.w * 6.5,
      "font-family": TEXT_FONT,
      "font-style": "italic",
    });
  name.textContent = s.text;
  node.append(svgNode("circle", { cx: x, cy: y, r: s.w * 1.25, fill: s.c }), name);
  target.append(node);
  return node;
}
// p is the vertex and one point on each side.
function angleMarks(s) {
  const [x, y, ax, ay, bx, by] = s.p,
    a = Math.atan2(ay - y, ax - x);
  let turn = Math.atan2(by - y, bx - x) - a;
  // Always the smaller of the two angles.
  turn = Math.atan2(Math.sin(turn), Math.cos(turn));
  const degrees = Math.round((Math.abs(turn) * 180) / Math.PI),
    r = Math.min(s.w * 9, Math.hypot(ax - x, ay - y) * 0.5, Math.hypot(bx - x, by - y) * 0.5),
    at = (angle, far) => [x + far * Math.cos(angle), y + far * Math.sin(angle)];
  let line;
  if (degrees === 90) {
    const k = r * 0.7,
      one = at(a, k),
      two = at(a + turn, k);
    line = [one, [one[0] + two[0] - x, one[1] + two[1] - y], two];
  } else line = Array.from({ length: 25 }, (_, i) => at(a + (turn * i) / 24, r));
  // What is written: the value, or an unknown to be found.
  const text = s.u ? ["x", "?"][s.u - 1] : s.n && degrees !== 90 ? (s.t ?? degrees) + "°" : "";
  return { degrees, line, text, label: at(a + turn / 2, r + s.w * 5) };
}
function angleShape(s, target) {
  const { line, text: value, label } = angleMarks(s),
    node = svgNode("g", {});
  node.append(
    svgNode("path", {
      d: "M" + line.map((q) => q.join(" ")).join("L"),
      fill: "none",
      stroke: s.c,
      "stroke-width": s.w * 0.75,
      "stroke-linejoin": "round",
    }),
  );
  if (value) {
    const text = svgNode("text", {
      x: label[0],
      y: label[1],
      fill: s.c,
      "font-size": s.w * 5.5,
      "font-family": TEXT_FONT,
      "text-anchor": "middle",
      "dominant-baseline": "central",
    });
    text.textContent = value;
    node.append(text);
  }
  target.append(node);
  return node;
}
// Marks of equal sides: one, two or three short strokes across the middle.
function tickLines(s) {
  const [ax, ay, bx, by] = s.p,
    long = Math.hypot(bx - ax, by - ay) || 1,
    ux = (bx - ax) / long,
    uy = (by - ay) / long,
    n = s.n || 1;
  return Array.from({ length: n }, (_, i) => {
    const shift = (i - (n - 1) / 2) * s.w * 2.2,
      x = (ax + bx) / 2 + ux * shift,
      y = (ay + by) / 2 + uy * shift,
      h = s.w * 2.4;
    return [[x + uy * h, y - ux * h], [x - uy * h, y + ux * h]];
  });
}
function tickShape(s, target) {
  const node = svgNode("path", {
    d: tickLines(s).map(([a, b]) => "M" + a.join(" ") + "L" + b.join(" ")).join(""),
    fill: "none",
    stroke: s.c,
    "stroke-width": s.w * 0.8,
    "stroke-linecap": "round",
  });
  target.append(node);
  return node;
}

// The signs a named figure carries: equal sides, right angles, parallel sides.
function figureMarks(s) {
  const pts = Array.from({ length: s.p.length / 2 }, (_, i) => [s.p[i * 2], s.p[i * 2 + 1]]),
    n = pts.length,
    w = s.w,
    fmt = (v) => Math.round(v * 100) / 100,
    path = (...list) => "M" + list.map((p) => fmt(p[0]) + " " + fmt(p[1])).join("L"),
    side = (i) => [pts[i % n], pts[(i + 1) % n]],
    ticks = (i, count) => tickLines({ p: side(i).flat(), n: count, w }).map((t) => path(...t)).join(""),
    square = (i) => {
      const c = pts[i],
        one = pts[(i + 1) % n],
        two = pts[(i + n - 1) % n],
        k = Math.min(w * 3.6, Math.hypot(one[0] - c[0], one[1] - c[1]) / 3, Math.hypot(two[0] - c[0], two[1] - c[1]) / 3),
        go = (p) => {
          const long = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1;
          return [c[0] + ((p[0] - c[0]) * k) / long, c[1] + ((p[1] - c[1]) * k) / long];
        },
        x = go(one),
        y = go(two);
      return path(x, [x[0] + y[0] - c[0], x[1] + y[1] - c[1]], y);
    },
    arrows = (from, to, count) => {
      const t = Math.atan2(to[1] - from[1], to[0] - from[0]);
      return Array.from({ length: count }, (_, i) => {
        const shift = (i - (count - 1) / 2) * w * 2.4,
          mid = [(from[0] + to[0]) / 2 + shift * Math.cos(t), (from[1] + to[1]) / 2 + shift * Math.sin(t)],
          at = (a) => [mid[0] + w * 3 * Math.cos(t + a), mid[1] + w * 3 * Math.sin(t + a)];
        return path(at(2.5), mid, at(-2.5));
      }).join("");
    };
  if (s.t === "eq") return ticks(0, 1) + ticks(1, 1) + ticks(2, 1);
  if (s.t === "iso") return ticks(0, 1) + ticks(2, 1);
  if (s.t === "right") return square(0);
  if (s.t === "rect") return square(0) + square(1) + square(2) + square(3);
  if (s.t === "square") return square(0) + ticks(0, 1) + ticks(1, 1) + ticks(2, 1) + ticks(3, 1);
  if (s.t === "rhombus") return ticks(0, 1) + ticks(1, 1) + ticks(2, 1) + ticks(3, 1);
  if (s.t === "pgram") return arrows(pts[0], pts[1], 1) + arrows(pts[3], pts[2], 1) + arrows(pts[1], pts[2], 2) + arrows(pts[0], pts[3], 2);
  if (s.t === "trap") return arrows(pts[0], pts[1], 1) + arrows(pts[3], pts[2], 1);
  return "";
}

// What a construction says about the figure, drawn from the points it was built on.
function constructionMarks(s) {
  const a = s.p.slice(0, 2),
    d = s.p.slice(-2),
    b = s.q.slice(0, 2),
    c = s.q.slice(2, 4),
    w = s.w,
    n = (v) => Math.round(v * 100) / 100,
    path = (...pts) => "M" + pts.map((p) => n(p[0]) + " " + n(p[1])).join("L"),
    way = (from, to) => Math.atan2(to[1] - from[1], to[0] - from[0]),
    at = (p, angle, far) => [p[0] + far * Math.cos(angle), p[1] + far * Math.sin(angle)],
    long = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]),
    ticks = (from, to) => tickLines({ p: [...from, ...to], n: s.m, w }).map((t) => path(...t)).join(""),
    square = (corner, one, two) => {
      const k = Math.min(w * 4.5, long(corner, one) * 0.5, long(corner, two) * 0.5),
        x = at(corner, way(corner, one), k),
        y = at(corner, way(corner, two), k);
      return path(x, [x[0] + y[0] - corner[0], x[1] + y[1] - corner[1]], y);
    };
  let solid = "",
    dashed = "";
  if (s.r === "mid") {
    // q holds the vertex and an end of one side, then the same for the other.
    const [v, one, , two] = Array.from({ length: 4 }, (_, i) => s.q.slice(i * 2, i * 2 + 2)),
      half = (from, to, count) => tickLines({ p: [...from, ...to], n: count, w }).map((t) => path(...t)).join(""),
      next = (s.m % 3) + 1,
      arrow = (from, to) => {
        const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
          t = way(one, two);
        return path(at(mid, t + 2.5, w * 3), mid, at(mid, t - 2.5, w * 3));
      };
    return { solid: half(v, a, s.m) + half(a, one, s.m) + half(v, d, next) + half(d, two, next) + arrow(a, d) + arrow(one, two), dashed };
  }
  if (s.r === "med") solid = ticks(b, d) + ticks(d, c);
  else if (s.r === "bis") {
    // Equal halves get equal arcs: one, two or three, to tell bisectors apart.
    for (const [from, to] of [[b, d], [d, c]]) {
      const one = way(a, from);
      let turn = way(a, to) - one;
      turn = Math.atan2(Math.sin(turn), Math.cos(turn));
      for (let i = 0; i < s.m; i++) {
        const r = Math.min(w * 8 + i * w * 2, long(a, d) * 0.6);
        solid += path(...Array.from({ length: 13 }, (_, j) => at(a, one + (turn * j) / 12, r)));
      }
      const mid = one + turn / 2,
        r = Math.min(w * 8, long(a, d) * 0.6);
      solid += path(at(a, mid, r - w * 1.6), at(a, mid, r + (s.m - 1) * w * 2 + w * 1.6));
    }
  } else if (s.r === "alt") {
    const far = long(d, b) > long(d, c) ? b : c,
      other = far === b ? c : b;
    solid = square(d, a, far);
    // An obtuse triangle: the height falls on the side drawn further.
    if (long(far, d) > long(far, other) + 1) dashed = path(other, d);
  } else if (s.r === "par") {
    const arrow = (from, to) => {
      const mid = [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2],
        t = way(b, c);
      return path(at(mid, t + 2.5, w * 3), mid, at(mid, t - 2.5, w * 3));
    };
    solid = arrow(a, d) + arrow(b, c);
  } else {
    // A tangent: the radius to the point of contact stands square on it.
    const o = b,
      t = s.r === "tan" ? c : d,
      end = s.r === "tan" ? d : a;
    dashed = path(o, t);
    solid = square(t, o, end);
    for (const q of [o, t]) solid += path(at(q, 0, w * 0.6), at(q, Math.PI / 2, w * 0.6), at(q, Math.PI, w * 0.6), at(q, -Math.PI / 2, w * 0.6), at(q, 0, w * 0.6));
    if (s.r === "tanx") solid += ticks(a, d);
  }
  return { solid, dashed };
}
// The points of a root sign: p is [left, roof, end of the roof, bottom].
function rootLine(s) {
  const [x, y, u, v] = s.p,
    h = v - y,
    at = (a, b) => [Math.round((x + a * h) * 100) / 100, Math.round((y + b * h) * 100) / 100];
  return [at(0, 0.6), at(0.14, 0.52), at(0.36, 1), at(0.68, 0), [u, y]];
}

// An integral sign filling p = [left, top, right, bottom]: three curves, as points. The
// hooks keep their size when the sign is made taller; only the stem grows.
function integralLine(s) {
  const [x, y, u, v] = s.p,
    w = u - x,
    hook = Math.min((v - y) * 0.3, w * 0.9),
    // The stem's handles stay on their own half, or a short sign would wave.
    reach = Math.min(hook * 1.8, (v - y) * 0.5),
    curves = [
      [[u, y + hook * 0.35], [u - w * 0.08, y - hook * 0.12], [x + w * 0.62, y - hook * 0.12], [x + w * 0.58, y + hook]],
      [[x + w * 0.58, y + hook], [x + w * 0.54, y + reach], [x + w * 0.46, v - reach], [x + w * 0.42, v - hook]],
      [[x + w * 0.42, v - hook], [x + w * 0.38, v + hook * 0.12], [x + w * 0.08, v + hook * 0.12], [x, v - hook * 0.35]],
    ],
    out = [];
  for (const [a, b, c, d] of curves)
    for (let i = out.length ? 1 : 0; i <= 14; i++) {
      const t = i / 14,
        k = 1 - t;
      out.push([0, 1].map((j) => Math.round((k * k * k * a[j] + 3 * k * k * t * b[j] + 3 * k * t * t * c[j] + t * t * t * d[j]) * 100) / 100));
    }
  return out;
}

// A curly brace; p = [point side, top, open side, bottom]. The point may be left or right.
function braceLine(s) {
  const [x, y, u, v] = s.p,
    mid = (x + u) / 2,
    half = (v - y) / 2,
    r = Math.min(half * 0.5, Math.abs(u - x) * 1.1),
    out = [];
  const bend = (a, c, b) => {
    for (let i = out.length ? 1 : 0; i <= 8; i++) {
      const t = i / 8,
        k = 1 - t;
      out.push([0, 1].map((j) => Math.round((k * k * a[j] + 2 * k * t * c[j] + t * t * b[j]) * 100) / 100));
    }
  };
  bend([u, y], [mid, y], [mid, y + r]);
  bend([mid, y + half - r], [mid, y + half], [x, y + half]);
  bend([x, y + half], [mid, y + half], [mid, y + half + r]);
  bend([mid, v - r], [mid, v], [u, v]);
  return out;
}
// Round and square brackets; p = [bow or spine side, top, open side, bottom].
function parenLine(s) {
  const [x, y, u, v] = s.p;
  return Array.from({ length: 25 }, (_, i) => {
    const t = i / 24;
    return [Math.round((x + (u - x) * (2 * t - 1) ** 2) * 100) / 100, Math.round((y + (v - y) * t) * 100) / 100];
  });
}
function bracketLine(s) {
  const [x, y, u, v] = s.p;
  return [[u, y], [x, y], [x, v], [u, v]];
}
// A sum sign filling p = [left, top, right, bottom].
function sumLine(s) {
  const [x, y, u, v] = s.p,
    h = v - y;
  return [[u, y + h * 0.12], [u, y], [x, y], [x + (u - x) * 0.6, y + h / 2], [x, v], [u, v], [u, v - h * 0.12]];
}
// Signs written by hand and drawn neatly, each as a line through points.
const SIGNS = { root: (s) => rootLine(s), integral: (s) => integralLine(s), brace: (s) => braceLine(s), sum: (s) => sumLine(s), paren: (s) => parenLine(s), bracket: (s) => bracketLine(s) };

// ---- A number line: p = [left, y, right, y]. dots are [place 0..1, open, label];
// between and beyond them lie intervals, each with a sign (1, -1, 0) and maybe shading.
function axisParts(s) {
  const [x, y, u] = s.p,
    dots = (s.dots || []).map(([t, open, label]) => ({ t, x: x + (u - x) * t, open, label })),
    edges = [x, ...dots.map((d) => d.x), u - 24];
  return { x, y, u, dots, spans: edges.slice(1).map((b, i) => [edges[i], b]) };
}
function textAt(x, y, text, size, fill) {
  const node = svgNode("text", { x, y, "text-anchor": "middle", "font-size": size, "font-family": TEXT_FONT, fill, stroke: "white", "stroke-width": size * 0.2, "paint-order": "stroke" });
  node.textContent = text;
  return node;
}
function numberLine(s, target) {
  const { x, y, u, dots, spans } = axisParts(s),
    group = svgNode("g", {}),
    w = s.w,
    r = Math.max(7, w * 1.8),
    path = (d, more) => group.append(svgNode("path", { d, fill: "none", stroke: s.c, "stroke-width": w, "stroke-linecap": "round", "stroke-linejoin": "round", ...more }));
  target.append(group);
  // The line stops at an empty dot, which stays clear on a sheet of any colour.
  let from = x,
    line = "";
  for (const d of dots) {
    if (!d.open) continue;
    line += `M${from} ${y}H${Math.max(from, d.x - r)}`;
    from = d.x + r;
  }
  path(line + `M${from} ${y}H${u}M${u - 16} ${y - 9}L${u} ${y}L${u - 16} ${y + 9}`);
  spans.forEach(([a, b], i) => {
    if (s.fill?.[i]) {
      let hatch = "";
      for (let at = a + 12; at < b - 4; at += 16) hatch += `M${at - 6} ${y + 18}L${at + 6} ${y + 5}`;
      path(hatch, { "stroke-width": w * 0.7 });
    }
    const sign = s.signs?.[i];
    if (sign) group.append(textAt((a + b) / 2, y - 24, sign > 0 ? "+" : "−", 40, sign > 0 ? "#059675" : "#e44249"));
  });
  for (const d of dots) {
    group.append(svgNode("circle", { cx: d.x, cy: y, r, stroke: s.c, "stroke-width": w, fill: d.open ? "none" : s.c }));
    if (d.label) group.append(textAt(d.x, y + 50, d.label, 30, s.c));
  }
  return group;
}

// ---- The unit circle: p is the square round it, deg the angle of the moving point.
const rootValues = { 0: "0", 30: "1/2", 45: "√2/2", 60: "√3/2", 90: "1" };
function trigText(value, deg) {
  const acute = Math.min(deg % 180, 180 - (deg % 180)),
    known = rootValues[value === "sin" ? acute : 90 - acute],
    n = value === "sin" ? Math.sin((deg * Math.PI) / 180) : Math.cos((deg * Math.PI) / 180),
    minus = n < -1e-9 ? "−" : "";
  return known !== undefined ? minus + known : n.toFixed(2).replace("-", "−").replace(".", ",");
}
function radians(deg) {
  if (deg % 15) return "";
  let a = deg,
    b = 180;
  while (b) [a, b] = [b, a % b];
  const top = deg / (a || 180),
    under = 180 / (a || 180);
  return deg ? (top === 1 ? "π" : top + "π") + (under === 1 ? "" : "/" + under) : "0";
}
function unitParts(s) {
  const [x, y, u, v] = s.p,
    cx = (x + u) / 2,
    cy = (y + v) / 2,
    r = Math.abs(u - x) / 2,
    a = ((s.deg ?? 30) * Math.PI) / 180;
  return { cx, cy, r, a, deg: s.deg ?? 30, px: cx + r * Math.cos(a), py: cy - r * Math.sin(a) };
}
function unitCircle(s, target) {
  const { cx, cy, r, a, deg, px: x, py: y } = unitParts(s),
    group = svgNode("g", {}),
    w = s.w,
    size = Math.max(22, r * 0.13),
    path = (d, stroke, width, more) => group.append(svgNode("path", { d, fill: "none", stroke, "stroke-width": width, "stroke-linecap": "round", ...more })),
    far = r * 1.22,
    head = w * 3;
  target.append(group);
  path(`M${cx - far} ${cy}H${cx + far}m${-head} ${-head * 0.6}L${cx + far} ${cy}l${-head} ${head * 0.6}M${cx} ${cy + far}V${cy - far}m${-head * 0.6} ${head}L${cx} ${cy - far}l${head * 0.6} ${head}`, s.c, w * 0.6);
  group.append(svgNode("circle", { cx, cy, r, fill: "none", stroke: s.c, "stroke-width": w }));
  // The angle from the positive axis, then the radius, the cosine and the sine.
  const k = r * 0.22;
  if (deg) path(`M${cx + k} ${cy}A${k} ${k} 0 ${deg > 180 ? 1 : 0} 0 ${cx + k * Math.cos(a)} ${cy - k * Math.sin(a)}`, "#f59e0b", w);
  path(`M${cx} ${cy}L${x} ${y}`, s.c, w);
  path(`M${x} ${y}H${cx}`, s.c, w * 0.5, { "stroke-dasharray": `${w * 2} ${w * 2}` });
  path(`M${cx} ${cy}H${x}`, "#235bf5", w * 1.8);
  path(`M${x} ${cy}V${y}`, "#e44249", w * 1.8);
  group.append(svgNode("circle", { cx: x, cy: y, r: w * 2, fill: "#f59e0b" }));
  for (const [tx, ty, t] of [[cx + far, cy + size, "x"], [cx - size * 0.8, cy - far + size * 0.4, "y"], [cx + r + size * 0.6, cy + size, "1"], [cx - size * 0.5, cy + size, "0"]])
    group.append(textAt(tx, ty, t, size * 0.8, s.c));
  const value = (what) => trigText(what, deg);
  [[`α = ${deg}°` + (radians(deg) ? " = " + radians(deg) : ""), s.c], ["sin α = " + value("sin"), "#e44249"], ["cos α = " + value("cos"), "#235bf5"]].forEach(([t, fill], i) => {
    const node = textAt(cx + far + size * 0.8, cy - r + i * size * 1.5, t, size, fill);
    node.setAttribute("text-anchor", "start");
    group.append(node);
  });
  return group;
}
// ---- Sector and arc: p is the square round the circle; from and sweep in degrees.
function sectorParts(s) {
  const [x, y, u] = s.p,
    r = Math.abs(u - x) / 2,
    cx = x + r,
    cy = y + r,
    from = s.from ?? 0,
    sweep = s.sweep ?? 90,
    at = (deg, far = r) => [cx + far * Math.cos((deg * Math.PI) / 180), cy - far * Math.sin((deg * Math.PI) / 180)];
  return { cx, cy, r, from, sweep, at, ends: [at(from), at(from + sweep)] };
}
function sectorShape(s, target) {
  const { cx, cy, r, from, sweep, at, ends } = sectorParts(s),
    group = svgNode("g", {}),
    w = s.w,
    round = (a) => a.map((n) => Math.round(n * 100) / 100).join(" "),
    curve = sweep >= 360
      ? `M${round(at(from))}A${r} ${r} 0 1 0 ${round(at(from + 180))}A${r} ${r} 0 1 0 ${round(at(from))}`
      : `M${round(ends[0])}A${r} ${r} 0 ${sweep > 180 ? 1 : 0} 0 ${round(ends[1])}`,
    sector = s.k === "sector",
    size = Math.max(22, Math.min(34, r * 0.18));
  target.append(group);
  group.append(svgNode("path", { d: sector && sweep < 360 ? curve + `L${round([cx, cy])}Z` : curve, fill: sector ? s.c : "none", "fill-opacity": 0.12, stroke: s.c, "stroke-width": w, "stroke-linejoin": "round", "stroke-linecap": "round" }));
  group.append(svgNode("circle", { cx, cy, r: w * 1.3, fill: s.c }));
  if (sweep < 360) {
    const k = Math.min(r * 0.24, 44),
      mid = from + sweep / 2;
    // An arc alone shows the radii it is seen from as dashes.
    if (!sector) group.append(svgNode("path", { d: `M${round(ends[0])}L${round([cx, cy])}L${round(ends[1])}`, fill: "none", stroke: s.c, "stroke-width": w * 0.5, "stroke-dasharray": `${w * 2} ${w * 2}` }));
    group.append(svgNode("path", { d: `M${round(at(from, k))}A${k} ${k} 0 ${sweep > 180 ? 1 : 0} 0 ${round(at(from + sweep, k))}`, fill: "none", stroke: "#f59e0b", "stroke-width": w * 0.75 }));
    group.append(textAt(...at(mid, k + size * 1.1).map((n, i) => n + (i ? size * 0.35 : 0)), sweep + "°", size, s.c));
  }
  return group;
}

// ---- A regular polygon: p is the square round its circle, n its sides.
function ngonPoints(s) {
  const [x, y, u] = s.p,
    r = Math.abs(u - x) / 2,
    n = s.n || 6,
    // It stands on a side.
    start = -Math.PI / 2 + Math.PI / n;
  return Array.from({ length: n }, (_, i) => {
    const a = start - (i * 2 * Math.PI) / n;
    return [Math.round((x + r + r * Math.cos(a)) * 100) / 100, Math.round((y + r - r * Math.sin(a)) * 100) / 100];
  });
}
function ngonShape(s, target) {
  const pts = ngonPoints(s),
    n = pts.length,
    group = svgNode("g", {}),
    w = s.w,
    [x, y, u] = s.p,
    r = Math.abs(u - x) / 2,
    size = Math.max(20, Math.min(32, r * 0.17));
  target.append(group);
  let ticks = "";
  pts.forEach(([ax, ay], i) => {
    const [bx, by] = pts[(i + 1) % n],
      long = Math.hypot(bx - ax, by - ay) || 1,
      mx = (ax + bx) / 2,
      my = (ay + by) / 2,
      nx = ((by - ay) / long) * w * 2.2,
      ny = ((ax - bx) / long) * w * 2.2;
    ticks += `M${mx - nx} ${my - ny}L${mx + nx} ${my + ny}`;
  });
  group.append(
    svgNode("path", { d: "M" + pts.map((p) => p.join(" ")).join("L") + "Z", fill: "none", stroke: s.c, "stroke-width": w, "stroke-linejoin": "round" }),
    svgNode("path", { d: ticks, fill: "none", stroke: s.c, "stroke-width": w * 0.75 }),
    svgNode("circle", { cx: x + r, cy: y + r, r: w * 1.3, fill: s.c }),
  );
  const angle = Math.round((180 * (n - 2) * 10) / n) / 10;
  group.append(textAt(x + r, y + r - size * 0.7, `n = ${n}`, size, s.c), textAt(x + r, y + r + size * 1.4, String(angle).replace(".", ",") + "°", size, s.c));
  return group;
}

// ---- A chart of data typed by the teacher: p its box, data [[name, value]], pie or bars.
const CHART_COLORS = ["#235bf5", "#e44249", "#059675", "#f59e0b", "#7c3aed", "#0891b2", "#db2777", "#65a30d"];
function chartData(text) {
  // "A=5; B=8", "Ali 5, Vali 7" or bare numbers "5 8 3".
  let parts = String(text).split(/;|\n|,\s+/).map((t) => t.trim()).filter(Boolean);
  if (parts.length === 1 && /^[-−\d.,\s]+$/.test(parts[0])) parts = parts[0].split(/\s+|,/).filter(Boolean);
  const out = [];
  for (const part of parts) {
    const m = part.match(/^(.*?)[\s=:]*([-−]?\d+(?:[.,]\d+)?)$/);
    if (!m) return null;
    out.push([m[1].trim().slice(0, 8) || String(out.length + 1), Number(m[2].replace("−", "-").replace(",", "."))]);
  }
  return out.length && out.length <= 12 ? out : null;
}
function chartStats(data) {
  const v = data.map((d) => d[1]).sort((a, b) => a - b),
    half = v.length >> 1;
  return { mean: v.reduce((a, b) => a + b, 0) / v.length, median: v.length % 2 ? v[half] : (v[half - 1] + v[half]) / 2 };
}
const chartNumber = (n) => String(Math.round(n * 100) / 100).replace("-", "−").replace(".", ",");
function chartShape(s, target) {
  // While its place is being dragged there is nothing to show but the place.
  if (!s.data?.length) {
    const [a, b, c = a, d = b] = s.p,
      box = svgNode("rect", { x: Math.min(a, c), y: Math.min(b, d), width: Math.abs(c - a), height: Math.abs(d - b), fill: "none", stroke: s.c, "stroke-width": 2, "stroke-dasharray": "10 8" });
    target.append(box);
    return box;
  }
  const [x, y, u, v] = s.p,
    data = s.data,
    wide = u - x,
    tall = v - y,
    group = svgNode("g", {}),
    size = Math.max(18, Math.min(30, wide / 22));
  target.append(group);
  const path = (d, more) => group.append(svgNode("path", { d, stroke: s.c, "stroke-width": s.w, "stroke-linejoin": "round", fill: "none", ...more }));
  if (s.pie) {
    const total = data.reduce((a, d) => a + Math.max(0, d[1]), 0) || 1,
      r = Math.min(tall / 2, wide * 0.32) - 4,
      cx = x + r + 4,
      cy = y + tall / 2;
    let turned = 0;
    data.forEach(([name, value], i) => {
      const share = Math.max(0, value) / total,
        at = (t, far) => `${(cx + far * Math.sin(t * 2 * Math.PI)).toFixed(2)} ${(cy - far * Math.cos(t * 2 * Math.PI)).toFixed(2)}`,
        color = CHART_COLORS[i % CHART_COLORS.length];
      if (share > 0.999) group.append(svgNode("circle", { cx, cy, r, fill: color }));
      else if (share > 0) path(`M${cx} ${cy}L${at(turned, r)}A${r} ${r} 0 ${share > 0.5 ? 1 : 0} 1 ${at(turned + share, r)}Z`, { fill: color, stroke: "white", "stroke-width": 2 });
      turned += share;
      const row = y + size * 1.2 + i * size * 1.5,
        label = textAt(cx + r + size * 1.8, row, `${name}: ${chartNumber(value)} (${chartNumber(Math.round(share * 1000) / 10)}%)`, size, s.c);
      label.setAttribute("text-anchor", "start");
      group.append(svgNode("rect", { x: cx + r + size * 0.6, y: row - size * 0.75, width: size * 0.8, height: size * 0.8, fill: color }), label);
    });
    return group;
  }
  const high = Math.max(0, ...data.map((d) => d[1])),
    low = Math.min(0, ...data.map((d) => d[1])),
    top = y + size * 1.4,
    foot = v - size * 3,
    Y = (n) => foot - ((n - low) / (high - low || 1)) * (foot - top),
    step = wide / data.length;
  // The mean lies under the numbers, so it never crosses one out.
  const { mean, median } = chartStats(data);
  const meanLine = () => path(`M${x} ${Y(mean)}H${u}`, { "stroke-width": s.w * 0.5, "stroke-dasharray": "10 8" });
  data.forEach(([name, value], i) => {
    const a = x + step * i + step * 0.18,
      b = a + step * 0.64,
      zero = Y(0),
      at = Y(value);
    path(`M${a} ${zero}V${at}H${b}V${zero}Z`, { fill: CHART_COLORS[i % CHART_COLORS.length], stroke: "none" });
    group.append(textAt((a + b) / 2, value < 0 ? at + size : at - size * 0.35, chartNumber(value), size, s.c));
    group.append(textAt((a + b) / 2, Math.max(zero, foot) + size * 1.2, name, size, s.c));
  });
  path(`M${x} ${Y(0)}H${u}M${x} ${top - size}V${foot}`);
  if (data.length > 1) {
    meanLine();
    for (const n of group.querySelectorAll("text")) group.append(n);
    group.append(textAt(x + wide / 2, v - size * 0.2, `o‘rtacha = ${chartNumber(mean)}    mediana = ${chartNumber(median)}`, size, s.c));
  }
  return group;
}

// The room a number line or a unit circle takes, for pictures of them.
function figureBox(s) {
  if (s.k === "chart") return [s.p[0] - 10, s.p[1] - 20, s.p[2] + (s.pie ? 160 : 10), s.p[3] + (s.pie ? 160 : 14)];
  if (s.k === "sector" || s.k === "arc" || s.k === "ngon") return [s.p[0] - 20, s.p[1] - 20, s.p[2] + 20, s.p[3] + 20];
  if (s.k === "axis") return [s.p[0] - 20, s.p[1] - 70, s.p[2] + 20, s.p[1] + 70];
  const { cx, cy, r } = unitParts(s),
    size = Math.max(22, r * 0.13);
  return [cx - r * 1.35, cy - r * 1.35, cx + r * 1.22 + size * 12, cy + r * 1.35];
}

// The length of a side, in squares of the paper, or an unknown.
function lengthMark(s) {
  const [ax, ay, bx, by] = s.p,
    long = Math.hypot(bx - ax, by - ay) || 1;
  // The value stands on the upper side of the segment.
  let nx = (by - ay) / long,
    ny = -(bx - ax) / long;
  if (ny > 0) [nx, ny] = [-nx, -ny];
  return {
    text: s.u ? ["x", "?"][s.u - 1] : String(Math.round((long / CELL) * 10) / 10).replace(".", ","),
    at: [(ax + bx) / 2 + nx * s.w * 5, (ay + by) / 2 + ny * s.w * 5],
  };
}
function lengthShape(s, target) {
  const { text, at } = lengthMark(s),
    node = svgNode("text", {
      x: at[0],
      y: at[1],
      fill: s.c,
      "font-size": s.w * 5.5,
      "font-family": TEXT_FONT,
      "text-anchor": "middle",
      "dominant-baseline": "central",
    });
  node.textContent = text;
  target.append(node);
  return node;
}

// Instruments lie on the page like a real ruler. One cell of the squared paper is 40.
const CELL = 40,
  RULER_WIDE = 76;
function instrument(s, target) {
  const [x, y, u, v] = s.p,
    node = svgNode("g", {
      transform: `translate(${x} ${y}) rotate(${(Math.atan2(v - y, u - x) * 180) / Math.PI})`,
    });
  target.append(node);
  return { node, long: Math.hypot(u - x, v - y) };
}
function mark(node, x, y, text, size = 17) {
  const t = svgNode("text", { x, y, fill: "#334155", "font-size": size, "font-family": TEXT_FONT, "text-anchor": "middle" });
  t.textContent = text;
  node.append(t);
}
// The handle to turn it by and the cross to put it away.
function grips(node, x, closeX, closeY) {
  node.append(
    svgNode("circle", { cx: x, cy: 0, r: 15, fill: "#f59e0b", stroke: "white", "stroke-width": 3 }),
    svgNode("circle", { cx: closeX, cy: closeY, r: 13, fill: "#64748b" }),
    svgNode("path", { d: `M${closeX - 5} ${closeY - 5}l10 10m0 -10l-10 10`, stroke: "white", "stroke-width": 2.5 }),
  );
}
// p is the edge to draw along: from 0 to the far end.
function rulerShape(s, target) {
  const { node, long } = instrument(s, target);
  node.append(svgNode("rect", { x: -14, y: 0, width: long + 28, height: RULER_WIDE, rx: 6, fill: "#fde68a", "fill-opacity": 0.55, stroke: "#b45309", "stroke-width": 1.5 }));
  let d = "";
  for (let i = 0; i * (CELL / 5) <= long; i++) d += `M${i * (CELL / 5)} 0v${i % 5 ? 9 : 18}`;
  node.append(svgNode("path", { d, stroke: "#334155", "stroke-width": 1.2 }));
  for (let i = 0; i * CELL <= long; i++) mark(node, i * CELL, 36, i);
  mark(node, long / 2, RULER_WIDE - 14, "katak", 15);
  grips(node, long, 16, RULER_WIDE - 18);
  return node;
}
// p is the centre and the end of the base line.
function protractorShape(s, target) {
  const { node, long: r } = instrument(s, target),
    at = (deg, far) => [far * Math.cos((deg * Math.PI) / 180), -far * Math.sin((deg * Math.PI) / 180)];
  node.append(svgNode("path", { d: `M${-r} 0A${r} ${r} 0 0 1 ${r} 0Z`, fill: "#bae6fd", "fill-opacity": 0.4, stroke: "#0369a1", "stroke-width": 1.5 }));
  let d = "";
  for (let deg = 0; deg <= 180; deg += 5) d += "M" + at(deg, r).join(" ") + "L" + at(deg, r - (deg % 10 ? 9 : 17)).join(" ");
  for (const deg of [30, 60, 90, 120, 150]) d += "M0 0L" + at(deg, r * 0.6).join(" ");
  node.append(svgNode("path", { d, stroke: "#334155", "stroke-width": 1, fill: "none" }));
  for (let deg = 0; deg <= 180; deg += 30) {
    const [x, y] = at(deg, r - 32);
    mark(node, x, y + (deg % 180 ? 6 : -4), deg, 16);
  }
  node.append(svgNode("circle", { r: 5, fill: "#e11d48" }));
  grips(node, r, 0, -r * 0.3);
  return node;
}
// Pictures and typed text are strokes too: two corners, so that the lasso, undo and
// live sync treat them like handwriting. The host page provides fillPicture().
function pictureShape(s, target) {
  const [x, y, u, v] = s.p;
  const node = svgNode("image", {
    x: Math.min(x, u),
    y: Math.min(y, v),
    width: Math.abs(u - x),
    height: Math.abs(v - y),
    preserveAspectRatio: "none",
  });
  node.dataset.aid = s.aid;
  fillPicture(node, s.aid);
  target.append(node);
  return node;
}
const TEXT_FONT = 'system-ui, "Segoe UI", Roboto, Arial, sans-serif',
  TEXT_LINE = 1.25;
function textShape(s, target) {
  const node = svgNode("text", {
    fill: s.c,
    "font-size": s.w,
    "font-family": TEXT_FONT,
  });
  node.style.whiteSpace = "pre";
  String(s.text)
    .split("\n")
    .forEach((line, i) => {
      const span = svgNode("tspan", {
        x: s.p[0],
        y: s.p[1] + s.w * (0.95 + i * TEXT_LINE),
      });
      span.textContent = line;
      node.append(span);
    });
  target.append(node);
  return node;
}

// Paper. page.grid is true (squares), "lines", "dots", "axes" or false (plain).
let papers = 0;
// The black pen, as the pen row, solids and graphs write it. On a dark sheet it shows as chalk.
const BLACK_INK = "#182c50",
  CHALK = "#f4f6fb";
const darkTone = (tone) =>
  !!tone && [0.299, 0.587, 0.114].reduce((sum, k, i) => sum + k * parseInt(tone.substr(1 + i * 2, 2), 16), 0) < 128;
function drawPaper(a, target) {
  target.replaceChildren();
  const h = a.h || 900,
    kind = a.grid;
  // Only our own sheets have paper to choose: a PDF page or a picture brings its own.
  if (a.aid) return;
  // The colour of the sheet.
  if (a.tone)
    target.append(svgNode("rect", { width: 1600, height: h, fill: a.tone }));
  const dark = darkTone(a.tone);
  if (dark) {
    // A rule inside the drawing itself, so that copies of it (thumbnails, video) look the same.
    // The strokes keep their colour: only the look changes, and it returns with a light sheet.
    const chalk = svgNode("style", { class: "chalk" });
    chalk.textContent = [
      ["stroke", BLACK_INK, CHALK], ["fill", BLACK_INK, CHALK],
      ["fill", "rgb(24,44,80)", CHALK], ["stroke", "white", a.tone],
    ].map(([what, from, to]) => `svg:has(.chalk) [${what}="${from}"]{${what}:${to}}`).join("") +
      SpaceMath.chalked()
        .map(([from, to]) => ["stroke", "fill"].map((what) => `svg:has(.chalk) .spaceFig [${what}="${from}"]{${what}:${to}}`).join(""))
        .join("");
    // Round handles and instruments keep their white rim.
    target.append(chalk);
  }
  if (!kind) return;
  const id = "paper-" + ++papers,
    tall = kind === "lines" ? 60 : 40;
  const pattern = svgNode("pattern", {
    id,
    width: 40,
    height: tall,
    patternUnits: "userSpaceOnUse",
  });
  pattern.append(
    kind === "dots"
      ? svgNode("circle", { cx: 20, cy: 20, r: 2.6, fill: dark ? "rgba(255,255,255,.35)" : "#b4c3dc" })
      : svgNode("path", {
          d: kind === "lines" ? "M0 60H40" : "M40 0H0V40",
          fill: "none",
          stroke: dark ? "rgba(255,255,255," + (kind === "lines" ? ".24)" : ".13)") : kind === "lines" ? "#b9c9e4" : "#ced9ec",
          "stroke-width": kind === "lines" ? 3 : 1.5,
        }),
  );
  target.append(
    pattern,
    svgNode("rect", { width: 1600, height: h, fill: "url(#" + id + ")" }),
  );
  if (kind === "axes") {
    const { lines, numbers } = axesOf(h);
    target.append(
      svgNode("path", {
        d: lines.map(([x, y, u, v]) => `M${x} ${y}L${u} ${v}`).join(""),
        stroke: dark ? "#c3cde0" : "#5a6c8c",
        "stroke-width": 2.5,
        fill: "none",
        "stroke-linecap": "round",
      }),
    );
    for (const [x, y, text] of numbers) {
      const n = svgNode("text", {
        x,
        y,
        "font-size": 21,
        "font-family": TEXT_FONT,
        fill: dark ? "#c3cde0" : "#5a6c8c",
        "text-anchor": "middle",
      });
      n.textContent = text;
      target.append(n);
    }
  }
}
// One unit is two squares. The origin lies on the grid.
function axesOf(h) {
  const X = 800,
    Y = Math.round(h / 80) * 40,
    lines = [
      [20, Y, 1580, Y],
      [1560, Y - 9, 1580, Y],
      [1560, Y + 9, 1580, Y],
      [X, h - 15, X, 15],
      [X - 9, 35, X, 15],
      [X + 9, 35, X, 15],
    ],
    numbers = [
      [1572, Y - 18, "x"],
      [X + 24, 32, "y"],
      [X - 16, Y + 27, "0"],
    ];
  for (let i = 1; X + i * 80 < 1545; i++)
    for (const s of [-1, 1]) {
      const x = X + s * i * 80;
      lines.push([x, Y - 7, x, Y + 7]);
      numbers.push([x, Y + 31, s < 0 ? "−" + i : "" + i]);
    }
  for (let i = 1; i * 80 < Math.min(Y, h - Y) - 45; i++)
    for (const s of [-1, 1]) {
      const y = Y - s * i * 80;
      lines.push([X - 7, y, X + 7, y]);
      numbers.push([X - 25, y + 7, s < 0 ? "−" + i : "" + i]);
    }
  return { lines, numbers };
}

const solidNames = new Map([
  ["space-perp", "Perpendikulyar va og‘ma"],
  ["space-three", "Uch perpendikulyar"],
  ["space-pierce", "Chiziq tekislikni kesadi"],
  ["space-dihedral", "Ikki yoqli burchak"],
  ["space-cross", "Kesishuvchi tekisliklar"],
  ["space-parallel", "Parallel tekisliklar"],
  ["space-skew", "Ayqash to‘g‘ri chiziqlar"],
  ["space-axes", "Koordinata o‘qlari"],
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
const solidSwatches = ["#5499fc", "#2bbd9e", "#9f7bf5", "#fca443", "#f67a80"];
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

// Numbers of solved problems. size is the height of a mark in page units.
function drawMarks(a, target, size) {
  target.replaceChildren();
  const k = size / 40,
    h = a.h || 900;
  for (const note of a.notes || []) {
    const label = String(note.label),
      w = 34 + label.length * 13;
    const g = svgNode("g", {
      transform: `translate(${limit(note.x, (w * k) / 2, 1600 - (w * k) / 2)} ${limit(note.y, 20 * k, h - 20 * k)}) scale(${k})`,
    });
    g.dataset.note = note.id;
    const text = svgNode("text", {
      y: 8,
      "text-anchor": "middle",
      "font-size": 23,
      "font-weight": 700,
      "font-family": TEXT_FONT,
      fill: "white",
    });
    text.textContent = label;
    g.append(
      svgNode("rect", {
        x: -w / 2,
        y: -20,
        width: w,
        height: 40,
        rx: 20,
        fill: "#3159e9",
        stroke: "white",
        "stroke-width": 3,
      }),
      text,
    );
    target.append(g);
  }
}

// The visible part of a page in page units: [x, y, width, height].
// view is [zoom, x, y, w, h]. x and y say how far the visible part has moved within
// its range (0 to 1), w and h are its share of the page.
function visible(a) {
  const [z = 1, x = 0.5, y = 0.5, w = 1 / z, h = 1 / z] = a.view || [],
    H = a.h || 900;
  return [(1 - w) * 1600 * x, (1 - h) * H * y, 1600 * w, H * h];
}
// Positions a full-page layer behind an SVG that shows only a part of the page.
function placeUnder(node, a) {
  const [x, y, w, h] = visible(a);
  node.style.left = (-100 * x) / w + "%";
  node.style.top = (-100 * y) / h + "%";
  node.style.width = 160000 / w + "%";
  node.style.height = (100 * (a.h || 900)) / h + "%";
}
