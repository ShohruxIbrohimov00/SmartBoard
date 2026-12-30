const inkDistance = (u, v) => Math.hypot(u[0] - v[0], u[1] - v[1]);
function simplifyInk(q, tol, depth = 0) {
  if (depth > 10) return q;
  const u = q[0],
    v = q.at(-1),
    w = v[0] - u[0],
    h = v[1] - u[1];
  let split = -1,
    greatest = tol;
  for (let i = 1; i < q.length - 1; i++) {
    const p = q[i];
    const k = Math.max(
      0,
      Math.min(
        1,
        ((p[0] - u[0]) * w + (p[1] - u[1]) * h) / (w * w + h * h || 1),
      ),
    );
    const gap = inkDistance(p, [u[0] + k * w, u[1] + k * h]);
    if (gap > greatest) {
      greatest = gap;
      split = i;
    }
  }
  return split < 0
    ? [u, v]
    : simplifyInk(q.slice(0, split + 1), tol, depth + 1)
        .slice(0, -1)
        .concat(simplifyInk(q.slice(split), tol, depth + 1));
}
// A root sign: down to a low point, a straight rise to the top, then the roof to the right.
// Returns [left, roof, end of the roof, bottom], or null.
function rootOf(pts, top, bottom) {
  const h = bottom - top,
    low = pts.findIndex((p) => p[1] === bottom),
    high = pts.findIndex((p, i) => i > low && p[1] < top + 0.14 * h);
  if (h < 16 || low < 1 || high < 0) return null;
  const a = pts[0],
    b = pts[low],
    c = pts[high],
    roof = pts.slice(high),
    end = roof.at(-1),
    long = inkDistance(b, c);
  // It starts to the left of the low point, well below the roof.
  if (a[1] < top + 0.2 * h || a[0] > b[0] || b[0] - a[0] > h || c[0] <= b[0] || c[0] - b[0] > 0.9 * h) return null;
  // The rise is straight, the roof level and long enough to tell it from a tick.
  const bent = pts.slice(low, high).some((p) => Math.abs((c[0] - b[0]) * (p[1] - b[1]) - (c[1] - b[1]) * (p[0] - b[0])) / long > 0.12 * long);
  if (bent || end[0] - c[0] < 0.35 * h || roof.some((p) => Math.abs(p[1] - c[1]) > 0.2 * h || p[0] < c[0] - 0.15 * h)) return null;
  const y = roof.reduce((sum, p) => sum + p[1], 0) / roof.length,
    round = (n) => Math.round(n * 100) / 100;
  return [c[0] - 0.68 * (bottom - y), y, end[0], bottom].map(round);
}
// An integral sign: a hook over the top to the right, a stem, a hook under the bottom to
// the left. Drawn either way up. Returns [left, top, right, bottom], or null.
function integralOf(pts, left, top, right, bottom) {
  const h = bottom - top,
    w = right - left;
  if (h < 30 || w < 0.12 * h || w > 0.7 * h) return null;
  const q = pts[0][1] > pts.at(-1)[1] ? [...pts].reverse() : pts,
    head = q.findIndex((p) => p[1] === top),
    foot = q.findIndex((p) => p[1] === bottom),
    a = q[0],
    z = q.at(-1);
  // Both ends turn back: down from the top on the right, up from the bottom on the left.
  if (foot <= head || a[1] > top + 0.3 * h || z[1] < bottom - 0.3 * h) return null;
  if (a[1] - top < 0.02 * h || bottom - z[1] < 0.02 * h) return null;
  if (a[0] - q[head][0] < 0.1 * w || q[foot][0] - z[0] < 0.1 * w) return null;
  // The stem never wanders back to the right, as the middle of an S does.
  const stem = q.slice(head, foot + 1).filter((p) => p[1] > top + 0.2 * h && p[1] < bottom - 0.2 * h);
  let least = Infinity;
  for (const p of stem) {
    if (p[0] > least + 0.14 * w) return null;
    least = Math.min(least, p[0]);
  }
  if (stem.length < 2 || stem[0][0] - stem.at(-1)[0] > 0.6 * w) return null;
  const wide = Math.max(0.22 * h, Math.min(0.42 * h, w)),
    mid = (left + right) / 2;
  return [mid - wide / 2, top, mid + wide / 2, bottom].map((n) => Math.round(n * 100) / 100);
}
// An arrow drawn without lifting: a straight shaft, then a head that turns back from the tip.
// Returns [from x, from y, tip x, tip y], or null.
function arrowOf(pts, least) {
  const a = pts[0],
    far = Math.max(...pts.map((p) => inkDistance(a, p)));
  // The first arrival: with two barbs the hand passes the tip twice.
  let tip = pts.findIndex((p) => inkDistance(a, p) >= far - Math.max(3, 0.03 * far));
  while (tip + 1 < pts.length && inkDistance(a, pts[tip + 1]) > inkDistance(a, pts[tip])) tip++;
  const b = pts[tip],
    long = inkDistance(a, b),
    tail = pts.slice(tip + 1);
  if (long < least || !tail.length || simplifyInk(pts.slice(0, tip + 1), long * 0.07).length !== 2) return null;
  const u = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
  let reach = 0,
    wide = 0;
  for (const p of tail) {
    const along = (p[0] - b[0]) * u[0] + (p[1] - b[1]) * u[1],
      off = Math.abs((p[1] - b[1]) * u[0] - (p[0] - b[0]) * u[1]);
    if (along > 0.06 * long) return null;
    reach = Math.max(reach, inkDistance(p, b));
    if (along < -0.03 * long) wide = Math.max(wide, off);
  }
  if (reach < Math.max(6, 0.07 * long) || reach > 0.42 * long || wide < Math.max(4, 0.035 * long)) return null;
  return [...a, ...b];
}
// A sum sign in one stroke: bar, in to the middle, out again, bar. Either way round.
function sumOf(pts, left, top, right, bottom, scale) {
  const w = right - left,
    h = bottom - top;
  if (h < 24 || w < 0.4 * h || w > 1.6 * h) return null;
  let q = corners4(pts, scale * 0.09);
  // The little serifs at the ends of the bars are not needed to know it.
  const short = (i, j) => inkDistance(q[i], q[j]) < 0.3 * h && Math.abs(q[i][1] - q[j][1]) > Math.abs(q[i][0] - q[j][0]);
  if (q.length > 5 && short(0, 1)) q = q.slice(1);
  if (q.length > 5 && short(q.length - 1, q.length - 2)) q = q.slice(0, -1);
  if (q.length !== 5) return null;
  if (q[0][1] > q[4][1]) q = [...q].reverse();
  const [a, b, c, d, e] = q.map((p) => [(p[0] - left) / w, (p[1] - top) / h]);
  if (a[1] > 0.22 || b[1] > 0.22 || d[1] < 0.78 || e[1] < 0.78) return null;
  if (a[0] < 0.65 || e[0] < 0.65 || b[0] > 0.3 || d[0] > 0.3) return null;
  if (c[0] < 0.3 || c[0] > 0.92 || c[1] < 0.28 || c[1] > 0.72) return null;
  return [left, top, right, bottom].map((n) => Math.round(n * 100) / 100);
}
// A curly brace: down (or up) with a sharp point halfway and level stretches either side of
// it, which is what a bracket or a "<" lacks. Returns [point side, top, open side, bottom].
function braceOf(pts, left, top, right, bottom) {
  const w = right - left,
    h = bottom - top;
  if (h < 36 || w < 0.08 * h || w > 0.55 * h) return null;
  const q = pts[0][1] > pts.at(-1)[1] ? [...pts].reverse() : pts;
  if (q[0][1] > top + 0.12 * h || q.at(-1)[1] < bottom - 0.12 * h) return null;
  // Where the stroke is at each height, going down.
  const at = (t) => {
    const y = top + t * h,
      i = q.findIndex((p) => p[1] >= y);
    if (i < 1) return q[Math.max(0, i)][0];
    const [a, b] = [q[i - 1], q[i]];
    return a[0] + ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1] || 1);
  };
  if (q.some((p, i) => i && p[1] < q[i - 1][1] - 0.08 * h)) return null;
  const ends = (q[0][0] + q.at(-1)[0]) / 2,
    way = ends > (left + right) / 2 ? 1 : -1,
    point = way > 0 ? left : right,
    open = way > 0 ? right : left,
    far = (x) => (x - point) / (open - point),
    middle = Math.min(...[0.44, 0.47, 0.5, 0.53, 0.56].map((t) => far(at(t))));
  if (middle > 0.22 || far(q[0][0]) < 0.6 || far(q.at(-1)[0]) < 0.6) return null;
  for (const [near, level] of [[0.2, 0.37], [0.8, 0.63]]) {
    if (far(at(level)) < 0.34 || far(at(level)) > 0.85 || Math.abs(far(at(near)) - far(at(level))) > 0.24) return null;
  }
  return [point, top, open, bottom].map((n) => Math.round(n * 100) / 100);
}
// The real corners: a tremor on a straight side leaves points that bend nothing.
function corners4(pts, tol) {
  const q = simplifyInk(pts, tol);
  for (let i = 1; i < q.length - 1; ) {
    const [a, p, b] = [q[i - 1], q[i], q[i + 1]],
      off = Math.abs((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) / (inkDistance(a, b) || 1);
    if (off < tol) q.splice(i, 1);
    else i++;
  }
  return q;
}
// A square bracket: level, down, level. Returns [spine side, top, open side, bottom].
function bracketOf(pts, left, top, right, bottom, scale) {
  const w = right - left,
    h = bottom - top;
  if (h < 36 || w < 0.1 * h || w > 0.45 * h) return null;
  let q = corners4(pts, scale * 0.07);
  if (q.length !== 4) return null;
  if (q[0][1] > q[3][1]) q = [...q].reverse();
  const [a, b, c, d] = q.map((p) => [(p[0] - left) / w, (p[1] - top) / h]),
    way = (a[0] + d[0]) / 2 > 0.5 ? 1 : -1,
    spine = way > 0 ? 0 : 1;
  if (a[1] > 0.12 || b[1] > 0.12 || c[1] < 0.88 || d[1] < 0.88) return null;
  if (Math.abs(b[0] - spine) > 0.25 || Math.abs(c[0] - spine) > 0.25 || Math.abs(a[0] - spine) < 0.65 || Math.abs(d[0] - spine) < 0.65) return null;
  return (way > 0 ? [left, top, right, bottom] : [right, top, left, bottom]).map((n) => Math.round(n * 100) / 100);
}
// A round bracket: one smooth bow. Returns [bow side, top, open side, bottom].
function parenOf(pts, left, top, right, bottom) {
  const w = right - left,
    h = bottom - top;
  if (h < 36 || w < 0.1 * h || w > 0.42 * h) return null;
  const q = pts[0][1] > pts.at(-1)[1] ? [...pts].reverse() : pts;
  if (q[0][1] > top + 0.1 * h || q.at(-1)[1] < bottom - 0.1 * h) return null;
  if (q.some((p, i) => i && p[1] < q[i - 1][1] - 0.08 * h)) return null;
  const way = (q[0][0] + q.at(-1)[0]) / 2 > (left + right) / 2 ? 1 : -1,
    bow = way > 0 ? left : right,
    open = way > 0 ? right : left;
  // Across the bow at each height: a parabola, within a hand's tremor.
  let off = 0;
  for (let i = 1; i < q.length - 1; i++) {
    const t = (q[i][1] - top) / h,
      far = (q[i][0] - bow) / (open - bow),
      more = far - (2 * t - 1) ** 2;
    if (Math.abs(more) > 0.3) return null;
    off += more;
  }
  // Straight arms ("<") lie outside the parabola nearly all the way.
  if (off / (q.length - 2) > 0.11) return null;
  return [bow, top, open, bottom].map((n) => Math.round(n * 100) / 100);
}
// Recognize a deliberately held freehand stroke in logical board units.
function snapInk(s, least = 50) {
  const a = s.p;
  if (a.length < 6) return null;
  const pts = [];
  for (let i = 0; i < a.length; i += 2) pts.push([a[i], a[i + 1]]);
  const dx = pts.map((p) => p[0]),
    dy = pts.map((p) => p[1]);
  const x = Math.min(...dx),
    X = Math.max(...dx),
    y = Math.min(...dy),
    Y = Math.max(...dy);
  const scale = Math.max(X - x, Y - y);
  // A vector over a letter is shorter than any other shape.
  const arrow = arrowOf(pts, least * 0.6);
  if (arrow) return { ...s, k: "line", p: arrow, e: 1 };
  if (scale < least) return null;
  const root = rootOf(pts, y, Y);
  if (root) return { ...s, k: "root", p: root };
  const integral = integralOf(pts, x, y, X, Y);
  if (integral) return { ...s, k: "integral", p: integral };
  const sum = sumOf(pts, x, y, X, Y, scale);
  if (sum) return { ...s, k: "sum", p: sum };
  const brace = braceOf(pts, x, y, X, Y);
  if (brace) return { ...s, k: "brace", p: brace };
  const bracket = bracketOf(pts, x, y, X, Y, scale);
  if (bracket) return { ...s, k: "bracket", p: bracket };
  const paren = parenOf(pts, x, y, X, Y);
  if (paren) return { ...s, k: "paren", p: paren };
  if (inkDistance(pts[0], pts.at(-1)) > 0.18 * scale) {
    return simplifyInk(pts, scale * 0.055).length === 2
      ? { ...s, k: "line", p: [...pts[0], ...pts.at(-1)] }
      : null;
  }
  const center = [(x + X) / 2, (y + Y) / 2],
    radius = (X - x + Y - y) / 4;
  if (
    pts.length >= 12 &&
    pts.every((p) => Math.abs(inkDistance(p, center) - radius) < 0.16 * radius)
  ) {
    const [cx, cy] = center;
    return {
      ...s,
      k: "circle",
      p: [cx - radius, cy - radius, cx + radius, cy + radius],
    };
  }
  const poly = simplifyInk([...pts, pts[0]], 0.065 * scale).slice(0, -1);
  if (
    poly.length === 4 &&
    [
      [x, y],
      [x, Y],
      [X, y],
      [X, Y],
    ].every((c) => poly.some((p) => inkDistance(c, p) < scale * 0.12))
  )
    return { ...s, k: "rect", p: [x, y, X, Y] };
  if (poly.length === 3 || poly.length === 4)
    return { ...s, k: "pen", p: [...poly.flat(), ...poly[0]] };
  return null;
}
