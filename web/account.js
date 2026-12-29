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
  $("#accountButton").hidden = !account?.accounts;
  $("#accountButton span").textContent = account?.user?.name || "Kirish";
  $("#myBooks").hidden = $("#menuShare").hidden = !account?.user;
}
function accountUI(note = "") {
  const user = account?.user;
  $("#telegram").hidden = !!user;
  $("#profile").hidden = !user;
  $("#accountTitle").textContent = user ? user.name : "Ustoz kirishi";
  $("#accountNote").textContent = note;
  if (!user) return;
  const until = new Date(user.until).toLocaleDateString("ru-RU");
  $("#plan").textContent = user.active
    ? (user.plan === "trial" ? "Sinov muddati " : "Obuna ") + until + " gacha"
    : "Obuna muddati " +
      until +
      " da tugagan. Doska ishlaydi. Jonli dars va serverda saqlash uchun obunani uzaytiring.";
  $("#telegramID").textContent =
    "Telegram ID: " +
    user.telegram +
    (user.username ? " · @" + user.username : "");
  $("#contact").textContent = account.contact
    ? "Obuna uchun: " + account.contact
    : "";
}
function openAccount(note, next = null) {
  afterLogin = next;
  $("#menu").close();
  accountUI(note);
  if (!$("#account").open) $("#account").showModal();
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
    $("#telegramStep").hidden = true;
    $("#telegramRetry").hidden = true;
    try {
      ticketTG = await api("telegram/start", {});
      ticketTG.until = Date.now() + (ticketTG.seconds - 5) * 1000;
    } catch (e) {
      ticketTG = null;
      $("#accountNote").textContent = accountError(e);
      $("#telegramRetry").hidden = false;
      return;
    }
  }
  $("#telegramNumber").textContent = ticketTG.number;
  $("#telegramLink").href = ticketTG.link;
  $("#telegramStep").hidden = false;
  $("#telegramRetry").hidden = true;
  loginTimer = setTimeout(checkLogin, 1500);
}
async function checkLogin() {
  if (!$("#account").open || !ticketTG) return;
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
  $("#telegramStep").hidden = true;
  $("#telegramRetry").hidden = false;
  $("#accountNote").textContent =
    state === "no"
      ? "Kirish bekor qilindi yoki boshqa raqam tanlandi."
      : "Vaqt tugadi.";
}
async function loggedIn() {
  await loadAccount();
  const next = afterLogin;
  afterLogin = null;
  $("#account").close();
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
  $("#logout").disabled = true;
  try {
    const saved = await pushBook();
    if (
      !saved &&
      !blankBook() &&
      !confirm("Daftar serverga saqlanmagan. U shu qurilmada qoladi. Chiqasizmi?")
    )
      return;
    await api("logout", {});
    localStorage.removeItem(LAST_ROOM);
    inviteLabel();
    if (saved) startBlank();
    await loadAccount();
    $("#account").close();
  } catch (e) {
    $("#accountNote").textContent = accountError(e);
  } finally {
    $("#logout").disabled = false;
  }
}
async function setupAccount() {
  $("#accountButton").onclick = () => openAccount();
  $("#telegramRetry").onclick = () => {
    $("#accountNote").textContent = "";
    startLogin();
  };
  $("#account").onclose = () => clearTimeout(loginTimer);
  $("#logout").onclick = logout;
  setupBooks();
  await restored;
  await miniApp();
  await loadAccount();
  if (account?.user) await adoptAccount();
}
