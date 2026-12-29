"use strict";
// Drafts and the reconnect identifier stay in this tab, scoped to one room.
const initialQuestions = { ...ui.state.qa };
let returnPage = null, pendingDraft = null, participant = "";
function studentSession() {
  const key = "smartboard.student." + room.rid;
  try {
    participant = sessionStorage.getItem(key) || assetID();
    sessionStorage.setItem(key, participant);
  } catch {
    participant ||= assetID();
  }
  return participant;
}
function loadQuestionDraft() {
  try {
    const draft = JSON.parse(sessionStorage.getItem("smartboard.draft." + room.rid));
    if (typeof draft?.text === "string") ui.set({ questionDraft: draft });
  } catch {}
}
function saveQuestionDraft(questionDraft) {
  ui.set({ questionDraft });
  try {
    sessionStorage.setItem("smartboard.draft." + room.rid, JSON.stringify(questionDraft));
  } catch {}
}
function askQuestion() {
  const draft = ui.state.questionDraft;
  if (send({ t: "qa", action: "ask", round: ui.state.qa.round, ...draft }))
    pendingDraft = draft;
}
function resetQuestions() {
  returnPage = pendingDraft = null;
  ui.set({ qa: initialQuestions, questions: [], results: [0, 0, 0], scores: {},
    questionImage: null, marking: false, mine: [], used: 0, feedback: [], answer: null });
  drawQuestionMark();
}
function receiveQuestions(m) {
  const patch = {}, old = ui.state.qa;
  if (m.error) toast(m.error);
  if (m.sent === "ask" && pendingDraft === ui.state.questionDraft)
    saveQuestionDraft({ text: "" });
  if (m.sent || m.error) pendingDraft = null;
  if (m.state) {
    patch.qa = { ...m.state, until: m.state.seconds ? Date.now() + 1000 * m.state.seconds : 0 };
    if (old.round !== m.state.round) patch.used = 0;
    if (old.poll !== m.state.poll) patch.answer = null;
  }
  for (const key of ["mine", "used", "feedback", "results", "scores", "answer"])
    if (key in m) patch[key] = m[key];
  if (m.history) patch.questions = m.history;
  if (m.updates) {
    const byId = new Map(ui.state.questions.map(q => [q.id, q]));
    for (const q of m.updates) byId.set(q.id, q);
    patch.questions = [...byId.values()];
  }
  if (m.remove) patch.questions = ui.state.questions.filter(q => q.id !== m.remove);
  if (m.image) patch.questionImage = { id: m.imageId, src: m.image };
  ui.set(patch);
  if (!pupil && m.state && old.active !== m.state.active) {
    const q = ui.state.questions.find(q => q.id === m.state.active);
    if (q?.mark) {
      returnPage ||= { page: parent(), sheet: front, top: scroller.scrollTop };
      const n = q.mark.pid ? pages.findIndex(p => p.pid === q.mark.pid) : q.mark.page;
      if (n >= 0 && n < pages.length) {
        changePage(n);
        if (q.mark.sheet && sheets.has(q.mark.sheet)) openSheet(q.mark.sheet);
        else if (!q.mark.sheet) {
          const slot = slots[n];
          if (slot) scroller.scrollTop = slot.top + slot.height * q.mark.y / (parent().h || 900) - scroller.clientHeight / 2;
        }
      } else toast("Belgilangan sahifa topilmadi");
      if (q.preview) send({ t: "qa", action: "image", id: q.id });
    } else if (returnPage) {
      const n = pages.indexOf(returnPage.page);
      if (n >= 0) {
        changePage(n);
        if (returnPage.sheet && sheets.has(returnPage.sheet)) openSheet(returnPage.sheet);
        scroller.scrollTop = returnPage.top;
      }
      returnPage = null;
    }
  }
  if (m.state || m.updates || m.remove) drawQuestionMark();
}
function drawQuestionMark() {
  board.querySelector("#questionMark")?.remove();
  const mark = ui.state.questions.find(q => q.id === ui.state.qa.active)?.mark;
  if (!mark || (mark.pid ? parent().pid !== mark.pid : ui.state.pageNo !== mark.page)
      || (mark.sheet || null) !== front) return;
  board.append(svgNode("circle", { id: "questionMark", cx: mark.x, cy: mark.y,
    r: 42, fill: "#f59e0b22", stroke: "#ea580c", "stroke-width": 5,
    "pointer-events": "none" }));
}
function setMarking(marking) {
  ui.set({ marking });
  if (marking && panel) panelOpen("");
  if (!marking && !panel) panelOpen("questions");
}
async function captureQuestionMark(e) {
  const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM().inverse());
  if (!e.target.closest("#paper") || point.x < 0 || point.x > 1600 ||
      point.y < 0 || point.y > (page().h || 900)) return;
  const mark = { x: Math.round(point.x), y: Math.round(point.y),
    page: parent().n, pid: parent().pid, sheet: front };
  saveQuestionDraft({ ...ui.state.questionDraft, mark });
  setMarking(false);
  // A small crop keeps the original ink visible even if the teacher erases it.
  const copy = board.cloneNode(true);
  copy.querySelector("#questionMark")?.remove();
  copy.querySelector("#sharp")?.remove();
  const picture = copy.querySelector("#picture");
  const file = assets.get(page().aid);
  const url = picture?.getAttribute("href");
  try {
    if (url?.startsWith("blob:") && file && file.type.startsWith("image/")) {
      const reader = new FileReader();
      const ready = new Promise((ok, fail) => { reader.onload = ok; reader.onerror = fail; });
      reader.readAsDataURL(file);
      await ready;
      picture.setAttribute("href", reader.result);
    }
    copy.setAttribute("width", "360");
    copy.setAttribute("height", "180");
    copy.setAttribute("viewBox", [mark.x - 360, mark.y - 180, 720, 360].join(" "));
    copy.append(svgNode("circle", { cx: mark.x, cy: mark.y, r: 42, stroke: "#ea580c", fill: "none", "stroke-width": 5 }));
    const img = new Image();
    img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(copy));
    await img.decode();
    const canvas = el("canvas");
    canvas.width = 360;
    canvas.height = 180;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "white";
    ctx.fillRect(0, 0, 360, 180);
    ctx.drawImage(img, 0, 0);
    const image = canvas.toDataURL("image/jpeg", 0.65);
    if (ui.state.questionDraft.mark === mark && image.length < 24000)
      saveQuestionDraft({ ...ui.state.questionDraft, mark: { ...mark, image } });
  } catch {
    // Page and coordinates still work when a media asset cannot be rasterized.
  }
}
