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
  return snap({ k: "pen", p, c: "#000000", w: 4 })?.k || "pen";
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
console.log("snap: ok");
