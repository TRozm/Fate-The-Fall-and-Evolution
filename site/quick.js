// Profiles use final skill ratings. No additional morphology is rolled.
const compact = (s = c) => !!s && kindOf(s) !== "player" && s.quick === true;
const blueprints = {
  monster: [
    [
      "Бродяга",
      [2, 4, 0, 8],
      [3, 2],
      "Кидается на ближайший источник шума",
      "Не замечает угрозы за спиной",
      "Стая. +2 к Рукопашному бою при захвате цели, которую уже держит союзник.",
    ],
    [
      "Таран",
      [2, 10, 0, 4],
      [5, 2],
      "Живая осадная машина",
      "На разгоне не умеет поворачивать",
      "Пролом. +2 к преодолению преграды Рукопашным боем после разбега.",
    ],
    [
      "Ловчий",
      [0, 5, 2, 4],
      [3, 2],
      "Перемещается по стенам",
      "Боится открытого пространства",
      "Внезапный выпад. +2 к первой атаке из засады Рукопашным боем.",
    ],
    [
      "Псионик",
      [10, 11, 18, 4],
      [2, 5],
      "Охотится за чужими мыслями",
      "Теряет концентрацию от боли",
      "Вторжение. Может атаковать Провокацией ментальный стресс видимой цели. Защита — Самоконтроль.",
    ],
    [
      "Зверь",
      [2, 8, 4, 0],
      [4, 2],
      "Идёт по запаху крови",
      "Защищает логово любой ценой",
      "Чутьё. +2 к Выживанию при выслеживании раненой добычи.",
    ],
  ],
  npc: [
    [
      "Медик",
      [13, 4, 18, 11],
      [2, 3],
      "Полевой врач",
      "Не оставляет раненых",
      "Триаж. +2 к Медицине при первой помощи под угрозой.",
    ],
    [
      "Солдат",
      [3, 4, 1, 11],
      [3, 2],
      "Караульный блокпоста",
      "Ставит приказ выше здравого смысла",
      "Прицельный огонь. +2 к Стрельбе с подготовленной позиции, если не двигался в этом обмене.",
    ],
    [
      "Разведчик",
      [5, 8, 4, 0],
      [2, 2],
      "Проводник через карантин",
      "Никому не доверяет карту",
      "Обход. +2 к Скрытности при перемещении группы через патруль.",
    ],
    [
      "Переговорщик",
      [17, 18, 9, 16],
      [2, 3],
      "Договаривается с любой фракцией",
      "Слишком многим задолжал",
      "Перемирие. +2 к Взаимодействию, чтобы выиграть время для переговоров.",
    ],
    [
      "Механик",
      [7, 15, 14, 6],
      [2, 2],
      "Собирает технику из обломков",
      "Никогда не бросает инструменты",
      "На ходу. +2 к Технике при срочном ремонте транспорта.",
    ],
  ],
};
function prepareQuick(kind) {
  const profiles = blueprints[kind];
  $("quickFields").innerHTML = `<div class="row">
 <label>Роль${select(
   "archetype",
   profiles.map((p) => p[0]),
 )}</label>
 <label>Ступень${select("tier", scales, kind === "monster" ? 1 : 0)}</label>
 <button type="button" id="reroll">Другой вариант</button></div>
 <div id="quickPreview"></div>`;
  const pick = (a) => a[Math.floor(Math.random() * a.length)];
  function generate() {
    const [name, ids, boxes, concept, weakness, trick] =
      profiles[read("archetype")];
    const tier = read("tier"),
      boost = kind === "monster" ? tier - 1 : tier;
    const extra =
      kind === "monster"
        ? pick([
            "Уходит от яркого света",
            "Запоминает голоса жертв",
            "Охотится только в темноте",
            "Безошибочно находит дорогу в гнездо",
          ])
        : pick([
            "Ищет пропавшую сестру",
            "Скрывает след укуса",
            "Втайне помогает беженцам",
            "Узнаёт форму старого гарнизона",
          ]);
    $("build").elements.heroName.placeholder =
      kind === "monster"
        ? name + " · " + pick(["Шрам", "Пепел", "Хрип", "Клык", "Скол"])
        : pick([
            "Джесс Рид",
            "Рэй Коул",
            "Джордан Уэст",
            "Крис Мур",
            "Сэм Кларк",
          ]);
    $("quickPreview").innerHTML = `<p>Навыки с учётом морфологии</p>
  <div class="storyGrid">${ids.map((id, i) => "<label>" + skills[id] + '<input type="number" min="0" data-stat="' + id + '" value="' + Math.max(1, [4, 3, 2, 2][i] + boost) + '"></label>').join("")}</div>
  <div class="row">${number("physical", "Физический стресс", Math.max(1, boxes[0] + boost))}${number("mental", "Ментальный стресс", Math.max(1, boxes[1] + Math.floor(boost / 2)))}</div>
  <label>Аспекты · по одному на строку<textarea id="quickAspects">${[concept, weakness, extra].join("\n")}</textarea></label>
  <label>Трюки<textarea id="quickTricks">${trick}</textarea></label>`;
  }
  $("tier").onchange = $("archetype").onchange = generate;
  $("reroll").onclick = () => {
    $("archetype").value =
      (read("archetype") +
        1 +
        Math.floor(Math.random() * (profiles.length - 1))) %
      profiles.length;
    generate();
  };
  generate();
}
function fillQuick(draft) {
  const ratings = [...$("quickPreview").querySelectorAll("[data-stat]")];
  const boxes = [read("physical"), read("mental")];
  const aspects = $("quickAspects")
    .value.split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (
    aspects.length > 5 ||
    !boxes.every(validTrack) ||
    !ratings.every(
      (el) =>
        el.value !== "" && Number.isSafeInteger(+el.value) && +el.value >= 0,
    )
  ) {
    $("builderError").textContent =
      "До 5 аспектов. Навыки — целые числа от 0, стресс — от 0 до 13 ячеек.";
    return false;
  }
  draft.quick = true;
  draft.scale = read("tier");
  draft.boxes = boxes;
  draft.aspects = Array.from({ length: 5 }, (_, i) => aspects[i] || "");
  draft.tricks = $("quickTricks").value.trim();
  for (const el of ratings) draft.skills[+el.dataset.stat] = +el.value;
  return true;
}
const validTrack = (n) => Number.isInteger(n) && n >= 0 && n <= 13;
function expandQuick(v) {
  if (
    !["npc", "monster"].includes(v.kind) ||
    typeof v.name !== "string" ||
    !v.name.trim() ||
    !Array.isArray(v.aspects) ||
    v.aspects.length > 5 ||
    !v.aspects.every((x) => typeof x === "string") ||
    typeof v.tricks !== "string" ||
    !v.skills ||
    Object.keys(v.skills).some(
      (k) => !skills.includes(k) || !Number.isSafeInteger(v.skills[k]),
    ) ||
    !Array.isArray(v.boxes) ||
    v.boxes.length !== 2 ||
    !v.boxes.every(validTrack)
  )
    throw Error("Проверьте поля краткого листа " + v.name);
  return validate({
    ...blank(v.name),
    kind: v.kind,
    quick: true,
    scale: v.scale,
    boxes: v.boxes,
    theme: v.theme || "paper",
    aspects: Array.from({ length: 5 }, (_, i) => v.aspects[i] || ""),
    tricks: v.tricks,
    skills: skills.map((k) => v.skills[k] ?? 0),
  });
}
function quickHeader() {
  return `<div class="nameplate"><code>АРХИВ ДМА　/　${c.kind === "monster" ? "МОНСТР" : "NPC"}</code><h1>${esc(c.name)}</h1></div><div class="stamp">СТУПЕНЬ ${scales[c.scale]}</div>`;
}
function quickPage() {
  const row = (i) =>
    '<div class="row quickStat">' +
    field(skills[i], "skills." + i, "number") +
    btn("4dF", "skillAction(" + i + ")") +
    "</div>";
  const ids = skills.map((_, i) => i).sort((a, b) => c.skills[b] - c.skills[a]);
  return `<div class="grid quickPage"><section><h2>Профиль</h2><div class="row">${field("Имя", "name")}<label>Ступень${select("quickScale", scales, c.scale, "c.scale=+this.value;save();header()")}</label></div>
 <label>Аспекты · по одному на строку<textarea rows="5" onchange="updateAspects(this)">${esc(c.aspects.filter(Boolean).join("\n"))}</textarea></label>
 ${field("Трюки", "tricks", "area")}
 <h3>Стресс</h3>${["Физический", "Ментальный"]
   .map(
     (title, j) => `<div class="row track"><label>${title}${select(
       "track" + j,
       Array.from({ length: 14 }, (_, n) => n),
       c.boxes[j],
       "resizeTrack(" + j + ",+this.value)",
     )}</label>
 <div class="row">${Array.from({ length: c.boxes[j] }, (_, n) => btn(n + 1, "stress(" + j + "," + (n + 1) + ")", c.stress[j].includes(n + 1) ? "on" : "")).join("")}</div></div>`,
   )
   .join("")}
 ${btn("Очистить стресс", "c.stress=[[],[]];save();render()")}
 ${c.kind === "monster" ? consequences() : ""}
 </section><section><h2>Итоговые навыки</h2>
 <p>Морфология уже учтена. Кнопка 4dF открывает действие с выбранным навыком.</p>
 ${ids
   .filter((i) => c.skills[i])
   .map(row)
   .join("")}
 <details><summary>Остальные навыки · +0</summary>${ids
   .filter((i) => !c.skills[i])
   .map(row)
   .join("")}</details>
 </section></div>`;
}
function updateAspects(el) {
  const lines = el.value
    .split("\n")
    .map((s) => s.trim())
    .filter(Boolean);
  if (lines.length > 5) {
    el.value = c.aspects.filter(Boolean).join("\n");
    return inform("В листе помещается до пяти аспектов.");
  }
  c.aspects = Array.from({ length: 5 }, (_, i) => lines[i] || "");
  save();
}
function resizeTrack(j, n) {
  c.boxes[j] = n;
  c.stress[j] = c.stress[j].filter((x) => x <= n);
  save();
  render();
}
async function simplifySheet() {
  if (!c || !inLibrary() || kindOf(c) === "player") return;
  if (
    !(await ask(
      "Сделать краткий лист?",
      "Текущие значения навыков станут итоговыми. Проверьте их вручную. Остальные данные сохранятся, включая исходные морфологии.",
      "Переключить",
    ))
  )
    return;
  c.boxes = [c.levels[3] + 2, c.levels[7] + 2];
  c.quick = true;
  save("Переход на краткий лист");
  render(0);
}
function skillAction(i) {
  openActions();
  $("skill").value = i;
}
