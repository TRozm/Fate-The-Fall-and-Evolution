const actions4 = ["Атака", "Защита", "Создание преимущества", "Преодоление"];
function damage(shifts, weapon, armor) {
  return shifts > 0 ? Math.max(0, shifts + weapon - armor) : 0;
}
function rollPage() {
  return `<section class="rollSheet">

 <div id="incoming" hidden></div><div class="row" id="acts">${actions4.map((title, i) => btn(title, "setAction(" + i + ")", i === 0 ? "on" : "")).join("")}</div>
 <div class="grid">
 <div>
 <label>Навык${select(
   "skill",
   skills.map((s, i) => s + " +" + c.skills[i]),
 )}</label>
 <label ${compact() ? "hidden" : ""}>Морфология${select("body", ["Без морфологии", ...morph.map((s, i) => s + " +" + c.levels[i])])}</label>
 <div class="row">${number("bonus", "Трюки и призывы")}${number("dc", '<span id="opposition">Защита цели</span>')}</div>
 <div id="ratings" class="row">${number("weapon", '<span id="weaponTitle">Моё оружие · W</span>')}${number("armor", '<span id="armorTitle">Броня цели · A</span>')}</div>
 <p id="rule">Урон при попадании = сдвиги + оружие − броня. Если защита ещё неизвестна, ответьте на атаку из чата.</p>
 <label ${compact() ? "hidden" : ""}>Сверхсила для действия<select id="linkedPower" onchange="selectPower()"></select></label>
 <div id="powerHint"></div>
 <div class="row"><button id="executeRoll" onclick="roll()" class="primary">Бросить 4dF</button>
 ${compact() ? "" : btn("Настроить силу", "configurePower()")}</div>
 <div id="result" role="status"></div>
 </div>
 <div><h3>Пресеты действий</h3><label>Название<input id="presetName" maxlength="70" placeholder="Например, удар клинком"></label>
 ${btn("Сохранить пресет", "savePreset()")}
 <div id="presets">${presetRows()}</div></div></div></section>`;
}
function presets() {
  return Array.isArray(c.presets)
    ? c.presets.filter((p) => p && typeof p.name === "string" && validRoll(p))
    : [];
}
function presetRows() {
  return (
    presets()
      .map(
        (
          p,
          i,
        ) => `<div class="line"><b>${esc(p.name)}</b><p>${actions4[p.action]}${validTechnique(p.technique) ? " · " + esc(p.technique.title || "Сверхсила") + " · " + techniqueCost(p.technique) + " ЕЭ" : ""} · ${skills[p.skill]} ${p.body ? "· " + morph[p.body - 1] : ""}</p><div class="row">
 ${btn("Выбрать", "applyPreset(" + i + ")")}${btn("Бросить", "applyPreset(" + i + ");roll()")}${btn("Удалить", "deletePreset(" + i + ")")}</div></div>`,
      )
      .join("") ||
    "<p>Сохраните настройки броска. При использовании пресета учитываются текущие уровни навыков и морфологий.</p>"
  );
}
function clearIncoming() {
  $("incoming").hidden = true;
  $("dc").readOnly = $("weapon").readOnly = false;
}
function setAction(i) {
  if (i !== 1) clearIncoming();
  Array.from($("acts").children).forEach((el, j) =>
    el.classList.toggle("on", j === i),
  );
  $("ratings").hidden = i >= 2;
  $("rule").hidden = i >= 2;
  $("weaponTitle").textContent =
    i === 1 ? "Оружие врага · W" : "Моё оружие · W";
  $("armorTitle").textContent = i === 1 ? "Моя броня · A" : "Броня цели · A";
  $("opposition").textContent = [
    "Защита цели",
    "Атака врага",
    "Сопротивление",
    "Сопротивление",
  ][i];
  $("rule").textContent =
    i === 1
      ? "Броня уменьшает входящий урон при провале защиты."
      : "Оружие увеличивает урон только при попадании. Противник может ответить защитой из чата.";
  $("result").textContent = "";
}
const rollInputs = ["skill", "body", "bonus", "dc", "weapon", "armor"];
function validRoll(p) {
  return (
    [p.action, ...rollInputs.map((k) => p[k])].every(Number.isSafeInteger) &&
    p.action >= 0 &&
    p.action < 4 &&
    p.skill >= 0 &&
    p.skill < skills.length &&
    p.body >= 0 &&
    p.body <= morph.length &&
    p.weapon >= 0 &&
    p.armor >= 0 &&
    [p.weapon, p.armor, p.bonus, p.dc].every((n) => Math.abs(n) <= 2147483647)
  );
}
function readRoll() {
  const p = {
    action: [...$("acts").children].findIndex((el) =>
      el.classList.contains("on"),
    ),
  };
  for (const k of rollInputs) p[k] = $(k).value === "" ? 0 : Number($(k).value);
  if (compact()) p.body = 0;
  if (p.action >= 2) p.weapon = p.armor = 0;
  if (!validRoll(p)) {
    inform(
      "Используйте целые числа. Рейтинги оружия и брони должны быть неотрицательными.",
    );
    return;
  }
  return p;
}
async function savePreset() {
  const p = readRoll();
  if (!p) return;
  if (linkedTechnique) p.technique = { ...linkedTechnique };
  p.name = $("presetName").value.trim();
  if (!p.name) {
    $("presetName").focus();
    return inform("Введите название пресета.");
  }
  const all = presets(),
    i = all.findIndex((x) => x.name.toLowerCase() === p.name.toLowerCase());
  if (i >= 0 && !(await ask("Заменить пресет?", p.name, "Заменить"))) return;
  all[i < 0 ? all.length : i] = p;
  c.presets = all;
  save();
  $("presets").innerHTML = presetRows();
}
function applyPreset(i) {
  const p = presets()[i];
  setAction(p.action);
  linkPower(!compact() && validTechnique(p.technique) ? p.technique : null);
  for (const k of rollInputs) if (!$(k).readOnly) $(k).value = p[k];
  if (compact()) $("body").value = 0;
  $("presetName").value = p.name;
  $("actionContent").scrollTop = 0;
}
async function deletePreset(i) {
  const all = presets();
  if (!(await ask("Удалить пресет?", all[i].name, "Удалить", "Отмена", true)))
    return;
  all.splice(i, 1);
  c.presets = all;
  save();
  $("presets").innerHTML = presetRows();
}
async function roll() {
  if (!c || readOnly() || busy) return;
  const power = compact() ? null : linkedTechnique;
  if (power && (!validTechnique(power) || techniqueCost(power) > c.ee))
    return inform("Не хватает Эфира для выбранной силы.");
  const p = readRoll();
  if (!p) return;
  const r = dice(p.skill, p.body - 1, p.bonus, p.dc);
  let text = r.text;
  if (p.action < 2) {
    const shifts = p.action === 0 ? r.d : -r.d;
    text +=
      "\nW " +
      p.weapon +
      " · A " +
      p.armor +
      " · " +
      (p.action === 0 ? "Урон по цели" : "Входящий урон") +
      " " +
      damage(shifts, p.weapon, p.armor) +
      (shifts <= 0 ? " · Нет попадания" : "");
  }
  const preset = presets().find(
    (x) =>
      x.name === $("presetName").value.trim() &&
      x.action === p.action &&
      x.skill === p.skill &&
      x.body === p.body,
  );
  const label =
    actions4[p.action] +
    (preset ? " · " + preset.name : "") +
    ($("incoming").hidden ? "" : " против " + $("incoming").dataset.actor);
  const extra = p.action === 0 ? { attack: r.total, weapon: p.weapon } : {};
  if (power) {
    text += "\n" + techniqueMessage(power);
    if (!(await spendTechnique(power, label + " · " + text, "roll", extra)))
      return;
  } else {
    if (mode === 2) feedMode(0);
    save(label + " · " + text);
    postRoll(label, text, extra);
  }
  if ($("result")) {
    $("result").textContent = label + " · " + text;
    $("result").scrollIntoView({ block: "nearest" });
  }
}
function goRoll(attack) {
  if (busy || !c || readOnly() || $("sheetView").hidden) return;
  openActions();
  if (attack) {
    setAction(1);
    linkPower(null);
    $("dc").value = attack.attack;
    $("weapon").value = attack.weapon || 0;
    $("incoming").hidden = false;
    $("incoming").dataset.actor = attack.actor;
    $("incoming").innerHTML =
      "Ответ на атаку · " +
      esc(attack.actor) +
      " · " +
      attack.attack +
      " (W " +
      attack.weapon +
      ") " +
      btn("Отвязать", "clearIncoming()");
    $("dc").readOnly = $("weapon").readOnly = true;
    $("result").textContent =
      "Выберите защиту или её пресет и укажите свою броню.";
  }
  $("actionContent").scrollTop = 0;
}
