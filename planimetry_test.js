// node planimetry_test.js — crossings, angle sums and what survives a drag.
const assert = require("assert"),
  P = require("./web/planimetry.js");
const line = (...p) => ({ k: "line", p });
const degs = (s, v) => P.angles(s).filter((a) => P.gap(a.v, v) < 2).map((a) => a.deg);

const x = [line(0, 0, 200, 100), line(0, 100, 200, 0)];
assert.equal(degs(x, [100, 50]).length, 4);
assert.equal(degs(x, [100, 50]).reduce((a, b) => a + b), 360);

const ray = [line(0, 100, 300, 100), line(100, 100, 171, 20)];
assert.equal(degs(ray, [100, 100]).length, 2);
assert.equal(degs(ray, [100, 100]).reduce((a, b) => a + b), 180);

for (let i = 0; i < 500; i++) {
  const r = () => Math.round(Math.random() * 800),
    a = [r(), r()], b = [r(), r()], c = [r(), r()];
  const tri = [{ k: "poly", p: [...a, ...b, ...c] }];
  const got = P.angles(tri);
  if (got.length === 3) assert.equal(got.reduce((s, o) => s + o.deg, 0), 180, JSON.stringify(tri));
}

// A ray keeps its place on the line, a height stays square, a crossing stays one.
let s = [line(0, 100, 300, 100), line(100, 100, 150, 20)];
let at = P.drag(P.hold(s, [300, 100]), [300, 200]);
let n = P.hold(s, [300, 100]).nodes.findIndex((m) => P.gap(m.at, [100, 100]) < 1);
assert(P.gap(at[n], [100, 100 + 100 / 3]) < 0.01);

s = [line(0, 300, 400, 300), { k: "line", r: "alt", p: [100, 100, 100, 300], q: [0, 300, 400, 300] }, line(0, 300, 100, 100), line(400, 300, 100, 100)];
let st = P.hold(s, [100, 100]);
at = P.drag(st, [250, 80]);
n = st.nodes.findIndex((m) => P.gap(m.at, [100, 300]) < 1);
assert(P.gap(at[n], [250, 300]) < 0.01);

s = [line(0, 0, 200, 200), line(0, 200, 200, 0), line(100, 100, 100, 300)];
st = P.hold(s, [200, 0]);
at = P.drag(st, [300, 0]);
n = st.nodes.findIndex((m) => P.gap(m.at, [100, 100]) < 1);
assert(P.gap(at[n], [120, 120]) < 0.01);

// The angle marks of a crossing go where the crossing goes.
s = [line(0, 0, 200, 200), line(0, 200, 200, 0), { k: "angle", p: [100, 100, 200, 200, 200, 0] }];
st = P.hold(s, [200, 0]);
at = P.drag(st, [200, 100]);
n = st.nodes.findIndex((m) => P.gap(m.at, [100, 100]) < 1);
assert(P.gap(at[n], [400 / 3, 400 / 3]) < 0.01, String(at[n]));

assert(P.gap(P.snap([line(0, 0, 200, 0)], 77, 6, 1), [77, 0]) < 0.01);
assert(P.gap(P.snap(x, 104, 55, 1), [100, 50]) < 0.01);
// A median, a bisector and a parallel keep their property in any triangle.
const node = (state, q) => state.nodes.findIndex((m) => P.gap(m.at, q) < 1);
for (const r of ["med", "bis"]) {
  const A = [200, 0], B = [0, 300], C = [600, 300], D = P.solve({ r }, A, B, C);
  s = [{ k: "poly", p: [...A, ...B, ...C] }, { k: "line", r, p: [...A, ...D], q: [...B, ...C] }];
  st = P.hold(s, B);
  at = P.drag(st, [-100, 420]);
  const d = at[node(st, D)], b = at[node(st, B)];
  if (r === "med") assert(Math.abs(P.gap(b, d) - P.gap(d, C)) < 0.01);
  else assert(Math.abs(P.gap(b, d) / P.gap(d, C) - P.gap(A, b) / P.gap(A, C)) < 0.001);
}
// Tangents stay square on the radius, from a point outside and at a point of the circle.
const O = [300, 300], T = P.touch([600, 300], O, 100, 1);
const square = (a, t, o) => Math.abs((a[0] - t[0]) * (o[0] - t[0]) + (a[1] - t[1]) * (o[1] - t[1])) < 0.01;
s = [{ k: "line", r: "tanx", rr: 100, side: 1, p: [600, 300, ...T], q: [...O] }];
st = P.hold(s, [600, 300]);
at = P.drag(st, [500, 500]);
assert(square(at[node(st, [600, 300])], at[node(st, T)], O) && Math.abs(P.gap(at[node(st, T)], O) - 100) < 0.01);
s = [{ k: "line", r: "tan", p: [200, 200, 400, 200], q: [300, 300, 300, 200] }];
st = P.hold(s, [400, 200]);
at = P.drag(st, [450, 260]);
const end = at[node(st, [400, 200])], contact = at[node(st, [300, 200])];
assert(square(end, contact, O) && Math.abs(P.gap(contact, O) - 100) < 0.01, String(contact));
// Every named figure keeps its nature, whichever corner is pulled.
const sides = (p) => p.map((a, i) => P.gap(a, p[(i + 1) % p.length]));
const corner = (p, i) => {
  const a = p[i], u = p[(i + 1) % p.length], v = p[(i + p.length - 1) % p.length];
  return (Math.acos(((u[0] - a[0]) * (v[0] - a[0]) + (u[1] - a[1]) * (v[1] - a[1])) / P.gap(a, u) / P.gap(a, v)) * 180) / Math.PI;
};
const even = (a, b) => Math.abs(a - b) < 0.01;
const nature = {
  eq: (p) => sides(p).every((l) => even(l, sides(p)[0])),
  iso: (p) => even(sides(p)[0], sides(p)[2]),
  right: (p) => even(corner(p, 0), 90),
  rect: (p) => [0, 1, 2, 3].every((i) => even(corner(p, i), 90)),
  square: (p) => [0, 1, 2, 3].every((i) => even(corner(p, i), 90) && even(sides(p)[i], sides(p)[0])),
  rhombus: (p) => sides(p).every((l) => even(l, sides(p)[0])),
  pgram: (p) => even(sides(p)[0], sides(p)[2]) && even(sides(p)[1], sides(p)[3]),
  trap: (p) => Math.abs((p[1][0] - p[0][0]) * (p[2][1] - p[3][1]) - (p[1][1] - p[0][1]) * (p[2][0] - p[3][0])) < 0.5,
};
for (const [t, holds] of Object.entries(nature)) {
  const start = P.template(t, 100, 100, 400, 320);
  assert(holds(start), t + " drawn");
  for (let k = 0; k < start.length; k++) {
    s = [{ k: "poly", t, p: start.flat() }];
    st = P.hold(s, start[k]);
    at = P.drag(st, [start[k][0] + 31, start[k][1] + 17]);
    const now = start.map((c) => at[node(st, c)]);
    assert(holds(now), t + " corner " + k + " " + JSON.stringify(now));
    assert(P.gap(now[k], start[k]) > 5, t + " corner " + k + " did not move");
  }
}
console.log("planimetry: ok");
