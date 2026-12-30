"use strict";
// The teacher's side of a graph: adding it, selecting, moving, resizing and changing it.
// A graph is a stroke, and a changed stroke gets a new id, so undo and students follow.
let graphID = null, // The selected graph.
  graphBefore = null, // What students have, while a change is under way.
  graphSent = 0,
  graphTimer = 0;
const graphStroke = () => page().ink.find((s) => s.k === "graph" && s.id === graphID);

// The frame and the corner to pull, round the selected graph. Students never see them.
function drawGraphFrame() {
  board.querySelector("#graphFrame")?.remove();
  const s = graphStroke();
  if (!s) return;
  const [x, y, u, v] = s.p,
    frame = svgNode("g", { id: "graphFrame", "pointer-events": "none" });
  frame.append(
    svgNode("rect", { x: x - px(5), y: y - px(5), width: u - x + px(10), height: v - y + px(10), rx: px(5), fill: "none", stroke: "#f59e0b", "stroke-width": px(2.5) }),
    svgNode("circle", { cx: u, cy: v, r: px(11), fill: "#f59e0b", stroke: "white", "stroke-width": px(2.5) }),
  );
  board.append(frame);
}
function showGraph() {
  const s = graphStroke();
  if (!s) graphID = null;
  ui.set({ graph: s ? s.g : null, ...(s ? {} : { graphPan: false }) });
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

// The bar of a graph moves it and the corner resizes it, whatever tool is in hand.
// Elsewhere the pen writes on it. This listens before the pen does.
addEventListener(
  "pointerdown",
  (e) => {
    if (pupil || teacherPreview || e.button !== 0 || !e.target.closest?.("#paper")) return;
    const at = localPoint(e.clientX, e.clientY),
      within = (s, pad = 0) => at.x >= s.p[0] - pad && at.x <= s.p[2] + pad && at.y >= s.p[1] - pad && at.y <= s.p[3] + pad,
      selected = graphStroke();
    const corner = selected && Math.hypot(at.x - selected.p[2], at.y - selected.p[3]) < px(24);
    const hit = corner ? selected : page().ink.findLast((s) => s.k === "graph" && within(s));
    if (!hit) {
      if (selected) deselectGraph();
      return;
    }
    const [x, y, u, v] = hit.p,
      bar = Math.max(((u - x) * GRAPH_BAR) / GRAPH_W, px(30)),
      held = at.y <= y + bar,
      pan = ui.state.graphPan && hit === selected && !held && !corner;
    if (!corner && !held && !pan) {
      if (selected && hit !== selected) deselectGraph();
      return;
    }
    e.stopPropagation();
    e.preventDefault();
    if (hit !== selected) selectGraph(hit.id);
    const id = e.pointerId,
      [cx, cy, span] = graphView(hit.g);
    const move = (m) => {
      if (m.pointerId !== id) return;
      const to = localPoint(m.clientX, m.clientY);
      let dx = to.x - at.x,
        dy = to.y - at.y;
      if (!dx && !dy) return;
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
    };
    addEventListener("pointermove", move, true);
    addEventListener("pointerup", end, true);
    addEventListener("pointercancel", end, true);
  },
  true,
);
