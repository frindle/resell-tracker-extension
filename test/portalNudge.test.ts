// "Use a portal here": suppression rules, the 24 hour "Not now", the per-host cache, the decision. Retailers are
// examples; the tracker is 192.0.2.10 (documentation range).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  CACHE_TTL_MS, ERROR_TTL_MS, NOT_DEPLOYED_TTL_MS, SNOOZE_MS, decideNudge, isSnoozed, lookupForHost, nudgeGoUrl, originsForRetailers, parseForHost,
  retailerForHost, snoozeHost, suppressReason, type ForHostCache, type NudgeDeps, type Snoozes,
} from '../src/lib/portalNudge.ts';

const TRACKER = '192.0.2.10';
const PAGE = 'https://www.bestbuy.com/site/item/123.p';
const ANSWER = { merchant: 'Best Buy', best: { portal: 'Example Portal', rate: '4%', clickUrl: null }, goUrl: 'http://192.0.2.10/go?x', asOf: '2026-12-01' };

// ── suppression ──
test('a plain visit may show the banner', () => {
  assert.equal(suppressReason({ url: PAGE, referrer: '', trackerHost: TRACKER }), null);
  assert.equal(suppressReason({ url: PAGE, referrer: 'https://search.example.com/?q=tv', trackerHost: TRACKER }), null);
});

test('a visit from the tracker, a buying-group site or a portal is suppressed', () => {
  assert.equal(suppressReason({ url: PAGE, referrer: `http://${TRACKER}/go?url=x`, trackerHost: TRACKER }), 'from-tracker');
  assert.equal(suppressReason({ url: PAGE, referrer: 'https://www.bfmr.com/deals', trackerHost: TRACKER }), 'from-group-site');
  assert.equal(suppressReason({ url: PAGE, referrer: 'https://www.buyinggroup.com/x', trackerHost: TRACKER }), 'from-group-site');
  assert.equal(suppressReason({ url: PAGE, referrer: 'https://www.rakuten.com/bestbuy', trackerHost: TRACKER }), 'from-portal');
});

test('a portal click in the address is suppressed, other query params are not', () => {
  assert.equal(suppressReason({ url: PAGE + '?irclickid=abc', referrer: '' }), 'click-params');
  assert.equal(suppressReason({ url: PAGE + '?cjevent=1&x=2', referrer: '' }), 'click-params');
  assert.equal(suppressReason({ url: PAGE + '?AWC=1', referrer: '' }), 'click-params');
  assert.equal(suppressReason({ url: PAGE + '?color=red&q=tv', referrer: '' }), null);
});

test('a tab opened through a /go or rewritten group link is suppressed even without a referrer', () => {
  assert.equal(suppressReason({ url: PAGE, referrer: '', skipTab: true }), 'opened-via-link');
});

test('a hostile or empty referrer does not throw', () => {
  assert.equal(suppressReason({ url: PAGE, referrer: 'not a url' }), null);
  assert.equal(suppressReason({ url: 'garbage', referrer: '' }), null);
});

// ── retailers and permission origins ──
test('only retailer domains (and their subdomains) are retailers; origins cover just those', () => {
  assert.equal(retailerForHost('www.bestbuy.com'), 'bestbuy.com');
  assert.equal(retailerForHost('bestbuy.com'), 'bestbuy.com');
  assert.equal(retailerForHost('notbestbuy.com'), null);
  assert.equal(retailerForHost('bestbuy.com.evil.example'), null);
  const o = originsForRetailers(['shop.example']);
  assert.deepEqual(o, ['https://*.shop.example/*', 'https://shop.example/*']);
  assert.ok(originsForRetailers().every(x => x.startsWith('https://')));
  assert.ok(!originsForRetailers().some(x => x === 'https://*/*'));
});

// ── "Not now" ──
test('Not now hides a site for 24 hours, www and bare host alike, and then lapses', () => {
  const t0 = 1_000_000;
  const s = snoozeHost({}, 'www.bestbuy.com', t0);
  assert.equal(isSnoozed(s, 'bestbuy.com', t0 + 1), true);
  assert.equal(isSnoozed(s, 'www.bestbuy.com', t0 + SNOOZE_MS - 1), true);
  assert.equal(isSnoozed(s, 'bestbuy.com', t0 + SNOOZE_MS), false);
  assert.equal(isSnoozed(s, 'target.com', t0 + 1), false);
});

test('snoozing drops spent entries and keeps live ones', () => {
  const t0 = 5_000_000;
  const s = snoozeHost({ 'old.example': t0 - 1, 'live.example': t0 + 10 }, 'bestbuy.com', t0);
  assert.deepEqual(Object.keys(s).sort(), ['bestbuy.com', 'live.example']);
});

// ── for-host cache ──
function cacheDeps(answer: () => { status: number; body: unknown } | Error) {
  const st = { cache: {} as ForHostCache, now: 10_000, fetches: [] as string[] };
  const d = {
    now: () => st.now,
    readCache: async () => st.cache,
    writeCache: async (c: ForHostCache) => { st.cache = c; },
    fetchForHost: async (h: string) => { st.fetches.push(h); const a = answer(); if (a instanceof Error) throw a; return a; },
  };
  return { st, d };
}

test('the tracker is asked once per host per 6 hours, then again', async () => {
  const { st, d } = cacheDeps(() => ({ status: 200, body: ANSWER }));
  const a = await lookupForHost('www.bestbuy.com', d);
  assert.deepEqual(a, { merchant: 'Best Buy', portal: 'Example Portal', rate: '4%' });
  await lookupForHost('bestbuy.com', d);
  st.now += CACHE_TTL_MS - 1;
  await lookupForHost('bestbuy.com', d);
  assert.deepEqual(st.fetches, ['bestbuy.com']);
  st.now += 2;
  await lookupForHost('bestbuy.com', d);
  assert.equal(st.fetches.length, 2);
});

test('a 404 or 405 (endpoint not deployed) is silent and not asked again for a day', async () => {
  for (const status of [404, 405]) {
    const { st, d } = cacheDeps(() => ({ status, body: null }));
    assert.equal(await lookupForHost('example-shop.test', d), null);
    st.now += NOT_DEPLOYED_TTL_MS - 1;
    assert.equal(await lookupForHost('example-shop.test', d), null);
    assert.equal(st.fetches.length, 1);
    st.now += 1;
    await lookupForHost('example-shop.test', d);
    assert.equal(st.fetches.length, 2);
  }
});

test('a 500 is retried after 10 minutes, not a day', async () => {
  const { st, d } = cacheDeps(() => ({ status: 500, body: null }));
  await lookupForHost('example-shop.test', d);
  st.now += ERROR_TTL_MS;
  await lookupForHost('example-shop.test', d);
  assert.equal(st.fetches.length, 2);
});

test('a failure (network, 500, bad body) is silent and retried after 10 minutes, not 6 hours', async () => {
  let mode: 'throw' | '500' | 'ok' = 'throw';
  const { st, d } = cacheDeps(() => mode === 'throw' ? new Error('boom') : mode === '500' ? { status: 500, body: null } : { status: 200, body: ANSWER });
  assert.equal(await lookupForHost('bestbuy.com', d), null);
  st.now += ERROR_TTL_MS - 1;
  assert.equal(await lookupForHost('bestbuy.com', d), null);
  assert.equal(st.fetches.length, 1);
  st.now += 2; mode = '500';
  assert.equal(await lookupForHost('bestbuy.com', d), null);
  st.now += ERROR_TTL_MS + 1; mode = 'ok';
  assert.equal((await lookupForHost('bestbuy.com', d))?.portal, 'Example Portal');
  assert.equal(st.fetches.length, 3);
});

test('an answer without a best portal is no rate; an unreadable cache is just empty', async () => {
  assert.equal(parseForHost({ merchant: 'X', best: null }), null);
  assert.equal(parseForHost({ merchant: 'X', best: { portal: '', rate: '4%' } }), null);
  assert.equal(parseForHost('junk'), null);
  const { d } = cacheDeps(() => ({ status: 200, body: ANSWER }));
  const r = await lookupForHost('bestbuy.com', { ...d, readCache: async () => { throw new Error('x'); }, writeCache: async () => { throw new Error('y'); } });
  assert.equal(r?.rate, '4%');
});

// ── the decision ──
function nudgeDeps(over: Partial<NudgeDeps> & { fetches?: string[] } = {}) {
  const fetches = over.fetches ?? [];
  const skip = new Set<number>();
  const base: NudgeDeps = {
    now: () => 1_000,
    readCache: async () => ({}), writeCache: async () => {},
    fetchForHost: async h => { fetches.push(h); return { status: 200, body: ANSWER }; },
    enabled: async () => true,
    trackerHost: async () => TRACKER,
    isRunTab: async () => false,
    isSkipTab: async id => skip.has(id),
    markSkipTab: async id => { skip.add(id); },
    readSnoozes: async () => ({} as Snoozes),
  };
  return { d: { ...base, ...over }, skip, fetches };
}

test('the banner shows on a retailer page when on, with a rate', async () => {
  const { d } = nudgeDeps();
  assert.deepEqual(await decideNudge({ tabId: 1, pageUrl: PAGE, referrer: '' }, d), { show: true, host: 'bestbuy.com', portal: 'Example Portal', rate: '4%' });
});

test('off, a non-retailer, plain http, or no tab: nothing, and the tracker is not asked', async () => {
  const f = nudgeDeps({ enabled: async () => false });
  assert.deepEqual(await decideNudge({ tabId: 1, pageUrl: PAGE, referrer: '' }, f.d), { show: false });
  const g = nudgeDeps();
  for (const pageUrl of ['https://news.example.com/a', 'http://www.bestbuy.com/a', undefined]) {
    assert.deepEqual(await decideNudge({ tabId: 1, pageUrl, referrer: '' }, g.d), { show: false });
  }
  assert.deepEqual(await decideNudge({ tabId: undefined, pageUrl: PAGE, referrer: '' }, g.d), { show: false });
  assert.deepEqual(g.fetches, []);
});

test('a visit from the tracker marks the tab, and the tab stays suppressed on its next page', async () => {
  const { d, skip, fetches } = nudgeDeps();
  assert.deepEqual(await decideNudge({ tabId: 7, pageUrl: PAGE, referrer: `http://${TRACKER}/go?url=x` }, d), { show: false });
  assert.ok(skip.has(7));
  assert.deepEqual(await decideNudge({ tabId: 7, pageUrl: 'https://www.bestbuy.com/cart', referrer: PAGE }, d), { show: false });
  assert.deepEqual(fetches, []);
  // another tab is unaffected
  assert.equal((await decideNudge({ tabId: 8, pageUrl: PAGE, referrer: '' }, d)).show, true);
});

test('Not now: hidden for the site for 24 hours, no tracker call while hidden, back after', async () => {
  let snoozes: Snoozes = {};
  let now = 1_000;
  const { d, fetches } = nudgeDeps({ now: () => now, readSnoozes: async () => snoozes });
  assert.equal((await decideNudge({ tabId: 1, pageUrl: PAGE, referrer: '' }, d)).show, true);
  snoozes = snoozeHost(snoozes, 'www.bestbuy.com', now);
  fetches.length = 0;
  now += SNOOZE_MS - 1;
  assert.equal((await decideNudge({ tabId: 2, pageUrl: 'https://www.bestbuy.com/other', referrer: '' }, d)).show, false);
  assert.deepEqual(fetches, []);
  assert.equal((await decideNudge({ tabId: 2, pageUrl: 'https://www.target.com/x', referrer: '' }, d)).show, true);
  now += 1;
  assert.equal((await decideNudge({ tabId: 2, pageUrl: PAGE, referrer: '' }, d)).show, true);
});

test('a tracker that fails or has no rate never shows or throws', async () => {
  const f = nudgeDeps({ fetchForHost: async () => { throw new Error('down'); } });
  assert.deepEqual(await decideNudge({ tabId: 1, pageUrl: PAGE, referrer: '' }, f.d), { show: false });
  const g = nudgeDeps({ fetchForHost: async () => ({ status: 404, body: null }) });
  assert.deepEqual(await decideNudge({ tabId: 1, pageUrl: PAGE, referrer: '' }, g.d), { show: false });
  const h = nudgeDeps({ enabled: async () => { throw new Error('storage'); } });
  assert.deepEqual(await decideNudge({ tabId: 1, pageUrl: PAGE, referrer: '' }, h.d), { show: false });
});

test('the portal button goes to the tracker /go page for the current URL', () => {
  assert.equal(nudgeGoUrl('http://192.0.2.10:3000/', PAGE), `http://192.0.2.10:3000/go?url=${encodeURIComponent(PAGE)}&src=ext`);
});

test('the portal button sends only the page address: no query string, no hash', () => {
  assert.equal(
    nudgeGoUrl('http://192.0.2.10:3000', 'https://www.bestbuy.com/site/item/123.p?skuId=1&token=abc#reviews'),
    `http://192.0.2.10:3000/go?url=${encodeURIComponent('https://www.bestbuy.com/site/item/123.p')}&src=ext`,
  );
  assert.equal(nudgeGoUrl('http://192.0.2.10:3000', 'not a url?x=1#y'), `http://192.0.2.10:3000/go?url=${encodeURIComponent('not a url')}&src=ext`);
});

test('seller, cloud, developer and similar subdomains are not retailers; shopping hosts still are', () => {
  for (const h of ['sellercentral.amazon.com', 'aws.amazon.com', 'developer.amazon.com', 'advertising.amazon.com', 'sell.walmart.com', 'x.sellercentral-europe.amazon.com', 'kdp.amazon.com']) {
    assert.equal(retailerForHost(h), null, h);
  }
  for (const h of ['amazon.com', 'www.amazon.com', 'smile.amazon.com', 'www.bestbuy.com', 'm.target.com']) {
    assert.ok(retailerForHost(h), h);
  }
});

test('a tab or window a run opened never gets the banner, and the tracker is not asked', async () => {
  const seen: Array<[number, number | undefined]> = [];
  const { d, fetches } = nudgeDeps({ isRunTab: async (t, w) => { seen.push([t, w]); return t === 5 || w === 9; } });
  assert.deepEqual(await decideNudge({ tabId: 5, windowId: 1, pageUrl: PAGE, referrer: '' }, d), { show: false });
  assert.deepEqual(await decideNudge({ tabId: 6, windowId: 9, pageUrl: PAGE, referrer: '' }, d), { show: false });
  assert.deepEqual(fetches, []);
  assert.deepEqual(seen, [[5, 1], [6, 9]]);
  assert.equal((await decideNudge({ tabId: 6, windowId: 1, pageUrl: PAGE, referrer: '' }, d)).show, true);
});
