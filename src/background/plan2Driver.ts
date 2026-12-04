// Format-2 step plans: the real Driver2 over chrome.tabs / chrome.scripting / chrome.downloads / the
// debugger. It opens background tabs, runs the bundled page functions (src/lib/plan2Page.ts), and closes
// only the tabs this run opened. Nothing read from a page is logged here.
import type { Driver2 } from '../lib/plan2Run';
import { p2Click, p2Fill, p2FindImage, p2Key, p2Probe, p2Read, p2Scroll, p2Select, type P2ClickRes } from '../lib/plan2Page';
import { mergeReads } from '../lib/plan2';
import { downloadMatches, fetchBytesChecked, fetchDataChecked, type FetchLike } from '../lib/plan2Net';
import { realClickAt, detachRealClick } from './realClick';
import { printPagePdf } from './pagePdf';
import { asPage, closePageWindow, forgetPages, markRunPage, openPageWindow, recalledPages, rememberPages, type OpenPage } from './pageWindow';
import { planRunHeld } from '../lib/planGate';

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
  const onTab = (t: chrome.tabs.Tab) => {
    if (t.id != null && t.openerTabId != null && opened.has(t.openerTabId)) { opened.add(t.id); void markRunPage({ tabId: t.id }); void record(); }
  };
  try { chrome.tabs.onCreated?.addListener(onTab); } catch { /* not available */ }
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
    async probe(tab, cond, allFrames) { return (await run(tab, p2Probe, [cond], allFrames)).some(Boolean); },
    async click(tab, spec, deny) {
      const loc: P2ClickRes[] = await run(tab, p2Click, [spec, deny, false], spec.allFrames === true);
      const hit = loc.find(r => r.status === 'ok');
      if (!hit) return loc.some(r => r.status === 'denied') ? 'denied' : 'none';
      // A trusted click through the debugger for the top frame; the page's own click inside frames or when unavailable.
      if (!spec.allFrames && hit.x != null && hit.y != null && await realClickAt(tab, hit.x, hit.y)) return 'ok';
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
      try { chrome.tabs.onCreated?.removeListener(onTab); } catch { /* not available */ }
      for (const id of opened) { await detachRealClick(id); await closePageWindow({ tabId: id, windowId: windows.get(id) }); }
      opened.clear();
      windows.clear();
      await forgetPages(PAGES_KEY);
    },
    sleep: ms => new Promise<void>(r => setTimeout(r, ms)),
    now: () => Date.now(),
  };
}
