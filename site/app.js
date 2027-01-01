const $ = (id) => document.getElementById(id),
  dialog = document.querySelector("dialog");
const skills =
  "Атлетика|Владение оружием|Рукопашный бой|Стрельба|Внимательность|Скрытность|Вождение|Техника|Выживание|Обман|Провокация|Самоконтроль|Управление эфиром|Медицина|Наука|Расследование|Лидерство|Взаимодействие|Эмпатия".split(
    "|",
  );
const morph =
  "Скелет|Мускулатура|Покровы|Внутренние органы|Нервная система|Восприятие|Когнитивные функции|Психика|Ядро|Каналы|Насыщенность|Преобразование".split(
    "|",
  );
const scales = ["0", "I", "II", "III", "IV", "V"],
  tabs = [
    "Досье",
    "Навыки",
    "Морфологии",
    "Инвентарь",
    "Ядра",
    "Бросок 4dF",
    "Журнал",
  ];
const esc = (s) =>
  String(s)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const round = (x) => Math.round(x * 1e6) / 1e6,
  sum = (a) => a.reduce((x, y) => x + y, 0);
function blank(name) {
  return {
    id: crypto.randomUUID(),
    name,
    scale: 1,
    ability: "",
    aspects: Array(5).fill(""),
    tricks: "",
    notes: "",
    skills: skills.map(() => 0),
    levels: morph.map(() => 0),
    xp: morph.map(() => 0),
    ee: 50,
    load: 0,
    fate: 3,
    refresh: 3,
    stress: [[], []],
    wounds: ["", "", ""],
    items: [],
    cores: [],
    log: [],
    minor: 0,
    points: 0,
    minutes: 0,
  };
}
function demo() {
  return {
    ...blank("Айзек Ройс"),
    ability: "Электрокинез с электромагнитными свойствами",
    aspects: [
      "Быстроногий хулиган",
      "Вспыльчивый эгоист",
      "Для Лины — лучший брат",
      "Гермес с Олимпа",
      "На скорости молнии",
    ],
    tricks: "Легкоатлет, Хоум-ран, На рефлексах",
    levels: [2, 3, 2, 2, 3, 2, 2, 2, 3, 2, 2, 3],
    xp: [0, 3, 0, 14.4, 7, 0, 0, 0, 0, 1, 8, 3.275],
    skills: [5, 3, 2, 1, 2, 1, 1, 1, 1, 1, 2, 1, 2, 0, 0, 0, 0, 0, 0],
    ee: 400,
    notes: "Пример из главы 15. Текущие ресурсы заданы для демонстрации.",
  };
}
let list = JSON.parse(localStorage.getItem("fe1") || "null") || [demo()],
  c = list[0],
  tab = 0,
  remote = false;
const cap = () => 2 * c.scale + 1,
  maxEE = () => 50 * 2 ** c.levels[8],
  limit = () => 5 + 2 * (c.levels[8] + c.levels[9] + c.levels[3]);
function save(message) {
  if (message) c.log.unshift(new Date().toLocaleString("ru") + " · " + message);
  if (remote) {
    $("status").textContent = "Есть изменения • сохраните в кампанию";
    dirty = true;
  } else {
    try {
      localStorage.setItem("fe1", JSON.stringify(list));
      $("status").textContent = "✓ Сохранено в браузере";
    } catch {
      $("status").textContent = "Ошибка хранения! Экспортируйте лист";
    }
  }
}
function choose(id) {
  c = list.find((v) => v.id === id);
  render(0);
}
function create() {
  let name = prompt("Имя нового персонажа");
  if (name?.trim()) {
    c = blank(name.trim());
    list.push(c);
    save("Создан лист");
    render(0);
  }
}
function backup() {
  const link = document.createElement("a");
  link.download = c.name + ".json";
  link.href = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)]));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
function validate(v) {
  const num = (x) => Number.isFinite(x) && x >= 0;
  for (const [key, value] of Object.entries(blank("")))
    if (
      typeof v[key] !== typeof value ||
      (Array.isArray(value) &&
        (!Array.isArray(v[key]) ||
          (value.length && v[key].length !== value.length))) ||
      (typeof value === "number" && !num(v[key]))
    )
      throw Error("Неверное поле " + key);
  if (
    !Number.isInteger(v.scale) ||
    v.scale > 5 ||
    !v.levels.every(
      (n) => Number.isInteger(n) && n >= 0 && n <= 2 * v.scale + 1,
    ) ||
    ![...v.skills, ...v.xp].every(num) ||
    !v.stress.every(Array.isArray) ||
    !v.items.every((x) => x && num(x.qty)) ||
    !v.cores.every(
      (x) =>
        x &&
        num(x.left) &&
        x.left <= 100 &&
        num(x.base) &&
        Number.isInteger(x.rank) &&
        x.rank >= 1 &&
        x.rank <= 5 &&
        Number.isInteger(x.match) &&
        x.match >= 0 &&
        x.match < 5,
    )
  )
    throw Error("Неверные параметры листа");
  return v;
}
$("upload").onchange = async (e) => {
  try {
    let v = validate(JSON.parse(await e.target.files[0].text()));
    c = { ...v, id: crypto.randomUUID() };
    list.push(c);
    save("Импорт копии");
    render(0);
  } catch (err) {
    alert(err.message);
  } finally {
    e.target.value = "";
  }
};
function modal(html) {
  $("popup").innerHTML = html;
  dialog.showModal();
}
function btn(title, fn, cls = "") {
  return (
    '<button class="' + cls + '" onclick="' + fn + '">' + title + "</button>"
  );
}
function field(title, path, type = "text") {
  const val = esc(path.split(".").reduce((a, k) => a[k], c)),
    attr = " onchange=\"edit(this,'" + path + "')\"";
  return (
    "<label>" +
    title +
    (type === "area"
      ? "<textarea" + attr + ">" + val + "</textarea>"
      : '<input type="' + type + '" value="' + val + '"' + attr + ">") +
    "</label>"
  );
}
function select(id, labels, value = 0, change = "") {
  return (
    '<select aria-label="' +
    id +
    '" id="' +
    id +
    '" onchange="' +
    change +
    '">' +
    labels
      .map(
        (l, i) =>
          '<option value="' +
          i +
          '" ' +
          (i === value ? "selected" : "") +
          ">" +
          esc(l) +
          "</option>",
      )
      .join("") +
    "</select>"
  );
}
function number(id, title, v = 0) {
  return (
    "<label>" +
    title +
    '<input type="number" step="any" id="' +
    id +
    '" value="' +
    v +
    '"></label>'
  );
}
const read = (id) => Number($(id).value);
function edit(el, path) {
  let keys = path.split("."),
    key = keys.pop(),
    obj = keys.reduce((a, k) => a[k], c);
  let v = el.type === "number" ? el.valueAsNumber : el.value;
  if (
    typeof v === "number" &&
    (!Number.isFinite(v) ||
      v < 0 ||
      (path === "ee" && v > maxEE()) ||
      (path.startsWith("levels") && v > cap()) ||
      (path.endsWith(".left") && v > 100) ||
      (!["load", "ee"].includes(path) &&
        !path.startsWith("xp") &&
        !path.endsWith(".left") &&
        !path.endsWith(".base") &&
        !Number.isInteger(v)))
  ) {
    el.value = obj[key];
    return alert("Проверьте значение и пределы листа");
  }
  if (path === "name" && !v.trim()) {
    el.value = c.name;
    return;
  }
  obj[key] = v;
  if (path.startsWith("levels")) {
    c.ee = Math.min(c.ee, maxEE());
    c.stress.forEach(
      (a, j) => (c.stress[j] = a.filter((n) => n <= c.levels[j ? 7 : 3] + 2)),
    );
  }
  save();
  header();
}
function bar(n, m) {
  return '<progress value="' + n + '" max="' + m + '"></progress>';
}
function header() {
  $("roster").innerHTML = list
    .map(
      (v) =>
        '<option value="' +
        esc(v.id) +
        '" ' +
        (v === c ? "selected" : "") +
        ">" +
        esc(v.name) +
        "</option>",
    )
    .join("");
  const stat = (title, n, m) =>
    '<div class="' +
    (n > m ? "warn" : "") +
    '"><small>' +
    title +
    "</small><em>" +
    n +
    (m ? " <small>/ " + m + "</small>" : "") +
    "</em>" +
    (m ? bar(n, m) : "") +
    "</div>";
  $("hero").innerHTML =
    `<svg viewBox="-160 -160 320 320" fill="none" stroke="#68eed1">
 <circle r="130" stroke-dasharray="1 7" stroke-width="6"/><circle r="112" opacity=".3"/>
 ${Array.from({ length: 12 }, (_, i) => '<ellipse rx="100" ry="41" transform="rotate(' + i * 15 + ')" opacity=".45"/>').join("")}
 <path d="M-154 0H154M0 -154V154" opacity=".35"/><path d="M0 -56L38 0 0 56 -38 0Z" fill="#144440"/><path d="M0 -41L24 0 0 41 -24 0Z" fill="#63edcb"/><path d="M0 -41V41L24 0Z" fill="#26897e"/></svg>
 <div class="profile"><code>МАСШТАБ ${scales[c.scale]}　 /　 ДОСЬЕ</code><h1>${esc(c.name)}</h1>${esc(c.ability || "Способность не указана")}</div>
 <div class="stats">${stat("Эфир · ЕЭ", c.ee, maxEE()) + stat("Нагрузка", c.load, limit()) + stat("Морфологии", sum(c.levels), 12 * cap()) + stat("Очки судьбы", c.fate)}</div>`;
}
function render(i = tab) {
  tab = i;
  header();
  document.querySelector("nav").innerHTML = tabs
    .map((t, j) => btn(t, "render(" + j + ")", i === j ? "active" : ""))
    .join("");
  $("page").innerHTML = [
    profile,
    competence,
    evolve,
    inventory,
    cores,
    rollPage,
    journal,
  ][i]();
}
function profile() {
  return `<div class="grid"><section><h2>Личное дело</h2><div class="row">${field("Имя", "name")}<label>Масштаб${select("scale", scales, c.scale, "scaleTo(+this.value)")}</label></div>
 ${field("Первичная способность", "ability")}<h3>Аспекты</h3>${["Концепция", "Проблема", "Связь", "Прошлое", "Особенность"].map((s, i) => field(s, "aspects." + i)).join("")}${field("Трюки и техники", "tricks", "area")}</section>
 <section><h2>Состояние</h2><div class="row">${["Эфир", "Нагрузка", "ОС", "Восстановление"].map((s, i) => field(s, ["ee", "load", "fate", "refresh"][i], "number")).join("")}</div>
 ${["Физический", "Ментальный"].map((s, j) => "<h3>" + s + ' стресс</h3><div class="row">' + Array.from({ length: c.levels[j ? 7 : 3] + 2 }, (_, k) => btn(k + 1, "stress(" + j + "," + (k + 1) + ")", c.stress[j].includes(k + 1) ? "on" : "")).join("") + "</div>").join("")}
 <h3>Последствия</h3>${[2, 4, 6].map((s, i) => field("−" + s, "wounds." + i)).join("")}
 <h3>Восстановление ресурсов</h3><div class="row">${select("mode", ["Активность", "Отдых", "Сон"], 1)}${number("hours", "Часы", 1)}${btn("Применить", "rest()")}</div>
 ${field("Заметки, мутации и преимущества", "notes", "area")}</section></div>`;
}
function scaleTo(n) {
  if (Math.max(...c.levels) > 2 * n + 1) alert("Степени превышают предел");
  else {
    c.scale = n;
    save("Масштаб " + scales[n]);
  }
  render();
}
function stress(j, n) {
  let a = c.stress[j];
  if (a.includes(n)) a.splice(a.indexOf(n), 1);
  else a.push(n);
  save();
  render();
}
function rest() {
  let h = read("hours"),
    i = read("mode");
  if (h <= 0) return;
  c.minutes += 60 * h;
  c.ee = round(Math.min(maxEE(), c.ee + h * (i + 1) * 10));
  c.load = round(Math.max(0, c.load - h * [0.25, 0.5, 1][i]));
  save($("mode").selectedOptions[0].text + " • " + h + " ч");
  render();
}
function competence() {
  return (
    "<section><h2>Вехи и навыки · " +
    sum(c.skills) +
    ' очк.</h2><div class="row">' +
    field("Малые вехи", "minor", "number") +
    field("Очки навыков", "points", "number") +
    btn("5 вех → 1 очко", "trade()") +
    '</div><p>Поля доступны для ручной настройки. Кнопка +1 тратит одно очко.</p><div class="grid">' +
    skills
      .map(
        (s, i) =>
          '<div class="line row">' +
          field(s, "skills." + i, "number") +
          btn("+1", "train(" + i + ")") +
          "</div>",
      )
      .join("") +
    "</div></section>"
  );
}
function trade() {
  if (c.minor < 5) return alert("Нужно пять вех");
  c.minor -= 5;
  c.points++;
  save("Обмен пяти вех");
  render();
}
function train(i) {
  if (!c.points) return alert("Нет очков навыков");
  c.points--;
  c.skills[i]++;
  save(skills[i] + " +1");
  render();
}
function evolve() {
  return (
    '<section><h2>Культивация</h2><div class="row">' +
    select("target", morph) +
    number("cycles", "Циклы", 1) +
    btn("Начать", "cultivate()", "primary") +
    "</div><p>1 цикл = 20 ЕЭ и 10 минут за 1 ЕРМ. Учтено времени · " +
    c.minutes +
    " мин. Предел степени · " +
    cap() +
    '</p></section><div class="grid" style="margin-top:16px">' +
    morph
      .map(
        (s, i) =>
          "<section><code>" +
          ["ТЕЛО", "РАЗУМ", "ЭНЕРГИЯ"][i >> 2] +
          "</code><h2>" +
          s +
          '</h2><div class="row">' +
          field("Степень", "levels." + i, "number") +
          field("ЕРМ / " + 10 * 2 ** c.levels[i], "xp." + i, "number") +
          btn("Повысить", "promote(" + i + ")") +
          "</div>" +
          bar(c.xp[i], 10 * 2 ** c.levels[i]) +
          "</section>",
      )
      .join("") +
    "</div>"
  );
}
function gain(i, n) {
  c.xp[i] = round(c.xp[i] + n);
  while (c.levels[i] < cap() && c.xp[i] >= 10 * 2 ** c.levels[i]) {
    c.xp[i] = round(c.xp[i] - 10 * 2 ** c.levels[i]);
    c.levels[i]++;
  }
}
function promote(i) {
  if (c.levels[i] >= cap() || c.xp[i] < 10 * 2 ** c.levels[i])
    return alert("Достигнут предел или недостаточно ЕРМ");
  gain(i, 0);
  save("Повышение · " + morph[i]);
  render();
}
function cultivate() {
  let i = read("target"),
    n = read("cycles");
  if (
    n < 1 ||
    !Number.isSafeInteger(n) ||
    20 * n > c.ee ||
    c.levels[i] >= cap() ||
    n > Math.ceil(10 * (2 ** cap() - 2 ** c.levels[i]) - c.xp[i])
  )
    return alert("Проверьте число циклов, запас Эфира и предел масштаба");
  c.ee = round(c.ee - n * 20);
  c.minutes += n * 10;
  gain(i, n);
  save(morph[i] + " +" + n + " ЕРМ · −" + n * 20 + " ЕЭ · " + n * 10 + " мин");
  render();
}
function inventory() {
  return (
    "<section><h2>Инвентарь</h2>" +
    btn("＋ Предмет", "addEntry(false)", "primary") +
    (c.items.length
      ? ""
      : "<p>Здесь можно хранить снаряжение, броню и расходники.</p>") +
    c.items
      .map(
        (x, i) =>
          '<div class="line row">' +
          field("Предмет", "items." + i + ".name") +
          field("Количество", "items." + i + ".qty", "number") +
          field("Свойства и рейтинги", "items." + i + ".info") +
          btn("Удалить", "dropEntry(false," + i + ")") +
          "</div>",
      )
      .join("") +
    "</section>"
  );
}
function addEntry(core) {
  const name = prompt(core ? "Название ядра" : "Название предмета");
  if (!name?.trim()) return;
  if (core)
    c.cores.push({ name, rank: 1, left: 100, match: 2, base: 10, info: "" });
  else c.items.push({ name, qty: 1, info: "" });
  save("Добавлено · " + name);
  render();
}
function dropEntry(core, i) {
  let a = core ? c.cores : c.items;
  if (confirm("Удалить " + a[i].name + "?")) {
    save("Удалено · " + a[i].name);
    a.splice(i, 1);
    render();
  }
}
const matches = ["Идеальная", "Высокая", "Нормальная", "Слабая", "Конфликтная"];
function cores() {
  return (
    "<section><h2>Хранилище ядер</h2>" +
    btn("＋ Ядро", "addEntry(true)", "primary") +
    "<p>При смене масштаба базовая ценность пересчитывается. Качество можно скорректировать вручную.</p></section>" +
    c.cores
      .map((x, i) => {
        let path = "cores." + i + ".";
        return (
          '<section><div class="row">' +
          field("Ядро", path + "name") +
          "<label>Масштаб" +
          select(
            "rank" + i,
            scales.slice(1),
            x.rank - 1,
            "rankCore(" + i + ",+this.value)",
          ) +
          "</label>" +
          field("База ЕРМ", path + "base", "number") +
          field("Остаток %", path + "left", "number") +
          "<label>Совместимость" +
          select(
            "match" + i,
            matches,
            x.match,
            "c.cores[" + i + "].match=+this.value;save()",
          ) +
          "</label></div>" +
          field("Свойства и направления", path + "info") +
          '<div class="row">' +
          btn("Ассимиляция", "portion(" + i + ")", "primary") +
          btn("Удалить", "dropEntry(true," + i + ")") +
          "</div></section>"
        );
      })
      .join("")
  );
}
function rankCore(i, n) {
  Object.assign(c.cores[i], { rank: n + 1, base: 10 * 4 ** n });
  save();
  render();
}
function portion(i) {
  modal(
    '<h2>Ассимиляция</h2><div oninput="preview(' +
      i +
      ')">' +
      number("share", "Доля исходного ядра, %", Math.min(1, c.cores[i].left)) +
      select("way", ["Прямое", "Вторичное ×0,75", "Открытая"]) +
      select("dest", morph) +
      '</div><p id="risk"></p>' +
      btn("Потратить порцию и бросить", "absorb(" + i + ")", "primary"),
  );
  preview(i);
}
function preview(i) {
  const x = c.cores[i],
    p = read("share"),
    way = read("way"),
    cost = (x.base * p) / 100,
    load = round(c.load + cost),
    ratio = load / limit(),
    risk = [0.5, 1, 1.25, 1.5, 2].filter((t) => ratio > t).length;
  const dc = Math.max(
      0,
      Math.max(0, 1 + x.rank - c.scale) + x.match - 2 + risk,
    ),
    xp = round(
      cost * [1.5, 1.25, 1, 0.5, 0.25][x.match] * (way === 1 ? 0.75 : 1),
    );
  $("risk").textContent =
    "Потенциал " +
    xp +
    " ЕРМ · нагрузка " +
    load +
    " / " +
    limit() +
    " · сложность " +
    dc +
    " · " +
    [
      "Контролируемо",
      "Контролируемо",
      "Малые мутации",
      "Значительные мутации",
      "Неконтролируемые мутации",
      "Угроза жизни",
    ][risk];
  return { p, way, load, dc, xp };
}
function dice(skill, m, bonus, dc) {
  let a = Array.from({ length: 4 }, () => Math.floor(Math.random() * 3) - 1),
    s = c.skills[skill],
    l = c.levels[m] || 0,
    d = sum(a) + s + l + bonus - dc;
  return {
    d,
    text:
      "[" +
      a.map((n) => ["−", "0", "+"][n + 1]).join(" ") +
      "] = " +
      sum(a) +
      " · " +
      skills[skill] +
      " " +
      s +
      (l ? " · " + morph[m] + " " + l : "") +
      " · мод. " +
      bonus +
      " → " +
      (d + dc) +
      " против " +
      dc +
      " · сдвиги " +
      d +
      " · " +
      (d < 0
        ? "Провал"
        : d === 0
          ? "Ничья"
          : d < 3
            ? "Успех"
            : "Успех со стилем"),
  };
}
function absorb(i) {
  const x = c.cores[i],
    { p, way, load, dc, xp } = preview(i),
    j = read("dest");
  if (!(p > 0 && p <= x.left) || (way !== 2 && c.levels[j] >= cap()))
    return alert("Проверьте остаток ядра и предел морфологии");
  const r = dice(12, 11, 0, dc);
  c.load = load;
  x.left = round(x.left - p);
  let ok =
    r.d >= 0 || confirm(r.text + "\nВедущий разрешает успех серьёзной ценой?");
  if (ok && way !== 2) gain(j, xp);
  let msg =
    x.name +
    " −" +
    p +
    "% · " +
    $("risk").textContent +
    " · " +
    r.text +
    " · " +
    (!ok
      ? "Без ЕРМ"
      : way === 2
        ? "Открытая ассимиляция. Запишите свойство в досье"
        : morph[j] + " +" + xp + " ЕРМ") +
    (ok && r.d <= 0 ? " · согласуйте цену с ведущим" : "");
  save(msg);
  render();
  $("popup").innerHTML = "<p>" + esc(msg) + "</p>";
}
function rollPage() {
  return (
    '<section><h2>Проверка 4dF</h2><div class="row">' +
    select("skill", skills) +
    select("body", ["Без морфологии", ...morph]) +
    number("bonus", "Трюки и призывы") +
    number("dc", "Сопротивление") +
    btn("Бросить", "roll()", "primary") +
    '</div><h3 id="result"></h3></section>'
  );
}
function roll() {
  let r = dice(read("skill"), read("body") - 1, read("bonus"), read("dc"));
  $("result").textContent = r.text;
  save(r.text);
}
function journal() {
  return (
    "<section><h2>Журнал персонажа</h2>" +
    btn("＋ Событие", "eventNote()") +
    c.log.map((t) => '<div class="line">' + esc(t) + "</div>").join("") +
    "</section>"
  );
}
function eventNote() {
  let t = prompt("Событие сессии");
  if (t) {
    save(t);
    render();
  }
}
save();
render();
