let session,
  dirty = false,
  busy = false;
const versions = new Map();
async function api(path, body, method = body ? "POST" : "GET") {
  const res = await fetch(settings.url + path, {
    method,
    headers: {
      apikey: settings.key,
      ...(session && !path.startsWith("/auth/")
        ? { Authorization: "Bearer " + session.access_token }
        : {}),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.message || data.msg || "Войдите снова");
  return data;
}

function enter(name) {
  nickname = name.trim().normalize("NFC");
  if (!nickname) throw Error("Введите ник");
  const key = nickname.toLowerCase();
  if (!localStorage.getItem("fe:first")) localStorage.setItem("fe:first", key);
  archiveKey =
    localStorage.getItem("fe:first") === key ? "fe1" : "fe:archive:" + key;
  list = (
    JSON.parse(localStorage.getItem(archiveKey) || "null") || [demo()]
  ).map((sheet) => ({ ...extras, ...sheet }));
  c = list[0];
  sessionStorage.setItem("fe:nick", nickname);
  $("profileName").textContent = nickname + " · Сменить ник";
  $("access").hidden = true;
  $("online").hidden =
    $("profileName").hidden =
    document.querySelector("main").hidden =
      false;
  save();
  render(0);
}
function start() {
  try {
    const nick = sessionStorage.getItem("fe:nick");
    if (nick) return enter(nick);
    $("legacy").hidden =
      !!localStorage.getItem("fe:first") || !localStorage.getItem("fe1");
  } catch (err) {
    $("accessError").textContent = err.message;
  }
  $("access").hidden = false;
  $("nickname").focus();
}
$("nicknameForm").onsubmit = (e) => {
  e.preventDefault();
  try {
    enter($("nickname").value);
  } catch (err) {
    $("accessError").textContent = err.message;
  }
};
function cloud() {
  if (!settings.url || !settings.key)
    return modal(
      "<h2>Кампания</h2><p>Листы сохраняются под ником «" +
        esc(nickname) +
        "» в этом браузере. Для передачи листа используйте экспорт JSON. Общая база пока не подключена.</p>",
    );
  modal(
    "<h2>Кампания</h2><p>" +
      esc(nickname) +
      "</p>" +
      (remote
        ? btn("Обновить список", "sync(false)") +
          btn("К локальным листам", "logout()")
        : btn("Открыть кампанию", "login()", "primary")) +
      '<p id="notice"></p>',
  );
}
async function login() {
  if (busy) return;
  busy = true;
  try {
    const tokenKey = "fe:refresh:" + settings.url + ":" + archiveKey;
    const refresh_token = localStorage.getItem(tokenKey);
    session = refresh_token
      ? await api("/auth/v1/token?grant_type=refresh_token", { refresh_token })
      : await api("/auth/v1/signup", { data: { nickname } });
    if (!session.refresh_token)
      throw Error("Не удалось открыть анонимную сессию");
    localStorage.setItem(tokenKey, session.refresh_token);
    if (!(await api("/rest/v1/party?select=id")).length)
      throw Error(
        "Передайте ведущему свой ID для допуска в кампанию и повторите вход. ID " +
          session.user.id,
      );
    busy = false;
    await sync(false);
  } catch (err) {
    busy = false;
    session = null;
    if ($("notice")) $("notice").textContent = err.message;
  }
}
async function logout(changeNick = false) {
  if (busy) return;
  if (
    dirty &&
    !(await ask(
      "Выйти из кампании?",
      "Несохранённые изменения будут потеряны.",
      "Выйти",
    ))
  )
    return;
  dirty = false;
  if (changeNick) sessionStorage.removeItem("fe:nick");
  location.reload();
}
window.onbeforeunload = (e) => {
  if (dirty) {
    e.preventDefault();
    e.returnValue = true;
  }
};
async function sync(write) {
  if (
    busy ||
    (!write &&
      dirty &&
      !(await ask(
        "Обновить список?",
        "Несохранённые изменения заменятся данными кампании.",
        "Обновить",
      )))
  )
    return;
  busy = true;
  document.querySelector("main").inert = true;
  try {
    const path = "/rest/v1/sheets";
    if (write) {
      for (const sheet of list) {
        const prev = versions.get(sheet.id);
        if (prev?.json === JSON.stringify(sheet)) continue;
        const rows = prev
          ? await api(
              path + "?id=eq." + sheet.id + "&revision=eq." + prev.rev,
              { sheet, revision: prev.rev + 1 },
              "PATCH",
            )
          : await api(path, { id: sheet.id, sheet });
        if (!rows.length)
          throw Error(
            "Лист изменён другим участником. Экспортируйте копию и обновите список.",
          );
        versions.set(sheet.id, {
          rev: rows[0].revision,
          json: JSON.stringify(sheet),
        });
      }
    } else {
      const rows = await api(path + "?select=id,sheet,revision&order=id");
      const next = rows.map((r) => validate({ ...r.sheet, id: r.id }));
      versions.clear();
      rows.forEach((r, i) =>
        versions.set(r.id, { rev: r.revision, json: JSON.stringify(next[i]) }),
      );
      list = next;
      c = list.find((s) => s.id === c?.id) || list[0];
      remote = true;
      $("online").textContent = "Кампания";
      if (!$("push"))
        $("online").insertAdjacentHTML(
          "beforebegin",
          '<button id="push" class="primary" onclick="sync(true)">Сохранить в кампанию</button>',
        );
      render(0);
    }
    dirty = false;
    $("status").textContent = dirty
      ? "Новый лист • сохраните в кампанию"
      : "✓ В кампании";
    dialog.close();
  } catch (e) {
    if (!dialog.open) cloud();
    $("notice").textContent =
      e.message +
      " При истечении сессии экспортируйте изменения и войдите заново.";
  } finally {
    busy = false;
    document.querySelector("main").inert = false;
  }
}

start();
