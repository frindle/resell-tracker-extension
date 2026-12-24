// REFRESH_PORTAL_RATES: the tracker asks for fresh portal rates for named merchants. Each merchant's Cashback
// Monitor store page is read in turn, a few seconds apart. Pure orchestration, for tests: the background code
// that opens the page is src/background/cbmScrape.ts.

export const REFRESH_GAP_MS = 4000;
// 85 pages at 15 s each plus the gaps is about 27 minutes; the tracker gives up on a command after 30.
export const MAX_MERCHANTS = 85;

export type RefreshItem =
  | { merchant: string; status: 'ok'; rateCount: number }
  | { merchant: string; status: 'failed'; rateCount: 0; note: string }
  | { merchant: string; status: 'skipped'; rateCount: 0; note: string };

export interface RefreshReport {
  refreshed: number;
  failed: number;
  skipped: number;
  merchants: RefreshItem[];
}

/** The merchants a command names, trimmed and without repeats; null for a payload that is not {merchants: string[]}. */
export function parseRefreshPayload(payloadJson: string | null): string[] | null {
  let p: { merchants?: unknown } | null = null;
  try { p = payloadJson ? JSON.parse(payloadJson) : null; } catch { p = null; }
  if (!p || !Array.isArray(p.merchants)) return null;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of p.merchants) {
    const name = typeof m === 'string' ? m.trim().slice(0, 80) : '';
    if (seen.has(name.toLowerCase())) continue;
    seen.add(name.toLowerCase());
    out.push(name);
  }
  return out;
}

export interface RefreshDeps {
  /** The store page address for a merchant, '' when the merchant has none. */
  storeUrl: (merchant: string) => string;
  scrape: (merchant: string, url: string) => Promise<{ ok: boolean; rateCount: number; note?: string }>;
  sleep: (ms: number) => Promise<void>;
  gapMs?: number;
}

export async function refreshPortalRates(merchants: string[], d: RefreshDeps): Promise<RefreshReport> {
  const items: RefreshItem[] = [];
  let opened = 0;
  for (const merchant of merchants) {
    const url = merchant ? d.storeUrl(merchant) : '';
    if (!url) { items.push({ merchant, status: 'skipped', rateCount: 0, note: 'unknown merchant: no store page' }); continue; }
    if (opened >= MAX_MERCHANTS) { items.push({ merchant, status: 'skipped', rateCount: 0, note: 'over the per-run limit' }); continue; }
    if (opened++ > 0) await d.sleep(d.gapMs ?? REFRESH_GAP_MS);
    try {
      const r = await d.scrape(merchant, url);
      if (r.ok && r.rateCount > 0) items.push({ merchant, status: 'ok', rateCount: r.rateCount });
      else items.push({ merchant, status: 'failed', rateCount: 0, note: r.note ?? 'no rates on the page' });
    } catch (e) {
      items.push({ merchant, status: 'failed', rateCount: 0, note: String(e).slice(0, 100) });
    }
  }
  return {
    refreshed: items.filter(i => i.status === 'ok').length,
    failed: items.filter(i => i.status === 'failed').length,
    skipped: items.filter(i => i.status === 'skipped').length,
    merchants: items,
  };
}
