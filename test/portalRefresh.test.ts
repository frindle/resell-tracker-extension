// REFRESH_PORTAL_RATES: payload, one-merchant-at-a-time orchestration, and the page window on a failing page.
// Merchants are examples.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_MERCHANTS, parseRefreshPayload, refreshPortalRates } from '../src/lib/portalRefresh.ts';
import { createCbmScraper } from '../src/background/cbmScrape.ts';
import { cbmStoreUrl } from '../src/lib/cbmParse.ts';
import { getScrape } from '../src/lib/scrapeConfig.ts';

test('the payload is {merchants: string[]}: trimmed, no repeats, nothing else accepted', () => {
  assert.deepEqual(parseRefreshPayload('{"merchants":[" Best Buy ","best buy","Target"]}'), ['Best Buy', 'Target']);
  assert.equal(parseRefreshPayload('["Best Buy"]'), null);
  assert.equal(parseRefreshPayload('{"merchants":"x"}'), null);
  assert.equal(parseRefreshPayload(null), null);
  assert.equal(parseRefreshPayload('not json'), null);
});

test('the store address comes from the scrape config; a name with no slug has none', () => {
  const S = getScrape('cashbackmonitor');
  assert.equal(cbmStoreUrl('Best Buy', S), 'https://www.cashbackmonitor.com/cashback-store/best-buy/?vendor=Best%20Buy');
  assert.equal(cbmStoreUrl('!!!', S), '');
});

const reportOf = (m: string[], scrape: (m: string) => Promise<{ ok: boolean; rateCount: number; note?: string }>, sleeps: number[] = []) =>
  refreshPortalRates(m, {
    storeUrl: x => (x === 'Nowhere' ? '' : `https://cbm.example/${x}`),
    scrape: (x) => scrape(x),
    sleep: async ms => { sleeps.push(ms); },
    gapMs: 3000,
  });

test('per-merchant counts, an unknown merchant is skipped with a note, gaps only between pages', async () => {
  const sleeps: number[] = [];
  const r = await reportOf(['Best Buy', 'Nowhere', 'Target'], async m => ({ ok: true, rateCount: m === 'Best Buy' ? 5 : 2 }), sleeps);
  assert.deepEqual(r.merchants.map(i => [i.merchant, i.status, i.rateCount]), [['Best Buy', 'ok', 5], ['Nowhere', 'skipped', 0], ['Target', 'ok', 2]]);
  assert.equal((r.merchants[1] as { note: string }).note, 'unknown merchant: no store page');
  assert.deepEqual([r.refreshed, r.failed, r.skipped], [2, 0, 1]);
  assert.deepEqual(sleeps, [3000]);
});

test('a page that fails or throws is reported and the run goes on to the next merchant', async () => {
  const r = await reportOf(['A', 'B', 'C'], async m => {
    if (m === 'A') return { ok: false, rateCount: 0, note: 'page did not report in time' };
    if (m === 'B') throw new Error('boom');
    return { ok: true, rateCount: 3 };
  });
  assert.deepEqual(r.merchants.map(i => i.status), ['failed', 'failed', 'ok']);
  assert.equal((r.merchants[0] as { note: string }).note, 'page did not report in time');
  assert.match((r.merchants[1] as { note: string }).note, /boom/);
  assert.deepEqual([r.refreshed, r.failed], [1, 2]);
});

test('pages that load but show no rates are failed, not refreshed', async () => {
  const r = await reportOf(['A', 'B'], async () => ({ ok: true, rateCount: 0 }));
  assert.deepEqual([r.refreshed, r.failed], [0, 2]);
  assert.equal((r.merchants[0] as { note: string }).note, 'no rates on the page');
});

test('merchants over the per-run limit are reported as skipped, not dropped', async () => {
  const names = Array.from({ length: MAX_MERCHANTS + 2 }, (_, i) => `M${i}`);
  const r = await reportOf(parseRefreshPayload(JSON.stringify({ merchants: names }))!, async () => ({ ok: true, rateCount: 1 }));
  assert.deepEqual([r.refreshed, r.skipped], [MAX_MERCHANTS, 2]);
  assert.deepEqual(r.merchants.at(-1), { merchant: `M${MAX_MERCHANTS + 1}`, status: 'skipped', rateCount: 0, note: 'over the per-run limit' });
});

// ── the page window ──
function scraperWith(open: (u: string) => Promise<{ windowId?: number; tabId?: number }>) {
  const closed: unknown[] = [];
  const s = createCbmScraper({ open, close: async p => { closed.push(p); } });
  return { s, closed };
}

test('a page that reports closes its window and returns the count', async () => {
  const { s, closed } = scraperWith(async () => ({ windowId: 3, tabId: 7 }));
  const p = s.scrape('Best Buy', 'https://cbm.example/a', 1000);
  await new Promise(r => setTimeout(r, 5));
  s.done('Best Buy', true, 4);
  assert.deepEqual(await p, { ok: true, rateCount: 4, note: undefined });
  assert.deepEqual(closed, [{ windowId: 3, tabId: 7 }]);
});

test('a page that never reports times out, is reported failed and its window is closed', async () => {
  const { s, closed } = scraperWith(async () => ({ windowId: 4 }));
  const r = await s.scrape('Target', 'https://cbm.example/b', 20);
  assert.equal(r.ok, false);
  assert.match(r.note ?? '', /did not report/);
  assert.deepEqual(closed, [{ windowId: 4 }]);
});

test('a page that cannot be opened is reported failed with nothing to close', async () => {
  const { s, closed } = scraperWith(async () => { throw new Error('No current window'); });
  const r = await s.scrape('Target', 'https://cbm.example/b', 1000);
  assert.equal(r.ok, false);
  assert.match(r.note ?? '', /did not open/);
  assert.deepEqual(closed, []);
});

test('a report that beats the window opening still closes the window', async () => {
  let release!: (p: { windowId: number }) => void;
  const { s, closed } = scraperWith(() => new Promise(r => { release = r as never; }));
  const p = s.scrape('Best Buy', 'https://cbm.example/a', 1000);
  s.done('Best Buy', false, 0);
  assert.equal((await p).ok, false);
  release({ windowId: 9 });
  await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(closed, [{ windowId: 9 }]);
});

test('a full command over a failing page: one failing, one good, one unknown', async () => {
  const opened: string[] = [];
  const closed: unknown[] = [];
  const s = createCbmScraper({
    open: async u => { opened.push(u); if (u.includes('broken')) throw new Error('refused'); queueMicrotask(() => setTimeout(() => s.done('Good', true, 6), 2)); return { windowId: opened.length }; },
    close: async p => { closed.push(p); },
  });
  const r = await refreshPortalRates(['Broken', 'Nowhere', 'Good'], {
    storeUrl: m => (m === 'Nowhere' ? '' : `https://cbm.example/${m === 'Broken' ? 'broken' : 'good'}`),
    scrape: (m, u) => s.scrape(m, u, 500),
    sleep: async () => {},
  });
  assert.deepEqual(r.merchants.map(i => `${i.merchant}:${i.status}:${i.rateCount}`), ['Broken:failed:0', 'Nowhere:skipped:0', 'Good:ok:6']);
  assert.deepEqual(closed, [{ windowId: 2 }]);
});
