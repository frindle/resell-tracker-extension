// Format-2 step plans: the real Driver2 over chrome.tabs / chrome.scripting / chrome.downloads / the
// debugger. It opens background tabs, runs the bundled page functions (src/lib/plan2Page.ts), and closes
// only the tabs this run opened. Nothing read from a page is logged here.
import type { Driver2 } from '../lib/plan2Run';
import { p2Click, p2Fill, p2FindImage, p2Key, p2MarkEnd, p2Probe, p2Read, p2Scroll, p2Select, type P2ClickRes } from '../lib/plan2Page';
import { mergeReads } from '../lib/plan2';
import { downloadMatches, fetchBytesChecked, fetchDataChecked, type FetchLike } from '../lib/plan2Net';
import { realClickAt, realClickError, detachRealClick } from './realClick';
import { printPagePdf } from './pagePdf';
import { asPage, closePageWindow, forgetPages, openPageWindow, recalledPages, rememberPages, type OpenPage } from './pageWindow';
import { planRunHeld } from '../lib/planGate';
import { bringToFront } from './tabFront';
import { clearAttention } from './attention.ts';
import { cardCamera } from './egiftShot';

const KEEPALIVE_MS = 20_000;
// The pages a run has open, recorded so a worker the browser restarted mid-run can still close them.
const PAGES_KEY = 'planRunPages';

/** On worker start: closes the windows and tabs of a plan run the browser cut short. */
export async function closeOrphanPlanPages(): Promise<void> {
  if (planRunHeld()) return;
  try {
    const rec = await recalledPages(PAGES_KEY);
    if (!Array.isArray(rec) || planRunHeld()) return;
    for (const r of rec.slice(0, 20)) await closePageWindow(asPage(r));
    await forgetPages(PAGES_KEY);
  } catch { /* best-effort */ }
}

/** `hosts` are the plan's hosts: every page function gets them and does nothing on another hostname (a frame or a redirect), and fetches must end on them. */
export function chromeDriver2(base: string, headers: Record<string, string>, doFetch: typeof fetch = fetch, hosts: readonly string[] = [], trackerHost = ''): Driver2 {
  const keep = setInterval(() => { chrome.runtime.getPlatformInfo().catch(() => {}); }, KEEPALIVE_MS);
  const opened = new Set<number>();
  // The window each opened tab sits in (a tab a page opened itself has none), for closing and for the stored record.
  const windows = new Map<number, number>();
  const record = () => rememberPages(PAGES_KEY, [...opened].map((tabId): OpenPage => ({ tabId, windowId: windows.get(tabId) })));
  // A tab a page opens itself (window.open, target=_blank) counts as ours: it is closed with the run and counted against the cap.
  // It is recorded too, so the orphan sweep after a worker restart closes it along with the opener.
  // Tabs a page opened, with when, so a click that follows its new tab can find it.
  const spawned: Array<{ id: number; opener: number; at: number }> = [];
  // Tabs opened without an opener (a rel=noopener link), in any window: Chrome may put one in the owner's window when the run's window is minimized. followTab adopts one only once it is on a plan host other than the clicked page's.
  const unclaimed: Array<{ id: number; at: number }> = [];
  // For failure diagnostics: the tabs created or updated since the last click, host only, and what the click hit.
  const events: string[] = [];
  const born = new Set<number>();
  let clicked = '';
  const hostIn = (u: string | undefined): string => { try { return new URL(u ?? '').hostname.toLowerCase() || 'blank'; } catch { return 'blank'; } };
  const note = (e: string) => { if (events[events.length - 1] !== e && events.length < 12) events.push(e); };
  const onTab = (t: chrome.tabs.Tab) => {
    if (t.id == null) return;
    born.add(t.id);
    note(`c:${hostIn(t.pendingUrl || t.url)}`);
    if (t.openerTabId != null && opened.has(t.openerTabId)) { opened.add(t.id); spawned.push({ id: t.id, opener: t.openerTabId, at: Date.now() }); void record(); }
    // Any other new tab (no opener, or an opener that is not ours: Chromium and Brave differ) is judged by its host once it has one.
    else unclaimed.push({ id: t.id, at: Date.now() });
  };
  const onUpdated = (id: number, info: { url?: string }) => { if (info.url && born.has(id)) note(`u:${hostIn(info.url)}`); };
  const cams = new Map<number, ReturnType<typeof cardCamera>>();
  const shown = new Map<number, { windowId: number; wasMinimized: boolean }>();
  try { chrome.tabs.onCreated?.addListener(onTab); chrome.tabs.onUpdated?.addListener(onUpdated); } catch { /* not available */ }
  const net = fetch as unknown as FetchLike;
  const run = async <T>(tabId: number, func: (...a: never[]) => T, args: unknown[], allFrames = false): Promise<T[]> => {
    const res = await chrome.scripting.executeScript({ target: { tabId, ...(allFrames ? { allFrames: true } : {}) }, func: func as never, args: [...args, hosts] as never });
    return res.map(r => r.result as T).filter(r => r != null);
  };
  const one = async <T>(tabId: number, func: (...a: never[]) => T, args: unknown[]): Promise<T | null> => (await run(tabId, func, args))[0] ?? null;

  return {
    async open(url) {
      // Every plan page goes in a minimized, unfocused window of its own (a background tab where that fails).
      const page = await openPageWindow(url);
      if (page.tabId == null) {
        await closePageWindow(page);
        throw new Error('no tab id');
      }
      opened.add(page.tabId);
      if (page.windowId != null) windows.set(page.tabId, page.windowId);
      await record();
      return page.tabId;
    },
    async navigate(tab, url) { await chrome.tabs.update(tab, { url }); },
    async host(tab) {
      try { return new URL((await chrome.tabs.get(tab)).url ?? '').hostname.toLowerCase(); } catch { return ''; }
    },
    tabCount: () => opened.size,
    async show(tab) {
      try {
        const t = await chrome.tabs.get(tab);
        const win = await chrome.windows.get(t.windowId).catch(() => null);
        await bringToFront(tab, windows.get(tab) ?? t.windowId);
        shown.set(tab, { windowId: t.windowId, wasMinimized: win?.state === 'minimized' });
        // The owner is told by the window coming forward and a badge on the toolbar icon (no extra permission needed).
        await chrome.action?.setBadgeText?.({ text: '!' }).catch(() => {});
      } catch { /* best-effort: the wait goes on */ }
    },
    async hide(tab) {
      const s = shown.get(tab);
      shown.delete(tab);
      void clearAttention();
      await chrome.action?.setBadgeText?.({ text: '' }).catch(() => {});
      // Only a window this run un-minimized goes back; a window the owner already had open stays as it is.
      if (s?.wasMinimized) await chrome.windows.update(s.windowId, { state: 'minimized' }).catch(() => {});
    },
    notes() {
      let v = '?';
      try { v = chrome.runtime.getManifest().version; } catch { /* not available */ }
      return `v${v} click=${clicked || 'none'} tabs=${events.join(',') || 'none'}`;
    },
    async followTab(opener, since, waitMs) {
      const hostOf = async (id: number) => { try { return new URL((await chrome.tabs.get(id)).url ?? '').hostname.toLowerCase(); } catch { return ''; } };
      for (const end = Date.now() + waitMs; ; await new Promise(r => setTimeout(r, 250))) {
        const hit = spawned.find(s => s.opener === opener && s.at >= since && opened.has(s.id));
        if (hit) return hit.id;
        for (const u of unclaimed.filter(x => x.at >= since && !opened.has(x.id))) {
          const t = await chrome.tabs.get(u.id).catch(() => null);
          let h = '';
          try { h = new URL(t?.pendingUrl || t?.url || '').hostname.toLowerCase(); } catch { /* not loaded yet */ }
          const own = t != null && [...windows.values()].includes(t.windowId);
          // A tab outside the run's windows is the owner's: adopt it only when it is on a plan host the clicked page is not, and close the tab alone, never its window.
          if (t && hosts.includes(h) && (own || h !== await hostOf(opener))) { opened.add(u.id); if (own) windows.set(u.id, t.windowId); void record(); return u.id; }
        }
        if (Date.now() >= end) return null;
      }
    },
    async shoot(tab, spec) {
      const marked = await one(tab, p2MarkEnd, [spec.selector, spec.to]);
      if (marked !== 'ok') return marked === 'no-end' ? 'no-end' : null;
      let cam = cams.get(tab);
      if (!cam) { cam = cardCamera(tab); cams.set(tab, cam); }
      const b64 = await cam.shoot(spec.selector, spec.to.length ? '[data-rt-end]' : undefined);
      await one(tab, p2MarkEnd, [spec.selector, []]).catch(() => {});
      return b64 ? { b64 } : null;
    },
    async probe(tab, cond, allFrames) { return (await run(tab, p2Probe, [cond], allFrames)).some(Boolean); },
    async click(tab, spec, deny) {
      events.length = 0;
      const loc: P2ClickRes[] = await run(tab, p2Click, [spec, deny, false], spec.allFrames === true);
      const hit = loc.find(r => r.status === 'ok');
      clicked = hit ? `${hit.tag ?? '?'}${hit.hrefHost ? '>' + hit.hrefHost : ''}` : '';
      if (!hit) return loc.some(r => r.status === 'denied') ? 'denied' : 'none';
      // A trusted click through the debugger for the top frame; the page's own click inside frames or when unavailable.
      let how = 'dom:frame';
      if (!spec.allFrames && hit.x != null && hit.y != null) {
        // A click that must open a tab needs a trusted gesture in a visible tab: bring it forward first, and try the real click twice before the untrusted DOM click (which a popup blocker drops).
        if (spec.follow) await this.show?.(tab);
        const { x, y } = hit;
        if (await realClickAt(tab, x, y) || (spec.follow && await realClickAt(tab, x, y))) { clicked += '/real'; return 'ok'; }
        how = `dom:${realClickError().slice(0, 60)}`;
      }
      clicked += `/${how}`;
      const again: P2ClickRes[] = await run(tab, p2Click, [spec, deny, true], spec.allFrames === true);
      return again.some(r => r.status === 'ok') ? 'ok' : 'none';
    },
    async fill(tab, selector, value, submit, deny) { return (await one(tab, p2Fill, [selector, value, submit, deny])) ?? 'none'; },
    async select(tab, selector, value) { return !!(await one(tab, p2Select, [selector, value])); },
    async key(tab, key, selector) { return !!(await one(tab, p2Key, [key, selector ?? null])); },
    async scroll(tab, to) { return !!(await one(tab, p2Scroll, [to])); },
    async read(tab, spec, allFrames) {
      const rs = await run(tab, p2Read, [spec], allFrames);
      return rs.length ? mergeReads(spec, rs) : null;
    },
    findImage: (tab, spec) => one(tab, p2FindImage, [spec]),
    fetchBytes: (_tab, url, credentials, maxBytes, allowed) => fetchBytesChecked(net, url, credentials, maxBytes, allowed, trackerHost),
    pdf: tab => printPagePdf(tab),
    async captureDownload(tab, spec, deny, timeoutMs) {
      if (!chrome.downloads?.onCreated) return 'nodownload';
      let item: chrome.downloads.DownloadItem | null = null;
      const since = Date.now();
      // Only a download that starts after the click and comes from a plan host is ours; any other tab's download is left alone.
      const onCreated = (d: chrome.downloads.DownloadItem) => { if (!item && downloadMatches(d, hosts, trackerHost, since)) item = d; };
      chrome.downloads.onCreated.addListener(onCreated);
      try {
        const loc: P2ClickRes[] = await run(tab, p2Click, [spec, deny, false]);
        const hit = loc[0];
        if (!hit || hit.status === 'none') return 'none';
        if (hit.status === 'denied') return 'denied';
        if (!(hit.x != null && hit.y != null && await realClickAt(tab, hit.x, hit.y))) await run(tab, p2Click, [spec, deny, true]);
        const until = Date.now() + timeoutMs;
        while (!item && Date.now() < until) await new Promise(r => setTimeout(r, 200));
        const got = item as chrome.downloads.DownloadItem | null;
        if (!got) return 'nodownload';
        // Stop the browser's own download: we fetch the URL ourselves, so nothing lands in the downloads folder.
        await chrome.downloads.cancel(got.id).catch(() => {});
        await chrome.downloads.erase({ id: got.id }).catch(() => {});
        return { url: got.finalUrl || got.url };
      } finally {
        chrome.downloads.onCreated.removeListener(onCreated);
      }
    },
    fetchData: (_tab, url, method, hdrs, body, maxBytes, allowed) => fetchDataChecked(net, url, method, hdrs, body, maxBytes, allowed, trackerHost),
    async post(path, body) {
      const r = await doFetch(`${base}${path}`, { method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify(body) });
      return r.ok;
    },
    async closeAll() {
      clearInterval(keep);
      try { chrome.tabs.onCreated?.removeListener(onTab); chrome.tabs.onUpdated?.removeListener(onUpdated); } catch { /* not available */ }
      for (const cam of cams.values()) await cam.close().catch(() => {});
      cams.clear();
      for (const id of [...shown.keys()]) await this.hide?.(id);
      for (const id of opened) { await detachRealClick(id); await closePageWindow({ tabId: id, windowId: windows.get(id) }); }
      opened.clear();
      windows.clear();
      await forgetPages(PAGES_KEY);
    },
    sleep: ms => new Promise<void>(r => setTimeout(r, ms)),
    now: () => Date.now(),
  };
}
