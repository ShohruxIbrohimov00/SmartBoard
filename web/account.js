"use strict";
// Accounts exist only when the server has a database. The board itself never needs one.
let account = null,
  signup = false,
  afterLogin = null;
async function api(path, data) {
  const r = await fetch("/api/" + path, {
    method: data ? "POST" : "GET",
    headers: data ? { "Content-Type": "application/json" } : {},
    body: data && JSON.stringify(data),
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
}
function accountUI(note = "") {
  const user = account?.user;
  $("#accountForm").hidden = !!user;
  $("#profile").hidden = !user;
  $("#accountTitle").textContent = user
    ? user.name
    : signup
      ? "Ro‘yxatdan o‘tish"
      : "Ustoz kirishi";
  $("#accountNote").textContent = note;
  if (user) {
    const until = new Date(user.until).toLocaleDateString("ru-RU");
    $("#plan").textContent = user.active
      ? (user.plan === "trial" ? "Sinov muddati" : "Obuna") +
        " " +
        until +
        " gacha"
      : "Obuna muddati " +
        until +
        " da tugagan. Doska ishlaydi, jonli dars uchun obunani uzaytiring.";
    $("#login2").textContent = user.login;
    $("#contact").textContent = account.contact
      ? "Obuna uchun: " + account.contact
      : "";
    return;
  }
  $("#fullName").hidden = !signup;
  $("#fullName").required = signup;
  $("#password").autocomplete = signup ? "new-password" : "current-password";
  $("#password").minLength = signup ? 8 : 0;
  $("#enter").textContent = signup ? "Hisob ochish" : "Kirish";
  $("#swap").textContent = signup
    ? "Hisobim bor"
    : "Hisobim yo‘q, ro‘yxatdan o‘tish";
}
function openAccount(note, next = null) {
  afterLogin = next;
  $("#menu").close();
  accountUI(note);
  if (!$("#account").open) $("#account").showModal();
}
function accountError(e) {
  if (e.code === 400)
    return (
      {
        login: "Telefon raqam yoki emailni to‘g‘ri yozing",
        password: "Parol kamida 8 belgi bo‘lsin",
        name: "Ismingizni yozing",
      }[e.why] || "Ma’lumotlarni tekshiring"
    );
  return (
    {
      401: "Login yoki parol xato",
      409: "Bu login band. Hisobingizga kiring.",
      429: "Juda ko‘p urinish. 10 daqiqadan keyin qayta urining.",
    }[e.code] || "Server javob bermadi. Birozdan keyin urining."
  );
}
function setupAccount() {
  $("#accountButton").onclick = () => openAccount();
  $("#swap").onclick = () => {
    signup = !signup;
    accountUI();
  };
  $("#accountForm").onsubmit = async (e) => {
    e.preventDefault();
    $("#enter").disabled = true;
    try {
      await api(signup ? "register" : "login", {
        login: $("#login").value,
        password: $("#password").value,
        name: $("#fullName").value,
      });
      $("#password").value = "";
      signup = false;
      await loadAccount();
      const next = afterLogin;
      $("#account").close();
      if (next) next();
    } catch (err) {
      $("#accountNote").textContent = accountError(err);
    } finally {
      $("#enter").disabled = false;
    }
  };
  $("#logout").onclick = async () => {
    if (room) {
      toast("Avval darsni tugating");
      return;
    }
    try {
      await api("logout", {});
      localStorage.removeItem(LAST_ROOM);
      inviteLabel();
      await loadAccount();
      $("#account").close();
    } catch (e) {
      $("#accountNote").textContent = accountError(e);
    }
  };
  return loadAccount();
}
