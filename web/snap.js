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
  if (scale < least) return null;
  const root = rootOf(pts, y, Y);
  if (root) return { ...s, k: "root", p: root };
  const integral = integralOf(pts, x, y, X, Y);
  if (integral) return { ...s, k: "integral", p: integral };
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
