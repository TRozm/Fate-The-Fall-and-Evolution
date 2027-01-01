let linkedTechnique = null;
function actionsFromScan() {
  $("scan").addEventListener("close", () => openActions(true), { once: true });
  closeScan();
}
function openActions(powerMode = false) {
  if (!c || readOnly() || $("sheetView").hidden || busy) return;
  const panel = $("actionPanel");
  if (panel.hidden) {
    panel.hidden = false;
    $("actionToggle").setAttribute("aria-expanded", "true");
    $("actionActor").textContent = c.name;
    $("rollPane").innerHTML = rollPage();
    $("powerTab").hidden = $("ether").hidden = compact();
    linkedTechnique = null;
    refreshActions();
  }
  actionTab(powerMode && !compact());
  if ($("drawer").hidden) showChat(true);
}
function closeActions() {
  if ($("actionPanel").hidden) return;
  $("actionPanel").hidden = true;
  $("actionToggle").setAttribute("aria-expanded", "false");
  $("rollPane").replaceChildren();
  $("powerPane").replaceChildren();
  linkedTechnique = null;
  if (tab === 6 && c && !$("sheetView").hidden) $("page").innerHTML = journal();
}
function actionTab(powerMode) {
  $("powerPane").hidden = !powerMode;
  $("rollPane").hidden = powerMode;
  $("rollTab").classList.toggle("on", !powerMode);
  $("powerTab").classList.toggle("on", powerMode);
  $("actionContent").scrollTop = 0;
}
function refreshActions(notice = "") {
  if ($("actionPanel").hidden) return;
  if (compact()) {
    linkPower(null);
    return;
  }
  $("ether").textContent = c.ee + " / " + maxEE() + " ЕЭ";
  $("powerPane").innerHTML = techniquePage();
  $("techNotice").textContent = notice;
  previewTechnique();
  linkPower(linkedTechnique);
}
function linkPower(t) {
  linkedTechnique = t;
  const menu = $("linkedPower");
  menu.replaceChildren(new Option("Без сверхсилы", "none"));
  const all = techniques();
  const label = (p) =>
    (p.title || "Разовое применение") + " · " + techniqueCost(p) + " ЕЭ";
  all.forEach((p, i) => menu.add(new Option(label(p), String(i))));
  if (t) {
    const i = all.findIndex((p) => JSON.stringify(p) === JSON.stringify(t));
    if (i < 0) menu.add(new Option(label(t) + " · копия", "copy"));
    menu.value = i < 0 ? "copy" : String(i);
  }
  const cost = t ? techniqueCost(t) : 0;
  const shortage = cost > c.ee;
  $("executeRoll").disabled = shortage;
  $("executeRoll").textContent = t ? "Применить и бросить" : "Бросить 4dF";
  $("powerHint").textContent = t
    ? (shortage
        ? "Не хватает " + round(cost - c.ee) + " ЕЭ"
        : "−" + cost + " ЕЭ · Останется " + round(c.ee - cost) + " ЕЭ") +
      (t.description ? "\n" + t.description : "")
    : "";
}
function selectPower() {
  const id = $("linkedPower").value;
  linkPower(id === "none" ? null : techniques()[Number(id)]);
}
function configurePower() {
  actionTab(true);
  if (linkedTechnique) {
    const i = techniques().findIndex(
      (t) => JSON.stringify(t) === JSON.stringify(linkedTechnique),
    );
    if (i >= 0) loadTechnique(i);
    else loadTechnique(undefined, linkedTechnique);
  }
}
function attachTechnique(i) {
  const t = i === undefined ? techniqueInput() : techniques()[i];
  if (!validTechnique(t)) return inform("Укажите стоимость применения.");
  linkPower(t);
  actionTab(false);
  $("result").textContent = "";
  $("linkedPower").scrollIntoView({ block: "nearest" });
}
