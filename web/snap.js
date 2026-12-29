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
