"use strict";
// The teacher's side of a graph: adding it, selecting, moving, resizing and changing it.
// A graph is a stroke, and a changed stroke gets a new id, so undo and students follow.
let graphID = null, // The selected graph.
  graphBefore = null, // What students have, while a change is under way.
  graphSent = 0,
  graphTimer = 0;
const graphStroke = () => page().ink.find((s) => s.k === "graph" && s.id === graphID);

// What only the teacher sees: a handle on every open graph, and a frame with a corner to
// pull round the selected one.
function drawGraphFrame() {
  board.querySelector("#graphFrame")?.remove();
  const list = page().ink.filter((s) => s.k === "graph" && !s.g.min);
  if (!list.length) return;
  const frame = svgNode("g", { id: "graphFrame", "pointer-events": "none" });
  for (const s of list) {
    const [x, y, u, v] = s.p,
      on = s.id === graphID,
      color = on ? "#f59e0b" : "#64748b";
    if (on)
      frame.append(
        svgNode("rect", { x, y, width: u - x, height: v - y, fill: "none", stroke: color, "stroke-width": px(3) }),
        svgNode("circle", { cx: u, cy: v, r: px(11), fill: color, stroke: "white", "stroke-width": px(2.5) }),
      );
    const dot = px(3.6);
    frame.append(svgNode("circle", { cx: x, cy: y, r: px(13), fill: color, stroke: "white", "stroke-width": px(2.5) }));
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
      frame.append(svgNode("circle", { cx: x + i * dot, cy: y + j * dot, r: px(1.8), fill: "white" }));
  }
  board.append(frame);
}
function showGraph() {
  const s = graphStroke();
  if (!s) graphID = null;
  // A folded graph has no settings until it is opened.
  ui.set({ graph: s && !s.g.min ? s.g : null, ...(s ? {} : { graphPan: false }) });
  drawGraphFrame();
}
// After the page is drawn again, undo or another page may have taken the graph away.
function checkGraph() {
  graphBefore = null;
  showGraph();
}
function selectGraph(id) {
  finishSolid();
  commitText();
  unpick();
  graphID = id;
  ui.set({ graphPan: false });
  showGraph();
}
function deselectGraph() {
  commitGraph();
  graphID = null;
  showGraph();
}
function insertGraph() {
  commitText();
  finishSolid();
  const [x, y, X, Y] = seen(),
    count = page().ink.filter((s) => s.k === "graph").length;
  if (count >= 12) return toast("Bu betda grafiklar juda ko‘p.");
  // Right, then left, then the middle: two fit side by side, clear of the settings.
  const wide = Math.min(0.44 * (X - x), 1.1 * (Y - y)),
    tall = Math.min(0.8 * wide, 0.85 * (Y - y)),
    middle = x + (X - x) * [0.73, 0.27, 0.5][count % 3],
    shift = Math.floor(count / 3) * 30;
  const [dx, dy] = stayInside([0, 0, wide, tall], middle - wide / 2 + shift, (y + Y - tall) / 2 + shift);
  const stroke = {
    id: strokeID(),
    k: "graph",
    c: "#3159e9",
    w: 0,
    p: [dx, dy, dx + wide, dy + tall].map(round2),
    g: { f: [""], p: {}, v: [0, 0, 14], pts: true },
  };
  const before = snapshot();
  remember();
  page().ink.push(stroke);
  shape(stroke, $("#strokes"));
  sendChanges(before);
  scheduleSave();
  refreshButtons();
  selectGraph(stroke.id);
}

function sendGraph() {
  clearTimeout(graphTimer);
  graphTimer = 0;
  if (!graphBefore) return;
  graphSent = performance.now();
  sendChanges(graphBefore);
  graphBefore = snapshot();
}
// Puts a changed copy in the place of the selected graph. Students follow a moving
// slider or finger about fifteen times a second.
function changeGraph(change, done) {
  const i = page().ink.findIndex((s) => s.id === graphID);
  if (i < 0) return;
  if (!graphBefore) {
    graphBefore = snapshot();
    remember();
  }
  const next = { ...page().ink[i], ...change, id: strokeID() };
  replaceStroke(i, [next]);
  graphID = next.id;
  ui.set({ graph: next.g });
  drawGraphFrame();
  refreshButtons();
  if (done) commitGraph();
  else if (performance.now() - graphSent > 66) sendGraph();
  else graphTimer ||= setTimeout(sendGraph, 70);
}
function commitGraph() {
  if (!graphBefore) return;
  sendGraph();
  graphBefore = null;
  scheduleSave();
}
function setGraph(change, done) {
  const s = graphStroke();
  if (s) changeGraph({ g: { ...s.g, ...change } }, done);
}
function removeGraph() {
  commitGraph();
  const i = page().ink.findIndex((s) => s.id === graphID);
  if (i < 0) return;
  const before = snapshot();
  remember();
  replaceStroke(i, []);
  graphID = null;
  showGraph();
  sendChanges(before);
  scheduleSave();
  refreshButtons();
}
function zoomGraph(k) {
  const s = graphStroke();
  if (!s) return;
  const [x, y, span] = graphView(s.g);
  setGraph({ v: [x, y, limit(span * k, 0.4, 400)] }, true);
}
function homeGraph() {
  setGraph({ v: [0, 0, 14] }, true);
}

// Folded to a badge, the graph leaves the page free and keeps its size for later.
function foldGraph() {
  const g = graphStroke();
  if (!g) return;
  const [x, y, u, v] = g.p;
  // Big enough for a finger also in a narrow solution window.
  const side = round2(Math.max(GRAPH_BADGE, px(44)));
  changeGraph({ p: [x, y, x + side, y + side], g: { ...g.g, min: true, size: [u - x, v - y] } }, true);
  deselectGraph();
}
function openGraph(id) {
  selectGraph(id);
  const g = graphStroke();
  if (!g?.g.min) return;
  const [wide, tall] = g.g.size || [600, 450],
    [x, y] = g.p,
    [dx, dy] = stayInside([x, y, x + wide, y + tall], 0, 0),
    { min, size, ...rest } = g.g;
  changeGraph({ p: [x + dx, y + dy, x + dx + wide, y + dy + tall].map(round2), g: rest }, true);
}

// The handle of a graph selects and moves it with any tool. A selected graph is dragged
// by any part of it, like a solid; otherwise the pen writes on it. This listens first.
addEventListener(
  "pointerdown",
  (e) => {
    if (pupil || teacherPreview || e.button !== 0 || !e.target.closest?.("#paper")) return;
    const at = localPoint(e.clientX, e.clientY),
      within = (s) => at.x >= s.p[0] && at.x <= s.p[2] && at.y >= s.p[1] && at.y <= s.p[3],
      near = (x, y) => Math.hypot(at.x - x, at.y - y) < px(22),
      graphs = page().ink.filter((s) => s.k === "graph"),
      selected = graphStroke();
    const corner = !!selected && near(selected.p[2], selected.p[3]),
      handle = !corner && graphs.findLast((s) => !s.g.min && near(s.p[0], s.p[1])),
      badge = !corner && !handle && graphs.findLast((s) => s.g.min && within(s)),
      hit = corner ? selected : handle || badge || (selected && within(selected) ? selected : null);
    if (!hit) {
      if (selected) deselectGraph();
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    if (!badge && hit !== selected) selectGraph(hit.id);
    else if (badge) {
      graphID = hit.id;
      showGraph();
    }
    const [x, y, u, v] = hit.p,
      id = e.pointerId,
      pan = ui.state.graphPan && hit === selected && !corner && !handle,
      [cx, cy, span] = graphView(hit.g);
    let moved = false;
    const move = (m) => {
      if (m.pointerId !== id) return;
      const to = localPoint(m.clientX, m.clientY);
      let dx = to.x - at.x,
        dy = to.y - at.y;
      // A finger that only taps moves a little.
      if (!moved && Math.hypot(dx, dy) < px(6)) return;
      moved = true;
      if (corner) {
        const wide = limit(u - x + dx, 200, 1600 - x),
          tall = limit(v - y + dy, 150, (page().h || 900) - y);
        changeGraph({ p: [x, y, x + wide, y + tall].map(round2) });
      } else if (pan) {
        // Page units for one mathematical unit.
        const unit = (u - x) / span;
        changeGraph({ g: { ...hit.g, v: [cx - dx / unit, cy + dy / unit, span] } });
      } else {
        [dx, dy] = stayInside(hit.p, dx, dy);
        changeGraph({ p: [x + dx, y + dy, u + dx, v + dy].map(round2) });
      }
    };
    const end = (m) => {
      if (m.pointerId !== id) return;
      removeEventListener("pointermove", move, true);
      removeEventListener("pointerup", end, true);
      removeEventListener("pointercancel", end, true);
      commitGraph();
      if (badge && !moved && m.type === "pointerup") openGraph(graphID);
    };
    addEventListener("pointermove", move, true);
    addEventListener("pointerup", end, true);
    addEventListener("pointercancel", end, true);
  },
  true,
);
