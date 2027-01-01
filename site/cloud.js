let session,
  dirty = false,
  busy = false;
const versions = new Map();
let renewing;
async function refreshSession() {
  const key = "fe:refresh:" + settings.url + ":" + archiveKey;
  const next = await api("/auth/v1/token?grant_type=refresh_token", {
    refresh_token: localStorage.getItem(key),
  });
  if (next.user.id !== session.user.id)
    throw Error("Сессия изменилась. Подключитесь заново.");
  localStorage.setItem(key, next.refresh_token);
  session = next;
}
async function api(path, body, method = body ? "POST" : "GET") {
  if (
    session?.expires_at &&
    session.expires_at * 1000 < Date.now() + 60000 &&
    !path.startsWith("/auth/")
  ) {
    renewing ??= refreshSession().finally(() => (renewing = null));
    await renewing;
  }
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

function start() {
  try {
    const old = sessionStorage.getItem("fe:nick")?.toLowerCase();
    archiveKey =
      localStorage.getItem("fe:active") ||
      (old && localStorage.getItem("fe:archive:" + old)
        ? "fe:archive:" + old
        : "fe1");
    if (!archiveKey.startsWith("fe:archive:")) archiveKey = "fe1";
    list = (
      JSON.parse(localStorage.getItem(archiveKey) || "null") || [demo()]
    ).map((s) => ({ ...extras, ...s }));
    $("online").hidden = false;
    document.querySelector("main").hidden = false;
    if (!localStorage.getItem(archiveKey)) save();
    else $("status").textContent = "Локальный архив";
    if (configured && sessionStorage.getItem("fe:cloud")) {
      $("sheetView").hidden = true;
      login(true);
    } else route();
  } catch (e) {
    inform(e.message);
  }
}
function switchArchive(key) {
  localStorage.setItem("fe:active", key);
  sessionStorage.removeItem("fe:cloud");
  location.reload();
}
function cloud() {
  const keys = [
    "fe1",
    ...Object.keys(localStorage).filter((k) => k.startsWith("fe:archive:")),
  ];
  modal(
    "<h2>Кампания</h2>" +
      (remote
        ? "<p>" +
          (isDM ? "ДМ" : "Игрок") +
          " · " +
          esc(session.user.id) +
          "</p>" +
          btn("Обновить список", "sync(false)") +
          btn("Локальные листы", "logout()")
        : (configured
            ? "<p>Для подключения используется ID этого браузера.</p>" +
              btn("Подключиться", "login()", "primary")
            : "<p>База Supabase не подключена. Листы и пробная база ДМа доступны только в этом браузере. Настройка описана в README.</p>") +
          (keys.length > 1
            ? '<label>Локальный архив<select id="archiveChoice">' +
              keys
                .map(
                  (k) =>
                    '<option value="' +
                    esc(k) +
                    '" ' +
                    (k === archiveKey ? "selected" : "") +
                    ">" +
                    esc(k === "fe1" ? "Основной" : k.slice(11)) +
                    "</option>",
                )
                .join("") +
              "</select></label>" +
              btn(
                "Открыть архив",
                "switchArchive(document.getElementById('archiveChoice').value)",
              )
            : "")) +
      '<p id="notice"></p>',
  );
}
async function login(resume = false) {
  if (busy) return;
  busy = true;
  try {
    const tokenKey = "fe:refresh:" + settings.url + ":" + archiveKey;
    const refresh_token = localStorage.getItem(tokenKey);
    session = refresh_token
      ? await api("/auth/v1/token?grant_type=refresh_token", { refresh_token })
      : await api("/auth/v1/signup", { data: {} });
    if (!session.refresh_token)
      throw Error("Не удалось открыть анонимную сессию");
    localStorage.setItem(tokenKey, session.refresh_token);
    const party = await api("/rest/v1/party?select=dm");
    if (!party.length)
      throw Error(
        "Передайте ДМу ID этого браузера и повторите подключение после допуска. ID · " +
          session.user.id,
      );
    busy = false;
    await sync(false);
  } catch (e) {
    session = null;
    if (resume) {
      route();
      $("status").textContent = "Локально · подключитесь через «Кампания»";
    } else if ($("notice")) $("notice").textContent = e.message;
  } finally {
    busy = false;
    if (!remote && resume) {
      sessionStorage.removeItem("fe:cloud");
      if ($("sheetView").hidden) route();
    }
  }
}
async function logout() {
  if (
    busy ||
    (dirty &&
      !(await ask(
        "Выйти из кампании?",
        "Несохранённые изменения будут потеряны.",
        "Выйти",
      )))
  )
    return;
  dirty = false;
  sessionStorage.removeItem("fe:cloud");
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
        if (readOnly(sheet)) continue;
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
          owner: prev?.owner || session.user.id,
          rev: rows[0].revision,
          json: JSON.stringify(sheet),
        });
      }
    } else {
      const role = await api("/rest/v1/party?select=dm");
      if (!role.length)
        throw Error(
          "Нет доступа к кампании. ID устройства · " + session.user.id,
        );
      isDM = role[0].dm === true;
      const rows = [];
      for (let offset = 0; ;) {
        const batch = await api(
          path +
            "?select=id,sheet,revision,owner_id&order=id&limit=250&offset=" +
            offset,
        );
        if (!batch.length) break;
        rows.push(...batch);
        offset += batch.length;
      }
      const next = rows.map((r) => validate({ ...r.sheet, id: r.id }));
      versions.clear();
      rows.forEach((r, i) =>
        versions.set(r.id, {
          owner: r.owner_id,
          rev: r.revision,
          json: JSON.stringify(next[i]),
        }),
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
      route();
      startFeed();
    }
    dirty = false;
    sessionStorage.setItem("fe:cloud", "1");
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
if (!remote) startFeed();
