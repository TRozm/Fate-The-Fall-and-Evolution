const themes = [
  ["paper", "Больничная карта"],
  ["night", "Ночная смена"],
  ["military", "Личное дело военного"],
  ["quarantine", "Карантин"],
  ["olympus", "Олимп на районе"],
  ["passport", "Бумажный паспорт"],
];
const extras = {
  theme: "paper",
  age: "",
  blood: "",
  rank: "",
  unit: "",
  callsign: "",
  mutations: "",
  powers: "",
};
for (const [key, title] of themes)
  document.getElementById("theme").add(new Option(title, key));
function viewThemeKey() {
  return "fe:view-theme:" + settings.url + ":" + session.user.id + ":" + c.id;
}
function sheetTheme() {
  const choice = readOnly()
    ? localStorage.getItem(viewThemeKey()) || c.theme
    : c.theme;
  return themes.some(([id]) => id === choice) ? choice : "paper";
}
function setTheme(id) {
  if (readOnly()) {
    if (id === c.theme) localStorage.removeItem(viewThemeKey());
    else localStorage.setItem(viewThemeKey(), id);
  } else {
    c.theme = id;
    save();
  }
  if (tab === 0) render(0);
  else header();
}
function militaryFile() {
  const serial = esc(c.id.slice(0, 8).toUpperCase());
  return `<svg class="insignia" viewBox="0 0 110 100" aria-hidden="true">
 <g fill="currentColor"><path d="M0 22H110L102 31H8ZM10 35H100L92 44H18ZM20 48H90L82 57H28Z"/>
 <path d="M55 3L87 14V48Q87 75 55 96Q23 75 23 48V14Z" stroke="var(--paper)" stroke-width="3"/></g>
 <g fill="var(--paper)"><path d="M55 17L60 31L75 31L63 40L67 54L55 46L43 54L47 40L35 31L50 31Z"/>
 <path d="M36 63L55 52L74 63L71 68L55 59L39 68ZM42 72L55 65L68 72L64 77L55 72L46 77Z"/></g></svg>
 <div class="nameplate"><code>ЛИЧНОЕ ДЕЛО № ${serial}</code><h1>${esc(c.name)}</h1>
 <div class="caption">${[c.rank, c.callsign && "«" + c.callsign + "»", c.unit].filter(Boolean).map(esc).join("　/　") || "ОТДЕЛ КАДРОВ　 /　 ЛИЧНЫЙ СОСТАВ"}</div></div>
 <div class="serviceMark"><div>ДЛЯ СЛУЖЕБНОГО <br>ПОЛЬЗОВАНИЯ</div><span>ЭКЗ. № 01</span></div>`;
}
function patient() {
  if (sheetTheme() === "military") return militaryFile();
  return `<div class="seal">✚</div><div class="nameplate"><code>МЕДИЦИНСКАЯ КАРТА　 /　 № ${esc(c.id.slice(0, 8).toUpperCase())}</code><h1>${esc(c.name)}</h1><div class="caption">ОТДЕЛЕНИЕ НАБЛЮДЕНИЯ　 •　 ФОРМА 025/У</div></div>
 <div class="trace"><svg viewBox="0 0 260 70"><path d="M0 39H17q5 -9 10 0H39l4 6 6 -34 7 48 5 -20H75q10 -19 19 0H119q5 -9 10 0H141l4 6 6 -34 7 48 5 -20H177q10 -19 19 0H225q5 -9 10 0H260" fill="none" stroke="currentColor" stroke-width="2"/></svg></div>
 <div class="stamp">ЛИЧНОЕ ДЕЛО</div>`;
}
let selected = 8,
  modeIndex = 0;
const branches = ["Тело", "Разум", "Энергия"];
// x, y on the anatomical projection, label column and row
const nodes = [
  [266, 395, 0, 5],
  [372, 157, 1, 2],
  [241, 110, 0, 2],
  [275, 185, 0, 3],
  [300, 89, 0, 1],
  [313, 43, 1, 1],
  [296, 26, 0, 0],
  [318, 30, 1, 0],
  [305, 146, 1, 3],
  [212, 222, 0, 4],
  [332, 339, 1, 5],
  [406, 273, 1, 4],
];
function openScan() {
  selected = 8;
  modeIndex = 0;
  $("scan").showModal();
  project();
  $("scan").scrollTop = 0;
}
function closeScan() {
  $("scan").close();
}
document.getElementById("scan").addEventListener("close", () => render(tab));
function readings() {
  $("identity").textContent =
    "БИОЭФИРНАЯ ДИАГНОСТИКА　 /　 " + c.name + "　 •　 " + scales[c.scale];
  if ($("meters"))
    $("meters").innerHTML = [
      ["Эфир · ЕЭ", c.ee, maxEE()],
      ["Нагрузка", c.load, limit()],
      ["Морфологии", sum(c.levels), cap() * 12],
    ]
      .map(
        ([t, n, m]) =>
          "<div><small>" +
          t +
          "</small><br><b>" +
          n +
          " / " +
          m +
          "</b>" +
          bar(n, m) +
          "</div>",
      )
      .join("");
}
function project(k = modeIndex) {
  modeIndex = k;
  $("modes").innerHTML = [
    "Морфологии",
    "Сверхсилы",
    "Мутации",
    "Ядра",
    "Ресурсы",
  ]
    .map((t, i) => btn(t, "project(" + i + ")", i === k ? "on" : ""))
    .join("");
  $("projection").innerHTML =
    '<div id="meters"></div>' +
    [anatomy, powers, mutations, cores, resources][k]();
  readings();
  lockFields($("projection"));
}
function powers() {
  return (
    "<section><h2>Сверхсилы</h2>" +
    field("Первичная способность", "ability") +
    field("Техники, эффекты и ограничения", "powers", "area") +
    (readOnly()
      ? techniquePage()
      : btn("К действиям", "actionsFromScan()", "primary")) +
    "</section>"
  );
}
function mutations() {
  return (
    "<section><h2>Непроизвольные мутации</h2>" +
    field("Проявления, причины и последствия", "mutations", "area") +
    "<p>Отмечайте изменения организма после перегрузки по решению ведущего.</p></section>"
  );
}
function resources() {
  return `<section><h2>Состояние организма</h2><div class="row"><label>Масштаб${select("scale", scales, c.scale, "scaleTo(+this.value)")}</label>${field("Эфир", "ee", "number")}${field("Нагрузка", "load", "number")}</div>
 <h3>Восстановление ресурсов</h3><div class="row">${select("mode", ["Активность", "Отдых", "Сон"], 1)}${number("hours", "Часы", 1)}${btn("Применить", "rest()")}</div></section>`;
}
function pick(i) {
  selected = i;
  refreshReadings();
  $("detail").innerHTML = detail();
  lockFields($("detail"));
}
function refreshReadings() {
  if (!$("map")) return;
  document.querySelectorAll(".node").forEach((el, i) => {
    el.setAttribute("aria-pressed", i === selected);
    el.querySelector("b").textContent = c.levels[i];
    $("pin" + i).classList.toggle("lit", selected === i);
  });
  $("threshold").textContent = "ЕРМ / " + 10 * 2 ** c.levels[selected];
  $("growth").innerHTML = bar(c.xp[selected], 10 * 2 ** c.levels[selected]);
}
function detail() {
  const n = selected,
    cost = 10 * 2 ** c.levels[n];
  return `<section class="b${n >> 2}"><code>${branches[n >> 2].toUpperCase()}　 /　 ПРЕДЕЛ ${cap()}</code><h2>${morph[n]}</h2>
 <div class="row">${field("Степень", "levels." + n, "number")}${field('<span id="threshold">ЕРМ / ' + cost + "</span>", "xp." + n, "number")}</div>
 <div id="growth">${bar(c.xp[n], cost)}</div>
 ${btn("Повысить степень", "promote(" + n + ")")}<h3>Культивация</h3>
 <div class="row">${number("cycles", "Циклы", 1)}${btn("Начать", "cultivate()", "primary")}</div><p>За цикл · 20 ЕЭ и 10 минут → 1 ЕРМ</p><small>Учтено времени · ${round(c.minutes)} мин</small></section>`;
}
function anatomy() {
  return `<div class="diagnostic"><div><div class="legend">${branches.map((s, i) => '<span class="b' + i + '">● ' + s + "</span>").join("")}</div>
 <div id="map"><svg viewBox="0 0 600 560" aria-label="Схема тела">
 <image href="body.svg" width="600" height="560"/>
 ${nodes
   .map(([x, y, right, row], i) => {
     const a = right ? 441 : 159,
       h = 42 + row * 91;
     return `<g class="b${i >> 2} ${selected === i ? "lit" : ""}" id="pin${i}" onclick="pick(${i})"><path d="M${a} ${h} H${a + (right ? -25 : 25)} L${x} ${y}" fill="none" stroke="var(--branch)"/><circle cx="${x}" cy="${y}" r="13" fill="transparent"/><circle cx="${x}" cy="${y}" r="7" stroke="var(--branch)" fill="#081c28"/><circle cx="${x}" cy="${y}" r="3" fill="var(--branch)"/></g>`;
   })
   .join("")}</svg>
 ${nodes.map((v, i) => `<button aria-pressed="${selected === i}" onclick="pick(${i})" class="node b${i >> 2}" style="${v[2] ? "right" : "left"}:0;top:${(42 + v[3] * 91) / 5.6}%"><span>${morph[i]}</span> <b>${c.levels[i]}</b></button>`).join("")}</div></div><div id="detail">${detail()}</div></div>`;
}

function passportHeader(type) {
  const serial = esc(c.id.slice(0, 8).toUpperCase());
  return `<div class="passportBand">ПАСПОРТ <span>FE • № ${serial}</span></div>
  <svg class="passportPhoto" viewBox="0 0 24 28" shape-rendering="crispEdges" aria-hidden="true">
    <path fill="#9da392" d="M0 0h24v28H0z"/>
    <path fill="#666e60" d="M0 19h24v9H0zM0 4h24v1H0zM0 9h24v1H0zM0 14h24v1H0z"/>
    <path fill="#2c3835" d="M1 28v-4h2v-2h4v-2h2v-3H7v-3H5V6h1V4h2V3h8v1h2v2h1v8h-2v3h-2v3h2v2h4v2h2v4z"/>
    <path fill="#85897a" d="M7 10h2V8h6V7h1v3h1v5h-1v2h-2v2h-4v-2H8v-2H7zM6 22h2v-2h1v2h1v2h1v3H9v-2H7v-2H6zM15 20h1v2h2v1h-1v2h-2v2h-2v-3h1v-2h1z"/>
    <path fill="#c6c4a9" d="M8 10h1V8h5v3h-2v4h-2v1H9v-2H8zM10 17h3v1h-3zM9 5h5v1H9z"/>
    <path fill="#283432" d="M7 11h4v2H9v-1H7zM13 11h4v1h-2v1h-2zM11 14h2v1h-2zM10 16h4v1h-4z"/>
  </svg>
  <div class="nameplate"><code>ФАМИЛИЯ И ИМЯ</code><h1>${esc(c.name)}</h1><div class="caption">${type} / СТУПЕНЬ ${scales[c.scale]}</div></div>
  <div class="visa">КПП • 07<br> ПРОВЕРЕНО</div>`;
}
