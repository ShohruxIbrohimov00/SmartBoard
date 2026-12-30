// node snap_test.js — what a held stroke is taken for.
const fs = require("fs"),
  assert = require("assert");
const snap = new Function(fs.readFileSync(__dirname + "/web/snap.js", "utf8") + ";return snapInk")();
// A hand's stroke through the given points (in a box 100 wide per unit), with a tremor.
let seed = 7;
const shake = () => (((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5) * 2.4;
function held(points, w, h) {
  const p = [];
  for (let i = 0; i + 1 < points.length; i++)
    for (let t = 0; t < 8; t++)
      for (let j = 0; j < 2; j++)
        p.push(100 + (points[i][j] + ((points[i + 1][j] - points[i][j]) * t) / 8) * (j ? h : w) + shake());
  const got = snap({ k: "pen", p, c: "#000000", w: 4 });
  // An arrow is a line with a head.
  return got?.k || "pen";
}
const integral = [[1, .1], [.85, .01], [.72, 0], [.62, .1], [.56, .3], [.5, .5], [.44, .7], [.38, .9], [.28, 1], [.14, .99], [0, .9]];
for (const [w, h] of [[50, 160], [40, 200], [70, 140], [30, 110]]) {
  assert.equal(held(integral, w, h), "integral", `integral ${w}x${h}`);
  assert.equal(held([...integral].reverse(), w, h), "integral", `integral upwards ${w}x${h}`);
}
// An upright one.
assert.equal(held([[1, .08], [.8, 0], [.6, .08], [.52, .3], [.5, .5], [.48, .7], [.4, .92], [.2, 1], [0, .92]], 50, 150), "integral", "upright");
const others = {
  S: [[1, .15], [.7, 0], [.25, .02], [0, .2], [.25, .42], [.75, .58], [1, .8], [.75, .98], [.3, 1], [0, .85]],
  bracket: [[1, 0], [.3, .2], [0, .5], [.3, .8], [1, 1]],
  closing: [[0, 0], [.7, .2], [1, .5], [.7, .8], [0, 1]],
  slash: [[1, 0], [.5, .5], [0, 1]],
  one: [[0, .3], [1, 0], [.9, .5], [.85, 1]],
  seven: [[0, .05], [1, 0], [.6, .5], [.3, 1]],
};
for (const [name, points] of Object.entries(others))
  for (const [w, h] of [[50, 140], [80, 140]]) assert.notEqual(held(points, w, h), "integral", `${name} ${w}x${h}`);
assert.equal(held([[0, .57], [.1, .5], [.2, 1], [.4, 0], [1, .01]], 220, 90), "root", "root");
assert.equal(held([[0, 0], [.5, .01], [1, .02]], 200, 100), "line", "line");
// A brace, a sum and an arrow, and what must not be taken for them.
const brace = [[1, 0], [.6, .04], [.5, .14], [.5, .38], [.38, .46], [0, .5], [.38, .54], [.5, .62], [.5, .86], [.6, .96], [1, 1]];
const mirrored = brace.map(([x, y]) => [1 - x, y]);
for (const [w, h] of [[30, 120], [40, 200], [24, 90], [50, 150]]) {
  assert.equal(held(brace, w, h), "brace", `brace ${w}x${h}`);
  assert.equal(held(mirrored, w, h), "brace", `closing brace ${w}x${h}`);
  assert.equal(held([...brace].reverse(), w, h), "brace", `brace upwards ${w}x${h}`);
}
const sum = [[1, 0], [0, 0], [.6, .5], [0, 1], [1, 1]];
for (const [w, h] of [[80, 100], [60, 90], [120, 110]]) {
  assert.equal(held(sum, w, h), "sum", `sum ${w}x${h}`);
  assert.equal(held([[1, .12], ...sum, [1, .88]], w, h), "sum", `sum with serifs ${w}x${h}`);
  assert.equal(held([...sum].reverse(), w, h), "sum", `sum upwards ${w}x${h}`);
}
for (const [name, points] of Object.entries({
  one: [[0, .5], [1, .5], [.85, .36], [1, .5], [.85, .64]],
  "one barb": [[0, .5], [1, .5], [.85, .36]],
})) {
  assert.equal(held(points, 200, 100), "line", `arrow ${name}`);
  assert.equal(held(points, 60, 100), "line", `short arrow ${name}`);
}
const not = {
  less: [[1, 0], [.5, .25], [0, .5], [.5, .75], [1, 1]],
  zed: [[0, 0], [1, 0], [.5, .5], [0, 1], [1, 1]],
  seven: [[0, .05], [1, 0], [.6, .5], [.3, 1]],
  ell: [[0, 0], [0, 1], [.6, 1]],
  tick: [[0, .6], [.3, 1], [1, 0]],
  epsilon: [[1, .05], [.2, .1], [.1, .3], [.7, .48], [.1, .66], [.2, .92], [1, .95]],
};
for (const [name, points] of Object.entries(not))
  for (const [w, h] of [[40, 130], [90, 110]]) assert(!["brace", "sum"].includes(held(points, w, h)), `${name} ${w}x${h}: ${held(points, w, h)}`);
const bow = Array.from({ length: 11 }, (_, i) => [(1 - i / 5) ** 2, i / 10]),
  square = [[1, 0], [0, 0], [0, .5], [0, 1], [1, 1]];
for (const [w, h] of [[20, 90], [30, 160], [45, 140], [16, 60]])
  for (const [kind, shape] of [["paren", bow], ["bracket", square]])
    for (const points of [shape, shape.map(([x, y]) => [1 - x, y]), [...shape].reverse()]) { const got = held(points, w, h); assert.equal(got, kind, `${kind} ${w}x${h} got ${got} from ${JSON.stringify(points.slice(0, 3))}`); }
for (const name of ["less", "one", "seven", "ell", "epsilon", "zed"])
  if (not[name]) assert(!["paren", "bracket"].includes(held(not[name], 40, 130)), name + " is no bracket");
for (const name of ["seven", "ell", "tick", "zed"]) assert.notEqual(held(not[name], 90, 110), "line", name + " is no arrow");
console.log("snap: ok");
