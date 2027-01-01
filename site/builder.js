// Cumulative prices, indexed by the resulting rank.
const startingRules = {
  skills: { names: skills, prices: [0, 1, 2, 3, 4], budget: 20 },
  levels: { names: morph, prices: [0, 1, 3, 7], budget: 12 },
};
function spent(sheet, key) {
  const { prices } = startingRules[key];
  return sum(sheet[key].map((level) => prices[level]));
}
function create(quick = false) {
  const box = $("editor");
  const draft = blank("");
  const titles = [
    "Новый лист",
    "Досье",
    "Навыки",
    "Морфологии",
    "Проверка листа",
  ];
  const aspectNames = [
    "Концепция",
    "Проблема",
    "Связь",
    "Прошлое",
    "Особенность",
  ];
  let step = 0;
  box.classList.remove("holographic");
  box.classList.add("builder");
  box.onclose = () => {
    box.classList.remove("builder");
    box.onclose = null;
  };
  box.innerHTML = `<form id="build" novalidate>
 <div class="buildTop"><div class="row"><code id="stage"></code><button type="button" id="discard">Отмена</button></div>
 <h2 id="editorTitle" tabindex="-1"></h2>
 <div id="balance" hidden><div class="row"><strong id="left" aria-live="polite"></strong><span id="total"></span></div><progress id="gauge"></progress></div></div>
 <div id="fields">
 <div id="identityFields">${kindSelector()}
 <label>Имя<input required name="heroName" placeholder="Имя или прозвище" autocomplete="off"></label>
 <div id="quickFields" hidden></div><div id="bio" class="row"><label>Возраст<input name="age"></label><label>Группа крови<input name="blood"></label></div>
 <label>Тема листа<select name="theme">${themes.map(([id, label]) => '<option value="' + id + '">' + esc(label) + "</option>").join("")}</select></label>
 <div id="offer"><h3>Помочь создать стартового персонажа?</h3>
 <p>Масштаб I · 20 очков навыков · 12 очков морфологий. Конструктор проверит распределение и рассчитает ресурсы.</p></div></div>
 <div id="storyFields" hidden><p>Эти поля можно заполнить позже.</p>
 <div class="storyGrid">${aspectNames.map((name, i) => "<label>" + name + '<input name="aspect' + i + '"></label>').join("")}
 <label>Первичная способность<input name="ability"></label></div>
 <label>Трюки и техники<textarea name="tricks"></textarea></label></div>
 <div id="allocation" hidden></div>
 <div id="review" hidden></div>
 </div>
 <div class="buildBottom"><p id="builderError" role="alert"></p><div class="row">
 <button type="button" id="previous">Назад</button>
 <button type="button" id="manual">Создать вручную</button>
 <button class="primary" id="nextStep" type="submit"></button>
 </div></div></form>`;
  const form = $("build"),
    controls = form.elements;
  const key = () => (step === 2 ? "skills" : "levels");
  const isPlayer = () => !controls.kind || controls.kind.value === "player";
  const readText = (name) => controls.namedItem(name).value.trim();
  function identify() {
    draft.name =
      readText("heroName") ||
      (!isPlayer() ? controls.heroName.placeholder : "");
    if (!draft.name) {
      $("builderError").textContent = "Укажите имя.";
      controls.heroName.focus();
      return false;
    }
    draft.kind = controls.kind?.value || "player";
    for (const name of ["age", "blood", "theme"]) draft[name] = readText(name);
    return true;
  }
  function finish(guided) {
    if (!identify()) return;
    if (!isPlayer()) {
      if (!fillQuick(draft)) return;
    } else if (guided) {
      for (const k of Object.keys(startingRules)) {
        if (spent(draft, k) !== startingRules[k].budget) {
          show(k === "skills" ? 2 : 3);
          $("builderError").textContent = "Распределите оставшиеся очки.";
          return;
        }
      }
      draft.ee = maxEE(draft);
    } else {
      // Going back to manual creation discards the optional wizard fields.
      Object.assign(draft, {
        skills: skills.map(() => 0),
        levels: morph.map(() => 0),
        aspects: aspectNames.map(() => ""),
        tricks: "",
        ability: "",
      });
    }
    box.close();
    c = draft;
    list.push(c);
    save(
      guided
        ? "Стартовый лист · 20 очков навыков · 12 очков морфологий"
        : "Создан лист",
    );
    openRecord(c);
  }
  function show(n) {
    step = n;
    const allocating = n === 2 || n === 3;
    $("builderError").textContent = "";
    $("identityFields").hidden = n !== 0;
    $("storyFields").hidden = n !== 1;
    $("allocation").hidden = $("balance").hidden = !allocating;
    $("review").hidden = n !== 4;
    $("offer").hidden = !isPlayer();
    $("bio").hidden = !isPlayer();
    $("quickFields").hidden = isPlayer();
    $("stage").textContent = n
      ? "ШАГ " + n + " / 4　 ·　 " + draft.name
      : "АРХИВ ПЕРСОНАЖЕЙ";
    $("editorTitle").textContent = n
      ? titles[n]
      : inLibrary()
        ? "Новый лист"
        : "Новый персонаж";
    $("previous").hidden = n === 0;
    $("manual").hidden = n !== 0 || !isPlayer();
    $("nextStep").textContent =
      n === 0
        ? isPlayer()
          ? "С конструктором"
          : "Создать"
        : n === 4
          ? "Создать персонажа"
          : "Далее";
    if (allocating) allocation();
    if (n === 4) review();
    $("fields").scrollTop = 0;
    if (box.open) (n ? $("editorTitle") : controls.heroName).focus();
  }
  function allocation() {
    const k = key(),
      rule = startingRules[k];
    $("allocation").innerHTML =
      `<p>${step === 2 ? "Каждый +1 стоит одно очко. Максимум +4, обязательной пирамиды нет." : "Масштаб I. Полная цена степеней I / II / III — 1 / 3 / 7 очков. Одно очко соответствует 10 ЕРМ."}</p>
   <div class="row presets"><button type="button" data-fill="true">Распределить остаток</button>
   <button type="button" data-clear="true">Сбросить</button></div>
   <div class="pointGrid">${rule.names
     .map(
       (name, i) => `
   ${k === "levels" && i % 4 === 0 ? '<h3 class="b' + (i >> 2) + '">' + branches[i >> 2] + "</h3>" : ""}
   <div class="pointRow"><div>${name}<small></small></div>
   <button type="button" data-i="${i}" data-delta="-1" aria-label="Снизить · ${name}">−</button>
   <b></b><button type="button" data-i="${i}" data-delta="1" aria-label="Повысить · ${name}">+</button></div>`,
     )
     .join("")}</div>`;
    update();
  }
  function update() {
    const k = key(),
      { budget, prices } = startingRules[k];
    const used = spent(draft, k),
      left = budget - used;
    $("builderError").textContent = "";
    $("left").textContent = "Осталось " + left + " из " + budget;
    $("total").textContent =
      k === "levels"
        ? "Индекс " + sum(draft.levels) + " / 36"
        : "Выбрано навыков · " + draft.skills.filter(Boolean).length;
    $("gauge").max = budget;
    $("gauge").value = used;
    $("allocation").querySelector("[data-fill]").disabled = !left;
    $("allocation").querySelector("[data-clear]").disabled = !used;
    $("allocation")
      .querySelectorAll(".pointRow")
      .forEach((row, i) => {
        const n = draft[k][i],
          delta = prices[n + 1] - prices[n];
        row.querySelector("b").textContent =
          k === "skills" ? (n ? "+" + n : "0") : scales[n];
        row.querySelector("small").textContent =
          (k === "levels" ? "Вложено " + prices[n] + " · " : "") +
          (Number.isFinite(delta) ? "Шаг за " + delta : "Максимум");
        row.querySelector('[data-delta="-1"]').disabled = !n;
        row.querySelector('[data-delta="1"]').disabled = !(delta <= left);
        row.classList.toggle("chosen", n > 0);
      });
  }
  $("allocation").onclick = (e) => {
    const button = e.target.closest("button");
    if (!button || button.disabled) return;
    const k = key(),
      values = draft[k],
      { budget, prices } = startingRules[k];
    if (button.dataset.clear) values.fill(0);
    else if (button.dataset.fill) {
      // For an empty sheet use an editable generalist example. Otherwise keep the player's priorities.
      if (!sum(values)) {
        if (k === "levels") values.fill(1);
        else
          [0, 4, 12, 2, 8, 11, 3, 5, 7, 18].forEach(
            (i, n) => (values[i] = [4, 3, 3, 2, 2, 2, 1, 1, 1, 1][n]),
          );
      }
      let remaining = budget - spent(draft, k);
      while (remaining > 0) {
        const i = values
          .map((_, i) => i)
          .filter((i) => prices[values[i] + 1] - prices[values[i]] <= remaining)
          .sort((a, b) => values[b] - values[a])[0];
        if (i === undefined) break;
        const n = values[i]++;
        remaining -= prices[n + 1] - prices[n];
      }
    } else {
      const i = Number(button.dataset.i),
        n = values[i],
        next = n + Number(button.dataset.delta);
      if (!(prices[next] - prices[n] <= budget - spent(draft, k))) return;
      values[i] = next;
    }
    update();
  };
  function review() {
    const summary = (k) =>
      startingRules[k].names
        .map((name, i) =>
          draft[k][i]
            ? name +
              " " +
              (k === "levels" ? scales[draft[k][i]] : "+" + draft[k][i])
            : "",
        )
        .filter(Boolean)
        .join(" · ") || "Пока ничего не выбрано";
    $("review").innerHTML = `<h3>${esc(draft.name)} · Масштаб I</h3>
   <p>${[draft.aspects[0], draft.ability].filter(Boolean).map(esc).join(" · ")}</p>
   <h3>Навыки · ${spent(draft, "skills")} / 20</h3><p>${summary("skills")}</p>
   <h3>Морфологии · ${spent(draft, "levels")} / 12</h3><p>${summary("levels")}</p>
   <div class="storyGrid"><div>Эфир · ${maxEE(draft)} ЕЭ</div><div>Предел нагрузки · ${limit(draft)}</div>
   <div>Физический стресс · ${2 + draft.levels[3]}</div><div>Ментальный стресс · ${2 + draft.levels[7]}</div></div>
   <p>Начальный запас Эфира полный. Прогресс к следующим степеням начинается с 0 ЕРМ.</p>`;
  }
  if (controls.kind) {
    if (quick && isPlayer()) controls.kind.value = "monster";
    const refreshType = () => {
      if (!isPlayer()) prepareQuick(controls.kind.value);
      else controls.heroName.placeholder = "Имя или прозвище";
      show(0);
    };
    controls.kind.onchange = refreshType;
    if (!isPlayer()) prepareQuick(controls.kind.value);
  }
  $("previous").onclick = () => show(step - 1);
  $("manual").onclick = () => finish(false);
  $("discard").onclick = () => box.close();
  form.onsubmit = (e) => {
    e.preventDefault();
    if (!step && !isPlayer()) return finish(false);
    if (!identify()) return;
    if (step === 1) {
      draft.aspects = aspectNames.map((_, i) => readText("aspect" + i));
      draft.tricks = readText("tricks");
      draft.ability = readText("ability");
    }
    if (step === 2 || step === 3) {
      const rest = startingRules[key()].budget - spent(draft, key());
      if (rest) {
        $("builderError").textContent =
          "Не распределено очков · " +
          rest +
          ". Выберите уровни или распределите остаток автоматически.";
        return;
      }
    }
    if (step === 4) return finish(true);
    show(step + 1);
  };
  show(0);
  box.showModal();
  controls.heroName.focus();
}
