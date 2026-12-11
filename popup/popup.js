// SwiftBar Command Palette Controller
const $ = (id) => document.getElementById(id);

let items = [];
let idx = 0;
let reqSeq = 0;
let queryTimer = null;
let toastTimer = null;
let mruCache = {};

function toast(msg, ms = 1700) {
  const t = $("toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), ms);
}

function fuzzyScore(hay, needle) {
  if (!needle) return 1;
  const h = (hay || "").toLowerCase();
  const n = needle.toLowerCase();
  if (h.includes(n)) return 100 - h.indexOf(n);
  let hi = 0;
  let score = 0;
  for (const ch of n) {
    hi = h.indexOf(ch, hi);
    if (hi === -1) return 0;
    score += 2;
    hi++;
  }
  return score;
}

function mruKey(it) {
  if (!it) return "";
  if (it.kind === "Action") return it.id;
  return it.url || "";
}

function mruBoost(it) {
  const k = mruKey(it);
  return k && mruCache[k] ? Math.min(40, (mruCache[k].count || 1) * 4) : 0;
}

async function recordMru(it) {
  const k = mruKey(it);
  if (!k) return;
  const { sbMru = {} } = await chrome.storage.local.get("sbMru");
  const prev = sbMru[k] || { count: 0, last: 0 };
  sbMru[k] = { count: Math.min(50, prev.count + 1), last: Date.now() };
  const keys = Object.keys(sbMru);
  if (keys.length > 200) {
    keys
      .sort((a, b) => (sbMru[a].last || 0) - (sbMru[b].last || 0))
      .slice(0, keys.length - 200)
      .forEach((old) => delete sbMru[old]);
  }
  mruCache = sbMru;
  await chrome.storage.local.set({ sbMru });
}

async function loadPrefs() {
  const { sbTheme = "auto", sbMru = {} } = await chrome.storage.local.get(["sbTheme", "sbMru"]);
  document.documentElement.dataset.theme = sbTheme;
  mruCache = sbMru;
}

async function runQuery() {
  const seq = ++reqSeq;
  const raw = $("q").value.trim();
  $("clearSearchBtn").classList.toggle("hidden", !raw);

  let mode = "all";
  let clean = raw;
  if (raw.startsWith(">")) {
    mode = "actions";
    clean = raw.slice(1).trim();
  } else if (/^c:/i.test(raw)) {
    mode = "closed";
    clean = raw.slice(2).trim();
  } else if (/^b:/i.test(raw)) {
    mode = "bookmarks";
    clean = raw.slice(2).trim();
  } else if (/^h:/i.test(raw)) {
    mode = "history";
    clean = raw.slice(2).trim();
  } else if (/^t:/i.test(raw)) {
    mode = "tabs";
    clean = raw.slice(2).trim();
  }

  const res = await chrome.runtime.sendMessage({ type: "QUERY_ALL", q: clean, mode }).catch(() => null);
  if (seq !== reqSeq || !res) return;

  const pool = [];
  const calcVal = window.safeEvalMath(raw);
  if (calcVal !== null) {
    pool.push({ kind: "Math", title: `= ${calcVal}`, url: "Click or press Enter to copy result", calcVal });
  }

  if (mode === "actions") {
    const ranked = res.actions
      .map((a) => ({ ...a, _s: fuzzyScore(a.title, clean) + mruBoost(a) }))
      .filter((a) => (clean ? a._s > mruBoost(a) : true))
      .sort((a, b) => b._s - a._s);
    pool.push(...ranked);
  } else if (mode === "closed") {
    const ranked = res.closed
      .map((c) => ({ ...c, _s: fuzzyScore(c.title + " " + c.url, clean) }))
      .filter((c) => c._s > 0)
      .sort((a, b) => b._s - a._s);
    pool.push(...ranked);
  } else if (mode === "bookmarks") {
    const ranked = res.bookmarks
      .map((b) => ({ ...b, _s: fuzzyScore(b.title + " " + b.url, clean) + mruBoost(b) }))
      .filter((b) => (clean ? b._s > mruBoost(b) : true))
      .sort((a, b) => b._s - a._s);
    pool.push(...ranked);
  } else if (mode === "history") {
    const ranked = res.history
      .map((h) => ({ ...h, _s: fuzzyScore(h.title + " " + h.url, clean) + mruBoost(h) }))
      .filter((h) => (clean ? h._s > mruBoost(h) : true))
      .sort((a, b) => b._s - a._s);
    pool.push(...ranked);
  } else {
    const rankedTabs = res.tabs
      .map((t) => ({ ...t, _s: fuzzyScore(t.title + " " + t.url, clean) + mruBoost(t) }))
      .filter((t) => (clean ? t._s > mruBoost(t) : true))
      .sort((a, b) => b._s - a._s);
    pool.push(...rankedTabs.slice(0, 12));

    if (mode === "all" && clean.length >= 2) {
      pool.push(
        ...res.actions
          .map((a) => ({ ...a, _s: fuzzyScore(a.title, clean) + mruBoost(a) }))
          .filter((a) => a._s > mruBoost(a))
          .sort((a, b) => b._s - a._s)
          .slice(0, 3)
      );
      pool.push(...res.bookmarks.slice(0, 5), ...res.history.slice(0, 5));
    }
  }

  items = pool.slice(0, 14);
  idx = 0;
  renderList();
}

function scheduleQuery() {
  clearTimeout(queryTimer);
  queryTimer = setTimeout(runQuery, 60);
}

function renderList() {
  const box = $("results");
  box.textContent = "";
  if (!items.length) {
    const empty = document.createElement("div");
    empty.className = "empty";
    empty.textContent = "No matches. Try > for actions, b: bookmarks, h: history, c: closed, or math like 125*1.18 or 10%3.";
    box.appendChild(empty);
    return;
  }

  items.forEach((it, i) => {
    const row = document.createElement("div");
    row.className = "res-row" + (i === idx ? " selected" : "");

    const left = document.createElement("div");
    left.className = "truncate";
    left.style.flex = "1";
    const t = document.createElement("div");
    t.style.fontWeight = "600";
    t.className = "truncate";
    t.textContent = (it.audible ? "🔊 " : it.muted ? "🔇 " : "") + it.title;
    const sub = document.createElement("div");
    sub.style.fontSize = "11px";
    sub.style.color = "var(--muted)";
    sub.className = "truncate";
    sub.textContent = it.url || "";
    left.append(t, sub);

    const right = document.createElement("div");
    right.className = "res-right";

    if (it.kind === "Tab") {
      const muteBtn = document.createElement("button");
      muteBtn.className = "tab-quick";
      muteBtn.textContent = it.muted ? "Unmute" : "Mute";
      muteBtn.title = it.muted ? "Unmute tab" : "Mute tab";
      muteBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await chrome.tabs.update(it.id, { muted: !it.muted }).catch(() => {});
        runQuery();
      });

      const closeBtn = document.createElement("button");
      closeBtn.className = "tab-quick danger";
      closeBtn.textContent = "×";
      closeBtn.title = "Close tab";
      closeBtn.addEventListener("click", async (e) => {
        e.stopPropagation();
        await chrome.tabs.remove(it.id).catch(() => {});
        runQuery();
      });
      right.append(muteBtn, closeBtn);
    }

    const badge = document.createElement("span");
    badge.className = "pill" + (it.kind === "Math" ? " accent" : "");
    badge.textContent = it.kind;
    right.appendChild(badge);

    row.append(left, right);
    row.addEventListener("click", () => activate(it));
    box.appendChild(row);
  });
}

async function activate(it) {
  if (!it) return;
  if (it.kind === "Math") {
    try {
      await navigator.clipboard.writeText(String(it.calcVal));
      toast("Copied!", 700);
      setTimeout(() => window.close(), 600);
    } catch {
      toast("Could not copy to clipboard");
    }
    return;
  }

  if (it.kind === "Tab") {
    await recordMru(it);
    await chrome.windows.update(it.windowId, { focused: true }).catch(() => {});
    await chrome.tabs.update(it.id, { active: true }).catch(() => {});
    window.close();
  } else if (it.kind === "Action") {
    const res = await chrome.runtime.sendMessage({ type: "RUN_ACTION", id: it.id }).catch(() => null);
    if (!res?.ok) {
      toast(res?.error || "Cannot run action on this page");
      return;
    }
    await recordMru(it);
    if (res.copyText) {
      try {
        await navigator.clipboard.writeText(res.copyText);
        toast("Copied clean URL!", 700);
        setTimeout(() => window.close(), 650);
      } catch {
        toast("Could not copy clean URL");
      }
      return;
    }
    if (res.toast) {
      toast(res.toast, 700);
      setTimeout(() => window.close(), 650);
      return;
    }
    window.close();
  } else if (it.kind === "Closed") {
    await chrome.sessions.restore(it.sessionId).catch(() => toast("Could not restore tab"));
    window.close();
  } else if (it.url) {
    await recordMru(it);
    await chrome.tabs.create({ url: it.url }).catch(() => toast("Cannot open URL"));
    window.close();
  }
}

$("q").addEventListener("input", scheduleQuery);
$("clearSearchBtn").addEventListener("click", () => {
  $("q").value = "";
  $("q").focus();
  runQuery();
});

$("themeBtn").addEventListener("click", async () => {
  const { sbTheme = "auto" } = await chrome.storage.local.get("sbTheme");
  const next = sbTheme === "dark" ? "light" : sbTheme === "light" ? "auto" : "dark";
  await chrome.storage.local.set({ sbTheme: next });
  document.documentElement.dataset.theme = next;
  toast(`Theme: ${next}`);
});

$("clearMruBtn").addEventListener("click", async () => {
  mruCache = {};
  await chrome.storage.local.set({ sbMru: {} });
  toast("MRU history cleared");
  runQuery();
});

$("resetPrefsBtn").addEventListener("click", async () => {
  mruCache = {};
  await chrome.storage.local.set({ sbTheme: "auto", sbMru: {} });
  document.documentElement.dataset.theme = "auto";
  toast("Preferences reset");
  runQuery();
});

document.addEventListener("keydown", (e) => {
  if (e.key === "ArrowDown") {
    e.preventDefault();
    if (items.length) {
      idx = (idx + 1) % items.length;
      renderList();
    }
  } else if (e.key === "ArrowUp") {
    e.preventDefault();
    if (items.length) {
      idx = (idx - 1 + items.length) % items.length;
      renderList();
    }
  } else if (e.key === "Enter") {
    e.preventDefault();
    activate(items[idx]);
  } else if (e.key === "Escape") {
    window.close();
  }
});

loadPrefs().then(runQuery);
