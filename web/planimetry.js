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
  // A construction also remembers the points it was built from (q).
  const vertices = (s) => [
    ...(["angle", "tick", "point", "len"].includes(s.k) ? pairs(s.p) : corners(s)),
    ...(s.q && s.r ? pairs(s.q) : []),
  ];
  // Where a tangent drawn from A touches the circle round O. side is 1 or -1.
  function touch(a, o, radius, side) {
    const far = gap(a, o);
    if (far <= radius) return null;
    const t = Math.atan2(a[1] - o[1], a[0] - o[0]) + side * Math.acos(radius / far);
    return [o[0] + radius * Math.cos(t), o[1] + radius * Math.sin(t)];
  }
  // The end that a rule gives to a line from a: the property is kept, not the picture.
  function solve(s, a, b, c) {
    if (s.r === "med") return [(b[0] + c[0]) / 2, (b[1] + c[1]) / 2];
    if (s.r === "bis") {
      // The bisector cuts the far side in the ratio of the two near ones.
      const t = gap(a, b) / (gap(a, b) + gap(a, c) || 1);
      return [b[0] + (c[0] - b[0]) * t, b[1] + (c[1] - b[1]) * t];
    }
    if (s.r === "alt") return along(a, [b, c]).foot;
    if (s.r === "par") return [a[0] + (c[0] - b[0]) * s.ratio, a[1] + (c[1] - b[1]) * s.ratio];
    if (s.r === "tanx") return touch(a, b, s.rr, s.side);
    return null;
  }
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
  // ---- Figures that keep their nature while a corner is pulled
  const add = (a, b) => [a[0] + b[0], a[1] + b[1]],
    minus = (a, b) => [a[0] - b[0], a[1] - b[1]],
    times = (a, k) => [a[0] * k, a[1] * k],
    dot = (a, b) => a[0] * b[0] + a[1] * b[1],
    unit = (a) => times(a, 1 / (Math.hypot(...a) || 1)),
    normal = (a) => [-a[1], a[0]],
    middle = (a, b) => times(add(a, b), 0.5);
  // The corners of a named figure drawn into the box from (x, y) to (u, v).
  function template(t, x, y, u, v) {
    const [x0, x1] = [Math.min(x, u), Math.max(x, u)],
      [y0, y1] = [Math.min(y, v), Math.max(y, v)],
      w = x1 - x0,
      h = y1 - y0,
      mx = (x0 + x1) / 2,
      my = (y0 + y1) / 2,
      side = Math.max(w, h);
    return {
      iso: [[mx, y0], [x0, y1], [x1, y1]],
      eq: [[mx, y1 - (w * Math.sqrt(3)) / 2], [x0, y1], [x1, y1]],
      right: [[x0, y1], [x1, y1], [x0, y0]],
      rect: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]],
      square: [[x0, y0], [x0 + side, y0], [x0 + side, y0 + side], [x0, y0 + side]],
      pgram: [[x0 + w * 0.22, y0], [x1, y0], [x1 - w * 0.22, y1], [x0, y1]],
      rhombus: [[mx, y0], [x1, my], [mx, y1], [x0, my]],
      trap: [[x0, y1], [x1, y1], [x1 - w * 0.22, y0], [x0 + w * 0.22, y0]],
      quad: [[x0 + w * 0.15, y0], [x1, y0 + h * 0.2], [x1 - w * 0.1, y1], [x0, y1]],
    }[t];
  }
  // All the corners when corner k of a figure of kind t goes to `to`.
  function keep(t, pts, k, to) {
    const n = pts.length,
      out = pts.map((p) => p),
      at = (i) => pts[(i + n) % n],
      put = (i, p) => (out[(i + n) % n] = p),
      turned = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])) || 1;
    if (t === "eq") {
      const fixed = at(k + 1),
        way = turned(at(k), at(k + 1), at(k + 2)),
        d = minus(fixed, to),
        a = (way * Math.PI) / 3;
      put(k, to);
      put(k + 2, add(to, [d[0] * Math.cos(a) - d[1] * Math.sin(a), d[0] * Math.sin(a) + d[1] * Math.cos(a)]));
    } else if (t === "iso") {
      // Corner 0 is where the two equal sides meet.
      const base = middle(pts[1], pts[2]);
      if (k === 0) {
        const axis = unit(normal(minus(pts[2], pts[1])));
        put(0, add(base, times(axis, dot(minus(to, base), axis))));
      } else {
        const axis = unit(minus(base, pts[0])),
          rel = minus(to, pts[0]);
        put(k, to);
        put(3 - k, add(pts[0], minus(times(axis, 2 * dot(rel, axis)), rel)));
      }
    } else if (t === "right") {
      // The right angle is at corner 0.
      if (k === 0) {
        const m = middle(pts[1], pts[2]);
        put(0, add(m, times(unit(minus(to, m)), gap(pts[1], pts[2]) / 2)));
      } else {
        const other = 3 - k,
          way = turned(pts[0], pts[k], pts[other]);
        put(k, to);
        put(other, add(pts[0], times(unit(normal(minus(to, pts[0]))), way * gap(pts[0], pts[other]))));
      }
    } else if (t === "rect") {
      const opposite = at(k + 2),
        one = unit(minus(at(k + 1), opposite)),
        two = unit(minus(at(k - 1), opposite)),
        d = minus(to, opposite);
      put(k, to);
      put(k + 1, add(opposite, times(one, dot(d, one))));
      put(k - 1, add(opposite, times(two, dot(d, two))));
    } else if (t === "square" || t === "rhombus") {
      const opposite = at(k + 2),
        m = middle(to, opposite),
        half = t === "square" ? gap(to, opposite) / 2 : gap(at(k + 1), at(k - 1)) / 2,
        side = times(unit(normal(minus(to, opposite))), half),
        way = turned(at(k), at(k + 1), at(k + 2));
      put(k, to);
      put(k + 1, add(m, times(side, -way)));
      put(k - 1, add(m, times(side, way)));
    } else if (t === "pgram") {
      put(k, to);
      put(k + 2, minus(add(at(k + 1), at(k - 1)), to));
    } else if (t === "trap") {
      // 0 and 1 are the base; 2 and 3 stay on a line parallel to it.
      const u = unit(minus(pts[1], pts[0])),
        v = normal(u);
      if (k > 1) {
        const h = dot(minus(to, pts[0]), v),
          other = 5 - k;
        put(k, to);
        put(other, add(pts[other], times(v, h - dot(minus(pts[other], pts[0]), v))));
      } else {
        put(k, to);
        const u2 = unit(minus(out[1], out[0])),
          v2 = normal(u2);
        for (const [top, from] of [[2, 1], [3, 0]])
          put(top, add(out[from], add(times(u2, dot(minus(pts[top], pts[from]), u)), times(v2, dot(minus(pts[top], pts[from]), v)))));
      }
    } else put(k, to);
    return out;
  }
  // The circle inside a triangle, or round it.
  function circleOf(kind, a, b, c) {
    let o, r;
    if (kind === "in") {
      const [x, y, z] = [gap(b, c), gap(c, a), gap(a, b)],
        sum = x + y + z || 1;
      o = [(x * a[0] + y * b[0] + z * c[0]) / sum, (x * a[1] + y * b[1] + z * c[1]) / sum];
      r = along(o, [a, b]).off;
    } else {
      const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1])) || 1e-9,
        sq = (p) => p[0] * p[0] + p[1] * p[1];
      o = [
        (sq(a) * (b[1] - c[1]) + sq(b) * (c[1] - a[1]) + sq(c) * (a[1] - b[1])) / d,
        (sq(a) * (c[0] - b[0]) + sq(b) * (a[0] - c[0]) + sq(c) * (b[0] - a[0])) / d,
      ];
      r = gap(o, a);
    }
    return { o, r };
  }
  const circles = (strokes) =>
    strokes.filter((s) => s.k === "circle").map((s) => ({ o: [(s.p[0] + s.p[2]) / 2, (s.p[1] + s.p[3]) / 2], r: Math.abs(s.p[2] - s.p[0]) / 2 }));
  const onRim = (p, c) => add(c.o, times(unit(minus(p, c.o)), c.r));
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
      nearest(circles(strokes).map((c) => c.o), 12 * unit) ||
      nearest(list.map((s) => along(p, s)).filter((a) => a.t > 0 && a.t < 1).map((a) => a.foot), 10 * unit) ||
      nearest(circles(strokes).map((c) => onRim(p, c)), 10 * unit) ||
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
      rules = [],
      built = new Set();
    strokes.forEach((s) => {
      if (s.t) rules.push({ n: -1, type: "shape", t: s.t, ids: corners(s).map(find) });
    });
    for (const s of strokes) {
      if (!s.r || s.k !== "line") continue;
      if (s.r === "mid") {
        const ends = corners(s).map(find);
        rules.push({ n: ends[0], type: "mid", ends, q: pairs(s.q).map(find) });
        built.add(ends[0]).add(ends[1]);
        continue;
      }
      const [from, to] = corners(s),
        q = pairs(s.q).map(find);
      if (s.r === "tan") rules.push({ n: find(from), type: "tan", s, ends: [find(from), find(to)], o: q[0], t: q[1] });
      else rules.push({ n: find(to), type: "built", s, a: find(from), q });
      built.add(find(to));
      if (s.r === "tan") built.add(find(from)).add(q[1]);
    }
    nodes.forEach((node, n) => {
      if (built.has(n)) return;
      const hosts = list.filter((s) => !s.includes(n) && inside(node.at, place(s)));
      if (!hosts.length) {
        // A point of a circle stays on it.
        const rim = circles(strokes).find((c) => Math.abs(gap(node.at, c.o) - c.r) < NEAR);
        if (rim) rules.push({ n, type: "rim", rim });
        return;
      }
      const host = hosts[0],
        other = hosts.find((h) => cross(place(host), place(h), true));
      if (other) return rules.push({ n, type: "cross", host, other });
      rules.push({ n, type: "on", host, t: along(node.at, place(host)).t });
    });
    return { nodes, rules, grabbed: find(grabbed) };
  }
  // The new places of all points when the grabbed one goes to `to`.
  function drag(state, to) {
    const at = state.nodes.map((n) => n.at),
      own = state.rules.find((r) => r.n === state.grabbed),
      seg = (ids) => ids.map((n) => at[n]);
    // A point that rests on a side slides along it.
    at[state.grabbed] = own?.type === "on" ? along(to, seg(own.host)).foot : own?.type === "rim" ? onRim(to, own.rim) : to;
    // A named figure that the hand holds keeps its nature.
    for (const r of state.rules)
      if (r.type === "shape" && r.ids.includes(state.grabbed))
        keep(r.t, r.ids.map((n) => state.nodes[n].at), r.ids.indexOf(state.grabbed), to).forEach((p, j) => (at[r.ids[j]] = p));
    for (let pass = 0; pass < 3; pass++)
      for (const r of state.rules) {
        if (r.type === "tan") {
          // An end of a tangent pulled away: the point of contact runs round the circle.
          const mine = r.ends.indexOf(state.grabbed);
          if (mine < 0) continue;
          const o = at[r.o],
            old = state.nodes[r.t].at,
            radius = gap(state.nodes[r.o].at, old),
            found = [1, -1].map((side) => touch(to, o, radius, side)).filter(Boolean).sort((a, b) => gap(a, old) - gap(b, old))[0];
          if (!found) {
            at[state.grabbed] = state.nodes[state.grabbed].at;
            continue;
          }
          at[r.t] = found;
          at[r.ends[1 - mine]] = [2 * found[0] - to[0], 2 * found[1] - to[1]];
          continue;
        }
        if (r.type === "shape" || r.type === "rim") continue;
        if (r.type === "mid") {
          const q = seg(r.q);
          at[r.ends[0]] = middle(q[0], q[1]);
          at[r.ends[1]] = middle(q[2], q[3]);
          continue;
        }
        if (r.type === "built") {
          const b = at[r.q[0]],
            c = r.q.length > 1 ? at[r.q[1]] : null;
          // The length of a parallel is the hand's to choose; its direction is not.
          if (r.n === state.grabbed && r.s.r === "par") {
            const a = at[r.a],
              t = ((to[0] - a[0]) * (c[0] - b[0]) + (to[1] - a[1]) * (c[1] - b[1])) / (gap(b, c) ** 2 || 1);
            at[r.n] = solve({ ...r.s, ratio: t }, a, b, c);
            continue;
          }
          const next = solve(r.s, at[r.a], b, c);
          if (next) at[r.n] = next;
          continue;
        }
        if (r.n === state.grabbed) continue;
        const [a, b] = seg(r.host);
        const next = r.type === "on" ? [a[0] + (b[0] - a[0]) * r.t, a[1] + (b[1] - a[1]) * r.t] : cross([a, b], seg(r.other), true);
        if (next) at[r.n] = next;
      }
    return at;
  }
  return { corners, vertices, sides, joints, ways, lies, along, angles, around, snap, hold, drag, solve, touch, template, keep, circleOf, gap };
})();
if (typeof module !== "undefined") module.exports = Planimetry;
