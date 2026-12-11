// SwiftBar — Unified Search & Action Engine
const ACTIONS = [
  { id: "act:pin", title: "Pin / Unpin Active Tab", kind: "Action" },
  { id: "act:mute", title: "Mute / Unmute Active Tab", kind: "Action" },
  { id: "act:dup", title: "Duplicate Active Tab", kind: "Action" },
  { id: "act:close_others", title: "Close All Other Tabs in Window", kind: "Action" },
  { id: "act:new_win", title: "Move Active Tab to New Window", kind: "Action" },
  { id: "act:new_tab", title: "Open New Tab", kind: "Action" },
  { id: "act:sleep_bg", title: "Sleep / Discard Background Tabs", kind: "Action" },
  { id: "act:clean_url", title: "Clean Active URL (Strip Trackers)", kind: "Action" },
  { id: "act:bookmark_toggle", title: "Bookmark / Unbookmark Active Tab", kind: "Action" },
  { id: "act:reload_hard", title: "Hard Reload Active Tab (Bypass Cache)", kind: "Action" },
  { id: "act:open_ext", title: "Open Chrome Extensions Manager", kind: "Action" },
  { id: "act:open_dl", title: "Open Chrome Downloads", kind: "Action" },
  { id: "act:open_hist", title: "Open Chrome History", kind: "Action" }
];

function isWebUrl(url = "") {
  return /^https?:/i.test(url);
}

chrome.runtime.onMessage.addListener((msg, _s, sendResponse) => {
  (async () => {
    if (msg.type === "QUERY_ALL") {
      const q = (msg.q || "").trim();
      const mode = msg.mode || "all";

      const bmPromise = mode === "bookmarks"
        ? (q ? chrome.bookmarks.search(q) : chrome.bookmarks.getRecent(14)).catch(() => [])
        : q.length >= 2
          ? chrome.bookmarks.search(q).catch(() => [])
          : Promise.resolve([]);

      const histPromise = mode === "history"
        ? chrome.history.search({ text: q, maxResults: 14 }).catch(() => [])
        : q.length >= 2
          ? chrome.history.search({ text: q, maxResults: 12 }).catch(() => [])
          : Promise.resolve([]);

      const [tabs, bms, hist, closed] = await Promise.all([
        chrome.tabs.query({}),
        bmPromise,
        histPromise,
        chrome.sessions.getRecentlyClosed({ maxResults: 15 }).catch(() => [])
      ]);

      sendResponse({
        tabs: tabs.map((t) => ({
          id: t.id,
          windowId: t.windowId,
          title: t.title || t.url,
          url: t.url || "",
          audible: Boolean(t.audible),
          muted: Boolean(t.mutedInfo?.muted),
          kind: "Tab"
        })),
        bookmarks: (bms || [])
          .filter((b) => b.url)
          .slice(0, 12)
          .map((b) => ({ title: b.title || b.url, url: b.url, kind: "Bookmark" })),
        history: (hist || [])
          .filter((h) => h.url)
          .slice(0, 12)
          .map((h) => ({ title: h.title || h.url, url: h.url, kind: "History" })),
        closed: (closed || [])
          .filter((c) => c.tab?.url)
          .map((c) => ({
            sessionId: c.tab.sessionId,
            title: c.tab.title || c.tab.url,
            url: c.tab.url,
            kind: "Closed"
          })),
        actions: ACTIONS
      });
    } else if (msg.type === "RUN_ACTION") {
      const [active] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!active) return sendResponse({ ok: false, error: "No active tab found" });
      const id = msg.id;

      try {
        if (id === "act:pin") {
          await chrome.tabs.update(active.id, { pinned: !active.pinned });
        } else if (id === "act:mute") {
          await chrome.tabs.update(active.id, { muted: !active.mutedInfo?.muted });
        } else if (id === "act:dup") {
          await chrome.tabs.duplicate(active.id);
        } else if (id === "act:close_others") {
          const all = await chrome.tabs.query({ windowId: active.windowId });
          await chrome.tabs.remove(all.filter((t) => t.id !== active.id && !t.pinned).map((t) => t.id));
        } else if (id === "act:new_win") {
          const all = await chrome.tabs.query({ windowId: active.windowId });
          if (all.length <= 1) return sendResponse({ ok: false, error: "Only one tab in window" });
          await chrome.windows.create({ tabId: active.id });
        } else if (id === "act:new_tab") {
          await chrome.tabs.create({});
        } else if (id === "act:sleep_bg") {
          const all = await chrome.tabs.query({ windowId: active.windowId });
          let count = 0;
          for (const t of all) {
            if (!t.active && !t.pinned && !t.audible && !t.discarded && isWebUrl(t.url)) {
              await chrome.tabs.discard(t.id).then(() => { count++; }).catch(() => {});
            }
          }
          return sendResponse({ ok: true, toast: `Slept ${count} background tab(s)` });
        } else if (id === "act:clean_url") {
          if (!isWebUrl(active.url)) {
            return sendResponse({ ok: false, error: "Unavailable on Chrome internal pages" });
          }
          const u = new URL(active.url);
          [...u.searchParams.keys()].forEach((k) => {
            if (/^(utm_|fbclid|gclid|yclid|mc_|igshid|si|ref)/i.test(k)) u.searchParams.delete(k);
          });
          return sendResponse({ ok: true, copyText: u.toString() });
        } else if (id === "act:bookmark_toggle") {
          if (!isWebUrl(active.url)) {
            return sendResponse({ ok: false, error: "Cannot bookmark Chrome internal pages" });
          }
          const found = await chrome.bookmarks.search({ url: active.url }).catch(() => []);
          if (found.length) {
            await chrome.bookmarks.remove(found[0].id);
            return sendResponse({ ok: true, toast: "Removed bookmark" });
          } else {
            await chrome.bookmarks.create({ title: active.title || active.url, url: active.url });
            return sendResponse({ ok: true, toast: "Bookmarked!" });
          }
        } else if (id === "act:reload_hard") {
          await chrome.tabs.reload(active.id, { bypassCache: true });
        } else if (id === "act:open_ext") {
          await chrome.tabs.create({ url: "chrome://extensions" });
        } else if (id === "act:open_dl") {
          await chrome.tabs.create({ url: "chrome://downloads" });
        } else if (id === "act:open_hist") {
          await chrome.tabs.create({ url: "chrome://history" });
        }
        sendResponse({ ok: true });
      } catch {
        sendResponse({ ok: false, error: "Action cannot run on this page" });
      }
    }
  })();
  return true;
});
