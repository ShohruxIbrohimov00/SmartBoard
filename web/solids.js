"use strict";
// Geometry of solids and their drawing as SVG. No dependencies.
// A solid on a page: { kind, x, y, size, rx, ry, color, hidden } and, optionally,
//   show: { name: 1 | 2 }  what is drawn in it (see features),
//   open: 0..1             how far it is unfolded,
//   seg:  [[p, q], ...]    segments between named points,
//   cut:  [p, q, r]        a section through three named points.
const SpaceMath = (() => {
  const TAU = Math.PI * 2;
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
    sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
    mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k],
    dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
    cross = (a, b) => [
      a[1] * b[2] - a[2] * b[1],
      a[2] * b[0] - a[0] * b[2],
      a[0] * b[1] - a[1] * b[0],
    ],
    len = (a) => Math.hypot(...a),
    unit = (a) => mul(a, 1 / (len(a) || 1)),
    mix = (a, b, t) => add(a, mul(sub(b, a), t)),
    mean = (list) => mul(list.reduce(add), 1 / list.length);
  const same = (a, b, e = 1e-6) => len(sub(a, b)) < e;
  // Rotation about the line through p along the unit vector u.
  function spin(v, p, u, angle) {
    const w = sub(v, p),
      c = Math.cos(angle),
      s = Math.sin(angle);
    return add(
      p,
      add(add(mul(w, c), mul(cross(u, w), s)), mul(u, dot(u, w) * (1 - c))),
    );
  }

  // --- Shapes. y is up. ---
  const ring = (n, r, y, turn = Math.PI / n) =>
    Array.from({ length: n }, (_, i) => {
      const a = (i * TAU) / n + turn;
      return [r * Math.sin(a), y, r * Math.cos(a)];
    });
  // Faces of the convex hull: every plane through three points that has all on one side.
  function hull(pts) {
    const faces = [];
    const n = pts.length;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++)
        for (let k = j + 1; k < n; k++) {
          if (faces.some((f) => [i, j, k].every((v) => f.ids.includes(v)))) continue;
          let u = cross(sub(pts[j], pts[i]), sub(pts[k], pts[i]));
          if (len(u) < 1e-9) continue;
          u = unit(u);
          const d = pts.map((p) => dot(u, sub(p, pts[i])));
          const up = d.some((x) => x > 1e-6),
            down = d.some((x) => x < -1e-6);
          if (up && down) continue;
          if (up) u = mul(u, -1);
          const ids = d.flatMap((x, v) => (Math.abs(x) < 1e-6 ? [v] : []));
          const c = mean(ids.map((v) => pts[v])),
            a = unit(sub(pts[ids[0]], c)),
            b = cross(u, a),
            angle = (v) => Math.atan2(dot(sub(pts[v], c), b), dot(sub(pts[v], c), a));
          ids.sort((x, y) => angle(x) - angle(y));
          faces.push({ ids, n: u });
        }
    return faces;
  }
  const quad = (w, h, d, lean = 0) =>
    [-1, 1].flatMap((y) =>
      [
        [-1, 1],
        [1, 1],
        [1, -1],
        [-1, -1],
      ].map(([x, z]) => [(x * w) / 2 + (lean * y * h) / 2, (y * h) / 2, (z * d) / 2]),
    );
  const G = (1 + Math.sqrt(5)) / 2;
  const signs = (list) =>
    list.flatMap(([a, b, c]) => {
      const out = [];
      for (const x of a ? [-a, a] : [0])
        for (const y of b ? [-b, b] : [0])
          for (const z of c ? [-c, c] : [0]) out.push([x, y, z]);
      return out;
    });
  // --- Figures of space: planes and lines with named points, for theorems rather than volumes.
  // Each is small data: points, planes (four corners), lines, right angles and marked angles.
  // A name that begins with "_" is a point without a letter.
  const flat = (y, x = 1.2, z = 0.9) => [[-x, y, z], [x, y, z], [x, y, -z], [-x, y, -z]];
  const DIHEDRAL = [Math.cos(0.95), Math.sin(0.95)];
  const FIGURES_3D = {
    perp: () => ({
      points: { A: [-0.5, 1.3, 0], O: [-0.5, 0, 0], B: [0.75, 0, 0.45] },
      planes: [flat(0)],
      names: [[[0.98, 0, -0.7], "α"]],
      lines: ["AO", "AB", "OB"],
      right: ["OAB"],
      arcs: [["B", "O", "A"]],
      measure: "To‘g‘ri chiziq va tekislik orasida",
    }),
    three: () => ({
      points: { A: [-0.6, 1.3, 0], O: [-0.6, 0, 0], B: [0.45, 0, 0], C: [0.45, 0, -0.75], D: [0.45, 0, 0.75] },
      planes: [flat(0)],
      names: [[[0.98, 0, -0.7], "α"]],
      lines: ["AO", "AB", "OB", "CD"],
      right: ["OAB", "BOD", "BAC"],
      arcs: [["B", "O", "A"]],
      measure: "To‘g‘ri chiziq va tekislik orasida",
    }),
    pierce: () => ({
      points: { P: [-0.75, 1.1, 0.25], O: [0, 0, 0], Q: [0.6, -0.88, -0.2], H: [-0.75, 0, 0.25] },
      planes: [flat(0)],
      names: [[[0.98, 0, -0.7], "α"]],
      lines: ["PQ", "PH", "HO"],
      right: ["HPO"],
      arcs: [["O", "H", "P"]],
      measure: "To‘g‘ri chiziq va tekislik orasida",
    }),
    dihedral: () => {
      const [c, s] = DIHEDRAL;
      return {
        points: { M: [0, 0, 1], N: [0, 0, -1], O: [0, 0, 0], A: [0.9, 0, 0], B: [0.9 * c, 0.9 * s, 0] },
        planes: [
          [[0, 0, 1], [1.25, 0, 1], [1.25, 0, -1], [0, 0, -1]],
          [[0, 0, 1], [1.25 * c, 1.25 * s, 1], [1.25 * c, 1.25 * s, -1], [0, 0, -1]],
        ],
        names: [[[1.05, 0, -0.8], "α"], [[1.05 * c, 1.05 * s, -0.8], "β"]],
        lines: ["MN", "OA", "OB"],
        right: ["OAN", "OBN"],
        arcs: [["O", "A", "B"]],
        measure: "Ikki yoqli burchak",
      };
    },
    cross: () => ({
      points: { M: [0, 0, 0.9], N: [0, 0, -0.9] },
      planes: [flat(0), [[0, -0.85, 0.9], [0, 0.85, 0.9], [0, 0.85, -0.9], [0, -0.85, -0.9]]],
      names: [[[0.98, 0, -0.7], "α"], [[0, 0.68, -0.68], "β"]],
      lines: ["MN"],
    }),
    parallel: () => ({
      points: { A: [-0.7, 0.65, 0.2], B: [-0.2, -0.65, 0.2], C: [0.25, 0.65, -0.2], D: [0.75, -0.65, -0.2] },
      planes: [flat(0.65), flat(-0.65)],
      names: [[[0.98, 0.65, -0.7], "α"], [[0.98, -0.65, -0.7], "β"]],
      lines: ["AB", "CD", "AC", "BD"],
    }),
    skew: () => ({
      points: { A: [-1, 0, 0], B: [1, 0, 0], C: [0, 1, 0.8], D: [0, 1, -0.8], O: [0, 0, 0], K: [0, 1, 0] },
      planes: [flat(0)],
      names: [[[0.98, 0, -0.7], "α"]],
      lines: ["AB", "CD", "OK"],
      right: ["OKB", "KOC"],
    }),
    axes: () => ({
      points: {
        O: [0, 0, 0], x: [0, 0, 1.45], y: [1.45, 0, 0], z: [0, 1.35, 0],
        M: [0.85, 0.95, 0.75], _1: [0.85, 0, 0.75], _2: [0.85, 0, 0], _3: [0, 0, 0.75],
      },
      planes: [[[0, 0, 1.1], [1.15, 0, 1.1], [1.15, 0, 0], [0, 0, 0]]],
      lines: ["OM", "M_1", "_1_2", "_1_3", "O_1"],
      arrows: ["Ox", "Oy", "Oz"],
      right: ["_1M_2"],
    }),
  };
  // "M_1" is the line from M to the point _1.
  const ends = (text) => text.match(/_?[A-Za-z0-9]/g);
  function spaceFigure(name) {
    const d = (FIGURES_3D[name] || FIGURES_3D.perp)(),
      keys = Object.keys(d.points),
      corners = d.planes.flat();
    return {
      family: "space",
      figure: d,
      keys,
      pts: [...keys.map((k) => d.points[k]), ...corners, ...(d.names || []).map((n) => n[0])],
    };
  }
  // Once the points are fitted and stretched, each goes back to its name.
  function namePoints(m) {
    const d = m.figure,
      at = m.keys.length;
    m.points = Object.fromEntries(m.keys.map((k, i) => [k, { at: m.pts[i], name: k[0] === "_" ? "" : k }]));
    m.planes = d.planes.map((_, i) => m.pts.slice(at + i * 4, at + i * 4 + 4));
    m.labels = (d.names || []).map((n, i) => [m.pts[at + d.planes.length * 4 + i], n[1]]);
  }

  // family: prism (two equal or similar bases), pyramid, regular, round
  function build(kind) {
    const [type, raw] = kind.split("-"),
      n = Math.max(3, Math.min(24, Number(raw) || 4));
    const prism = (pts, sides) => ({ family: "prism", sides, pts });
    switch (type) {
      case "prism":
        return prism([...ring(n, 1, -0.89), ...ring(n, 1, 0.89)], n);
      case "frustum":
        return {
          ...prism([...ring(n, 1, -0.81), ...ring(n, 0.49, 0.81)], n),
          tapered: true,
        };
      case "pyramid":
        return {
          family: "pyramid",
          sides: n,
          pts: [...ring(n, 1, -0.81), [0, 0.81, 0]],
        };
      case "box":
        return prism(quad(2.24, 1.22, 1.38), 4);
      case "skew":
        return { ...prism(quad(2, 1.48, 1.32, 0.42), 4), leaning: true };
      case "tetra":
        return {
          family: "pyramid",
          regular: true,
          sides: 3,
          pts: [...ring(3, 1, 0), [0, Math.SQRT2, 0]],
        };
      case "octa":
        return {
          family: "regular",
          pts: [[0, -1, 0], ...ring(4, 1, 0, 0), [0, 1, 0]],
        };
      case "dodeca":
        return {
          family: "regular",
          pts: signs([
            [1, 1, 1],
            [0, 1 / G, G],
            [1 / G, G, 0],
            [G, 0, 1 / G],
          ]),
        };
      case "icosa":
        return {
          family: "regular",
          pts: signs([
            [0, 1, G],
            [1, G, 0],
            [G, 0, 1],
          ]),
        };
      case "space":
        return spaceFigure(raw);
      case "cylinder":
        return { family: "round", low: 1, high: 1, h: 1.83 };
      case "cone":
        return { family: "round", low: 1, high: 0, h: 1.83 };
      case "cutcone":
        return { family: "round", low: 1, high: 0.48, h: 1.83 };
      case "sphere":
        return { family: "ball", axes: [1, 1, 1] };
      case "ellipsoid":
        return { family: "ball", axes: [1.35, 0.85, 0.85] };
      case "hemisphere":
        return { family: "ball", axes: [1, 1, 1], half: true };
      default:
        return { ...prism(quad(1.55, 1.55, 1.55), 4), cube: true };
    }
  }
  const cache = new Map();
  // dim stretches a solid along its width, height and depth.
  function solid(kind, dim) {
    const stretched = dim?.some((v) => v !== 1) ? dim : null,
      key = stretched ? kind + "@" + stretched.join() : kind;
    if (cache.has(key)) return cache.get(key);
    // The scale stays that of the plain shape, so that a taller one looks taller.
    const plain = stretched ? solid(kind).k : 0;
    if (cache.size > 200) for (const old of cache.keys()) if (old.includes("@")) cache.delete(old);
    const m = build(kind);
    if (stretched) {
      const [w, h, d] = stretched;
      if (m.family === "round") [m.low, m.high, m.h] = [m.low * w, m.high * w, m.h * h];
      else if (m.family === "ball") m.axes = m.axes.map((a, i) => a * stretched[i]);
      else m.pts = m.pts.map(([x, y, z]) => [x * w, y * h, z * d]);
    }
    if (m.family === "space") m.faces = [];
    else if (m.family === "round") roundMesh(m);
    else if (m.family === "ball") ballMesh(m);
    else m.faces = hull(m.pts);
    // Centre the shape and give every shape the same radius.
    // The axis stays at zero: a triangular prism turns about its own axis.
    const ys = m.pts.map((p) => p[1]),
      mid = [0, (Math.min(...ys) + Math.max(...ys)) / 2, 0],
      radius = Math.max(...m.pts.map((p) => len(sub(p, mid)))),
      k = plain || 96 / radius;
    m.fit = (p) => mul(sub(p, mid), k);
    m.k = k;
    m.pts = m.pts.map(m.fit);
    m.edges = edgesOf(m.faces);
    if (m.family === "space") namePoints(m);
    else if (m.pts.length <= 48) nameThings(m);
    else roundPoints(m);
    cache.set(key, m);
    return m;
  }
  function edgesOf(faces) {
    const map = new Map();
    faces.forEach((f, at) =>
      f.ids.forEach((a, j) => {
        const b = f.ids[(j + 1) % f.ids.length],
          key = Math.min(a, b) + ":" + Math.max(a, b);
        if (!map.has(key)) map.set(key, { a: Math.min(a, b), b: Math.max(a, b), adj: [] });
        map.get(key).adj.push(at);
      }),
    );
    return [...map.values()];
  }
  const newell = (list) =>
    unit(
      list.reduce(
        (s, p, i) => add(s, cross(p, list[(i + 1) % list.length])),
        [0, 0, 0],
      ),
    );
  const FACETS = 64;
  function roundMesh(m) {
    const y = m.h / 2,
      low = ring(FACETS, m.low, -y, 0),
      high = m.high ? ring(FACETS, m.high, y, 0) : [[0, y, 0]];
    m.pts = [...low, ...high];
    m.faces = low.map((_, i) => {
      const j = (i + 1) % FACETS;
      return {
        ids: m.high ? [i, j, FACETS + j, FACETS + i] : [i, j, FACETS],
        smooth: true,
      };
    });
    m.faces.push({ ids: low.map((_, i) => FACETS - 1 - i) });
    if (m.high) m.faces.push({ ids: low.map((_, i) => FACETS + i) });
    for (const f of m.faces) f.n = newell(f.ids.map((i) => m.pts[i]));
  }
  const LON = 48,
    LAT = 24;
  function ballMesh(m) {
    const [a, b, c] = m.axes,
      rows = m.half ? LAT / 2 : LAT,
      from = m.half ? 0 : -Math.PI / 2;
    m.pts = [];
    const at = [];
    for (let i = 0; i <= rows; i++) {
      const v = from + (i * Math.PI) / LAT,
        pole = Math.abs(Math.cos(v)) < 1e-9;
      at.push(
        Array.from({ length: LON }, (_, j) => {
          if (pole && j) return m.pts.length - 1;
          const u = (j * TAU) / LON;
          m.pts.push([
            a * Math.cos(v) * Math.sin(u),
            b * Math.sin(v),
            c * Math.cos(v) * Math.cos(u),
          ]);
          return m.pts.length - 1;
        }),
      );
    }
    m.faces = [];
    for (let i = 0; i < rows; i++)
      for (let j = 0; j < LON; j++) {
        const k = (j + 1) % LON,
          ids = [...new Set([at[i][j], at[i][k], at[i + 1][k], at[i + 1][j]])];
        m.faces.push({ ids, smooth: true });
      }
    if (m.half) m.faces.push({ ids: at[0].slice().reverse() });
    for (const f of m.faces) f.n = newell(f.ids.map((i) => m.pts[i]));
  }

  // --- Named points: v3 vertex, e5 middle of an edge, f2 centre of a face, o centre ---
  const SUB = "₀₁₂₃₄₅₆₇₈₉";
  function nameThings(m) {
    const p = {},
      n = m.sides;
    const letter = (i) => String.fromCharCode(65 + i);
    m.pts.forEach((at, i) => {
      const name =
        m.family === "prism"
          ? letter(i % n) + (i >= n ? SUB[1] : "")
          : m.family === "pyramid" && i === n
            ? "S"
            : letter(i);
      p["v" + i] = { at, name };
    });
    m.edges.forEach((e, i) => (p["e" + i] = { at: mix(m.pts[e.a], m.pts[e.b], 0.5) }));
    m.faces.forEach(
      (f, i) => (p["f" + i] = { at: mean(f.ids.map((v) => m.pts[v])) }),
    );
    if (m.family !== "pyramid") p.o = { at: mean(m.pts) };
    m.points = p;
    // The base looks down. A leaning or tapered prism has two bases, take the lower.
    m.base = m.faces.findIndex((f) => f.n[1] < -0.999);
  }
  function roundPoints(m) {
    const p = {},
      put = (key, at, name) => (p[key] = { at: m.fit(at), name });
    if (m.family === "round") {
      const y = m.h / 2;
      put("o", [0, -y, 0], "O");
      put("t", [0, y, 0], m.high ? "O₁" : "S");
      ring(4, m.low, -y, 0).forEach((a, i) => put("a" + i, a, "ABCD"[i]));
      if (m.high)
        ring(4, m.high, y, 0).forEach((a, i) => put("b" + i, a, "ABCD"[i] + "₁"));
    } else {
      const [a, b, c] = m.axes;
      put("o", [0, 0, 0], "O");
      put("t", [0, b, 0], "N");
      if (!m.half) put("s", [0, -b, 0], "S");
      ring(4, 1, 0, 0).forEach((q, i) =>
        put("a" + i, [q[0] * a, 0, q[2] * c], "ABCD"[i]),
      );
    }
    m.points = p;
  }

  // --- What can be shown ---
  const TITLES = {
    names: "Harflar",
    faces: "Yoq diagonali",
    space: "Ichki diagonal",
    height: "Balandlik",
    slant: "Apofema",
    line: "Yasovchi",
    radius: "Radius",
    axial: "O‘q kesimi",
    diagonal: "Diagonal kesim",
    middle: "Parallel kesim",
    inner: "Ichki chizilgan shar",
    outer: "Tashqi chizilgan shar",
  };
  // Those with "one" and "all".
  const DOUBLE = ["faces", "space"];
  function features(kind) {
    const m = solid(kind),
      out = ["names"];
    if (m.family === "space") {
      // Its lines are the figure itself: only the letters can be put away.
    } else if (m.family === "round") {
      out.push("height", "radius");
      if (m.high !== m.low) out.push("line");
      out.push("axial", "middle");
      if (m.high === 0) out.push("inner");
      out.push("outer");
    } else if (m.family === "ball") {
      out.push("radius", "axial", "middle");
    } else {
      if (faceDiagonals(m).length) out.push("faces");
      if (spaceDiagonals(m).length) out.push("space");
      if (m.family !== "regular") out.push("height");
      if (m.family === "pyramid" || m.tapered) out.push("slant");
      if (m.family !== "regular" && m.sides > 3) out.push("diagonal");
      out.push("middle");
      if (sphereIn(m)) out.push("inner");
      if (sphereOut(m)) out.push("outer");
    }
    return out.map((id) => ({ id, title: TITLES[id], double: DOUBLE.includes(id) }));
  }
  function faceDiagonals(m) {
    const out = [];
    m.faces.forEach((f, at) => {
      const n = f.ids.length;
      for (let i = 0; i < n; i++)
        for (let j = i + 2; j < n; j++) {
          if (i === 0 && j === n - 1) continue;
          if (n > 6 && j - i !== n / 2) continue;
          out.push([f.ids[i], f.ids[j], at]);
        }
    });
    // A side face first: that is the one shown alone.
    return out.sort(
      (p, q) => Math.abs(m.faces[p[2]].n[1]) - Math.abs(m.faces[q[2]].n[1]) || frontness(m, q) - frontness(m, p),
    );
  }
  const frontness = (m, d) => m.faces[d[2]].n[2] + 0.3 * m.faces[d[2]].n[0];
  function spaceDiagonals(m) {
    const n = m.sides,
      out = [];
    if (m.family === "prism") {
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          const d = (j - i + n) % n;
          if (d > 1 && d < n - 1) out.push([i, n + j]);
        }
      const far = Math.floor(n / 2);
      out.sort((a, b) => (((b[1] - b[0]) % n) === far) - (((a[1] - a[0]) % n) === far));
    } else if (m.family === "regular")
      m.pts.forEach((p, i) =>
        m.pts.forEach((q, j) => j > i && same(p, mul(q, -1), 1e-3) && out.push([i, j])),
      );
    return out;
  }
  const spread = (list) => Math.max(...list) - Math.min(...list);
  function sphereOut(m) {
    let c = [0, 0, 0];
    if (m.family === "round") {
      const [y0, y1] = [m.points.o.at[1], m.points.t.at[1]],
        [a, b] = [m.low * m.k, m.high * m.k];
      c = [0, (b * b - a * a + y1 * y1 - y0 * y0) / (2 * (y1 - y0)), 0];
      return { c, r: Math.hypot(a, y0 - c[1]) };
    }
    if (m.family === "ball" || m.leaning) return null;
    if (m.family !== "regular") {
      const p = m.pts[0],
        q = m.pts.at(-1);
      c = [0, (dot(q, q) - dot(p, p)) / (2 * (q[1] - p[1])), 0];
    }
    const d = m.pts.map((p) => len(sub(p, c)));
    return spread(d) < 1e-3 ? { c, r: d[0] } : null;
  }
  function sphereIn(m) {
    if (m.family === "round") {
      if (m.high) return null;
      const h = m.h * m.k,
        r = m.low * m.k,
        R = (r * h) / (r + Math.hypot(r, h));
      return { c: [0, m.points.o.at[1] + R, 0], r: R };
    }
    if (m.family === "ball" || m.leaning) return null;
    const gaps = (c) => m.faces.map((f) => dot(f.n, sub(m.pts[f.ids[0]], c)));
    let c = [0, 0, 0];
    if (m.family === "pyramid") {
      let low = m.pts[0][1],
        high = m.pts.at(-1)[1];
      for (let i = 0; i < 50; i++) {
        c = [0, (low + high) / 2, 0];
        const g = gaps(c),
          side = g[m.base === 0 ? 1 : 0];
        if (g[m.base] < side) low = c[1];
        else high = c[1];
      }
    }
    const g = gaps(c);
    return spread(g) < 1e-3 ? { c, r: g[0] } : null;
  }
  // Where a plane through p with normal n crosses a convex solid.
  function section(m, p, n) {
    const hits = [];
    const put = (q) => hits.some((h) => same(h, q, 1e-3)) || hits.push(q);
    for (const { a, b } of m.edges) {
      const A = m.pts[a],
        B = m.pts[b],
        s = dot(n, sub(A, p)),
        t = dot(n, sub(B, p));
      if (Math.abs(s) < 1e-4) put(A);
      if (Math.abs(t) < 1e-4) put(B);
      if (s * t < 0 && Math.abs(s) >= 1e-4 && Math.abs(t) >= 1e-4)
        put(mix(A, B, s / (s - t)));
    }
    if (hits.length < 3) return null;
    const c = mean(hits),
      u = unit(sub(hits[0], c)),
      v = cross(n, u),
      angle = (q) => Math.atan2(dot(sub(q, c), v), dot(sub(q, c), u));
    return hits.sort((x, y) => angle(x) - angle(y));
  }
  function cutBy(m, names) {
    const [a, b, c] = names.map((k) => m.points[k]?.at);
    if (!a || !b || !c || m.pts.length > 48) return null;
    const n = cross(sub(b, a), sub(c, a));
    return len(n) < 1e-3 ? null : section(m, a, unit(n));
  }

  // Lines, polygons, balls and letters for the closed solid.
  function drawnIn(s, m) {
    const show = s.show || {},
      out = { lines: [], cuts: [], balls: [], letters: [] };
    const P = (k) => m.points[k]?.at;
    const line = (a, b, label, face) => out.lines.push({ a, b, label, face });
    const corner = (o, a, b) => {
      const u = mul(unit(sub(a, o)), 9),
        v = mul(unit(sub(b, o)), 9);
      line(add(o, u), add(add(o, u), v));
      line(add(add(o, u), v), add(o, v));
    };
    const round = m.family === "round",
      ball = m.family === "ball";
    if (show.faces) {
      const all = faceDiagonals(m);
      for (const [a, b, f] of show.faces === 2 ? all : all.slice(0, 1))
        line(m.pts[a], m.pts[b], show.faces === 1 && "d₁", f);
    }
    if (show.space) {
      const all = spaceDiagonals(m);
      for (const [a, b] of show.space === 2 ? all : all.slice(0, 1))
        line(m.pts[a], m.pts[b], show.space === 1 && "d");
    }
    if (round) {
      if (show.height) {
        line(P("t"), P("o"), "h");
        corner(P("o"), P("t"), P("a1"));
      }
      if (show.radius) {
        line(P("o"), P("a1"), "R");
        if (m.high) line(P("t"), P("b1"), m.high === m.low ? "" : "r");
      }
      if (show.line) line(m.high ? P("b1") : P("t"), P("a1"), "l");
      const [a, b, c, d] = [P("a1"), P("a3"), P("b3"), P("b1")];
      if (show.axial) out.cuts.push(m.high ? [a, b, c, d] : [a, b, P("t")]);
      if (show.middle) {
        const y = (P("o")[1] + P("t")[1]) / 2;
        out.cuts.push(ring(FACETS, ((m.low + m.high) / 2) * m.k, y, 0));
      }
    } else if (ball) {
      const o = P("o"),
        [a, b, c] = m.axes.map((x) => x * m.k);
      if (show.radius) {
        line(o, P("a1"), "R");
        if (a !== b) line(o, P("t"), "r");
      }
      if (show.axial)
        out.cuts.push(
          Array.from({ length: m.half ? 33 : 64 }, (_, i) => {
            const t = (i * TAU) / 64;
            return add(o, [a * Math.cos(t), b * Math.sin(t), 0]);
          }),
        );
      if (show.middle)
        out.cuts.push(
          ring(FACETS, Math.sqrt(0.75), 0, 0).map((p) => add(o, [p[0] * a, b / 2, p[2] * c])),
        );
    } else {
      const n = m.sides,
        base = mean(m.pts.slice(0, n || 1)),
        top = m.family === "prism" ? mean(m.pts.slice(n)) : m.pts.at(-1),
        side = mix(m.pts[0], m.pts[1], 0.5);
      if (show.height && n) {
        const foot = [top[0], base[1], top[2]];
        line(top, foot, "h");
        corner(foot, top, m.leaning ? base : m.pts[0]);
      }
      if (show.slant) {
        const up = m.family === "prism" ? mix(m.pts[n], m.pts[n + 1], 0.5) : top;
        line(up, side, "m");
        corner(side, up, m.pts[0]);
        line(base, side, "r");
      }
      if (show.diagonal) {
        const far = Math.floor(n / 2);
        out.cuts.push(
          m.family === "prism"
            ? [m.pts[0], m.pts[far], m.pts[n + far], m.pts[n]]
            : [m.pts[0], m.pts[far], top],
        );
      }
      if (show.middle) {
        const ys = m.pts.map((p) => p[1]),
          y = (Math.min(...ys) + Math.max(...ys)) / 2;
        const cut = section(m, [0, y, 0], [0, 1, 0]);
        if (cut) out.cuts.push(cut);
      }
    }
    if (show.outer) out.balls.push(sphereOut(m));
    if (show.inner) out.balls.push(sphereIn(m));
    for (const [a, b] of s.seg || []) if (P(a) && P(b)) line(P(a), P(b));
    if (s.cut?.length === 3) {
      const cut = cutBy(m, s.cut);
      if (cut) out.cuts.push(cut);
    }
    if (show.names) {
      const c = mean(m.pts);
      for (const { at, name } of Object.values(m.points)) if (name) out.letters.push({ at, name, c });
    }
    out.balls = out.balls.filter(Boolean);
    return out;
  }

  // --- Unfolding ---
  // Faces turn about shared edges. The tree says which face hangs on which.
  function tree(m, root, order) {
    const up = new Array(m.faces.length).fill(null),
      seen = new Set([root]),
      queue = [root],
      list = [];
    while (queue.length) {
      const f = queue.shift();
      list.push(f);
      for (const e of order(m.edges.filter((e) => e.adj.includes(f)))) {
        const g = e.adj[0] === f ? e.adj[1] : e.adj[0];
        if (seen.has(g)) continue;
        seen.add(g);
        up[g] = { f, e };
        queue.push(g);
      }
    }
    return { root, up, list };
  }
  // A prism opens into a belt of side faces with a base above and below.
  function belt(m) {
    const n = m.sides,
      side = (i) =>
        m.faces.findIndex((f) => f.ids.includes(i) && f.ids.includes((i + 1) % n) && f.ids.length === 4 && Math.abs(f.n[1]) < 0.99),
      sides = Array.from({ length: n }, (_, i) => side(i)),
      front = sides.reduce((b, f, i) => (m.faces[f].n[2] > m.faces[sides[b]].n[2] + 1e-6 ? i : b), 0),
      edge = (f, g) => m.edges.find((e) => e.adj.includes(f) && e.adj.includes(g)),
      up = new Array(m.faces.length).fill(null),
      root = sides[front],
      list = [root];
    const hang = (g, f) => {
      up[g] = { f, e: edge(f, g) };
      list.push(g);
    };
    const right = Math.floor(n / 2);
    for (let i = 1; i <= right; i++)
      hang(sides[(front + i) % n], sides[(front + i - 1) % n]);
    for (let i = 1; i < n - right; i++)
      hang(sides[(front - i + n) % n], sides[(front - i + 1 + n) % n]);
    m.faces.forEach((f, i) => sides.includes(i) || hang(i, root));
    return { root, up, list };
  }
  function openFaces(m, net, t) {
    const pose = [];
    const placed = new Array(m.faces.length);
    for (const f of net.list) {
      const face = m.faces[f],
        h = net.up[f];
      let own = (p) => p;
      if (h) {
        const a = m.pts[h.e.a],
          b = m.pts[h.e.b],
          u = unit(sub(b, a)),
          n0 = face.n,
          n1 = m.faces[h.f].n,
          angle = Math.atan2(dot(cross(n0, n1), u), dot(n0, n1)),
          parent = pose[h.f];
        own = (p) => parent(spin(p, a, u, angle * t));
      }
      pose[f] = own;
      placed[f] = { pts: face.ids.map((i) => own(m.pts[i])), own, at: f };
    }
    return placed;
  }
  function overlaps(list, n) {
    const u = unit(Math.abs(n[1]) < 0.9 ? cross([0, 1, 0], n) : cross([1, 0, 0], n)),
      v = cross(n, u),
      flat = list.map((f) => f.pts.map((p) => [dot(p, u), dot(p, v)]));
    // Convex polygons are apart when some side separates them.
    const apart = (A, B) =>
      [A, B].some((Q) =>
        Q.some((p, i) => {
          const q = Q[(i + 1) % Q.length],
            d = [q[1] - p[1], p[0] - q[0]],
            l = Math.hypot(...d),
            on = (R) => R.map((r) => (r[0] * d[0] + r[1] * d[1]) / l);
          const a = on(A),
            b = on(B);
          return (
            Math.max(...a) <= Math.min(...b) + 0.01 ||
            Math.max(...b) <= Math.min(...a) + 0.01
          );
        }),
      );
    return flat.some((A, i) => flat.some((B, j) => j > i && !apart(A, B)));
  }
  function netOf(m) {
    if (m.net) return m.net;
    if (m.family === "prism" && !m.tapered) return (m.net = belt(m));
    const root = m.base >= 0 ? m.base : m.faces.reduce((b, f, i) => (f.n[1] < m.faces[b].n[1] ? i : b), 0);
    let seed = 1;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 400; i++) {
      const net = tree(m, root, (e) =>
        i ? e.map((x) => [random(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]) : e,
      );
      if (!overlaps(openFaces(m, net, 1), m.faces[root].n)) return (m.net = net);
    }
    return (m.net = tree(m, root, (e) => e));
  }
  // The outer side of a lower lid looks down.
  const outward = (list, below) => (below ? list.reverse() : list);
  // Curved surfaces unroll without stretching: the front line stays where it was.
  function openRound(m, t) {
    const out = [],
      y = (m.h / 2) * m.k,
      a = m.low * m.k,
      b = m.high * m.k,
      n = FACETS;
    let point, down, up;
    if (a === b) {
      const k = (1 - t) / a;
      point = (i, high) => {
        const s = (i / n - 0.5) * TAU * a;
        return k < 1e-7
          ? [s, high ? y : -y, a]
          : [Math.sin(k * s) / k, high ? y : -y, (Math.cos(k * s) - 1) / k + a];
      };
      down = [0, -1, 0];
      up = [0, 1, 0];
    } else {
      const slope = Math.hypot(a - b, 2 * y),
        sin0 = (a - b) / slope,
        tip = [0, -y + (2 * y * a) / (a - b), 0],
        L = (slope * a) / (a - b),
        l = L - slope,
        turn = TAU * sin0,
        sin = sin0 + (1 - sin0) * t,
        tilt = Math.asin(sin0) - Math.asin(Math.min(1, sin)),
        cos = Math.sqrt(Math.max(0, 1 - sin * sin));
      point = (i, high) => {
        const w = ((i / n - 0.5) * turn) / sin,
          d = high ? l : L,
          g = [sin * Math.sin(w), -cos, sin * Math.cos(w)];
        return spin(add(tip, mul(g, d)), tip, [1, 0, 0], -tilt);
      };
      down = [0, -Math.cos(Math.asin(sin0)), sin0];
      up = mul(down, -1);
    }
    for (let i = 0; i < n; i++)
      out.push({
        pts: b
          ? [point(i), point(i + 1), point(i + 1, 1), point(i, 1)]
          : [point(i), point(i + 1), point(i, 1)],
        smooth: true,
        ends: i === 0 ? 1 : i === n - 1 ? 2 : 0,
      });
    // A lid turns about the line where it touches the front.
    const lid = (at, r, to, below) => {
      const from = [0, 0, -1],
        angle = Math.atan2(dot(cross(from, to), [1, 0, 0]), dot(from, to)) * t;
      const c = [0, at[1], at[2] - r];
      out.push({
        pts: outward(ring(n, r, 0, 0), below).map((p) =>
          spin(add(c, p), at, [1, 0, 0], angle),
        ),
      });
    };
    lid([0, -y, a], a, down, true);
    if (b) lid([0, y, b], b, up);
    return out;
  }
  // A sphere cannot be flattened exactly. Twelve narrow strips come close.
  const STRIPS = 12;
  function openBall(m, t) {
    const R = m.k,
      o = m.points.o.at,
      out = [],
      per = 4,
      rows = m.half ? LAT / 2 : LAT,
      from = m.half ? 0 : -Math.PI / 2;
    const spot = (strip, i, j) => {
      const v = from + (i * Math.PI) / LAT,
        mid = ((strip + 0.5) / STRIPS - 0.5) * TAU,
        w = ((j / per - 0.5) * TAU) / STRIPS,
        round = add(o, mul([Math.cos(v) * Math.sin(mid + w), Math.sin(v), Math.cos(v) * Math.cos(mid + w)], R)),
        flat = add(o, [R * (mid + w * Math.cos(v)), R * v, R]);
      return mix(round, flat, t);
    };
    for (let g = 0; g < STRIPS; g++)
      for (let i = 0; i < rows; i++)
        for (let j = 0; j < per; j++)
          out.push({
            pts: [spot(g, i, j), spot(g, i, j + 1), spot(g, i + 1, j + 1), spot(g, i + 1, j)],
            smooth: true,
            ends: (j === 0 ? 1 : 0) + (j === per - 1 ? 2 : 0),
          });
    if (m.half) {
      const at = add(o, [0, 0, R]);
      out.push({
        pts: outward(ring(FACETS, R, 0, 0), true).map((p) =>
          spin(add(o, p), at, [1, 0, 0], (-Math.PI / 2) * t),
        ),
      });
    }
    return out;
  }
  const canOpen = (kind) => kind !== "ellipsoid" && !kind.startsWith("space-");
  function opened(m, t) {
    if (m.family === "round") return openRound(m, t);
    if (m.family === "ball") return openBall(m, t);
    return openFaces(m, netOf(m), t);
  }
  // The pose that shows the net from straight ahead.
  function openPose(kind) {
    const m = solid(kind);
    let n = [0, 0, 1];
    if (m.family === "round" && m.low !== m.high) {
      const slope = Math.hypot(m.low - m.high, m.h);
      n = [0, (m.low - m.high) / slope, m.h / slope];
    } else if (m.faces && !["round", "ball"].includes(m.family)) n = m.faces[netOf(m).root].n;
    const flat = Math.hypot(n[0], n[2]);
    return { rx: Math.atan2(n[1], flat), ry: flat < 1e-6 ? 0 : -Math.atan2(n[0], n[2]) };
  }
  // The finished net decides the scale, so that opening ends inside the same frame.
  function netFrame(m) {
    if (m.frame) return m.frame;
    const all = opened(m, 1).flatMap((f) => f.pts),
      low = [0, 1, 2].map((i) => Math.min(...all.map((p) => p[i]))),
      high = [0, 1, 2].map((i) => Math.max(...all.map((p) => p[i]))),
      c = mul(add(low, high), 0.5),
      r = Math.max(...all.map((p) => len(sub(p, c))));
    return (m.frame = { c, k: Math.min(1, 118 / r) });
  }

  // --- Drawing ---
  const light = unit([-0.35, 0.82, 0.47]);
  const palettes = [
    [[214, 238, 255], [84, 153, 252], [24, 64, 143]],
    [[210, 250, 240], [43, 189, 158], [9, 89, 85]],
    [[238, 226, 255], [159, 123, 245], [83, 49, 153]],
    [[255, 236, 201], [252, 164, 67], [149, 75, 22]],
    [[255, 223, 223], [246, 122, 128], [145, 35, 65]],
  ];
  const tint = (a, b, t) =>
    "rgb(" + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(",") + ")";
  const fmt = (n) => Math.round(n * 100) / 100;
  const RED = "rgb(214,40,57)",
    GREEN = "rgb(5,130,100)",
    INK = "rgb(24,44,80)";
  function turner(s) {
    const [c, d, e, f] = [Math.cos(s.rx), Math.sin(s.rx), Math.cos(s.ry), Math.sin(s.ry)];
    // About y first, then about x.
    return ([x, y, z]) => {
      const X = e * x + f * z,
        Z = e * z - f * x;
      return [X, c * y - d * Z, d * y + c * Z];
    };
  }
  const flatten = (p) => fmt(p[0]) + " " + fmt(-p[1]);
  const poly = (list) => "M" + list.map(flatten).join(" ") + "Z";
  function shade(n, [bright, base, dark]) {
    const t = dot(n, light);
    return t >= 0 ? tint(base, bright, 0.13 + 0.84 * t) : tint(base, dark, -t * 0.56);
  }
  const path = (d, rest) => (d ? '<path d="' + d + '" ' + rest + "/>" : "");
  function word(p, text, color, size = 13) {
    return (
      '<text x="' + fmt(p[0]) + '" y="' + fmt(-p[1] + size * 0.36) +
      '" text-anchor="middle" font-size="' + size +
      '" font-weight="700" font-family="Georgia, serif" fill="' + color +
      '" stroke="white" stroke-width="3" paint-order="stroke">' + text + "</text>"
    );
  }
  // Is the point q, already turned, behind one of the planes?
  function behind(q, faces) {
    for (const { pts, n } of faces) {
      if (Math.abs(n[2]) < 1e-3) continue;
      let inside = 0;
      for (let i = 0; i < pts.length; i++) {
        const a = pts[i],
          b = pts[(i + 1) % pts.length],
          side = (b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]);
        if (inside && side * inside < 0) {
          inside = 0;
          break;
        }
        inside ||= Math.sign(side);
      }
      if (!inside) continue;
      const depth = pts[0][2] - (n[0] * (q[0] - pts[0][0]) + n[1] * (q[1] - pts[0][1])) / n[2];
      if (depth > q[2] + 0.8) return true;
    }
    return false;
  }
  // A line cut into the parts that are seen and the parts behind a plane.
  function parted(a, b, faces) {
    let near = "",
      far = "",
      from = a,
      was = null;
    const N = 60;
    for (let i = 0; i <= N; i++) {
      const hid = i < N ? behind(mix(a, b, (i + 0.5) / N), faces) : null;
      if (i && hid !== was) {
        const to = mix(a, b, i / N),
          d = "M" + flatten(from) + "L" + flatten(to);
        if (was) far += d;
        else near += d;
        from = to;
      }
      was = hid;
    }
    return { near, far };
  }
  function spaceGraphic(s, m, colors, turn) {
    const d = m.figure,
      at = (k) => turn(m.points[k].at),
      faces = m.planes.map((list) => {
        const pts = list.map(turn);
        return { pts, n: unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))) };
      }),
      outline = tint(colors[1], colors[2], 0.93);
    let fills = "",
      letters = "",
      near = "",
      far = "",
      marks = "",
      red = "",
      redFar = "";
    const draw = (a, b, own) => {
      const part = parted(a, b, faces);
      if (own) {
        red += part.near;
        redFar += part.far;
      } else {
        near += part.near;
        far += part.far;
      }
    };
    for (const { pts } of faces) {
      fills += path(poly(pts), 'fill="' + tint(colors[0], colors[1], 0.35) + '" fill-opacity=".26"');
      pts.forEach((a, i) => draw(a, pts[(i + 1) % pts.length]));
    }
    for (const line of d.lines) draw(...ends(line).map(at));
    for (const line of d.arrows || []) {
      const [a, b] = ends(line).map(at),
        way = unit([b[0] - a[0], b[1] - a[1], 0]),
        side = [-way[1], way[0], 0];
      draw(a, b);
      for (const k of [-1, 1]) marks += "M" + flatten(add(b, add(mul(way, -10), mul(side, 4 * k)))) + "L" + flatten(b);
    }
    for (const three of d.right || []) {
      // Written corner first: the two points are where its sides go.
      const [o, a, b] = ends(three).map((k) => m.points[k].at),
        u = mul(unit(sub(a, o)), 9),
        v = mul(unit(sub(b, o)), 9),
        list = [add(o, u), add(add(o, u), v), add(o, v)].map(turn);
      marks += "M" + list.map(flatten).join("L");
    }
    for (const [o, a, b] of (d.arcs || []).map((x) => x.map((k) => m.points[k].at))) {
      const u = unit(sub(a, o)),
        v = unit(sub(b, o)),
        angle = Math.acos(Math.max(-1, Math.min(1, dot(u, v)))),
        w = unit(sub(v, mul(u, dot(u, v)))),
        spot = (t, r) => turn(add(o, add(mul(u, r * Math.cos(t)), mul(w, r * Math.sin(t))))),
        list = Array.from({ length: 17 }, (_, i) => spot((angle * i) / 16, 19));
      red += "M" + list.map(flatten).join("L");
      letters += word(spot(angle / 2, 31), "φ", RED);
    }
    for (const [a, b] of s.seg || []) if (m.points[a] && m.points[b]) draw(at(a), at(b), true);
    const c = turn(mean(m.keys.map((k) => m.points[k].at)));
    if (!s.show || s.show.names) {
      for (const [spot, name] of m.labels) letters += word(turn(spot), name, outline, 15);
      for (const { at: p, name } of Object.values(m.points)) {
        if (!name) continue;
        const q = turn(p),
          away = sub(q, c),
          l = Math.hypot(away[0], away[1]),
          by = l < 3 ? [-9, 9, 0] : [(away[0] / l) * 11, (away[1] / l) * 11, 0];
        if (!"xyz".includes(name))
          letters += path(`M${fmt(q[0] - 1.6)} ${fmt(-q[1])}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0Z`, 'fill="' + INK + '"');
        letters += word(add(q, by), name, INK);
      }
    }
    const dashed = ' stroke-dasharray="4 3" opacity=".65"';
    // The class lets a dark sheet lighten the lines of the figure (see chalked).
    return (
      '<g class="spaceFig">' +
      fills +
      '<g fill="none" stroke="' + outline + '" stroke-linejoin="round" stroke-linecap="round">' +
      (s.hidden ? path(far, 'stroke-width="1.1"' + dashed) : "") +
      path(near, 'stroke-width="1.45"') +
      path(marks, 'stroke-width="1.1"') +
      (s.hidden ? path(redFar, 'stroke="' + RED + '" stroke-width="1.7"' + dashed) : "") +
      path(red, 'stroke="' + RED + '" stroke-width="1.7"') +
      "</g>" +
      letters +
      (s.measure ? word([0, 108, 0], slope(s), "rgb(180,83,9)", 13) : "") +
      "</g>"
    );
  }
  // What a figure of space is drawn with, and what it becomes on a dark sheet.
  const chalked = () => [
    ...palettes.map(([bright, base, dark]) => [tint(base, dark, 0.93), tint(base, bright, 0.55)]),
    [RED, "rgb(255,118,118)"],
  ];
  function graphic(s) {
    const m = solid(s.kind, s.dim),
      colors = palettes[s.color] || palettes[0],
      turn = turner(s);
    if (m.family === "space") return spaceGraphic(s, m, colors, turn);
    if (s.open > 0.001 && canOpen(s.kind)) return openGraphic(s, m, colors, turn);
    const p = m.pts.map(turn),
      extra = drawnIn(s, m),
      // Glass, when there is something to see inside.
      glass =
        extra.cuts.length ||
        extra.balls.length ||
        extra.lines.some((l) => l.face === undefined);
    let fills = "",
      front = "",
      back = "",
      guides = "";
    const seen = m.faces.map((f) => turn(f.n)[2] > 1e-6);
    m.faces.forEach((f, i) => {
      if (!seen[i]) return;
      const c = shade(turn(f.n), colors);
      fills += path(
        poly(f.ids.map((v) => p[v])),
        'fill="' + c + '"' +
          (glass ? ' fill-opacity=".42"' : ' stroke="' + c + '" stroke-width=".86"'),
      );
    });
    for (const { a, b, adj } of m.edges) {
      const visible = adj.some((f) => seen[f]),
        rim = visible && adj.some((f) => !seen[f]),
        curved = adj.every((f) => m.faces[f].smooth),
        d = "M" + flatten(p[a]) + "L" + flatten(p[b]);
      if (curved && !rim) {
        if (m.family !== "ball") continue;
        const x = m.pts[a],
          y = m.pts[b],
          o = m.points.o.at;
        if ([0, 1, 2].some((i) => Math.abs(x[i] - o[i]) + Math.abs(y[i] - o[i]) < 0.01)) {
          if (visible) guides += d;
          else back += d;
        }
      } else if (visible) front += d;
      else back += d;
    }
    const outline = tint(colors[1], colors[2], 0.93);
    let inside = "",
      above = "",
      letters = "";
    for (const { c, r } of extra.balls) {
      const [x, y] = turn(c),
        R = fmt(r),
        disc = `M${fmt(x - r)} ${fmt(-y)}a${R} ${R} 0 1 0 ${fmt(2 * r)} 0a${R} ${R} 0 1 0 ${fmt(-2 * r)} 0Z`;
      let near = "",
        far = "";
      const belt = ring(48, r, 0, 0).map((q) => turn(add(c, q))),
        z = turn(c)[2];
      belt.forEach((q, i) => {
        const w = belt[(i + 1) % 48],
          d = "M" + flatten(q) + "L" + flatten(w);
        if (q[2] + w[2] >= 2 * z) near += d;
        else far += d;
      });
      inside +=
        path(disc, 'fill="' + GREEN + '" fill-opacity=".13" stroke="' + GREEN + '" stroke-width="1.5"') +
        path(near, 'stroke="' + GREEN + '" stroke-width="1"') +
        path(far, 'stroke="' + GREEN + '" stroke-width="1" stroke-dasharray="3 3" opacity=".7"');
    }
    for (const cut of extra.cuts)
      inside += path(
        poly(cut.map(turn)),
        'fill="rgb(255,196,0)" fill-opacity=".42" stroke="rgb(190,120,0)" stroke-width="1.7"',
      );
    for (const { a, b, label, face } of extra.lines) {
      const A = turn(a),
        B = turn(b),
        hiddenLine = face === undefined ? false : !seen[face];
      if (hiddenLine && !s.hidden) continue;
      above += path(
        "M" + flatten(A) + "L" + flatten(B),
        'stroke="' + RED + '" stroke-width="1.9"' +
          (hiddenLine ? ' stroke-dasharray="4 3" opacity=".65"' : ""),
      );
      if (label) {
        const d = sub(B, A),
          l = Math.hypot(d[0], d[1]) || 1;
        letters += word(add(mix(A, B, 0.5), [(-d[1] / l) * 9, (d[0] / l) * 9, 0]), label, RED);
      }
    }
    for (const { at, name, c } of extra.letters) {
      const q = turn(at),
        away = sub(q, turn(c)),
        l = Math.hypot(away[0], away[1]);
      const by = l < 3 ? [8, 8, 0] : [(away[0] / l) * 11, (away[1] / l) * 11, 0];
      letters +=
        path(
          `M${fmt(q[0] - 1.6)} ${fmt(-q[1])}a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0 -3.2 0Z`,
          'fill="' + INK + '"',
        ) + word(add(q, by), name, INK);
    }
    return (
      fills +
      '<g fill="none" stroke="' + outline + '" stroke-linejoin="round" stroke-linecap="round">' +
      (s.hidden ? path(back, 'stroke-dasharray="3 3" opacity=".6" stroke-width="1.05"') : "") +
      inside +
      path(guides, 'opacity=".56" stroke-width="1"') +
      path(front, 'stroke-width="1.35"') +
      above +
      "</g>" +
      letters +
      (s.measure ? word([0, 108, 0], slope(s), "rgb(180,83,9)", 13) : "")
    );
  }
  function openGraphic(s, m, colors, turn) {
    const t = Math.min(1, s.open),
      frame = netFrame(m),
      k = 1 + (frame.k - 1) * t,
      place = (p) => mul(turn(sub(p, mul(frame.c, t))), k),
      diagonals = s.show?.faces ? faceDiagonals(m) : [],
      outline = tint(colors[1], colors[2], 0.93);
    const shown = s.show?.faces === 2 ? diagonals : diagonals.slice(0, 1);
    return (
      '<g fill="none" stroke-linejoin="round" stroke-linecap="round">' +
      opened(m, t)
        .map((f) => {
          const pts = f.pts.map(place);
          return { f, pts, z: mean(pts)[2] };
        })
        // Painter's order: far faces first.
        .sort((a, b) => a.z - b.z)
        .map(({ f, pts }) => {
          let n = newell(pts);
          const inner = n[2] < 0;
          if (inner) n = mul(n, -1);
          let c = shade(n, colors);
          if (inner) c = c.replace(/\d+/g, (v) => Math.round(v * 0.84));
          let out = path(
            poly(pts),
            'fill="' + c + '" stroke="' + (f.smooth ? c : outline) +
              '" stroke-width="' + (f.smooth ? 0.9 : 1.35) + '"',
          );
          if (f.smooth) {
            // Only the real border of the sheet is drawn.
            let d = "";
            const side = (i, j) => (d += "M" + flatten(pts[i]) + "L" + flatten(pts[j]));
            if (m.family === "round") {
              side(0, 1);
              if (pts.length > 3) side(2, 3);
            }
            const last = pts.length - 1;
            if (f.ends & 1) side(0, last);
            if (f.ends & 2) side(1, pts.length > 3 ? 2 : last);
            out += path(d, 'stroke="' + outline + '" stroke-width="1.35"');
          }
          for (const [a, b, at] of shown)
            if (at === f.at)
              out += path(
                "M" + flatten(place(f.own(m.pts[a]))) + "L" + flatten(place(f.own(m.pts[b]))),
                'stroke="' + RED + '" stroke-width="1.9"',
              );
          return out;
        })
        .join("") +
      "</g>"
    );
  }
  // Faces that can be pulled: where each handle sits and which way it goes on screen.
  function stretch(s) {
    const m = solid(s.kind, s.dim),
      box = /^(cube|box|skew|space)/.test(s.kind);
    if (s.open > 0.001 || m.family === "regular" || m.regular || (m.family === "ball" && s.kind !== "ellipsoid")) return [];
    const far = (i) => Math.max(...m.pts.map((p) => Math.abs(p[i]))),
      turn = turner(s),
      list = [{ axes: [1], at: [0, far(1), 0] }],
      // The side turned towards the viewer.
      side = (i, axes) => {
        const at = [0, 0, 0];
        at[i] = far(i);
        const other = at.map((v) => -v);
        list.push({ axes, at: turn(at)[2] >= turn(other)[2] ? at : other });
      };
    if (box || m.family === "ball") {
      side(0, [0]);
      side(2, [2]);
    } else side(0, [0, 2]);
    return list
      .map(({ axes, at }) => {
        const [x, y] = turn(at);
        return { axes, x: fmt(x), y: fmt(-y) };
      })
      .filter((h) => Math.hypot(h.x, h.y) > 12);
  }
  // The angle that changes as a solid is stretched.
  function slope(s) {
    const m = solid(s.kind, s.dim),
      ys = m.pts.map((p) => p[1]),
      H = Math.max(...ys) - Math.min(...ys),
      wide = (y) => Math.max(...m.pts.filter((p) => Math.abs(p[1] - y) < 1e-3).map((p) => Math.hypot(p[0], p[2]))),
      deg = (run) => Math.round((Math.atan2(H, run) * 180) / Math.PI) + "°";
    if (m.family === "space") {
      const arc = m.figure.arcs?.[0];
      if (!arc) return "";
      const [o, a, b] = arc.map((k) => m.points[k].at);
      return m.figure.measure + ": " + Math.round((Math.acos(dot(unit(sub(a, o)), unit(sub(b, o)))) * 180) / Math.PI) + "°";
    }
    if (m.family === "ball" || m.family === "regular" || m.leaning) return "";
    const R = wide(Math.min(...ys));
    if (m.family === "pyramid") return "Yon qirra va asos: " + deg(R);
    if (m.family === "round") {
      if (m.high === 0) return "Yasovchi va asos: " + deg(R);
      if (m.low !== m.high) return "Yasovchi va asos: " + deg(R - wide(Math.max(...ys)));
      return "O‘q kesimi diagonali va asos: " + deg(2 * R);
    }
    if (m.tapered) return "Yon qirra va asos: " + deg(R - wide(Math.max(...ys)));
    return "Diagonal va asos: " + deg(2 * R);
  }
  // Points a teacher can join, with their places on the drawing.
  function points(s) {
    const m = solid(s.kind, s.dim),
      turn = turner(s);
    return Object.entries(m.points).map(([id, { at }]) => {
      const [x, y, z] = turn(at);
      return { id, x: fmt(x), y: fmt(-y), z };
    });
  }
  return {
    graphic,
    chalked,
    features,
    points,
    stretch,
    slope,
    canOpen,
    openPose,
    section: (kind, names, dim) => cutBy(solid(kind, dim), names),
    canCut: (kind) => !["round", "ball", "space"].includes(solid(kind).family),
    // For tests.
    inspect: { solid, opened, netOf, overlaps, section, sphereIn, sphereOut, cutBy, len, sub, dot },
  };
})();
