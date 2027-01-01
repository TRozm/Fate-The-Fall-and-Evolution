let session,
  dirty = false,
  busy = false;
const versions = new Map();
async function api(path, body, method = body ? "POST" : "GET") {
  const res = await fetch(settings.url + path, {
    method,
    headers: {
      apikey: settings.key,
      ...(session ? { Authorization: "Bearer " + session.access_token } : {}),
      "Content-Type": "application/json",
      Prefer: "return=representation",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.message || data.msg || "Войдите снова");
  return data;
}
function cloud() {
  if (!settings.url || !settings.key)
    return modal(
      "<h2>Кампания</h2><p>Сейчас листы хранятся в этом браузере. Передайте JSON ведущему через экспорт. Для общего доступа ведущему нужно подключить Supabase по инструкции README в репозитории.</p>",
    );
  modal(
    "<h2>Кампания</h2>" +
      (session
        ? "<p>" +
          esc(session.user.email) +
          "</p>" +
          btn("Обновить список", "sync(false)") +
          btn("Выйти", "logout()")
        : '<label>Электронная почта<input type="email" id="email"></label><label>Пароль<input type="password" id="password"></label>' +
          btn("Войти", "login()", "primary")) +
      '<p id="notice"></p>',
  );
}
async function login() {
  try {
    session = await api("/auth/v1/token?grant_type=password", {
      email: $("email").value,
      password: $("password").value,
    });
    if (!(await api("/rest/v1/party?select=id")).length) {
      session = null;
      throw Error("Ведущий ещё не добавил вас в кампанию");
    }
    await sync(false);
  } catch (e) {
    $("notice").textContent = e.message;
  }
}
async function logout() {
  if (
    !dirty ||
    (await ask(
      "Выйти из кампании?",
      "Несохранённые изменения будут потеряны.",
      "Выйти",
    ))
  ) {
    dirty = false;
    location.reload();
  }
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
