import { closePageWindow, openPageWindow, type OpenPage } from './pageWindow.ts';

// One Cashback Monitor store page read in a page window of its own. The page's content script
// (src/content/cashbackmonitor.ts, parsing with lib/cbmParse.ts) reports back with CBM_SCRAPE_DONE, which the
// background posts to the tracker and then hands to done(). The window is closed on every way out.

export interface CbmScraperDeps {
  open: (url: string) => Promise<OpenPage>;
  close: (page: OpenPage) => Promise<void>;
}

export interface CbmOutcome { ok: boolean; rateCount: number; note?: string }

export function createCbmScraper(deps: CbmScraperDeps = { open: openPageWindow, close: closePageWindow }) {
  const pending = new Map<string, (ok: boolean, count: number) => void>();

  function scrape(merchant: string, url: string, timeoutMs: number): Promise<CbmOutcome> {
    return new Promise<CbmOutcome>(resolve => {
      let page: OpenPage | undefined;
      let settled = false;
      const finish = (o: CbmOutcome) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        pending.delete(merchant);
        if (page) deps.close(page).catch(() => {});
        resolve(o);
      };
      const timer = setTimeout(() => finish({ ok: false, rateCount: 0, note: 'page did not report in time' }), timeoutMs);
      pending.set(merchant, (ok, rateCount) => finish({ ok, rateCount, note: ok ? undefined : 'could not post rates to the tracker' }));
      deps.open(url)
        .then(p => { page = p; if (settled) deps.close(p).catch(() => {}); })
        .catch(e => finish({ ok: false, rateCount: 0, note: `page did not open: ${String(e).slice(0, 80)}` }));
    });
  }

  /** The content script's report arrived (and the tracker was told). */
  function done(merchant: string, ok: boolean, count: number): void {
    pending.get(merchant)?.(ok, count);
  }

  return { scrape, done };
}
