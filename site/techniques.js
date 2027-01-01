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
 ${btn("К броску", "attachTechnique(" + i + ")")}${btn("Настроить", "loadTechnique(" + i + ")")}${btn("Удалить", "removeTechnique(" + i + ")")}</div>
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
 <button id="attach" onclick="attachTechnique()">К броску</button> <button id="techStore" onclick="storeTechnique()">Сохранить способ</button>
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
  $("techStore").disabled = $("attach").disabled = !valid;
}
function loadTechnique(i, copy) {
  const t = copy || techniques()[i];
  $("techForm").dataset.index = t && !copy ? String(i) : "";
  $("techHeading").textContent = t ? "Настройка способа" : "Разовое применение";
  $("techStore").textContent =
    t && !copy ? "Обновить способ" : "Сохранить способ";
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
  await spendTechnique(t, techniqueMessage(t), "chat");
}
function techniqueMessage(t) {
  const price = techniqueCost(t);
  return (
    "Сверхсила · " +
    (t.title || "Применение") +
    (t.rate ? " · " + t.seconds + " с" : "") +
    " · −" +
    price +
    " ЕЭ" +
    (t.description ? "\n" + t.description : "")
  );
}
async function spendTechnique(t, message, category, extra = {}) {
  const price = techniqueCost(t),
    remaining = round(c.ee - price);
  if (remaining < 0) return false;
  const log =
    new Date().toLocaleString("ru") +
    " · " +
    message +
    "\nОстаток · " +
    remaining +
    " ЕЭ";
  return commitTechnique(
    { ...c, ee: remaining, log: [log, ...c.log] },
    "Списано " + price + " ЕЭ. Осталось " + remaining + " ЕЭ.",
    message,
    category,
    extra,
  );
}
// Commit the sheet first. A rejected write must not announce or spend a technique.
async function commitTechnique(next, notice, message, category, extra) {
  const sheet = c,
    index = list.indexOf(sheet);
  if (busy || index < 0 || readOnly(sheet)) return;
  busy = true;
  $("actionPanel").inert = true;
  $("sheetView").inert = true;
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
    $("actionPanel").inert = false;
    $("sheetView").inert = false;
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
    if (mode && category !== (mode === 1 ? "roll" : "chat")) feedMode(0);
    postEntry(category, message, { ...extra, actor: sender });
  }
  if (sheet === c) {
    refreshActions(notice);
    if (category !== "roll") $("actionContent").scrollTop = 0;
  }
  return true;
}
