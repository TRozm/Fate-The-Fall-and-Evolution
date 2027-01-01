let feedReady = false,
  hasEarlier = false,
  toastTimer,
  cursor = 0,
  events = [],
  queue = [],
  feedKey = "",
  pendingKey = "",
  feedTimer,
  mode = 0,
  unseen = 0,
  fetching = false,
  sending = false;
const feedPath = "/rest/v1/campaign_feed";
function actor() {
  if (c && !readOnly() && !$("sheetView").hidden && kindOf(c) === "player")
    return c.name.slice(0, 120);
  return isDM || inLibrary()
    ? "ДМ"
    : remote
      ? "Игрок " + session.user.id.slice(0, 6)
      : "Игрок";
}
function updateSpeaker() {
  closeActions();
  $("speaker").textContent = "От имени · " + actor();
  $("goRoll").hidden = !c || readOnly() || $("sheetView").hidden;
  if (!$("drawer").hidden) drawEvents();
}
function startFeed() {
  const key = remote
    ? settings.url + ":" + session.user.id
    : "local:" + archiveKey;
  if (feedKey === key) return;
  clearInterval(feedTimer);
  feedReady = false;
  hasEarlier = false;
  cursor = 0;
  feedKey = key;
  pendingKey = "fe:outbox:" + key;
  events = remote
    ? []
    : JSON.parse(localStorage.getItem("fe:feed:" + key) || "[]");
  queue = remote ? JSON.parse(localStorage.getItem(pendingKey) || "[]") : [];
  unseen = 0;
  $("unread").textContent = "";
  $("compose").querySelector("textarea").value = "";
  feedMode(0);
  updateSpeaker();
  feedStatus();
  if (remote) {
    fetchEvents();
    feedTimer = setInterval(() => {
      if (!document.hidden) fetchEvents();
    }, 4000);
  }
}
function feedStatus(error) {
  $("feedStatus").textContent =
    error ||
    (!remote
      ? "Локально · подключите кампанию для общего чата"
      : queue.length
        ? "Ожидает отправки · " + queue.length
        : "Кампания · обновление каждые 4 с");
  $("retryFeed").hidden = !queue.length || sending;
  $("chatToggle").classList.toggle("failed", queue.length > 0 && !sending);
}
function showChat(open) {
  $("drawer").hidden = !open;
  $("restoreChat").hidden = open;
  $("chatToggle").hidden = open;
  $("chatToggle").setAttribute("aria-expanded", String(open));
  $("feedToast").hidden = true;
  if (!open) return;
  unseen = 0;
  $("unread").textContent = "";
  drawEvents(true);
  if (remote) fetchEvents();
}
function feedMode(n) {
  mode = n;
  Array.from($("feedModes").children).forEach((b, i) =>
    b.classList.toggle("on", i === n),
  );
  drawEvents(true);
}
function drawEvents(bottom = false) {
  const pane = $("timeline");
  const follow =
    bottom || pane.scrollHeight - pane.scrollTop - pane.clientHeight < 48;
  const rows = [...events, ...queue];
  pane.innerHTML =
    (remote && hasEarlier
      ? '<button onclick="fetchEvents(true)">Загрузить раньше</button>'
      : "") +
    (rows
      .map((row, i) => {
        if (mode && row.category !== (mode === 1 ? "roll" : "chat")) return "";
        const time = row.created_at
          ? new Date(row.created_at).toLocaleString("ru", {
              day: "2-digit",
              month: "2-digit",
              hour: "2-digit",
              minute: "2-digit",
            })
          : "Отправляется";
        return `<div class="entry ${row.category === "roll" ? "rolled" : ""}"><div class="row"><b>${esc(row.actor)}</b><small>${time}</small></div><div class="message">${esc(row.body)}</div>
  ${Number.isInteger(row.attack) && !$("goRoll").hidden ? btn("Ответить защитой", "defend(" + i + ")") : ""}</div>`;
      })
      .join("") || "<p>Здесь появятся сообщения и броски.</p>");
  if (follow) pane.scrollTop = pane.scrollHeight;
}
function defend(i) {
  goRoll([...events, ...queue][i]);
}
function notifyFeed(n, latest) {
  if (latest && $("drawer").hidden) {
    $("feedToast").textContent = latest.actor + " · " + latest.body;
    $("feedToast").hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($("feedToast").hidden = true), 5500);
  }
  if (n && $("drawer").hidden) {
    unseen += n;
    $("unread").textContent = String(unseen);
  }
}
function mergeEvents(rows) {
  const unique = new Map(events.map((e) => [e.id, e]));
  for (const r of rows) unique.set(r.id, r);
  events = Array.from(unique.values()).sort((a, b) => a.seq - b.seq);
  queue = queue.filter((e) => !unique.has(e.id));
  localStorage.setItem(pendingKey, JSON.stringify(queue));
}
async function fetchEvents(older = false) {
  if (!remote || fetching) return;
  fetching = true;
  try {
    const last = cursor;
    const page =
      older && events.length
        ? "seq=lt." + events[0].seq + "&order=seq.desc"
        : last
          ? "seq=gt." + last + "&order=seq.asc"
          : "order=seq.desc";
    const rows = await api(feedPath + "?select=*&limit=60&" + page);
    if (!last || older) hasEarlier = rows.length === 60;
    if (rows.length) {
      const pane = $("timeline"),
        height = pane.scrollHeight,
        top = pane.scrollTop;
      if (!older) cursor = Math.max(cursor, ...rows.map((r) => r.seq));
      if (feedReady && !older) {
        const incoming = rows.filter((row) => row.author !== session.user.id);
        notifyFeed(incoming.length, last ? incoming.at(-1) : incoming[0]);
      }
      mergeEvents(rows);
      drawEvents(!last);
      if (older) pane.scrollTop = top + pane.scrollHeight - height;
    } else if (older) drawEvents();
    feedReady = true;
    feedStatus();
  } catch (e) {
    feedStatus(
      "Журнал недоступен. Проверьте подключение и обновите campaign.sql в Supabase.",
    );
  } finally {
    fetching = false;
  }
}
async function flushFeed() {
  if (sending || !remote) return;
  sending = true;
  feedStatus();
  let error;
  try {
    while (queue.length) {
      const item = queue[0];
      let rows;
      try {
        rows = await api(feedPath, item);
      } catch (e) {
        rows = await api(feedPath + "?id=eq." + item.id);
        if (!rows.length) throw e;
      }
      if (!rows?.length) throw Error("Нет подтверждения отправки");
      // Keep the polling cursor behind this write so concurrent posts are not skipped.
      queue = queue.filter((e) => e.id !== item.id);
      localStorage.setItem(pendingKey, JSON.stringify(queue));
      events.push(...rows.filter((r) => !events.some((e) => e.id === r.id)));
      events.sort((a, b) => a.seq - b.seq);
      drawEvents(true);
    }
  } catch (e) {
    error = "Не отправлено. Запись сохранена в очереди этого браузера.";
  } finally {
    sending = false;
    feedStatus(error);
  }
}
function postEntry(category, body, extra = {}) {
  const entry = {
    id: crypto.randomUUID(),
    actor: actor(),
    category,
    body,
    ...extra,
  };
  try {
    if (remote) {
      queue.push(entry);
      localStorage.setItem(pendingKey, JSON.stringify(queue));
      flushFeed();
    } else {
      events.push({ ...entry, created_at: new Date().toISOString() });
      localStorage.setItem("fe:feed:" + feedKey, JSON.stringify(events));
    }
  } catch (e) {
    feedStatus("Не удалось сохранить журнал в браузере.");
  }
  drawEvents(true);
  notifyFeed(1);
}
function postRoll(label, text, extra) {
  postEntry("roll", label + " · " + text, extra);
}
$("compose").onsubmit = (e) => {
  e.preventDefault();
  const field = e.target.querySelector("textarea");
  if (!field.value.trim()) return;
  if (mode === 1) feedMode(0);
  postEntry("chat", field.value.trim());
  field.value = "";
  field.focus();
};
$("compose").onkeydown = (e) => {
  if (e.key === "Enter" && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    $("compose").requestSubmit();
  }
};
document.addEventListener("keydown", (e) => {
  if (
    e.key === "Escape" &&
    !document.querySelector("dialog[open]") &&
    !$("actionPanel").hidden
  )
    closeActions();
  else if (e.key === "Escape" && !document.querySelector("dialog[open]"))
    showChat(false);
});
