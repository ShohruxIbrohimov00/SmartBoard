"use strict";
// The device copy is always the working copy. The server gets changed pages later,
// so a lesson never waits for it. State is stored together with the pages.
let cloud = noCloud(),
  pushing = null,
  pushTimer,
  quotaFull = false;
function noCloud() {
  return { owner: null, book: null, title: "", version: 0, revs: {}, files: [] };
}
const blankBook = () =>
  pages.length === 1 &&
  !pages[0].aid &&
  !pages[0].notes?.length &&
  !pages[0].ink.length &&
  !pages[0].solids?.length;
const today = () => "Daftar " + new Date().toLocaleDateString("ru-RU");
function hash(text) {
  let a = 0xdeadbeef,
    b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36);
}
// Strokes never change under the same id, so ids describe the ink.
function pageSum(a) {
  nameStrokes(a.ink);
  const { ink, view, focus, ...rest } = a;
  return hash(ink.map((s) => s.id).join() + JSON.stringify(rest));
}
function namePages() {
  const seen = new Set();
  for (const a of pages) {
    if (!a.pid || seen.has(a.pid)) a.pid = assetID();
    seen.add(a.pid);
  }
}
// True when the server already has exactly these pages in this order.
function bookClean() {
  namePages();
  const order = Object.keys(cloud.revs),
    all = allPages();
  return (
    cloud.version > 0 &&
    !cloud.renamed &&
    order.length === all.length &&
    all.every(
      (a, i) => order[i] === a.pid && cloud.revs[a.pid].sum === pageSum(a),
    )
  );
}
function canPush() {
  return !!(
    account?.user?.active &&
    readyToSave &&
    [null, account.user.id].includes(cloud.owner)
  );
}
function cloudNote(text) {
  ui.set({ cloudNote: text, bookTitle: cloud.title, bookID: cloud.book });
}
async function zip(text) {
  const stream = new Blob([text])
    .stream()
    .pipeThrough(new CompressionStream("gzip"));
  return new Response(stream).blob();
}
function queuePush() {
  if (pushTimer || !canPush()) return;
  // During a lesson the connection belongs to voice and ink.
  pushTimer = setTimeout(
    () => {
      pushTimer = null;
      pushBook();
    },
    room ? 60000 : 6000,
  );
}
// Resolves to true when everything is on the server.
function pushBook() {
  pushing ??= pushOnce()
    .catch((e) => {
      quotaFull = e.code === 413 && e.why === "quota";
      cloudNote(
        quotaFull
          ? "Serverdagi joy tugadi. Keraksiz daftarlarni o‘chiring."
          : e.code === 413
            ? "Daftar yoki bet juda katta. Serverga saqlanmadi."
            : e.code === 401
              ? "Hisobga qayta kiring. Daftar faqat shu qurilmada."
            : e.code === 402
              ? "Obuna tugagan. Daftar faqat shu qurilmada."
              : "Serverga saqlanmadi. Qayta urinamiz.",
      );
      if (!e.code || e.code >= 500) queuePush();
      return false;
    })
    .finally(() => (pushing = null));
  return pushing;
}
async function pushOnce(again = true) {
  if (!canPush()) return false;
  if (cloud.version ? bookClean() : blankBook()) return true;
  const target = cloud;
  target.owner = account.user.id;
  target.title ||= today();
  if (!target.book) {
    const { id } = await api("books", { title: target.title });
    if (cloud !== target) return false;
    target.book = id;
  }
  namePages();
  const revs = {},
    put = { method: "PUT" };
  // The list may change while uploading. The next push picks that up.
  for (const a of allPages()) {
    for (const id of fileIDs(a)) {
      if (target.files.includes(id)) continue;
      const body = assets.get(id);
      if (!body) throw Error("missing file");
      await api("files/" + id, null, {
        ...put,
        body,
        headers: { "Content-Type": body.type },
      });
      target.files.push(id);
    }
    const sum = pageSum(a);
    if (target.revs[a.pid]?.sum === sum) revs[a.pid] = target.revs[a.pid];
    else {
      const rev = assetID();
      const body = await zip(JSON.stringify(a));
      await api("books/" + target.book + "/pages/" + rev, null, {
        ...put,
        body,
      });
      revs[a.pid] = { rev, sum };
    }
    if (cloud !== target) return false;
  }
  const title = target.title;
  try {
    const { version } = await api("books/" + target.book, null, {
      ...put,
      body: JSON.stringify({
        base: target.version,
        title,
        pages: Object.values(revs).map((r) => r.rev),
      }),
    });
    if (cloud !== target) return false;
    Object.assign(target, { version, revs, renamed: target.title !== title });
  } catch (e) {
    if (cloud !== target || !again || ![404, 409, 424].includes(e.code)) throw e;
    if (e.code === 424) Object.assign(target, { revs: {}, files: [] });
    else {
      // Changed or deleted on another device. Neither copy may be lost.
      cloud = {
        ...noCloud(),
        owner: target.owner,
        title: target.title + " (nusxa)",
        files: target.files,
      };
      toast(
        "Daftar boshqa qurilmada o‘zgargan. Bu yerdagisi alohida nusxa qilib saqlanadi.",
      );
    }
    return pushOnce(false);
  }
  save();
  const time = new Date().toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
  cloudNote("Serverda saqlandi · " + time);
  if (bookClean()) return true;
  queuePush();
  return false;
}
async function fetchBook(id, progress) {
  const info = await api("books/" + id);
  const known = {};
  if (cloud.book === id)
    for (const a of allPages()) {
      const r = cloud.revs[a.pid];
      if (r && r.sum === pageSum(a)) known[r.rev] = a;
    }
  const list = [],
    files = new Map();
  let next = 0,
    done = 0;
  async function worker() {
    while (next < info.pages.length) {
      const i = next++,
        rev = info.pages[i];
      const a = known[rev] || (await api("books/" + id + "/pages/" + rev));
      list[i] = a;
      for (const id of fileIDs(a)) {
        if (assets.has(id) || files.has(id)) continue;
        files.set(id, null);
        const r = await fetch("/api/files/" + id);
        if (!r.ok) throw Error("file");
        files.set(id, await r.blob());
      }
      progress?.(++done, info.pages.length);
    }
  }
  await Promise.all([worker(), worker(), worker(), worker()]);
  return { id, info, list, files };
}
function showBook({ id, info, list, files }) {
  const pid = parent().pid;
  dropSheet();
  for (const [k, blob] of files) if (blob) assets.set(k, blob);
  pages = list.filter((a) => !a.sheet);
  useSheets(list.filter((a) => a.sheet));
  forgetHistory();
  cloud = {
    ...noCloud(),
    owner: account.user.id,
    book: id,
    title: info.title,
    version: info.version,
    files: [...new Set(list.flatMap(fileIDs))],
  };
  namePages();
  list.forEach((a, i) => {
    cloud.revs[a.pid] = { rev: info.pages[i], sum: pageSum(a) };
  });
  changePage(
    Math.max(
      0,
      pages.findIndex((a) => a.pid === pid),
    ),
  );
  save();
}
function startBlank() {
  dropSheet();
  pages = [blank()];
  useSheets([]);
  forgetHistory();
  cloud = { ...noCloud(), owner: account?.user?.id ?? null };
  changePage(0);
  save();
}
// Called when an account becomes known: at start and after logging in.
async function adoptAccount(offer = true) {
  if (!account?.user) return;
  if (![null, account.user.id].includes(cloud.owner)) {
    if (blankBook()) startBlank();
    else {
      cloudNote("Bu daftar boshqa hisobniki. Serverga saqlanmaydi.");
      toast("Qurilmadagi daftar boshqa hisobniki. Yangi daftar oching.");
      return;
    }
  }
  if (cloud.version) await refreshBook();
  else if (blankBook()) {
    try {
      if (offer && (await api("books")).books.length && !room) openBooks();
    } catch {}
  } else queuePush();
}
// Picks up changes made on another device, unless this one has its own.
async function refreshBook() {
  if (!account?.user || !cloud.version || room || pushing) return;
  const target = cloud;
  try {
    const info = await api("books/" + target.book);
    if (info.version === target.version) {
      if (!bookClean()) queuePush();
      return;
    }
    if (bookClean()) {
      const got = await fetchBook(target.book);
      if (cloud === target && bookClean() && pointer === null && !room) {
        showBook(got);
        toast("Daftar boshqa qurilmadagi o‘zgarishlar bilan yangilandi");
      }
    } else pushBook();
  } catch (e) {
    if (e.code === 404 && !bookClean()) queuePush();
  }
}
// Before the open notebook is replaced: either it is safe, or the teacher agrees.
async function leaveBook() {
  if (blankBook()) return true;
  return (
    (await pushBook()) ||
    ui.ask({
      title: "Hozirgi daftar o‘chib ketadi",
      text: "U serverga saqlanmagan. Davom etilsinmi?",
      yes: "Davom etish",
      danger: true,
    })
  );
}
async function newBook() {
  if (!account?.user) {
    if (
      !blankBook() &&
      !(await ui.ask({
        title: "Yangi daftar ochilsinmi?",
        text: "Avvalgi daftar shu qurilmadan o‘chadi.",
        yes: "Yangi daftar",
        danger: true,
      }))
    )
      return;
  } else if (!(await leaveBook())) return;
  startBlank();
  ui.close();
}
async function openBook(id) {
  if (id === cloud.book) {
    ui.close("books");
    return;
  }
  if (!(await leaveBook())) return;
  ui.close("books");
  task("Daftar ochilmoqda");
  try {
    const got = await fetchBook(id, (n, all) => {
      checkAbort();
      task("Daftar ochilmoqda", n + " / " + all);
    });
    checkAbort();
    showBook(got);
  } catch (e) {
    toast(abortTask ? "Bekor qilindi" : "Daftar ochilmadi. Internetni tekshiring.");
  } finally {
    ui.set({ task: null });
  }
}
async function openBooks() {
  ui.set({ dialog: "books", books: null, booksFailed: false });
  try {
    ui.set({ books: await api("books") });
  } catch {
    ui.set({ booksFailed: true });
  }
}
async function deleteBook(b) {
  if (
    !(await ui.ask({
      title: "«" + b.title + "» o‘chirilsinmi?",
      text: "Daftar serverdan butunlay o‘chadi. Uni qaytarib bo‘lmaydi.",
      yes: "O‘chirish",
      danger: true,
    }))
  )
    return;
  try {
    await api("books/" + b.id, null, { method: "DELETE" });
    if (quotaFull) queuePush();
    ui.set({ books: await api("books") });
  } catch {
    toast("O‘chirilmadi. Internetni tekshiring.");
  }
}
async function renameBook() {
  const title = (
    await ui.ask({
      title: "Daftar nomi",
      field: cloud.title || today(),
      yes: "Saqlash",
    })
  )?.trim();
  if (!title) return;
  cloud.title = title.slice(0, 80);
  cloud.renamed = true;
  ui.set({ bookTitle: cloud.title });
  save();
  if (blankBook()) toast("Nom birinchi yozuv bilan birga saqlanadi");
  else if ((await pushBook()) && ui.state.dialog === "books") openBooks();
}
function setupBooks() {
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      if (!room) pushBook();
    } else refreshBook();
  });
  window.addEventListener("online", async () => {
    if (account) refreshBook();
    else {
      await loadAccount();
      adoptAccount();
    }
  });
}

// A link for students. They read the notebook and open the solutions in it.
async function shareBook(on) {
  if (!account?.user) {
    openAccount("O‘quvchilarga havola berish uchun Telegram orqali kiring.", () =>
      shareBook(on),
    );
    return;
  }
  if (blankBook()) return toast("Avval daftarga biror narsa qo‘shing.");
  commitText();
  ui.set({ share: { note: "Saqlanmoqda…", link: "" }, dialog: "shareBook" });
  // Pages changed while uploading go with a second push.
  if (on && !(await pushBook()) && !(await pushBook())) {
    ui.set({
      share: {
        note: "Daftar serverga saqlanmadi. Internet va obunani tekshiring.",
        link: "",
      },
    });
    return;
  }
  try {
    const { share } = await api("books/" + cloud.book + "/share", { on });
    ui.set({
      share: {
        link: share ? location.origin + "/b/" + share : "",
        note: share
          ? "Havolani bilgan har kim daftarni ko‘radi, lekin o‘zgartira olmaydi. Keyingi o‘zgarishlar ham shu havolada chiqadi."
          : "Havola o‘chirildi. Eski havola endi ochilmaydi.",
      },
    });
  } catch (e) {
    ui.set({
      share: {
        link: "",
        note:
          e.code === 402
            ? "Havola berish uchun obuna kerak."
            : "Bajarilmadi. Internetni tekshiring.",
      },
    });
  }
}
async function unshareBook() {
  if (
    await ui.ask({
      title: "Havola o‘chirilsinmi?",
      text: "O‘quvchilar daftarni ocholmay qoladi.",
      yes: "O‘chirish",
      danger: true,
    })
  )
    shareBook(false);
}
