// Pages a background run opens, kept out of the way: each in a minimized, unfocused window of its own (a
// background tab where the browser refuses one), closed when the run ends. The open pages are recorded in
// session storage so a worker the browser restarted mid-run can still close them. Used by every plan
// (plan2Driver.ts) and by the older Track Carrier command (carrierRun.ts).

export type OpenPage = { tabId?: number; windowId?: number };

const store = () => chrome.storage.session ?? chrome.storage.local;

// Every tab and window a background run opened or adopted, so nothing else (the portal banner) draws on them.
// Kept in memory (set before the page can speak) and in session storage (a restarted worker still knows).
const RUN_PAGES_KEY = 'runPageIds';
const MAX_RUN_IDS = 300;
const runTabs: number[] = [];
const runWindows: number[] = [];
const remember = (list: number[], id: number | undefined) => {
  if (id == null || list.includes(id)) return;
  list.push(id);
  if (list.length > MAX_RUN_IDS) list.shift();
};

/** Marks a tab (and its window) as one a run opened or adopted. Never throws. */
export async function markRunPage(page: OpenPage): Promise<void> {
  // A restarted worker starts with empty lists: fold in what is stored first so older run pages keep their mark.
  try {
    const rec = (await store().get(RUN_PAGES_KEY))?.[RUN_PAGES_KEY] as { tabs?: unknown; windows?: unknown } | undefined;
    const fold = (mem: number[], saved: unknown) => {
      if (!Array.isArray(saved)) return;
      const merged = [...saved.filter((n): n is number => typeof n === 'number'), ...mem].filter((n, i, a) => a.indexOf(n) === i);
      mem.splice(0, mem.length, ...merged.slice(-MAX_RUN_IDS));
    };
    fold(runTabs, rec?.tabs);
    fold(runWindows, rec?.windows);
  } catch { /* best-effort */ }
  remember(runTabs, page.tabId);
  remember(runWindows, page.windowId);
  try { await store().set({ [RUN_PAGES_KEY]: { tabs: runTabs, windows: runWindows } }); } catch { /* best-effort */ }
}

/** True for a tab a run opened or adopted, or any tab in a window a run opened. */
export async function isRunPage(tabId: number | undefined, windowId: number | undefined): Promise<boolean> {
  if ((tabId != null && runTabs.includes(tabId)) || (windowId != null && runWindows.includes(windowId))) return true;
  try {
    const rec = (await store().get(RUN_PAGES_KEY))?.[RUN_PAGES_KEY] as { tabs?: unknown; windows?: unknown } | undefined;
    const has = (v: unknown, id: number | undefined) => id != null && Array.isArray(v) && v.includes(id);
    return has(rec?.tabs, tabId) || has(rec?.windows, windowId);
  } catch { return false; }
}

/**
 * Opens the page in a new minimized, unfocused window. A browser left running with every window closed (a Mac
 * overnight) has nowhere to put a plain tab: tabs.create fails at once with "No current window". A new window
 * needs none. A window manager that refuses a minimized window gets a background tab instead.
 */
export async function openPageWindow(url: string): Promise<OpenPage> {
  try {
    const win = await chrome.windows.create({ url, state: 'minimized', focused: false });
    if (win?.id != null) {
      let tabId = win.tabs?.[0]?.id;
      if (tabId == null) tabId = (await chrome.tabs.query({ windowId: win.id }).catch(() => []))[0]?.id;
      const page = { windowId: win.id, tabId };
      await markRunPage(page);
      return page;
    }
  } catch { /* a background tab below */ }
  const tab = await chrome.tabs.create({ url, active: false });
  const page = { tabId: tab?.id };
  await markRunPage(page);
  return page;
}

/**
 * Closes the run's own tab, never the window as a whole: the browser closes the window itself once its last
 * tab is gone. A tab the run meant to leave open (a card at a bot check), or one the person opened in the
 * same window since (a Dock click un-minimizes it), stays.
 */
export async function closePageWindow(page: OpenPage): Promise<void> {
  if (page.tabId != null) await chrome.tabs.remove(page.tabId).catch(() => {});
  // No tab id (the window opened but its tab could not be read): close the window by id, or it leaks.
  else if (page.windowId != null) await chrome.windows?.remove(page.windowId).catch(() => {});
}

/** Records what is open under `key` (best-effort). */
export async function rememberPages(key: string, value: unknown): Promise<void> {
  try { await store().set({ [key]: value }); } catch { /* best-effort */ }
}

export async function forgetPages(key: string): Promise<void> {
  try { await store().remove(key); } catch { /* best-effort */ }
}

export async function recalledPages(key: string): Promise<unknown> {
  try { return (await store().get(key))?.[key]; } catch { return undefined; }
}

/** A stored record read back as a page: only numeric ids are trusted. */
export function asPage(v: unknown): OpenPage {
  const r = (v && typeof v === 'object' ? v : {}) as { windowId?: unknown; tabId?: unknown };
  return { windowId: typeof r.windowId === 'number' ? r.windowId : undefined, tabId: typeof r.tabId === 'number' ? r.tabId : undefined };
}
