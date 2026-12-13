// Pages a background run opens, kept out of the way: each in a minimized, unfocused window of its own (a
// background tab where the browser refuses one), closed when the run ends. The open pages are recorded in
// session storage so a worker the browser restarted mid-run can still close them. Used by every plan
// (plan2Driver.ts) and by the older Track Carrier command (carrierRun.ts).

export type OpenPage = { tabId?: number; windowId?: number };

const store = () => chrome.storage.session ?? chrome.storage.local;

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
      return { windowId: win.id, tabId };
    }
  } catch { /* a background tab below */ }
  const tab = await chrome.tabs.create({ url, active: false });
  return { tabId: tab?.id };
}

/**
 * Opens a page the person asked to see (a clicked sync) in an active tab. With every window closed, tabs.create
 * fails with "No current window"; the page then gets a new focused window, whose id comes back so the run closes it.
 */
export async function openVisibleTab(url: string): Promise<OpenPage> {
  try {
    const tab = await chrome.tabs.create({ url, active: true });
    return { tabId: tab?.id };
  } catch {
    const win = await chrome.windows.create({ url, focused: true });
    return { windowId: win?.id, tabId: win?.tabs?.[0]?.id };
  }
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
