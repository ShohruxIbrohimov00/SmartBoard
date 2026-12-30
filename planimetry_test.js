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

s = [line(0, 300, 400, 300), line(100, 100, 100, 300), line(0, 300, 100, 100), line(400, 300, 100, 100)];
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
console.log("planimetry: ok");
