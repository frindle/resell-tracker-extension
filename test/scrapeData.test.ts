// Site data moved out of the scripts into the scrape config (2.0.0): the
// guarded url() and the list/path helpers, and parity with the code each
// piece replaced. Every "legacy" function below is a copy of what the
// extension did before, kept as the oracle: with the bundled config the new
// code must give the same results. Synthetic data only: no real order or
// tracking numbers, names or addresses.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { parseHTML } from 'linkedom';
import {
  BUNDLED_SCRAPE_CONFIG, getScrape, initScrapeConfig, resetScrapeConfigForTests, isSiteUrl, fillTemplate, readPath,
  type ScrapeConfig, type ScrapeStore, type StoredScrape,
} from '../src/lib/scrapeConfig.ts';
import { startUrl, detailUrlFor } from '../src/lib/syncRun.ts';
import { cbmStoreUrl, merchantFromPath, parseCbmRates } from '../src/lib/cbmParse.ts';
import { trpcUrl, fetchTrpcList, groupByTracking, notCheckedInNumbers } from '../src/lib/bigsky.ts';
import { nextDataOrder, firstGroup, groupAddress, groupItemName, orderGrandTotal, hasOrderMarker } from '../src/lib/walmartData.ts';
import { classifyGroup, isBgCommitmentWrite } from '../src/lib/apiSpyMatch.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

function clone<T>(x: T): T { return JSON.parse(JSON.stringify(x)) as T; }

/** Puts a config (the bundled one, edited, one version newer) in effect, as a cached tracker copy would be. */
async function useConfig(edit: (c: ScrapeConfig) => void): Promise<void> {
  resetScrapeConfigForTests();
  const c = clone(BUNDLED_SCRAPE_CONFIG);
  c.version = BUNDLED_SCRAPE_CONFIG.version + 1;
  edit(c);
  let cache: unknown = { config: c, etag: null, fetchedAt: 1 };
  const store: ScrapeStore = {
    async get() { return cache; },
    async put(v: StoredScrape) { cache = v; },
    async putStatus() {},
  };
  await initScrapeConfig(store);
}

beforeEach(() => resetScrapeConfigForTests());

// ── the generic pieces ──

test('isSiteUrl: https on the domain or a subdomain only', () => {
  assert.equal(isSiteUrl('https://www.walmart.com/orders', 'walmart.com'), true);
  assert.equal(isSiteUrl('https://walmart.com/', 'walmart.com'), true);
  assert.equal(isSiteUrl('https://WWW.Walmart.COM/x', 'walmart.com'), true);
  assert.equal(isSiteUrl('http://www.walmart.com/orders', 'walmart.com'), false);
  assert.equal(isSiteUrl('https://notwalmart.com/', 'walmart.com'), false);
  assert.equal(isSiteUrl('https://www.walmart.com.example.net/', 'walmart.com'), false);
  assert.equal(isSiteUrl('https://www.walmart.com@example.net/', 'walmart.com'), false);
  assert.equal(isSiteUrl('javascript:alert(1)', 'walmart.com'), false);
  assert.equal(isSiteUrl('/orders', 'walmart.com'), false);
  assert.equal(isSiteUrl('', 'walmart.com'), false);
  assert.equal(isSiteUrl(undefined, 'walmart.com'), false);
});

test('fillTemplate: one pass, values as given, unknown placeholders kept', () => {
  assert.equal(fillTemplate('https://x.example/{a}/{b}?q={a}', { a: '1', b: '2' }), 'https://x.example/1/2?q=1');
  assert.equal(fillTemplate('{a}', { a: '{b}', b: 'no' }), '{b}');
  assert.equal(fillTemplate('{a}', { a: '$&$1' }), '$&$1');
  assert.equal(fillTemplate('{missing}/{constructor}', {}), '{missing}/{constructor}');
});

test('readPath reads like optional chaining', () => {
  const v = { a: { b: [{ c: 7 }, null], s: 'xyz' }, z: null };
  assert.equal(readPath(v, 'a.b.0.c'), v.a.b[0].c);
  assert.equal(readPath(v, 'a.b.1.c'), undefined);
  assert.equal(readPath(v, 'a.s.0'), 'x');
  assert.equal(readPath(v, 'z.q'), undefined);
  assert.equal(readPath(null, 'a'), undefined);
  assert.equal(readPath(v, 'nope.deeper'), undefined);
  assert.deepEqual(readPath(v, 'a.b'), v.a.b);
});

test('list() splits a label on |', () => {
  assert.deepEqual(getScrape('walmart').list('scriptMarkers'), ['orderDate', 'placedDate', 'totalAmount', 'financeTotal']);
  assert.deepEqual(getScrape('walmart').list('noSuchLabel'), []);
});

test('url(): a config can move a path within the site, never to another host', async () => {
  const W = getScrape('walmart');
  assert.equal(W.url('orders', 'walmart.com'), 'https://www.walmart.com/orders');
  assert.equal(W.url('orders', 'costco.com'), '');
  assert.equal(W.url('noSuchUrl', 'walmart.com'), '');

  await useConfig(c => {
    c.sites.walmart.urls.orders = 'https://orders.example.net/orders';
    c.sites.walmart.urls.orderDetail = 'https://help.walmart.com/o/{orderNumber}';
    c.sites.costco.urls.orders = 'http://www.costco.com/myaccount/';
    c.sites.bigsky.urls.main = 'https://www.bigskybuyers.com/home';
  });
  assert.equal(getScrape('walmart').url('orders', 'walmart.com'), 'https://www.walmart.com/orders');
  assert.equal(getScrape('walmart').url('orderDetail', 'walmart.com', { orderNumber: '7' }), 'https://help.walmart.com/o/7');
  assert.equal(getScrape('costco').url('orders', 'costco.com'), 'https://www.costco.com/myaccount/');
  assert.equal(getScrape('bigsky').url('main', 'bigskybuyers.com'), 'https://www.bigskybuyers.com/home');
});

test('url(): a filled-in value cannot move the host either', async () => {
  await useConfig(c => { c.sites.walmart.urls.orderDetail = 'https://{orderNumber}.walmart.com/'; });
  const got = getScrape('walmart').url('orderDetail', 'walmart.com', { orderNumber: 'example.net/x' });
  // The config's template would land on example.net, so the bundled template is used.
  assert.equal(got, 'https://www.walmart.com/orders/example.net/x');
});

// ── pages the background opens ──

test('platform pages, Amazon run pages and the Walmart backfill page are the ones the code opened before', () => {
  assert.equal(getScrape('walmart').url('orders', 'walmart.com'), 'https://www.walmart.com/orders');
  assert.equal(getScrape('costco').url('orders', 'costco.com'), 'https://www.costco.com/myaccount/');
  assert.equal(getScrape('bigsky').url('main', 'bigskybuyers.com'), 'https://www.bigskybuyers.com/main');

  assert.equal(startUrl(), 'https://www.amazon.com/your-orders/orders?timeFilter=last30');
  const legacyDetail = (n: string) => `https://www.amazon.com/gp/your-account/order-details?orderID=${encodeURIComponent(n)}`;
  for (const n of ['000-0000000-0000001', 'D01-0000000-0000002', 'a&b c/?#']) assert.equal(detailUrlFor(n), legacyDetail(n));

  const legacyWalmart = (n: string) => `https://www.walmart.com/orders/${n}`;
  for (const n of ['2000000000000001', '200000-0000001']) {
    assert.equal(getScrape('walmart').url('orderDetail', 'walmart.com', { orderNumber: n }), legacyWalmart(n));
  }
});

test('Amazon runs stay on www.amazon.com whatever the config says', async () => {
  await useConfig(c => {
    c.sites.amazon.urls.ordersStart = 'https://smile.example.net/your-orders/orders';
    c.sites.amazon.urls.orderDetail = 'https://www.amazon.com/your-orders/order-details?orderID={orderNumber}';
  });
  assert.equal(startUrl(), 'https://www.amazon.com/your-orders/orders?timeFilter=last30');
  assert.equal(detailUrlFor('000-0000000-0000003'), 'https://www.amazon.com/your-orders/order-details?orderID=000-0000000-0000003');
});

// ── Walmart __NEXT_DATA__ ──

function legacyWalmartNextData(nd: Any) {
  const ndOrder = (nd?.props?.pageProps?.initialData?.data?.order as Record<string, unknown>) ?? null;
  let address = '';
  let cost: number | null = null;
  let item: string | undefined;
  let backfillAddress = '';
  if (ndOrder) {
    const groupsKey = Object.keys(ndOrder).find(k => k.startsWith('groups_'));
    const fg = groupsKey ? (ndOrder[groupsKey] as unknown[])?.[0] as Record<string, unknown> : null;
    const addrStr = (fg?.deliveryAddress as Record<string, unknown>)?.address as Record<string, unknown>;
    if (addrStr?.addressString) address = String(addrStr.addressString);
    const gt = ((ndOrder.priceDetails as Record<string, unknown>)?.grandTotal as Record<string, unknown>);
    if (gt?.value != null) cost = Number(gt.value);
    const firstItem = (fg?.items as unknown[])?.[0] as Record<string, unknown>;
    item = (firstItem?.productInfo as Record<string, unknown>)?.name as string | undefined;
    const a2 = ((fg?.deliveryAddress as Record<string, unknown>)?.address as Record<string, unknown>)?.addressString;
    if (typeof a2 === 'string' && a2.trim()) backfillAddress = a2.slice(0, 200);
  }
  return { ndOrder, address, cost, item, backfillAddress };
}

function newWalmartNextData(nd: unknown) {
  const S = getScrape('walmart');
  const ndOrder = nextDataOrder(nd, S);
  let address = '';
  let cost: number | null = null;
  let item: string | undefined;
  let backfillAddress = '';
  if (ndOrder) {
    const a = groupAddress(firstGroup(ndOrder, S), S);
    if (a) address = a;
    cost = orderGrandTotal(ndOrder, S);
    item = groupItemName(firstGroup(ndOrder, S), S);
    const a2 = readPath(firstGroup(ndOrder, S), S.labels.groupAddressPath);
    if (typeof a2 === 'string' && a2.trim()) backfillAddress = a2.slice(0, 200);
  }
  return { ndOrder, address, cost, item, backfillAddress };
}

const wrap = (order: unknown) => ({ props: { pageProps: { initialData: { data: { order } } } } });
const fullGroup = {
  deliveryAddress: { address: { addressString: '100 Example St, Sampletown, ST 00000' } },
  items: [{ productInfo: { name: 'Synthetic Widget, 2 Pack' } }, { productInfo: { name: 'Second Item' } }],
};

const WALMART_CASES: unknown[] = [
  wrap({ id: 'o1', groups_2101: [fullGroup], priceDetails: { grandTotal: { value: 123.45 } } }),
  wrap({ id: 'o2', groups_9: [fullGroup, {}], priceDetails: { grandTotal: { value: '67.80' } } }),
  wrap({ id: 'o3', groups_1: [{ items: [] }], priceDetails: { grandTotal: { value: 0 } } }),
  wrap({ id: 'o4', groups_1: [{ deliveryAddress: { address: { addressString: '   ' } }, items: [{}] }], priceDetails: { grandTotal: {} } }),
  wrap({ id: 'o5', groups_1: [], priceDetails: { grandTotal: { value: null } } }),
  wrap({ id: 'o6', groups_1: null, priceDetails: null }),
  wrap({ id: 'o7', otherKey: [fullGroup] }),
  wrap({ id: 'o8', groups_1: 'not-a-list' }),
  wrap(null),
  { props: { pageProps: {} } },
  null,
  'text',
];

test('Walmart __NEXT_DATA__: address, cost, item and backfill address match the old paths', () => {
  for (const nd of WALMART_CASES) assert.deepEqual(newWalmartNextData(nd), legacyWalmartNextData(nd as Any), JSON.stringify(nd));
  const first = newWalmartNextData(WALMART_CASES[0]);
  assert.equal(first.address, '100 Example St, Sampletown, ST 00000');
  assert.equal(first.cost, 123.45);
  assert.equal(first.item, 'Synthetic Widget, 2 Pack');
});

test('Walmart script markers match the old checks', () => {
  const legacy = (s: string) => s.includes('orderDate') || s.includes('placedDate') || s.includes('totalAmount') || s.includes('financeTotal');
  const S = getScrape('walmart');
  for (const s of ['{"orderDate":"2026-01-01"}', 'x placedDate y', '{"totalAmount":1}', 'financeTotal', '{"other":1}', '', 'orderdate']) {
    assert.equal(hasOrderMarker(s, S), legacy(s), s);
  }
});

// ── Big Sky Buyers ──

const LEGACY_BATCH_INPUT = encodeURIComponent(JSON.stringify({ '0': { json: null, meta: { values: ['undefined'] } } }));

test('Big Sky tRPC addresses are byte for byte the old ones', () => {
  const S = getScrape('bigsky');
  assert.equal(trpcUrl(S, 'scanProcedure'), `https://www.bigskybuyers.com/api/trpc/scan.getScanByUser?batch=1&input=${LEGACY_BATCH_INPUT}`);
  assert.equal(trpcUrl(S, 'notCheckedInProcedure'), `https://www.bigskybuyers.com/api/trpc/tracking.getNotCheckedInTracking?batch=1&input=${LEGACY_BATCH_INPUT}`);
});

test('Big Sky tRPC calls stay on bigskybuyers.com', async () => {
  await useConfig(c => { c.sites.bigsky.urls.trpc = 'https://trpc.example.net/api/trpc/{procedure}?batch=1&input={input}'; });
  assert.equal(trpcUrl(getScrape('bigsky'), 'scanProcedure').startsWith('https://www.bigskybuyers.com/api/trpc/scan.getScanByUser?'), true);
  await useConfig(c => { c.sites.bigsky.labels.scanProcedure = '@example.net/x'; c.sites.bigsky.urls.trpc = 'https://www.bigskybuyers.com{procedure}'; });
  const u = new URL(trpcUrl(getScrape('bigsky'), 'scanProcedure'));
  assert.equal(u.hostname, 'www.bigskybuyers.com');
});

function fakeFetch(body: unknown, status = 200) {
  const calls: { url: string; init: unknown }[] = [];
  const f = async (url: string, init: RequestInit) => {
    calls.push({ url, init });
    return { ok: status >= 200 && status < 300, status, async json() { return body; } };
  };
  return { f, calls };
}

test('Big Sky list fetch: same request, same result and the same errors', async () => {
  const S = getScrape('bigsky');
  const rows = [{ trackingNumber: '9400100000000000000001', itemName: 'Thing', lineTotal: '10.00', scanDate: '2026-01-02', paymentDate: null }];
  const ok = fakeFetch([{ result: { data: { json: rows } } }]);
  assert.deepEqual(await fetchTrpcList(S, 'scanProcedure', ok.f), rows);
  assert.equal(ok.calls[0].url, `https://www.bigskybuyers.com/api/trpc/scan.getScanByUser?batch=1&input=${LEGACY_BATCH_INPUT}`);
  assert.deepEqual(ok.calls[0].init, { credentials: 'include' });

  await assert.rejects(fetchTrpcList(S, 'scanProcedure', fakeFetch(null, 500).f), /^Error: BigSky tRPC error 500$/);
  await assert.rejects(fetchTrpcList(S, 'scanProcedure', fakeFetch([{ error: { message: 'x' } }]).f), /Unexpected BigSky tRPC response shape/);
  await assert.rejects(fetchTrpcList(S, 'scanProcedure', fakeFetch({ result: {} }).f), /Unexpected BigSky tRPC response shape/);
});

function legacyGroupByTracking(items: Any[]) {
  const normalize = (n: string) => n.replace(/\D/g, '');
  const map = new Map<string, Any>();
  for (const item of items) {
    const key = normalize(item.trackingNumber) || item.trackingNumber;
    if (!map.has(key)) {
      map.set(key, { trackingNumber: item.trackingNumber, itemDescription: item.itemName, salePrice: 0, scanDate: item.scanDate, paymentDate: item.paymentDate });
    }
    const g = map.get(key)!;
    g.salePrice += parseFloat(item.lineTotal) || 0;
    if (item.paymentDate && (!g.paymentDate || item.paymentDate > g.paymentDate)) g.paymentDate = item.paymentDate;
  }
  return Array.from(map.values());
}

test('Big Sky grouping and not-checked-in numbers match the old code', () => {
  const S = getScrape('bigsky');
  const items = [
    { trackingNumber: '9400 1000 0000 0000 0000 01', itemName: 'Widget A', lineTotal: '10.50', scanDate: '2026-01-02', paymentDate: null },
    { trackingNumber: '9400100000000000000001', itemName: 'Widget B', lineTotal: '4.25', scanDate: '2026-01-03', paymentDate: '2026-01-09' },
    { trackingNumber: '9400100000000000000001', itemName: 'Widget C', lineTotal: 'n/a', scanDate: '2026-01-04', paymentDate: '2026-01-05' },
    { trackingNumber: 'NODIGITS', itemName: 'Widget D', lineTotal: '1', scanDate: '2026-01-05', paymentDate: null },
    { trackingNumber: '1Z000000000000001', itemName: 'Widget E', lineTotal: '2.5', scanDate: '2026-01-06', paymentDate: '2026-01-07' },
  ];
  assert.deepEqual(groupByTracking(items, S), legacyGroupByTracking(items));
  assert.equal(groupByTracking(items, S).length, 3);
  const rows = [
    { tracking: '9400100000000000000002', trackingCreated: '2026-01-01', trackingId: 1, carrier: 'USPS' },
    { tracking: '1Z000000000000002', trackingCreated: '2026-01-02', trackingId: 2, carrier: 'UPS' },
  ];
  assert.deepEqual(notCheckedInNumbers(rows, S), rows.map(r => r.tracking));
});

// ── Cashback Monitor ──

function legacyParseTables(document: Any) {
  const rates: { portal: string; rate: string; category: string | null }[] = [];
  let currentCategory: string | null = null;
  const walker = document.createTreeWalker(document.body, 1 /* NodeFilter.SHOW_ELEMENT */, null);
  let node = walker.nextNode();
  while (node) {
    const el = node;
    if (/^H[2-4]$/i.test(el.tagName) || el.classList.contains('cbm-section-title') || el.classList.contains('cbm_tab_title')) {
      const text = el.textContent?.trim() ?? '';
      if (text && text.length < 60) {
        currentCategory = text.toLowerCase() === 'cashback' ? null : text;
      }
    }
    if (el.tagName === 'TABLE' && el.classList.contains('cbm2')) {
      const rows = el.querySelectorAll('tr');
      rows.forEach((row: Any) => {
        const cells = row.querySelectorAll('td.l');
        if (cells.length < 2) return;
        const portal = cells[1]?.querySelector('a[href*="/go-to/"]')?.textContent?.trim();
        const rate = cells[2]?.querySelector('span[id^="ra"]')?.textContent?.trim();
        if (portal && rate && rate !== 'n/a' && rate !== 'N/A') rates.push({ portal, rate, category: currentCategory });
      });
    }
    node = walker.nextNode();
  }
  return rates;
}

const row = (portal: string, href: string, rate: string | null, id = 'ra1') =>
  `<tr><td class="l">#</td><td class="l"><a href="${href}">${portal}</a></td>${rate === null ? '' : `<td class="l"><span id="${id}">${rate}</span></td>`}</tr>`;

const CBM_PAGE = `
<div id="top"><h1>Example Store Cash Back</h1></div>
<div class="cbm_tab_title">Cashback</div>
<table class="cbm2">
  <tr><th>#</th><th>Portal</th><th>Rate</th></tr>
  ${row('Portal One', '/go-to/PortalOne/example-store', '5%')}
  ${row('Portal Two', '/go-to/PortalTwo/example-store', 'n/a', 'ra2')}
  ${row('Portal Three', '/go-to/PortalThree/example-store', 'N/A', 'ra3')}
  ${row('Not A Portal', '/elsewhere/x', '2%', 'ra4')}
  ${row('Portal Five', '/go-to/PortalFive/example-store', null)}
  <tr><td class="l">only one cell</td></tr>
  ${row('  Portal Six  ', '/go-to/PortalSix/example-store', ' $3.00 ', 'ra6')}
  ${row('Portal Seven', '/go-to/PortalSeven/example-store', '1.5%', 'xx7')}
</table>
<h3>Travel Miles/Points</h3>
<table class="cbm2">${row('Air Miles Portal', '/go-to/AirMiles/example-store', '4 mi/$', 'ra8')}</table>
<h2>This heading is far too long to be a section title on the page so it is ignored</h2>
<table class="cbm2 wide">${row('Still Travel', '/go-to/StillTravel/example-store', '3 pts/$', 'ra9')}</table>
<table class="other">${row('Other Table', '/go-to/Other/example-store', '9%', 'ra10')}</table>
<h4>CASHBACK</h4>
<table class="cbm2">${row('Back To Cash', '/go-to/BackToCash/example-store', '2.5%', 'ra11')}</table>
<div class="cbm-section-title"><span>Gift Cards</span></div>
<div><table class="cbm2">${row('Card Portal', '/go-to/CardPortal/example-store', '8%', 'ra12')}</table></div>
`;

test('Cashback Monitor rates: the config parse finds what the old walker found', () => {
  const { document } = parseHTML(`<!doctype html><html><body>${CBM_PAGE}</body></html>`);
  const legacy = legacyParseTables(document);
  const now = parseCbmRates(document.body as unknown as ParentNode, getScrape('cashbackmonitor'));
  assert.deepEqual(now, legacy);
  assert.deepEqual(now, [
    { portal: 'Portal One', rate: '5%', category: null },
    { portal: 'Portal Six', rate: '$3.00', category: null },
    { portal: 'Air Miles Portal', rate: '4 mi/$', category: 'Travel Miles/Points' },
    { portal: 'Still Travel', rate: '3 pts/$', category: 'Travel Miles/Points' },
    { portal: 'Back To Cash', rate: '2.5%', category: null },
    { portal: 'Card Portal', rate: '8%', category: 'Gift Cards' },
  ]);
});

test('Cashback Monitor merchant names and store pages match the old code', () => {
  const S = getScrape('cashbackmonitor');
  const legacyMerchant = (p: string) => {
    const m = p.match(/\/cashback-store\/([^/]+)/);
    return m ? m[1].replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase()) : null;
  };
  for (const p of ['/cashback-store/example-store/', '/cashback-store/b-and-h-photo', '/cashback-store/', '/other/page', '/x/cashback-store/abc-def/y']) {
    assert.equal(merchantFromPath(p, S), legacyMerchant(p), p);
  }
  const legacyStore = (merchant: string) => {
    const slug = merchant.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    return `https://www.cashbackmonitor.com/cashback-store/${slug}/?vendor=${encodeURIComponent(merchant)}`;
  };
  for (const m of ['Example Store', 'B&H Photo', "Shopper's Place", 'Two  Spaces', 'Ünïcode Shop', 'Brace {vendor} Co']) {
    assert.equal(cbmStoreUrl(m, S), legacyStore(m), m);
  }
  assert.equal(S.timeoutsMs.scrapeMs, 15000);
});

// ── API spy ──

test('API-spy group and commitment-write patterns match the old literals', () => {
  const legacyGroup = (url: string) => {
    if (/cardcenter\.cc/i.test(url)) return 'CC';
    if (/buyinggroup\.com|prod\.buyinggroup\.com/i.test(url)) return 'BG';
    if (/bfmr\.com/i.test(url)) return 'BFMR';
    if (/bigskybuyers\.com/i.test(url)) return 'BigSky';
    return null;
  };
  const legacyWrite = (url: string) => /buyinggroup\.com.*\/v1\/commitment\/(edit|create|delete|update|cancel)/i.test(url);
  const urls = [
    'https://api.cardcenter.cc/v1/cards',
    'https://prod.buyinggroup.com/v1/commitment/edit/5',
    'https://BUYINGGROUP.COM/api/V1/COMMITMENT/CREATE',
    'https://www.buyinggroup.com/v1/commitment/view/5',
    'https://www.buyinggroup.com/v1/commitment/cancel',
    'https://api.bfmr.com/api/deals',
    'https://www.bigskybuyers.com/api/trpc/x',
    'https://www.example.com/v1/commitment/edit',
    'https://cardcenter.cc.example.net/?r=bfmr.com',
    'not a url',
  ];
  for (const u of urls) {
    assert.equal(classifyGroup(u), legacyGroup(u), u);
    assert.equal(isBgCommitmentWrite(u), legacyWrite(u), u);
  }
});
