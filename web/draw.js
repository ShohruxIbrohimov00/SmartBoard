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
  if (s.k === "measure") return measureShape(s, target);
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
function drawPaper(a, target) {
  target.replaceChildren();
  const h = a.h || 900,
    kind = a.grid;
  // Only our own sheets have paper to choose: a PDF page or a picture brings its own.
  if (a.aid) return;
  // The colour of the sheet.
  if (a.tone)
    target.append(svgNode("rect", { width: 1600, height: h, fill: a.tone }));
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
      ? svgNode("circle", { cx: 20, cy: 20, r: 2.6, fill: "#b4c3dc" })
      : svgNode("path", {
          d: kind === "lines" ? "M0 60H40" : "M40 0H0V40",
          fill: "none",
          stroke: kind === "lines" ? "#b9c9e4" : "#ced9ec",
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
        stroke: "#5a6c8c",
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
        fill: "#5a6c8c",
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
