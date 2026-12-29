"use strict";
// Accounts exist only when the server has a database. The board itself never needs one.
let account = null,
  afterLogin = null,
  ticketTG = null,
  loginTimer;
async function api(path, data, options = {}) {
  const r = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data && JSON.stringify(data),
    ...options,
  });
  const reply = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(Error(), { code: r.status, why: reply.detail });
  return reply;
}
async function loadAccount() {
  try {
    account = await api("me");
  } catch {
    // Offline or the server is away. Drawing continues without an account.
  }
  ui.set({ account });
}
function openAccount(note = "", next = null) {
  afterLogin = next;
  ui.set({ accountNote: note, dialog: "account" });
  if (!account?.user) startLogin();
}
function accountError(e) {
  return (
    {
      429: "Juda ko‘p urinish. 10 daqiqadan keyin qayta urining.",
      503: "Telegram bot hozir ishlamayapti. Birozdan keyin urining.",
    }[e.code] || "Server javob bermadi. Birozdan keyin urining."
  );
}
// The number is shown here and picked in Telegram. That ties the bot's answer
// to the person looking at this screen.
async function startLogin() {
  clearTimeout(loginTimer);
  if (!ticketTG || Date.now() > ticketTG.until) {
    ui.set({ login: null, loginFailed: false });
    try {
      ticketTG = await api("telegram/start", {});
      ticketTG.until = Date.now() + (ticketTG.seconds - 5) * 1000;
    } catch (e) {
      ticketTG = null;
      ui.set({ accountNote: accountError(e), loginFailed: true });
      return;
    }
  }
  ui.set({
    login: { number: ticketTG.number, link: ticketTG.link },
    loginFailed: false,
  });
  loginTimer = setTimeout(checkLogin, 1500);
}
async function checkLogin() {
  if (ui.state.dialog !== "account" || !ticketTG) return;
  let state = "wait";
  try {
    ({ state } = await api("telegram/check", { secret: ticketTG.secret }));
  } catch {
    // Keep waiting. The phone may be switching between Telegram and this page.
  }
  if (state === "wait") {
    loginTimer = setTimeout(checkLogin, 1500);
    return;
  }
  ticketTG = null;
  if (state === "ok") return loggedIn();
  ui.set({
    login: null,
    loginFailed: true,
    accountNote:
      state === "no"
        ? "Kirish bekor qilindi yoki boshqa raqam tanlandi."
        : "Vaqt tugadi.",
  });
}
async function loggedIn() {
  await loadAccount();
  const next = afterLogin;
  afterLogin = null;
  ui.close("account");
  await adoptAccount(!next);
  if (next) next();
}
// Telegram opens the Mini App with signed data after the # sign.
async function miniApp() {
  const data = new URLSearchParams(location.hash.slice(1)).get("tgWebAppData");
  if (!data) return;
  history.replaceState(null, "", location.pathname);
  try {
    await api("telegram/webapp", { data });
  } catch {
    toast("Telegram orqali kirib bo‘lmadi");
  }
}
async function logout() {
  if (room) {
    toast("Avval darsni tugating");
    return;
  }
  ui.set({ leaving: true });
  try {
    const saved = await pushBook();
    if (
      !saved &&
      !blankBook() &&
      !(await ui.ask({
        title: "Hisobdan chiqasizmi?",
        text: "Daftar serverga saqlanmagan. U shu qurilmada qoladi.",
        yes: "Chiqish",
      }))
    )
      return;
    await api("logout", {});
    localStorage.removeItem(LAST_ROOM);
    inviteLabel();
    if (saved) startBlank();
    await loadAccount();
    ui.close("account");
  } catch (e) {
    ui.set({ accountNote: accountError(e) });
  } finally {
    ui.set({ leaving: false });
  }
}
async function setupAccount() {
  // The answer from Telegram is awaited only while the window is open.
  let was = null;
  ui.subscribe(() => {
    const now = ui.state.dialog;
    if (was === "account" && now !== was) clearTimeout(loginTimer);
    was = now;
  });
  setupBooks();
  await restored;
  await miniApp();
  await loadAccount();
  if (account?.user) await adoptAccount();
}
