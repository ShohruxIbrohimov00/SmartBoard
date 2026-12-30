"use strict";
// Plane geometry of the strokes on a page: vertices, crossings, angles, and what must
// stay true while a corner is dragged. No DOM, so that node can test it.
const Planimetry = (() => {
  const NEAR = 1.5,
    TAU = Math.PI * 2;
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  const pairs = (p) => Array.from({ length: p.length / 2 }, (_, i) => [p[i * 2], p[i * 2 + 1]]);
  function corners(s) {
    const p = s.p,
      [x, y] = p,
      u = p.at(-2),
      v = p.at(-1);
    if (s.k === "line") return [[x, y], [u, v]];
    if (s.k === "poly") return pairs(p);
    if (s.k === "rect") return [[x, y], [u, y], [u, v], [x, v]];
    if (s.k === "tri") return [[(x + u) / 2, y], [x, v], [u, v]];
    return [];
  }
  // Marks and names have points of their own, which travel with what is under them.
  const vertices = (s) => (["angle", "tick", "point"].includes(s.k) ? pairs(s.p) : corners(s));
  function sides(strokes) {
    const out = [];
    for (const s of strokes) {
      const c = corners(s);
      for (let i = 0; i < c.length - (s.k === "line" ? 1 : 0); i++) out.push([c[i], c[(i + 1) % c.length]]);
    }
    return out;
  }
  // Where p falls along a-b: 0 at a, 1 at b; and how far from the line it is.
  function along(p, [a, b]) {
    const w = b[0] - a[0],
      h = b[1] - a[1],
      t = ((p[0] - a[0]) * w + (p[1] - a[1]) * h) / (w * w + h * h || 1),
      foot = [a[0] + t * w, a[1] + t * h];
    return { t, foot, off: gap(p, foot) };
  }
  const lies = (p, side, near = NEAR) => {
    const { t, off } = along(p, side),
      edge = near / (gap(...side) || 1);
    return off < near && t > -edge && t < 1 + edge;
  };
  const inside = (p, side) => lies(p, side) && gap(p, side[0]) > NEAR && gap(p, side[1]) > NEAR;
  // The crossing of two sides, or of the lines through them.
  function cross([a, b], [c, d], endless = false) {
    const x = b[0] - a[0],
      y = b[1] - a[1],
      u = d[0] - c[0],
      v = d[1] - c[1],
      det = x * v - y * u;
    if (Math.abs(det) < 1e-6 * gap(a, b) * gap(c, d)) return null;
    const t = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / det,
      k = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / det;
    if (!endless && (t < -0.002 || t > 1.002 || k < -0.002 || k > 1.002)) return null;
    return [a[0] + t * x, a[1] + t * y];
  }
  function crossings(list) {
    const out = [];
    for (let i = 0; i < list.length; i++)
      for (let j = i + 1; j < list.length; j++) {
        const at = cross(list[i], list[j]);
        if (at && !out.some((o) => gap(o, at) < NEAR)) out.push(at);
      }
    return out;
  }
  // Every place where angles can stand.
  function joints(strokes) {
    const list = sides(strokes),
      out = [];
    for (const p of [...list.flat(), ...crossings(list)]) if (!out.some((o) => gap(o, p) < NEAR)) out.push(p);
    return out;
  }
  // The directions that leave a point, each with the far end of its side.
  function ways(list, v) {
    const out = [];
    for (const side of list) {
      if (!lies(v, side)) continue;
      for (const end of side) {
        if (gap(end, v) < NEAR * 2) continue;
        const t = Math.atan2(end[1] - v[1], end[0] - v[0]),
          old = out.find((w) => Math.abs(Math.atan2(Math.sin(w.t - t), Math.cos(w.t - t))) < 0.01);
        if (!old) out.push({ t, end });
        else if (gap(end, v) > gap(old.end, v)) old.end = end;
      }
    }
    return out.sort((a, b) => a.t - b.t);
  }
  // Whole degrees that still add up: neighbours on a line make 180, round a point 360.
  function around(list, v) {
    const w = ways(list, v),
      out = [];
    if (w.length < 2) return out;
    let turned = 0;
    w.forEach((one, i) => {
      const next = w[(i + 1) % w.length],
        turn = (next.t - one.t + TAU) % TAU,
        deg = Math.round(((turned + turn) * 180) / Math.PI) - Math.round((turned * 180) / Math.PI);
      turned += turn;
      if (turn < Math.PI - 0.008) out.push({ v, a: one.end, b: next.end, mid: one.t + turn / 2, deg });
    });
    return out;
  }
  const between = (v, a, b) => {
    const t = Math.atan2(b[1] - v[1], b[0] - v[0]) - Math.atan2(a[1] - v[1], a[0] - v[0]);
    return Math.abs(Math.atan2(Math.sin(t), Math.cos(t)));
  };
  // The three angles of every triangle must make 180 after rounding too.
  function angles(strokes) {
    const list = sides(strokes),
      at = joints(strokes),
      out = at.flatMap((v) => around(list, v)),
      joined = (a, b) => list.some((s) => lies(a, s) && lies(b, s));
    if (at.length > 60) return out;
    const fixed = new Set();
    for (let i = 0; i < at.length; i++)
      for (let j = i + 1; j < at.length; j++) {
        if (!joined(at[i], at[j])) continue;
        for (let k = j + 1; k < at.length; k++) {
          const t = [at[i], at[j], at[k]];
          // Three points in one line make no triangle, however they are taken.
          const long = Math.max(gap(t[0], t[1]), gap(t[1], t[2]), gap(t[2], t[0])),
            twice = Math.abs((t[1][0] - t[0][0]) * (t[2][1] - t[0][1]) - (t[1][1] - t[0][1]) * (t[2][0] - t[0][0]));
          if (!joined(t[0], t[2]) || !joined(t[1], t[2]) || twice / long < NEAR) continue;
          const found = t.map((v, n) => {
            const a = t[(n + 1) % 3],
              b = t[(n + 2) % 3],
              exact = (between(v, a, b) * 180) / Math.PI;
            const mine = out.find(
              (o) =>
                o.v === v &&
                Math.abs((between(v, o.a, o.b) * 180) / Math.PI - exact) < 0.3 &&
                Math.min(between(v, o.a, a), between(v, o.b, a)) < 0.02,
            );
            return { mine, exact };
          });
          if (found.some((f) => !f.mine || fixed.has(f.mine))) continue;
          const whole = found.map((f) => Math.floor(f.exact + 1e-9)),
            rest = found.map((f, n) => [f.exact - whole[n], n]).sort((a, b) => b[0] - a[0]),
            spare = 180 - whole[0] - whole[1] - whole[2];
          for (let n = 0; n < spare; n++) whole[rest[n % 3][1]]++;
          found.forEach((f, n) => {
            f.mine.deg = whole[n];
            fixed.add(f.mine);
          });
        }
      }
    return out;
  }
  // A new point holds on to a name or an end, then to a crossing, then to a side.
  function snap(strokes, x, y, unit) {
    const p = [x, y],
      nearest = (points, within) => {
        let best = null;
        for (const q of points) if (gap(p, q) < within) [best, within] = [q, gap(p, q)];
        return best;
      },
      list = sides(strokes);
    return (
      nearest(strokes.filter((s) => s.k === "point").map((s) => s.p), 16 * unit) ||
      nearest(list.flat(), 14 * unit) ||
      nearest(crossings(list), 12 * unit) ||
      nearest(list.map((s) => along(p, s)).filter((a) => a.t > 0 && a.t < 1).map((a) => a.foot), 10 * unit) ||
      p
    );
  }
  // What is true at the start of a drag and must stay so: points resting on a side keep
  // their place on it, a height stays a height, a crossing and its marks stay together.
  function hold(strokes, grabbed) {
    const nodes = [];
    strokes.forEach((s, i) =>
      vertices(s).forEach((p, j) => {
        let node = nodes.find((n) => gap(n.at, p) < NEAR);
        if (!node) nodes.push((node = { at: p, refs: [] }));
        node.refs.push({ i, j });
      }),
    );
    const find = (p) => nodes.findIndex((n) => gap(n.at, p) < NEAR),
      list = sides(strokes).map(([a, b]) => [find(a), find(b)]),
      place = (ids) => ids.map((n) => nodes[n].at),
      rules = [];
    nodes.forEach((node, n) => {
      const hosts = list.filter((s) => !s.includes(n) && inside(node.at, place(s)));
      if (!hosts.length) return;
      const host = hosts[0],
        other = hosts.find((h) => cross(place(host), place(h), true));
      if (other) return rules.push({ n, type: "cross", host, other });
      // A side from here that stands square on the host: a height.
      const [a, b] = place(host),
        apex = list
          .filter((s) => s.includes(n))
          .map((s) => (s[0] === n ? s[1] : s[0]))
          .find((m) => Math.abs(Math.cos(between(node.at, nodes[m].at, b))) < 0.006);
      rules.push(apex === undefined ? { n, type: "on", host, t: along(node.at, [a, b]).t } : { n, type: "foot", host, apex });
    });
    return { nodes, rules, grabbed: find(grabbed) };
  }
  // The new places of all points when the grabbed one goes to `to`.
  function drag(state, to) {
    const at = state.nodes.map((n) => n.at),
      own = state.rules.find((r) => r.n === state.grabbed),
      seg = (ids) => ids.map((n) => at[n]);
    // A point that rests on a side slides along it.
    at[state.grabbed] = own && own.type !== "cross" ? along(to, seg(own.host)).foot : to;
    for (let pass = 0; pass < 3; pass++)
      for (const r of state.rules) {
        if (r.n === state.grabbed) continue;
        const [a, b] = seg(r.host);
        const next =
          r.type === "on"
            ? [a[0] + (b[0] - a[0]) * r.t, a[1] + (b[1] - a[1]) * r.t]
            : r.type === "foot"
              ? along(at[r.apex], [a, b]).foot
              : cross([a, b], seg(r.other), true);
        if (next) at[r.n] = next;
      }
    return at;
  }
  return { corners, vertices, sides, joints, angles, around, snap, hold, drag, gap };
})();
if (typeof module !== "undefined") module.exports = Planimetry;
