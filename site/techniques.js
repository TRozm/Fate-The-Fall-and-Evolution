function techniqueCost(t) {
  return round(t.base + t.rate * t.seconds);
}
function validTechnique(t) {
  return (
    t &&
    typeof t.title === "string" &&
    t.title.length <= 100 &&
    typeof t.description === "string" &&
    t.description.length <= 1800 &&
    [t.base, t.rate, t.seconds].every((n) => Number.isFinite(n) && n >= 0) &&
    (!t.rate || t.seconds > 0) &&
    Number.isFinite(techniqueCost(t)) &&
    techniqueCost(t) > 0
  );
}
function techniques() {
  return Array.isArray(c.techniques) ? c.techniques.filter(validTechnique) : [];
}
function techniquePage() {
  const prepared = techniques();
  const cards = prepared
    .map(
      (t, i) => `<div class="techCard">
 <div class="row"><b>${esc(t.title)}</b><code>${techniqueCost(t)} ЕЭ</code></div>
 ${t.rate ? `<small>${t.base} + ${t.rate} ЕЭ/с × ${t.seconds} с</small>` : ""}
 <p>${esc(t.description)}</p>
 ${
   readOnly()
     ? ""
     : `<div class="row">
 <button class="primary" onclick="castTechnique(${i})" ${techniqueCost(t) > c.ee ? "disabled" : ""}>Применить</button>
 ${btn("Настроить", "loadTechnique(" + i + ")")}${btn("Удалить", "removeTechnique(" + i + ")")}</div>
 ${techniqueCost(t) > c.ee ? "<small>Не хватает " + round(techniqueCost(t) - c.ee) + " ЕЭ</small>" : ""}`
 }
 </div>`,
    )
    .join("");
  return `<div id="techNotice" role="status"></div><div class="${readOnly() ? "" : "grid"}">
 ${
   readOnly()
     ? ""
     : `<section id="techForm" oninput="previewTechnique()">
 <h2 id="techHeading">Разовое применение</h2>
 <label>Название<input id="techName" maxlength="100" placeholder="Например, биоакселерация"></label>
 <label>Описание для чата<textarea id="techText" maxlength="1800" placeholder="Что делает персонаж и на кого направлена способность?"></textarea></label>
 <div class="row">${number("techBase", "Цена, ЕЭ")}${number("techRate", "ЕЭ в секунду")}${number("techTime", "Секунды")}</div>
 <small>Для разовой траты укажите только цену.</small>
 <div id="techPreview" aria-live="polite"></div>
 <div class="row"><button id="techCast" class="primary" onclick="castTechnique()">Применить</button>
 <button id="techStore" onclick="storeTechnique()">Сохранить способ</button>
 ${btn("Сбросить", "loadTechnique()")}</div>
 <p>${remote ? "Применение и сохранение способа сохраняют текущий лист в кампании." : "Локальный режим. Сообщения видны только в этом браузере."}</p>
 </section>`
 }
 <section><h2>Подготовленные способы</h2>
 ${cards || "<p>Пока нет сохранённых способов применения.</p>"}</section></div>`;
}
function techniqueInput() {
  const price = (id) => ($(id).validity.badInput ? NaN : Number($(id).value));
  return {
    title: $("techName").value.trim(),
    description: $("techText").value.trim(),
    base: price("techBase"),
    rate: price("techRate"),
    seconds: price("techTime"),
  };
}
function previewTechnique() {
  const t = techniqueInput(),
    cost = techniqueCost(t),
    valid = validTechnique(t);
  $("techPreview").textContent = !valid
    ? "Введите положительную цену или укажите расход и длительность."
    : cost > c.ee
      ? "Не хватает " + round(cost - c.ee) + " ЕЭ"
      : "Расход " + cost + " ЕЭ　·　Останется " + round(c.ee - cost) + " ЕЭ";
  $("techCast").disabled = !valid || cost > c.ee;
  $("techStore").disabled = !valid;
}
function loadTechnique(i) {
  const t = techniques()[i];
  $("techForm").dataset.index = t ? String(i) : "";
  $("techHeading").textContent = t ? "Настройка способа" : "Разовое применение";
  $("techStore").textContent = t ? "Обновить способ" : "Сохранить способ";
  $("techName").value = t?.title || "";
  $("techText").value = t?.description || "";
  $("techBase").value = t?.base || 0;
  $("techRate").value = t?.rate || 0;
  $("techTime").value = t?.seconds || 0;
  previewTechnique();
  $("techName").focus();
}
async function storeTechnique() {
  if (busy || readOnly()) return;
  const t = techniqueInput(),
    all = techniques(),
    idx = $("techForm").dataset.index;
  if (!validTechnique(t)) return;
  if (!t.title) return inform("Дайте название подготовленному способу.");
  if (idx) all[Number(idx)] = t;
  else all.push(t);
  await commitTechnique(
    { ...c, techniques: all },
    "Способ сохранён. Эфир не списан.",
  );
}
async function removeTechnique(i) {
  if (busy || readOnly()) return;
  const all = techniques();
  if (!(await ask("Удалить способ?", all[i].title, "Удалить", "Отмена", true)))
    return;
  all.splice(i, 1);
  await commitTechnique({ ...c, techniques: all }, "Способ удалён.");
}
async function castTechnique(i) {
  if (busy || readOnly()) return;
  const t = i === undefined ? techniqueInput() : techniques()[i];
  if (!validTechnique(t) || techniqueCost(t) > c.ee)
    return inform("Проверьте расход и запас Эфира.");
  const price = techniqueCost(t),
    remaining = round(c.ee - price);
  const message =
    "Сверхсила · " +
    (t.title || "Применение") +
    (t.rate ? " · " + t.seconds + " с" : "") +
    " · −" +
    price +
    " ЕЭ" +
    (t.description ? "\n" + t.description : "");
  const log =
    new Date().toLocaleString("ru") +
    " · " +
    message +
    "\nОстаток · " +
    remaining +
    " ЕЭ";
  await commitTechnique(
    { ...c, ee: remaining, log: [log, ...c.log] },
    "Списано " + price + " ЕЭ. Осталось " + remaining + " ЕЭ.",
    message,
  );
}
// Commit the sheet first. A rejected write must not announce or spend a technique.
async function commitTechnique(next, notice, message) {
  const sheet = c,
    index = list.indexOf(sheet);
  if (busy || index < 0 || readOnly(sheet)) return;
  busy = true;
  const scan = $("scan");
  const block = (e) => e.preventDefault();
  scan.addEventListener("cancel", block);
  scan.inert = true;
  document.querySelector("main").inert = true;
  const sender = actor();
  try {
    if (remote) await persistSheet(next);
    else
      localStorage.setItem(
        archiveKey,
        JSON.stringify(list.map((s) => (s === sheet ? next : s))),
      );
  } catch (error) {
    inform("Не удалось сохранить лист. " + error.message);
    return;
  } finally {
    busy = false;
    scan.inert = false;
    document.querySelector("main").inert = false;
    scan.removeEventListener("cancel", block);
  }
  Object.assign(sheet, next);
  if (remote) {
    dirty = list.some(
      (s) => !readOnly(s) && versions.get(s.id)?.json !== JSON.stringify(s),
    );
    $("status").textContent = dirty
      ? "Есть изменения • сохраните в кампанию"
      : "✓ В кампании";
  } else $("status").textContent = "✓ Сохранено в браузере";
  if (message) {
    if (mode === 1) feedMode(0);
    postEntry("chat", message, { actor: sender });
  }
  if (scan.open && sheet === c) {
    project(5);
    $("techNotice").textContent = notice;
    if (message)
      $("techNotice").insertAdjacentHTML(
        "beforeend",
        " " + btn("Открыть чат", "closeScan();feedMode(2);showChat(true)"),
      );
    scan.scrollTop = 0;
  }
}
