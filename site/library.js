const kinds = { player: "Персонажи", npc: "NPC", monster: "Монстры" };
const kindOf = (s) => (Object.hasOwn(kinds, s.kind) ? s.kind : "player");
const configured = !!(settings.url && settings.key);
let isDM = false,
  filter = "all";
const canBrowse = () => (remote ? isDM : !configured);
const inLibrary = () => canBrowse() && location.hash === "#dm";
function visibleSheets() {
  return inLibrary()
    ? list
    : list.filter(
        (sheet) =>
          kindOf(sheet) === "player" &&
          (!remote ||
            !versions.has(sheet.id) ||
            versions.get(sheet.id).owner === session.user.id),
      );
}
function navigate(dm) {
  const hash = dm ? "#dm" : "";
  if (location.hash === hash) route();
  else location.hash = hash;
}
function route() {
  if (!archiveKey) return;
  if (location.hash === "#dm" && !canBrowse())
    history.replaceState(null, "", location.pathname + location.search);
  for (const box of document.querySelectorAll("dialog[open]")) box.close();
  $("dmLink").hidden = !canBrowse();
  $("dmLink").textContent = inLibrary()
    ? "К листам игрока"
    : remote
      ? "База ДМа"
      : "База ДМа · локально";
  document.title =
    (inLibrary() ? "База ДМа · " : "") + "Fate:The Fall and Evolution";
  if (inLibrary()) showCatalog();
  else openRecord(visibleSheets().find((s) => s === c) || visibleSheets()[0]);
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", route);
function openRecord(sheet) {
  document.querySelector(".tools").append($("status"));
  c = sheet;
  $("library").hidden = true;
  $("sheetView").hidden = false;
  $("backCatalog").hidden = !inLibrary();
  render(0);
  window.scrollTo(0, 0);
}
function showCatalog() {
  $("localImport").hidden = !remote;
  $("library").querySelector(".row").append($("status"));
  $("accessType").textContent = remote
    ? "ДМ　 /　 АРХИВ КАМПАНИИ"
    : "ЛОКАЛЬНЫЙ АРХИВ　 /　 БЕЗ РАЗГРАНИЧЕНИЯ ПРАВ";
  $("sheetView").hidden = true;
  $("library").hidden = false;
  catalog();
}
function kindSelector() {
  if (!inLibrary()) return "";
  return (
    '<label>Тип листа<select name="kind">' +
    Object.entries({ player: "Персонаж", npc: "NPC", monster: "Монстр" })
      .map(
        ([key, title]) =>
          '<option value="' +
          key +
          '" ' +
          (filter === key ? "selected" : "") +
          ">" +
          title +
          "</option>",
      )
      .join("") +
    "</select></label>"
  );
}
function catalog() {
  const query = $("query").value.trim().toLowerCase();
  const matches = (s, k) => k === "all" || kindOf(s) === k;
  $("filters").innerHTML = Object.entries({ all: "Все", ...kinds })
    .map(([k, title]) =>
      btn(
        title + " · " + list.filter((s) => matches(s, k)).length,
        "filter='" + k + "';catalog()",
        filter === k ? "on" : "",
      ),
    )
    .join("");
  $("records").innerHTML =
    list
      .map((s, i) => ({ s, i }))
      .filter(
        ({ s }) =>
          matches(s, filter) &&
          (s.name + " " + s.id).toLowerCase().includes(query),
      )
      .sort((a, b) => a.s.name.localeCompare(b.s.name, "ru"))
      .map(
        ({ s, i }) => `<button class="record" onclick="openRecord(list[${i}])">
 <code>${{ player: "ПЕРСОНАЖ", npc: "NPC", monster: "МОНСТР" }[kindOf(s)]}　/　№ ${esc(s.id.slice(0, 8))}</code>
 <b>${esc(s.name)}</b><span>Масштаб ${scales[s.scale]}　·　${esc(s.aspects[0] || "Без концепции")}</span>
 <small>${remote ? "Владелец · " + esc((versions.get(s.id)?.owner || session.user.id).slice(0, 8)) : "На устройстве"}　 ↗</small></button>`,
      )
      .join("") ||
    "<p>Листов не найдено. Измените фильтр или создайте новый лист.</p>";
}
function importLocalRecord() {
  if (!remote || !isDM || !inLibrary()) return;
  const local = JSON.parse(localStorage.getItem(archiveKey) || "[]");
  if (!local.length) return inform("В локальном архиве нет листов");
  editForm(
    "Копия из браузера",
    '<label>Локальный лист<select name="index">' +
      local
        .map(
          (s, i) =>
            '<option value="' +
            i +
            '">' +
            esc(s.name) +
            " · " +
            kinds[kindOf(s)] +
            "</option>",
        )
        .join("") +
      "</select></label><p>Копия будет принадлежать ДМу. После импорта сохраните её в кампанию.</p>",
    "Создать копию",
  ).then((data) => {
    if (!data || !remote || !isDM || !inLibrary()) return;
    try {
      const v = validate(local[Number(data.index)]);
      c = { ...v, kind: kindOf(v), id: crypto.randomUUID() };
      list.push(c);
      save("Копия из локального архива");
      openRecord(c);
    } catch (e) {
      inform(e.message);
    }
  });
}
