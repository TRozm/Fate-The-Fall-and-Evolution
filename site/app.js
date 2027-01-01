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
    ...extras,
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
let archiveKey,
  list = [],
  c,
  tab = 0,
  remote = false;
const cap = () => 2 * c.scale + 1,
  maxEE = (sheet = c) => 50 * 2 ** sheet.levels[8],
  limit = (sheet = c) =>
    5 + 2 * (sheet.levels[8] + sheet.levels[9] + sheet.levels[3]);
function save(message) {
  if (message) c.log.unshift(new Date().toLocaleString("ru") + " · " + message);
  if (remote) {
    $("status").textContent = "Есть изменения • сохраните в кампанию";
    dirty = true;
  } else {
    try {
      localStorage.setItem(archiveKey, JSON.stringify(list));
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
function backup() {
  const link = document.createElement("a");
  link.download = c.name + ".json";
  link.href = URL.createObjectURL(new Blob([JSON.stringify(c, null, 2)]));
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 2000);
}
function validate(v) {
  v = { ...extras, ...v };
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
    (v.quick === true &&
      (!Array.isArray(v.boxes) ||
        v.boxes.length !== 2 ||
        !v.boxes.every(validTrack))) ||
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
    const dm = inLibrary();
    const batch = [];
    for (const file of e.target.files) {
      const json = JSON.parse((await file.text()).replace(/^\uFEFF/, ""));
      for (const raw of Array.isArray(json) ? json : [json]) {
        if (!dm && kindOf(raw) !== "player")
          throw Error("Импортируйте NPC и монстров через базу ДМа.");
        const sheet =
          raw.format === "fe-quick-1" ? expandQuick(raw) : validate(raw);
        batch.push({ ...sheet, id: crypto.randomUUID(), kind: kindOf(sheet) });
      }
    }
    if (!batch.length) throw Error("Нет листов для импорта");
    if (
      batch.length > 1 &&
      !(await ask(
        "Импорт листов",
        batch.map((s) => s.name).join("\n"),
        "Добавить · " + batch.length,
      ))
    )
      return;
    if (dm !== inLibrary() || busy) return;
    list.push(...batch);
    c = batch[0];
    save();
    if (batch.length === 1 || !browsing()) openRecord(c);
    else {
      $("query").value = "";
      showCatalog();
    }
  } catch (err) {
    inform(err.message);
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
function consequences() {
  return "<h3>Последствия</h3>" + ["Лёгкое −2", "Среднее −4", "Тяжёлое −6"]
    .map((title, i) => field(title, "wounds." + i))
    .join("");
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
    return inform("Проверьте значение и пределы листа");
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
  updateSpeaker();
  if (path.startsWith("levels") || path.startsWith("xp")) refreshReadings();
}
function bar(n, m) {
  return '<progress value="' + n + '" max="' + m + '"></progress>';
}
const illustratedThemes = {
  passport: ["ПРОПУСКНОЙ ПУНКТ", "Личные данные", "Медосмотр"],
  quarantine: ["ЗОНА КАРАНТИНА", "Досье объекта", "Состояние объекта"],
  olympus: ["ОЛИМП НА РАЙОНЕ", "Личное дело", "Боевой дух"],
};
function header() {
  $("roster").innerHTML = visibleSheets()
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

  document.body.dataset.theme = sheetTheme();
  $("theme").value = document.body.dataset.theme;
  const art = illustratedThemes[sheetTheme()];
  if (art) {
    const type =
      c.kind === "monster" ? "МОНСТР" : c.kind === "npc" ? "НПС" : "ПЕРСОНАЖ";
    $("hero").innerHTML =
      sheetTheme() === "passport"
        ? passportHeader(type)
        : `<div class="banner"><code>${art[0]}</code><h1>${esc(c.name)}</h1><div class="caption">${type}　/　СТУПЕНЬ ${scales[c.scale]}</div></div>`;
    document.querySelector("footer").textContent =
      art[0] + "　/　№ " + c.id.slice(0, 8).toUpperCase();
  } else {
    document.querySelector("footer").textContent =
      (sheetTheme() === "military"
        ? "АРХИВ ЛИЧНОГО СОСТАВА"
        : "БОЛЬНИЧНЫЙ АРХИВ") + "　 /　 FE-RB-010　 •　 РЕД. 0.10";
    $("hero").innerHTML = compact() ? quickHeader() : patient();
    if (compact())
      document.querySelector("footer").textContent =
        "АРХИВ ДМА　 /　 КРАТКИЙ ЛИСТ";
  }
  if ($("scan").open) readings();
}
function render(i = tab) {
  updateSpeaker();
  if (browsing() && !c) {
    showCatalog();
    return;
  }
  for (const id of ["roster", "removeSheet", "exportSheet", "launch"])
    $(id).hidden = !c;
  document.querySelector(".theme").hidden = !c;
  $("readOnly").hidden = !readOnly();
  $("removeSheet").hidden = $("exportSheet").hidden = !c || readOnly();
  $("actionToggle").hidden = !c || readOnly();
  $("simplify").hidden =
    !c || !inLibrary() || kindOf(c) === "player" || compact();
  $("launch").hidden = !c || compact();
  if (compact()) {
    tab = 0;
    header();
    document.querySelector("nav").innerHTML = "";
    $("page").innerHTML = quickPage();
    lockFields($("page"));
    return;
  }
  if (i === 5) i = 0;
  if (!c) {
    document.body.dataset.theme = "paper";
    document.querySelector("footer").textContent = "АРХИВ　 /　 FE-RB-010";
    $("roster").innerHTML = "";
    $("hero").innerHTML =
      '<div class="nameplate"><code>БОЛЬНИЧНЫЙ АРХИВ</code><h1>Нет персонажей</h1></div>';
    document.querySelector("nav").innerHTML = "";
    $("page").innerHTML =
      "<p>Создайте персонажа или импортируйте сохранённый лист.</p>" +
      btn("Создать персонажа", "create()", "primary");
    return;
  }
  if ($("scan").open) {
    header();
    project();
    return;
  }
  tab = i;
  header();
  document.querySelector("nav").innerHTML = [0, 1, 3, 6]
    .map((j) => btn(tabs[j], "render(" + j + ")", i === j ? "active" : ""))
    .join("");
  $("page").innerHTML = [
    profile,
    competence,
    null,
    inventory,
    null,
    null,
    journal,
  ][i]();
  lockFields($("page"));
}
function profile() {
  const military = sheetTheme() === "military";
  return `<div class="grid"><section><h2>01　${military ? "Учётные данные" : (illustratedThemes[sheetTheme()]?.[1] ?? "Данные пациента")}</h2><div class="row">${field("Фамилия и имя", "name")}${field("Возраст", "age")}${field("Группа крови", "blood")}</div>${military ? '<div class="row serviceFields">' + field("Звание", "rank") + field("Позывной", "callsign") + field("Подразделение", "unit") + "</div>" : ""}<h3>Аспекты</h3>${["Концепция", "Проблема", "Связь", "Прошлое", "Особенность"].map((s, i) => field(s, "aspects." + i)).join("")}${field("Трюки и техники", "tricks", "area")}</section>
 <section><h2>02　${military ? "Боевое состояние" : (illustratedThemes[sheetTheme()]?.[2] ?? "Клиническая карта")}</h2><div class="row">${field("Очки судьбы", "fate", "number")}${field("Восстановление", "refresh", "number")}</div>${["Физический", "Ментальный"].map((s, j) => "<h3>" + s + ' стресс</h3><div class="row">' + Array.from({ length: c.levels[j ? 7 : 3] + 2 }, (_, k) => btn(k + 1, "stress(" + j + "," + (k + 1) + ")", c.stress[j].includes(k + 1) ? "on" : "")).join("") + "</div>").join("")}
 ${consequences()}
 ${field("Наблюдения и преимущества", "notes", "area")}</section></div>`;
}
function scaleTo(n) {
  if (Math.max(...c.levels) > 2 * n + 1) inform("Степени превышают предел");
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
  if (c.minor < 5) return inform("Нужно пять вех");
  c.minor -= 5;
  c.points++;
  save("Обмен пяти вех");
  render();
}
function train(i) {
  if (!c.points) return inform("Нет очков навыков");
  c.points--;
  c.skills[i]++;
  save(skills[i] + " +1");
  render();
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
    return inform("Достигнут предел или недостаточно ЕРМ");
  gain(i, 0);
  save("Повышение · " + morph[i]);
  render();
}
function cultivate() {
  let i = selected,
    n = read("cycles");
  if (
    n < 1 ||
    !Number.isSafeInteger(n) ||
    20 * n > c.ee ||
    c.levels[i] >= cap() ||
    n > Math.ceil(10 * (2 ** cap() - 2 ** c.levels[i]) - c.xp[i])
  )
    return inform("Проверьте число циклов, запас Эфира и предел масштаба");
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
          field("Свойства и рейтинги", "items." + i + ".info", "area") +
          btn("Удалить", "dropEntry(false," + i + ")") +
          "</div>",
      )
      .join("") +
    "</section>"
  );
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
          field("Свойства и направления", path + "info", "area") +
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
    l = compact() ? 0 : c.levels[m] || 0,
    d = sum(a) + s + l + bonus - dc;
  return {
    d,
    total: d + dc,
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
async function absorb(i) {
  const x = c.cores[i],
    { p, way, load, dc, xp } = preview(i),
    j = read("dest");
  if (!(p > 0 && p <= x.left) || (way !== 2 && c.levels[j] >= cap()))
    return inform("Проверьте остаток ядра и предел морфологии");
  const r = dice(12, 11, 0, dc);
  postRoll("Ассимиляция", r.text);
  c.load = load;
  x.left = round(x.left - p);
  let ok =
    r.d >= 0 ||
    (await ask(
      "Успех серьёзной ценой?",
      r.text + "\nВедущий разрешает успех?",
      "Да",
      "Нет",
    ));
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
        ? "Открытая ассимиляция. Запишите свойство в разделе «Сверхсилы»"
        : morph[j] + " +" + xp + " ЕРМ") +
    (ok && r.d <= 0 ? " · согласуйте цену с ведущим" : "");
  save(msg);
  render();
  $("popup").innerHTML = "<p>" + esc(msg) + "</p>";
}
function journal() {
  return (
    "<section><h2>Журнал персонажа</h2>" +
    btn("＋ Событие", "eventNote()") +
    c.log.map((t) => '<div class="line event">' + esc(t) + "</div>").join("") +
    "</section>"
  );
}
// A single editor can also open above the evolution and campaign dialogs.
function editForm(title, content, submit, cancel = "Отмена", danger = false) {
  const box = $("editor");
  box.classList.remove("builder");
  box.classList.toggle("holographic", $("scan").open);
  box.innerHTML = `<form><h2 id="editorTitle">${esc(title)}</h2>${content}
 <div class="row actions">${cancel ? '<button type="button" id="cancelEdit">' + esc(cancel) + "</button>" : ""}
 <button type="submit" class="${danger ? "danger" : "primary"}">${esc(submit)}</button></div></form>`;
  const form = box.querySelector("form");
  return new Promise((resolve) => {
    let result = null;
    box.onclose = () => {
      box.onclose = null;
      resolve(result);
    };
    if (cancel) $("cancelEdit").onclick = () => box.close();
    form.noValidate = true;
    const error = document.createElement("p");
    error.setAttribute("role", "alert");
    form.querySelector(".actions").before(error);
    form.onsubmit = (e) => {
      e.preventDefault();
      for (const el of form.querySelectorAll("[required]")) {
        if (!el.value.trim() || !el.validity.valid) {
          error.textContent =
            el.type === "number"
              ? "Укажите целое количество от 1."
              : "Заполните поле «" +
                el.closest("label").textContent.trim() +
                "».";
          el.focus();
          el.oninput = () => (error.textContent = "");
          return;
        }
      }
      result = Object.fromEntries(new FormData(form));
      box.close();
    };
    box.showModal();
    (
      form.querySelector("[required]") ||
      $("cancelEdit") ||
      form.querySelector("button")
    ).focus();
  });
}
function ask(title, text, yes, no = "Отмена", danger = false) {
  return editForm(title, "<p>" + esc(text) + "</p>", yes, no, danger);
}
function inform(message) {
  return editForm(
    "Проверьте данные",
    "<p>" + esc(message) + "</p>",
    "Понятно",
    null,
  );
}
async function eventNote() {
  const data = await editForm(
    "Событие сессии",
    `<label>Заголовок (необязательно)<input name="title" placeholder="Например, встреча в больнице"></label>
 <label>Описание<textarea name="story" required placeholder="Что произошло?"></textarea></label>`,
    "Записать в журнал",
  );
  if (data) {
    save([data.title.trim(), data.story.trim()].filter(Boolean).join("\n"));
    render();
  }
}
async function addEntry(core) {
  const data = await editForm(
    core ? "Новое ядро" : "Новый предмет",
    `<label>Название<input required name="entryName"></label>
 ${
   core
     ? '<label>Масштаб<select name="rank">' +
       scales
         .slice(1)
         .map((s, i) => '<option value="' + (i + 1) + '">' + s + "</option>")
         .join("") +
       "</select></label>"
     : '<label>Количество<input name="qty" type="number" min="1" value="1" required></label>'
 }
 <label>${core ? "Свойства и направления" : "Свойства и рейтинги"}<textarea name="info"></textarea></label>`,
    "Добавить",
  );
  if (!data) return;
  const name = data.entryName.trim(),
    info = data.info.trim();
  if (core)
    c.cores.push({
      name,
      info,
      rank: +data.rank,
      left: 100,
      match: 2,
      base: 10 * 4 ** (data.rank - 1),
    });
  else c.items.push({ name, info, qty: +data.qty });
  save("Добавлено · " + name);
  render();
}
async function dropEntry(core, i) {
  const a = core ? c.cores : c.items;
  if (
    await ask(
      core ? "Удалить ядро?" : "Удалить предмет?",
      a[i].name,
      "Удалить",
      "Отмена",
      true,
    )
  ) {
    save("Удалено · " + a[i].name);
    a.splice(i, 1);
    render();
  }
}
async function removeCharacter() {
  if (readOnly()) return;
  const sheet = c,
    prev = remote && versions.get(sheet.id);
  const ok = await editForm(
    "Удалить персонажа?",
    "<p>Лист «" +
      esc(sheet.name) +
      "», его инвентарь, ядра и журнал будут удалены " +
      (prev ? "из кампании для всех участников" : "из текущего архива") +
      '. Отменить это действие нельзя.</p><button type="button" onclick="backup()">Скачать копию JSON</button>',
    "Удалить",
    "Отмена",
    true,
  );
  if (!ok || busy || sheet !== c) return;
  busy = true;
  document.querySelector("main").inert = true;
  $("online").disabled = true;
  if ($("push")) $("push").disabled = true;
  try {
    const next = list.filter((s) => s !== sheet);
    if (prev) {
      const rows = await api(
        "/rest/v1/sheets?id=eq." + sheet.id + "&revision=eq." + prev.rev,
        undefined,
        "DELETE",
      );
      if (!rows.length)
        throw Error(
          "Лист изменён или у вас нет прав на удаление. Обновите список кампании.",
        );
      versions.delete(sheet.id);
    }
    if (!remote) localStorage.setItem(archiveKey, JSON.stringify(next));
    list = next;
    c = browsing() ? undefined : visibleSheets()[0];
    if (remote)
      dirty = list.some((s) => versions.get(s.id)?.json !== JSON.stringify(s));
    $("status").textContent = dirty
      ? "Есть изменения • сохраните в кампанию"
      : "Персонаж удалён";
    render(0);
  } catch (err) {
    inform("Не удалось удалить лист. " + err.message);
  } finally {
    busy = false;
    document.querySelector("main").inert = false;
    $("online").disabled = false;
    if ($("push")) $("push").disabled = false;
  }
}
