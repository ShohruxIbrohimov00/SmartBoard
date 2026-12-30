// node solids_test.js — checks the geometry of every solid.
const fs = require("fs"),
  assert = require("assert");
const S = new Function(
  fs.readFileSync(__dirname + "/web/solids.js", "utf8") + ";return SpaceMath",
)();
const { solid, opened, netOf, overlaps, sphereIn, sphereOut, cutBy, len, sub, dot } =
  S.inspect;
const area = (p) => {
  let s = [0, 0, 0];
  for (let i = 1; i + 1 < p.length; i++) {
    const a = sub(p[i], p[0]),
      b = sub(p[i + 1], p[0]);
    s = [
      s[0] + a[1] * b[2] - a[2] * b[1],
      s[1] + a[2] * b[0] - a[0] * b[2],
      s[2] + a[0] * b[1] - a[1] * b[0],
    ];
  }
  return len(s) / 2;
};
const near = (a, b, what, e = 0.01) =>
  assert(Math.abs(a - b) <= e * Math.max(1, Math.abs(b)), `${what}: ${a} != ${b}`);
const poly = ["cube", "box", "skew", "tetra", "octa", "dodeca", "icosa"];
for (const n of [3, 4, 5, 6, 8, 10, 12])
  poly.push("prism-" + n, "pyramid-" + n, "frustum-" + n);
const count = { cube: 6, tetra: 4, octa: 8, dodeca: 12, icosa: 20 };
for (const kind of poly) {
  const m = solid(kind);
  assert.equal(m.pts.length - m.edges.length + m.faces.length, 2, kind + " Euler");
  assert(m.edges.every((e) => e.adj.length === 2), kind);
  if (count[kind]) assert.equal(m.faces.length, count[kind]);
  const total = m.faces.reduce((s, f) => s + area(f.ids.map((i) => m.pts[i])), 0);
  for (const t of [0, 0.4, 1]) {
    const net = opened(m, t);
    assert.equal(net.length, m.faces.length);
    near(net.reduce((s, f) => s + area(f.pts), 0), total, kind + " area");
  }
  // A finished net is flat, connected and without overlaps.
  const flat = opened(m, 1),
    n = m.faces[netOf(m).root].n,
    d = flat.flatMap((f) => f.pts.map((p) => dot(p, n)));
  near(Math.max(...d) - Math.min(...d), 0, kind + " flat", 1e-6);
  assert(!overlaps(flat, n), kind + " net overlaps");
}
for (const kind of ["cylinder", "cone", "cutcone"]) {
  const m = solid(kind),
    sheet = (t) => opened(m, t).reduce((s, f) => s + area(f.pts), 0);
  // Unrolling keeps the area: nothing is stretched.
  for (const t of [0.3, 0.7, 1]) near(sheet(t), sheet(0), kind + " area");
  const pose = S.openPose(kind),
    ys = opened(m, 1).flatMap((f) => f.pts),
    n = [0, Math.sin(pose.rx), Math.cos(pose.rx)],
    d = ys.map((p) => dot(p, n));
  near(Math.max(...d) - Math.min(...d), 0, kind + " flat", 1e-6);
}
// Radii known from textbooks.
const edge = (m) => len(sub(m.pts[m.edges[0].a], m.pts[m.edges[0].b]));
for (const [kind, r, R] of [
  ["cube", 1 / 2, Math.sqrt(3) / 2],
  ["tetra", Math.sqrt(6) / 12, Math.sqrt(6) / 4],
  ["octa", Math.sqrt(6) / 6, Math.SQRT1_2],
  ["dodeca", 1.113516, 1.401259],
  ["icosa", 0.755761, 0.951057],
]) {
  const m = solid(kind);
  near(sphereIn(m).r / edge(m), r, kind + " inner", 1e-4);
  near(sphereOut(m).r / edge(m), R, kind + " outer", 1e-4);
}
// The regular hexagonal section of a cube through three middles of edges.
{
  const m = solid("cube"),
    mids = Object.keys(m.points).filter((k) => k[0] === "e");
  let best = 0;
  for (const a of mids)
    for (const b of mids)
      for (const c of mids) best = Math.max(best, cutBy(m, [a, b, c])?.length || 0);
  assert.equal(best, 6);
}
const space = ["perp", "three", "pierce", "dihedral", "cross", "parallel", "skew", "axes"].map((n) => "space-" + n);
// What a figure calls a right angle is one, however it is stretched.
for (const kind of space)
  for (const dim of [undefined, [1.4, 0.7, 1.2]]) {
    const m = solid(kind, dim);
    for (const three of m.figure.right || []) {
      const [o, a, b] = three.match(/_?[A-Za-z0-9]/g).map((k) => m.points[k].at);
      near(dot(sub(a, o), sub(b, o)) / len(sub(a, o)) / len(sub(b, o)), 0, kind + " " + three, 1e-6);
    }
    for (const line of m.figure.lines) for (const k of line.match(/_?[A-Za-z0-9]/g)) assert(m.points[k], kind + " " + line);
  }
const all = [...space, ...poly, "cylinder", "cone", "cutcone", "sphere", "hemisphere", "ellipsoid"];
let slowest = 0;
for (const kind of all)
  for (const open of S.canOpen(kind) ? [0, 0.5, 1] : [0]) {
    const show = Object.fromEntries(
      S.features(kind).map((f) => [f.id, f.double ? 2 : 1]),
    );
    const s = { kind, color: 1, rx: 0.4, ry: -0.5, hidden: true, show, open };
    S.graphic(s);
    const t = performance.now(),
      svg = S.graphic(s);
    slowest = Math.max(slowest, performance.now() - t);
    assert(!/NaN|undefined|Infinity/.test(svg), kind + " drawing");
  }
console.log(`${all.length} solids: ok, slowest drawing ${slowest.toFixed(1)} ms`);
