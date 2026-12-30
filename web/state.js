"use strict";
// The bridge between the board and the interface. The board (web/*.js) writes what is
// true into the state, the interface (ui/, React) shows it and calls the board's functions.
const ui = (() => {
  let state = {
    // Tools
    tool: "pen",
    color: "#182c50",
    sizeKey: "pen",
    size: 5,
    penSize: 5,
    steady: true,
    whole: false,
    smart: true,
    cube: true,
    paper: "grid",
    paperTone: "",
    paperFixed: false, // A PDF page or a picture: there is no paper to choose.
    graph: null, // The settings of the graph that is selected.
    graphPan: false,
    dash: 0,
    ends: 0,
    degrees: true,
    laserColor: "#ff2d2d",
    canUndo: false,
    canRedo: false,
    picked: false,
    clip: false,
    // Pages and view
    pageNo: 0,
    total: 1,
    bookTitle: "",
    bookID: null,
    zoom: 1,
    maxZoom: 8,
    canPan: false,
    moving: false,
    turning: false,
    model: false,
    place: "end",
    pagesChanged: 0,
    // Solids
    solid: null,
    propsOpen: false,
    // Stylus
    tablet: { pressure: true, gain: 3, palm: "normal", undo: false, touch: true },
    frameNote: "",
    deviceSaved: "",
    saved: { text: "", error: false },
    // Lesson
    status: { text: "Tayyorgarlik", live: false },
    time: "",
    inviteLabel: "Jonli dars",
    inviting: false,
    lessonLink: "",
    online: false,
    panel: "",
    students: [],
    qa: { mode: "closed", round: 0, limit: 1, poll: 0, until: 0, active: null },
    questions: [],
    mine: [],
    used: 0,
    feedback: [],
    scores: {},
    results: [0, 0, 0],
    answer: null,
    questionDraft: { text: "" },
    marking: false,
    questionImage: null,
    sound: false,
    soundBusy: false,
    finish: "",
    // Recorded lessons
    recording: false,
    filming: false, // The teacher's screen is being filmed: no names or questions on it.
    records: null,
    recordsFailed: false,
    mp4: null, // The MP4 being made from a recording.
    player: { ready: false, playing: false, note: "Yozuv yuklanmoqda…", title: "", now: 0, total: 0, rate: 1 },
    // Camera
    cam: { on: false, mode: "float", round: true, size: 24, side: 30 },
    camVisible: false,
    camStatus: "",
    camBusy: false,
    devices: [],
    device: "",
    quality: "2",
    // Account and notebooks
    account: null,
    accountNote: "",
    login: null,
    loginFailed: false,
    leaving: false,
    cloudNote: "",
    books: null,
    booksFailed: false,
    share: { note: "", link: "" },
    // Windows
    dialog: null,
    ask: null,
    task: null,
    toasts: [],
    // Students' notebook
    reader: { title: "SmartBoard", teacher: "", total: 0, now: 1, note: "Yuklanmoqda…" },
    solution: null,
  };
  const listeners = new Set();
  let count = 0;
  function set(patch) {
    if (Object.keys(patch).every((k) => Object.is(state[k], patch[k]))) return;
    state = { ...state, ...patch };
    for (const f of [...listeners]) f();
  }
  // Resolves to true or false, or to a text (null when dismissed) if `field` is given.
  function ask(question) {
    state.ask?.done(null);
    return new Promise((ok) => {
      const done = (answer) => {
        set({ ask: null });
        ok(question.field === undefined ? !!answer : answer);
      };
      set({ ask: { ...question, id: ++count, done } });
    });
  }
  return {
    get state() {
      return state;
    },
    set,
    subscribe(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    open: (dialog) => set({ dialog }),
    close: (name) => (!name || state.dialog === name) && set({ dialog: null }),
    ask,
    tell: (title, text) => ask({ title, text, yes: "Tushunarli", only: true }),
    toast: (text) =>
      set({ toasts: [...state.toasts.slice(-4), { id: ++count, text }] }),
    // Something is open over the board, so keys do not belong to the drawing.
    busy: () =>
      !!(
        state.dialog ||
        state.ask ||
        state.task ||
        document.querySelector("[data-radix-popper-content-wrapper] [role=dialog], [role=menu], [role=listbox]")
      ),
  };
})();
