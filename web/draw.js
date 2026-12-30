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
    case "line":
      attrs.d = "M" + x + " " + y + "L" + u + " " + v;
      break;
    default:
      attrs.d = "M" + p.join(" ") + (p.length === 2 ? "l.1 0" : "");
      if (s.k === "marker") attrs.opacity = 0.32;
  }
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  target.append(node);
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
