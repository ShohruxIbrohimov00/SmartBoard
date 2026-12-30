"use strict";
// Function graphs. A graph is an object on a page, stored like a picture: a stroke
// { k: "graph", p: [x, y, X, Y], g: { f: [formula], p: { a: 1 }, v: [x, y, span], pts } }
// where x, y in v is the middle of the view and span is how many units fit across.
// So it lies on any page or solution window, and students, recordings and links show it.
const GRAPH_COLORS = ["#2563eb", "#dc2626", "#059669", "#7c3aed"];
const GRAPH_FUNCS = {
  sin: Math.sin, cos: Math.cos, tan: Math.tan, tg: Math.tan,
  ctg: (x) => 1 / Math.tan(x), cot: (x) => 1 / Math.tan(x),
  asin: Math.asin, arcsin: Math.asin, acos: Math.acos, arccos: Math.acos,
  atan: Math.atan, arctg: Math.atan,
  sqrt: Math.sqrt, abs: Math.abs, ln: Math.log, lg: Math.log10, log: Math.log10,
  exp: Math.exp,
  arcctg: (x) => Math.PI / 2 - Math.atan(x), arccot: (x) => Math.PI / 2 - Math.atan(x),
  sec: (x) => 1 / Math.cos(x), cosec: (x) => 1 / Math.sin(x), csc: (x) => 1 / Math.sin(x),
  arcsec: (x) => Math.acos(1 / x), arccosec: (x) => Math.asin(1 / x),
  // These two are written with their degree or base: root_3(x), log_2(x).
  root: null,
};
const nthRoot = (x, n) =>
  x < 0 && Math.abs(n % 2) === 1 ? -Math.pow(-x, 1 / n) : Math.pow(x, 1 / n);

// Turns a formula into { fn(x, params), params }. Nothing is ever run as code.
function compileFormula(source) {
  const s = source
    .toLowerCase()
    .replace(/²/g, "^2")
    .replace(/³/g, "^3")
    .replace(/[−–]/g, "-")
    .replace(/[×·]/g, "*")
    .replace(/[:÷]/g, "/")
    .replace(/π/g, "pi")
    .replace(/∛/g, "root_3 ")
    .replace(/√/g, "sqrt")
    .replace(/,/g, ".")
    .replace(/\s+/g, " ")
    .replace(/^\s*(y|[fg]\s*\(\s*x\s*\))\s*=/, "");
  if (s.length > 100) throw Error("Formula juda uzun");
  if (s.includes("=")) throw Error("Faqat y = … ko‘rinishida yozing");
  const names = Object.keys(GRAPH_FUNCS).sort((a, b) => b.length - a.length);
  const tokens = [];
  for (let i = 0; i < s.length; ) {
    const rest = s.slice(i);
    let m;
    if (rest[0] === " ") i++;
    else if ((m = /^(\d+(\.\d*)?|\.\d+)/.exec(rest))) {
      tokens.push({ num: +m[0] });
      i += m[0].length;
    } else if (/^[a-z]/.test(rest)) {
      const name = names.find((n) => rest.startsWith(n)) || (rest.startsWith("pi") ? "pi" : rest[0]);
      tokens.push({ name });
      i += name.length;
    } else if ("+-*/^()|_".includes(rest[0])) {
      tokens.push({ op: rest[0] });
      i++;
    } else throw Error("Tushunarsiz belgi: " + rest[0]);
  }
  const params = new Set();
  let at = 0,
    bars = 0;
  const is = (op) => tokens[at]?.op === op;
  const eat = (op) => {
    if (!is(op)) throw Error(op === ")" ? "Qavs yopilmagan" : "Formula tugallanmagan");
    at++;
  };
  // "2x", "a(x+1)" and "3 sin x" multiply without a sign.
  const follows = () => {
    const t = tokens[at];
    return !!t && (t.name !== undefined || t.op === "(" || (t.op === "|" && !bars));
  };
  function expr() {
    let left = term();
    while (is("+") || is("-")) {
      const minus = tokens[at++].op === "-",
        a = left,
        b = term();
      left = minus ? (x, p) => a(x, p) - b(x, p) : (x, p) => a(x, p) + b(x, p);
    }
    return left;
  }
  function term() {
    let left = unary();
    for (;;) {
      const a = left;
      if (is("*") || is("/")) {
        const divide = tokens[at++].op === "/",
          b = unary();
        left = divide ? (x, p) => a(x, p) / b(x, p) : (x, p) => a(x, p) * b(x, p);
      } else if (follows()) {
        const b = power();
        left = (x, p) => a(x, p) * b(x, p);
      } else return left;
    }
  }
  function unary() {
    if (is("+")) return at++, unary();
    if (!is("-")) return power();
    at++;
    const a = unary();
    return (x, p) => -a(x, p);
  }
  function raise(base) {
    if (!is("^")) return base;
    at++;
    const up = unary();
    return (x, p) => Math.pow(base(x, p), up(x, p));
  }
  function power() {
    return raise(atom());
  }
  function atom() {
    const t = tokens[at++];
    if (!t) throw Error("Formula tugallanmagan");
    if (t.num !== undefined) return () => t.num;
    if (t.op === "(") {
      const inside = expr();
      eat(")");
      return inside;
    }
    if (t.op === "|") {
      bars++;
      const inside = expr();
      bars--;
      eat("|");
      return (x, p) => Math.abs(inside(x, p));
    }
    if (t.name === undefined) throw Error("Formulada xato bor");
    if (t.name === "x") return (x) => x;
    if (t.name === "pi") return () => Math.PI;
    if (t.name === "e") return () => Math.E;
    if (t.name in GRAPH_FUNCS) {
      let f = GRAPH_FUNCS[t.name],
        low = null;
      if ((t.name === "log" || t.name === "root") && is("_")) {
        at++;
        low = atom();
      } else if (t.name === "root") throw Error("Ildiz darajasi kerak: root_3(x)");
      // sin^2 x means (sin x)^2.
      let n = null;
      if (is("^")) {
        at++;
        n = atom();
      }
      let arg;
      if (is("(")) arg = atom();
      else {
        // sin 2x is the sine of the whole product.
        arg = power();
        while (tokens[at]?.name !== undefined && !(tokens[at].name in GRAPH_FUNCS)) {
          const a = arg,
            b = power();
          arg = (x, p) => a(x, p) * b(x, p);
        }
      }
      const value = !low
        ? (x, p) => f(arg(x, p))
        : t.name === "root"
          ? (x, p) => nthRoot(arg(x, p), low(x, p))
          : (x, p) => Math.log(arg(x, p)) / Math.log(low(x, p));
      return n ? (x, p) => Math.pow(value(x, p), n(x, p)) : value;
    }
    if (t.name === "y") throw Error("y faqat chap tomonda bo‘ladi: y = …");
    params.add(t.name);
    return (x, p) => p[t.name] ?? 1;
  }
  const fn = expr();
  if (at < tokens.length) throw Error(is(")") ? "Ortiqcha qavs" : "Formulada xato bor");
  return { fn, params: [...params] };
}

const compiled = new Map();
function formula(source) {
  if (!compiled.has(source)) {
    if (compiled.size > 200) compiled.clear();
    try {
      compiled.set(source, compileFormula(source));
    } catch (e) {
      compiled.set(source, { error: e.message });
    }
  }
  return compiled.get(source);
}

const graphNumber = (n) => String(Math.round(n * 100) / 100 || 0).replace("-", "−");
function niceStep(min) {
  const ten = Math.pow(10, Math.floor(Math.log10(min)));
  return ten * [1, 2, 5, 10].find((k) => k * ten >= min);
}

// Where f crosses zero between samples. A jump through infinity is not a root.
function graphRoots(f, xs, ys) {
  const found = [];
  for (let i = 1; i < xs.length; i++) {
    let a = xs[i - 1],
      b = xs[i],
      u = ys[i - 1];
    if (u === 0 && ys[i] !== 0) found.push(a);
    if (!(u * ys[i] < 0)) continue;
    for (let n = 0; n < 50; n++) {
      const m = (a + b) / 2,
        v = f(m);
      if (u * v <= 0) b = m;
      else (a = m), (u = v);
    }
    if (Math.abs(f(a)) < 1e-4) found.push(a);
  }
  return found;
}
function graphTurns(f, xs, ys) {
  const found = [];
  let way = 0,
    from = 0;
  for (let i = 1; i < xs.length; i++) {
    const d = ys[i] - ys[i - 1];
    if (!Number.isFinite(d)) way = 0;
    if (!Number.isFinite(d) || Math.abs(d) < 1e-12) continue;
    if (way && Math.sign(d) !== way) {
      let a = xs[from],
        b = xs[i];
      for (let n = 0; n < 60; n++) {
        const l = a + (b - a) / 3,
          r = b - (b - a) / 3;
        if (way * f(l) < way * f(r)) a = l;
        else b = r;
      }
      const top = f(a);
      // Next to a pole the values run away instead of turning.
      if (Math.abs(top - ys[i - 1]) <= Math.abs(d) * 2 + 1e-9) found.push(a);
    }
    way = Math.sign(d);
    from = i - 1;
  }
  return found;
}

// Simpson's rule. Two finenesses that disagree mean a pole inside: no number then.
function integrate(f, a, b) {
  const sum = (n) => {
    const h = (b - a) / n;
    let s = f(a) + f(b);
    for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * f(a + i * h);
    return (s * h) / 3;
  };
  const rough = sum(1000),
    fine = sum(2000);
  return Number.isFinite(fine) && Math.abs(fine - rough) <= 1e-3 * (1 + Math.abs(fine)) ? fine : null;
}
// Where an area is most likely wanted: between the first two places the curves meet.
function areaLimits(g) {
  const read = (g.f || []).filter((s) => String(s).trim()).map((s) => formula(String(s))).filter((c) => !c.error);
  if (!read.length) return [0, 2];
  const [one, two] = read,
    gap = (x) => one.fn(x, g.p) - (two ? two.fn(x, g.p) : 0),
    xs = Array.from({ length: 401 }, (_, i) => -10 + i * 0.05),
    found = graphRoots(gap, xs, xs.map(gap)).map((x) => Math.round(x * 100) / 100);
  return found.length > 1 ? [found[0], found[1]] : [0, 2];
}
// The plot is drawn W = 800 wide and then scaled into its window, like a picture.
const GRAPH_W = 800,
  GRAPH_BADGE = 72; // A folded graph, in page units.
function graphView(g) {
  const [x = 0, y = 0, span = 14] = g.v || [];
  return [x, y, limit(span || 14, 0.4, 400)];
}
function drawPlot(g, h, target) {
  const { f = [], p = {}, pts } = g,
    [cx, cy, span] = graphView(g),
    W = GRAPH_W,
    unit = W / span,
    X = (x) => W / 2 + (x - cx) * unit,
    Y = (y) => h / 2 - (y - cy) * unit,
    left = cx - span / 2,
    right = cx + span / 2,
    low = cy - h / 2 / unit,
    high = cy + h / 2 / unit;
  const add = (name, attrs) => {
    const n = svgNode(name, attrs);
    target.append(n);
    return n;
  };
  const text = (x, y, content, attrs = {}) => {
    add("text", {
      x,
      y,
      "font-size": 19,
      "font-family": TEXT_FONT,
      fill: "#5a6c8c",
      "text-anchor": "middle",
      stroke: "white",
      "stroke-width": 5,
      "paint-order": "stroke",
      ...attrs,
    }).textContent = content;
  };
  const step = niceStep(46 / unit),
    marks = (from, to) => {
      const list = [];
      for (let i = Math.ceil(from / step); i * step <= to && list.length < 200; i++)
        list.push(i * step);
      return list;
    };
  const xMarks = marks(left, right),
    yMarks = marks(low, high);
  add("path", {
    d:
      xMarks.map((x) => `M${X(x)} 0V${h}`).join("") +
      yMarks.map((y) => `M0 ${Y(y)}H${W}`).join(""),
    stroke: "#dbe3f1",
    "stroke-width": 1.5,
    fill: "none",
  });
  const axisX = limit(X(0), 0, W),
    axisY = limit(Y(0), 0, h);
  add("path", {
    d: `M0 ${axisY}H${W}M${axisX} 0V${h}M${W - 16} ${axisY - 8}L${W} ${axisY}L${W - 16} ${axisY + 8}M${axisX - 9} 18L${axisX} 0L${axisX + 9} 18`,
    stroke: "#475a7d",
    "stroke-width": 2.5,
    fill: "none",
  });
  for (const x of xMarks)
    if (Math.abs(x) > step / 2 && X(x) > 25 && X(x) < W - 30)
      text(X(x), limit(axisY + 28, 22, h - 8), graphNumber(x));
  for (const y of yMarks)
    if (Math.abs(y) > step / 2 && Y(y) > 30 && Y(y) < h - 12)
      text(limit(axisX - 10, 46, W - 8), Y(y) + 7, graphNumber(y), { "text-anchor": "end" });
  text(axisX - 14, axisY + 28, "0");
  text(W - 14, limit(axisY - 16, 22, h - 8), "x");
  text(limit(axisX + 22, 14, W - 14), 24, "y");

  const curves = [],
    signs = g.op || [];
  f.slice(0, GRAPH_COLORS.length).forEach((source, i) => {
    const c = formula(String(source));
    if (!String(source).trim() || c.error) return;
    const fn = (x) => c.fn(x, p),
      xs = [],
      ys = [];
    let d = "",
      last = null;
    for (let sx = 0; sx <= W; sx += 1) {
      const x = cx + (sx - W / 2) / unit,
        y = fn(x),
        sy = Y(y);
      xs.push(x);
      ys.push(y);
      if (!Number.isFinite(sy)) {
        last = null;
        continue;
      }
      const jump = last !== null && Math.abs(sy - last) > h,
        off = last !== null && ((sy < -50 && last < -50) || (sy > h + 50 && last > h + 50));
      d += (last === null || jump || off ? "M" : "L") + sx + " " + limit(sy, -h, 2 * h).toFixed(1);
      last = sy;
    }
    const sign = signs[i] || "=",
      strict = sign === ">" || sign === "<";
    if (sign !== "=") {
      // The half-plane of an inequality, run by run where the function exists.
      const edge = sign === ">" || sign === "≥" ? -10 : h + 10;
      let fill = "",
        run = [];
      const close = () => {
        if (run.length > 1) fill += `M${run[0][0]} ${edge}` + run.map(([a, b]) => `L${a} ${b.toFixed(1)}`).join("") + `L${run.at(-1)[0]} ${edge}Z`;
        run = [];
      };
      ys.forEach((y, sx) => (Number.isFinite(y) ? run.push([sx, limit(Y(y), -10, h + 10)]) : close()));
      close();
      add("path", { d: fill, fill: GRAPH_COLORS[i], "fill-opacity": 0.16, stroke: "none" });
    }
    add("path", {
      d,
      "stroke-dasharray": strict ? "14 10" : "none",
      stroke: GRAPH_COLORS[i],
      "stroke-width": 4,
      "stroke-linejoin": "round",
      "stroke-linecap": "round",
      fill: "none",
    });
    curves.push({ fn, xs, ys, color: GRAPH_COLORS[i] });
  });

  if (g.area && curves.length) {
    // Between the first two curves, or between the only one and the x axis.
    const [a, b] = [...g.area].sort((m, n) => m - n),
      top = curves[0].fn,
      bottom = curves[1]?.fn || (() => 0);
    let fill = "",
      back = "";
    for (let i = 0; i <= 200; i++) {
      const x = a + ((b - a) * i) / 200,
        u = top(x),
        v = bottom(x);
      if (!Number.isFinite(u) || !Number.isFinite(v)) continue;
      fill += `${fill ? "L" : "M"}${X(x).toFixed(1)} ${limit(Y(u), -10, h + 10).toFixed(1)}`;
      back = `L${X(x).toFixed(1)} ${limit(Y(v), -10, h + 10).toFixed(1)}` + back;
    }
    if (fill) add("path", { d: fill + back + "Z", fill: "#f59e0b", "fill-opacity": 0.32, stroke: "#d97706", "stroke-width": 2 });
    const gap = (x) => top(x) - bottom(x),
      signed = integrate(gap, a, b),
      area = integrate((x) => Math.abs(gap(x)), a, b),
      shown = area === null ? "aniqlanmagan" : "S = " + graphNumber(area) + (!curves[1] && (Math.abs(area - signed) > 0.005) ? "    ∫ = " + graphNumber(signed) : "");
    text(W - 14, h - 14 - (g.table ? 40 * (curves.length + 1) : 0), `x ∈ [${graphNumber(a)}; ${graphNumber(b)}]    ${shown}`, { "text-anchor": "end", "font-size": 26, fill: "#92400e" });
  }

  if (pts) {
    const points = [];
    const put = (x, y, color) => {
      if (!Number.isFinite(y) || x < left || x > right || y < low || y > high) return;
      if (points.length < 40 && points.every((o) => Math.hypot(X(o.x) - X(x), Y(o.y) - Y(y)) > 9))
        points.push({ x, y, color });
    };
    curves.forEach((c, i) => {
      for (const x of graphRoots(c.fn, c.xs, c.ys)) put(x, 0, c.color);
      for (const x of graphTurns(c.fn, c.xs, c.ys)) put(x, c.fn(x), c.color);
      put(0, c.fn(0), c.color);
      for (const other of curves.slice(i + 1)) {
        const gap = (x) => c.fn(x) - other.fn(x);
        for (const x of graphRoots(gap, c.xs, c.ys.map((y, n) => y - other.ys[n])))
          put(x, c.fn(x), "#111827");
      }
    });
    for (const o of points)
      add("circle", { cx: X(o.x), cy: Y(o.y), r: 7, fill: o.color, stroke: "white", "stroke-width": 2.5 });
    // Each label takes the first free side of its point. Many would only hide each other.
    const taken = [];
    for (const o of points.length <= 12 ? points : []) {
      const label = `(${graphNumber(o.x)}; ${graphNumber(o.y)})`,
        wide = label.length * 10,
        x = X(o.x),
        y = Y(o.y);
      const spots = [[x + 12, y - 12], [x + 12, y + 30], [x - wide - 12, y - 12], [x - wide - 12, y + 30], [x + 12, y - 40], [x - wide - 12, y + 58]];
      const spot = spots.find(([l, b]) => taken.every(([u, v, w]) => l > u + w || u > l + wide || Math.abs(b - v) > 24));
      if (!spot) continue;
      taken.push([...spot, wide]);
      text(...spot, label, { "text-anchor": "start", fill: "#1f2937", "font-size": 21 });
    }
  }

  if (g.table && curves.length) {
    const [start, by] = g.table,
      rows = [null, ...curves],
      top = h - 40 * rows.length - 8;
    add("rect", { x: 8, y: top, width: 96 + 7 * 90, height: 40 * rows.length, fill: "white", stroke: "#64748b", "stroke-width": 2 });
    add("path", { d: rows.map((_, i) => (i ? `M8 ${top + 40 * i}h${96 + 630}` : "")).join("") + Array.from({ length: 7 }, (_, i) => `M${104 + 90 * i} ${top}v${40 * rows.length}`).join(""), stroke: "#cbd5e1", "stroke-width": 1.5, fill: "none" });
    rows.forEach((c, r) => {
      const y = top + 40 * r + 28,
        color = c ? c.color : "#1f2937";
      text(56, y, c ? (curves.length > 1 ? "y" + "₁₂₃₄"[r - 1] : "y") : "x", { fill: color, "font-size": 22, "font-weight": 700 });
      for (let i = 0; i < 7; i++) {
        const x = start + i * by,
          v = c ? c.fn(x) : x;
        text(149 + 90 * i, y, Number.isFinite(v) ? graphNumber(v) : "—", { fill: color, "font-size": 21 });
      }
    });
  }

  // The formulas in the corner, so that students read what they see.
  let row = 0;
  f.slice(0, GRAPH_COLORS.length).forEach((source, i) => {
    const c = formula(String(source));
    if (!String(source).trim() || c.error) return;
    const values = c.params.map((n) => `${n} = ${graphNumber(p[n] ?? 1)}`).join(", ");
    const shown = String(source)
      .replace(/^\s*(y|[fg]\s*\(\s*x\s*\))\s*=/i, "")
      .trim()
      .replace(/log_(\d)/g, (_, d) => "log" + "₀₁₂₃₄₅₆₇₈₉"[d])
      .replace(/root_3/g, "∛")
      .replace(/sqrt/g, "√")
      .replace(/pi/g, "π")
      .replace(/\^2/g, "²")
      .replace(/\^3/g, "³")
      .replace(/\*/g, "·")
      .replace(/-/g, "−");
    text(14, 32 + row++ * 34, "y " + ((g.op || [])[i] || "=") + " " + shown + (values ? "    (" + values + ")" : ""), {
      "text-anchor": "start",
      "font-size": 25,
      fill: GRAPH_COLORS[i],
    });
  });
}

// The window of a graph, or the badge it folds into.
function graphShape(s, target) {
  const [x, y, u, v] = s.p,
    wide = Math.max(1, Math.abs(u - x)),
    tall = Math.max(1, Math.abs(v - y)),
    folded = !!s.g?.min,
    w = folded ? 72 : GRAPH_W,
    h = folded ? 72 : Math.max(100, Math.round((GRAPH_W * tall) / wide));
  const node = svgNode("g", {}),
    frame = svgNode("svg", {
      x: Math.min(x, u),
      y: Math.min(y, v),
      width: wide,
      height: tall,
      viewBox: `0 0 ${w} ${h}`,
      preserveAspectRatio: "none",
    });
  if (folded)
    frame.append(
      svgNode("rect", { x: 3, y: 3, width: 66, height: 66, rx: 16, fill: "#334155" }),
      svgNode("path", { d: "M18 14V56H60", fill: "none", stroke: "#94a3b8", "stroke-width": 3, "stroke-linecap": "round" }),
      svgNode("path", { d: "M24 22Q38 76 58 20", fill: "none", stroke: "white", "stroke-width": 4.5, "stroke-linecap": "round" }),
    );
  else {
    const plot = svgNode("svg", { x: 0, y: 0, width: GRAPH_W, height: h });
    frame.append(svgNode("rect", { width: GRAPH_W, height: h, fill: "white" }), plot);
    drawPlot(s.g || {}, h, plot);
    frame.append(svgNode("rect", { width: GRAPH_W, height: h, fill: "none", stroke: "#64748b", "stroke-width": 2.5 }));
  }
  node.dataset.graph = s.id;
  node.append(frame);
  target.append(node);
  return node;
}
