// Costco data moved into the scrape config (2.0.0): the order-list query and
// its keys, the GraphQL address and headers, the date filter, the sign-in,
// cancelled, digital-carrier and not-a-card patterns, and what the MAIN-world
// interceptor captures. Each "legacy" function is a copy of the code it
// replaced, kept as the oracle; with the bundled config the results must be
// the same. Synthetic data only.
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  BUNDLED_SCRAPE_CONFIG, getScrape, initScrapeConfig, resetScrapeConfigForTests,
  type ScrapeConfig, type ScrapeStore, type StoredScrape,
} from '../src/lib/scrapeConfig.ts';
import {
  parseHeaderTemplate, costcoGraphqlRequest, inPageCostcoGraphql, dateFilterOptions, inPageCycleDateFilter,
  captureConfig, readCaptureConfig,
} from '../src/lib/costcoPage.ts';
import { captureGraphqlResponse, pickAuth, isGraphqlUrl } from '../src/lib/costcoCapture.ts';
import { costcoAppId, costcoOrderUrl, isSignInUrl, mapListOrder, mapOrderDetails, costcoCardLast4 } from '../src/lib/costcoCommand.ts';

type Any = any; // eslint-disable-line @typescript-eslint/no-explicit-any

const LEGACY_ORDER_QUERY = `query getOnlineOrders($startDate:String!, $endDate:String!, $pageNumber:Int, $pageSize:Int, $warehouseNumber:String!) {
  getOnlineOrders(startDate:$startDate, endDate:$endDate, pageNumber:$pageNumber, pageSize:$pageSize, warehouseNumber:$warehouseNumber) {
    pageNumber
    pageSize
    totalNumberOfRecords
    bcOrders {
      orderHeaderId
      orderPlacedDate: orderedDate
      orderNumber: sourceOrderNumber
      orderTotal
      warehouseNumber
      status
      orderLineItems {
        itemDescription
        status
        carrierItemCategory
        shipment {
          trackingNumber
          carrierName
        }
      }
    }
  }
}`;

const S = () => getScrape('costco');

/** Puts a config (the bundled one, edited, one version newer) in effect, as a cached tracker copy would be. */
async function useConfig(edit: (c: ScrapeConfig) => void): Promise<void> {
  resetScrapeConfigForTests();
  const c = JSON.parse(JSON.stringify(BUNDLED_SCRAPE_CONFIG)) as ScrapeConfig;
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

// ── the order-list query and the record mapping ──

test('the order-list query and response keys are the old ones', () => {
  assert.equal(S().labels.ordersQuery, LEGACY_ORDER_QUERY);
  assert.equal(S().labels.orderListKey, 'getOnlineOrders');
  assert.equal(S().labels.receiptIdField, 'transactionBarcode');
  assert.equal(costcoAppId(), '4900eb1f-0c10-4bd9-99c3-c59e6c1ecebf');
});

const SKIP_STATUSES = new Set(['cancelled', 'canceled']);
const DIGITAL_CARRIERS = new Set(['electronic delivery service', 'email delivery', 'email']);

function legacyMapOrder(o: Any) {
  if (SKIP_STATUSES.has((o.status ?? '').toLowerCase())) return null;
  const activeItems = o.orderLineItems.filter((li: Any) => !SKIP_STATUSES.has((li.status ?? '').toLowerCase()));
  const descriptions = [...new Set(activeItems.map((li: Any) => li.itemDescription?.trim()).filter(Boolean))];
  const itemDescription = descriptions.join(', ').slice(0, 200);
  const tracking = [...new Set(
    activeItems
      .flatMap((li: Any) => li.shipment ?? [])
      .filter((s: Any) => s.trackingNumber && !DIGITAL_CARRIERS.has((s.carrierName ?? '').toLowerCase()))
      .map((s: Any) => s.trackingNumber),
  )];
  return {
    platform: 'Costco',
    orderNumber: o.orderNumber,
    orderDate: (o.orderPlacedDate ?? '').split('T')[0],
    itemDescription,
    cost: o.orderTotal,
    shippingCost: 0,
    shippingAddress: '',
    trackingNumbers: tracking,
    sourceUrl: BUNDLED_SCRAPE_CONFIG.sites.costco.urls.orderDetail.replace('{orderNumber}', () => o.orderNumber),
  };
}

const line = (itemDescription: string, status: string, shipment: Any[] | undefined) => ({ itemDescription, status, carrierItemCategory: 'X', shipment });
const ORDERS: Any[] = [
  {
    orderHeaderId: 'h1', orderPlacedDate: '2026-03-04T10:00:00', orderNumber: '000111222', orderTotal: 199.99, status: 'Shipped',
    orderLineItems: [
      line(' Synthetic TV ', 'Shipped', [{ trackingNumber: '1Z000000000000001', carrierName: 'UPS' }, { trackingNumber: '1Z000000000000001', carrierName: 'UPS' }]),
      line('Synthetic TV', 'Shipped', [{ trackingNumber: 'EMAIL-1', carrierName: 'Email' }]),
      line('Gift Card', 'Delivered', [{ trackingNumber: 'E-2', carrierName: 'Electronic Delivery Service' }, { trackingNumber: '', carrierName: 'FedEx' }]),
      line('Cancelled Thing', 'CANCELLED', [{ trackingNumber: '000000000000002', carrierName: 'FedEx' }]),
      line('Other Thing', 'Processing', undefined),
    ],
  },
  { orderHeaderId: 'h2', orderPlacedDate: '2026-03-01', orderNumber: '000111223', orderTotal: 10, status: 'Canceled', orderLineItems: [] },
  { orderHeaderId: 'h3', orderPlacedDate: null, orderNumber: '000111224', orderTotal: 0, status: null, orderLineItems: [line('', 'x', [])] },
  { orderHeaderId: 'h4', orderPlacedDate: '2026-02-01T00:00:00Z', orderNumber: '000111225', orderTotal: 5, status: 'Delivered', orderLineItems: [line('A'.repeat(150), 'Delivered', []), line('B'.repeat(150), 'Delivered', [{ trackingNumber: '000000000000003', carrierName: 'EMAIL DELIVERY' }])] },
];

test('order-list records map to the same tracker rows as before', () => {
  for (const o of ORDERS) assert.deepEqual(mapListOrder(o), legacyMapOrder(o), o.orderHeaderId);
  assert.deepEqual(mapListOrder(ORDERS[0])?.trackingNumbers, ['1Z000000000000001']);
  assert.equal(mapListOrder(ORDERS[1]), null);
});

test('the order link is the old one', () => {
  assert.equal(costcoOrderUrl('000123456'), 'https://www.costco.com/myaccount/#/app/4900eb1f-0c10-4bd9-99c3-c59e6c1ecebf/orderdetails/000123456');
  const row = mapOrderDetails({ orderNumber: '000123457', status: 'Shipped', shipToAddress: [] } as Any);
  assert.equal(row?.sourceUrl, 'https://www.costco.com/myaccount/#/app/4900eb1f-0c10-4bd9-99c3-c59e6c1ecebf/orderdetails/000123457');
});

test('sign-in, cancelled, digital-carrier and not-a-card patterns behave like the old literals', () => {
  const legacySignIn = (u: string) => /signin\.costco\.com|\/logon|LogonForm|\/login/i.test(u);
  for (const u of ['https://signin.costco.com/x', 'https://www.costco.com/LogonForm', 'https://www.costco.com/logon?x', 'https://www.costco.com/LOGIN', 'https://www.costco.com/myaccount/#/app/a/orderlist', 'https://www.costco.com/loginless']) {
    assert.equal(isSignInUrl(u), legacySignIn(u), u);
  }
  const skip = S().regex('skipStatus');
  for (const s of ['cancelled', 'canceled', 'cancelled ', 'not cancelled', 'shipped', '']) assert.equal(skip.test(s), SKIP_STATUSES.has(s), s);
  const digital = S().regex('digitalCarrier');
  for (const s of ['electronic delivery service', 'email delivery', 'email', 'emails', 'ups', 'e-mail', '']) assert.equal(digital.test(s), DIGITAL_CARRIERS.has(s), s);
  const legacyNotACard = /coupon|shop\s*card|gift|cash|stored\s*value|membership/i;
  for (const t of ['Visa', 'Costco Shop Card', 'ShopCard', 'Executive Membership Reward', 'Cash', 'Stored Value', 'Gift of Membership', 'Coupon', 'Mastercard']) {
    assert.equal(S().regex('notACard', 'i').test(t), legacyNotACard.test(t), t);
  }
  assert.equal(costcoCardLast4([{ paymentType: 'Visa', cardNumber: '****1111', totalCharged: 5 }, { paymentType: 'Shop Card', cardNumber: '2222', totalCharged: 50 }] as Any), '1111');
});

// ── the GraphQL call the background sends from the page ──

class FakeXHR {
  static last: FakeXHR | null = null;
  calls: unknown[][] = [];
  status = 200;
  responseText = '{"data":{}}';
  onload: (() => void) | null = null;
  onerror: (() => void) | null = null;
  constructor() { FakeXHR.last = this; }
  open(method: string, url: string) { this.calls.push(['open', method, url]); }
  setRequestHeader(name: string, value: string) { this.calls.push(['header', name, value]); }
  send(body: string) { this.calls.push(['send', body]); queueMicrotask(() => this.onload?.()); }
}

function legacyInPageCostcoGraphql(token: string, clientId: string, body: string): Promise<{ ok: boolean; status: number; text: string }> {
  return new Promise(resolve => {
    const xhr = new XMLHttpRequest();
    xhr.open('POST', 'https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql');
    xhr.setRequestHeader('content-type', 'application/json-patch+json');
    xhr.setRequestHeader('costco-x-authorization', `Bearer ${token}`);
    xhr.setRequestHeader('costco-x-wcs-clientid', clientId);
    xhr.setRequestHeader('costco.env', 'ecom');
    xhr.setRequestHeader('costco.service', 'restOrders');
    xhr.setRequestHeader('client-identifier', crypto.randomUUID());
    xhr.onload = () => resolve({ ok: xhr.status < 400, status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => resolve({ ok: false, status: 0, text: 'network error' });
    xhr.send(body);
  });
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

async function recordCall(run: () => Promise<unknown>) {
  (globalThis as Any).XMLHttpRequest = FakeXHR;
  FakeXHR.last = null;
  const result = await run();
  const calls = FakeXHR.last ? (FakeXHR.last as FakeXHR).calls.map(c => {
    if (c[0] === 'header' && c[1] === 'client-identifier') {
      assert.match(String(c[2]), UUID);
      return [c[0], c[1], 'UUID'];
    }
    return c;
  }) : [];
  return { result, calls };
}

test('the GraphQL request goes to the same address with the same headers in the same order', async () => {
  const body = JSON.stringify({ query: 'q', variables: { pageNumber: 1 } });
  const req = costcoGraphqlRequest(S());
  assert.equal(req.url, 'https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql');
  const now = await recordCall(() => inPageCostcoGraphql(req.url, req.headers, 'tok-synthetic', 'client-synthetic', body));
  const old = await recordCall(() => legacyInPageCostcoGraphql('tok-synthetic', 'client-synthetic', body));
  assert.deepEqual(now, old);
  assert.equal(now.calls.length, 8);
});

test('a header template is checked, and a bad or off-site config falls back to the bundled request', async () => {
  assert.deepEqual(parseHeaderTemplate('[["a","1"],["b-c","{token}"]]'), [['a', '1'], ['b-c', '{token}']]);
  for (const bad of [undefined, '', 'not json', '{}', '[]', '[["a"]]', '[["a",1]]', '[["bad name","x"]]', '[["a","x\\r\\ny: z"]]', JSON.stringify(Array.from({ length: 31 }, (_, i) => [`h${i}`, 'v']))]) {
    assert.equal(parseHeaderTemplate(bad), null, String(bad));
  }
  const bundled = costcoGraphqlRequest(S());
  await useConfig(c => {
    c.sites.costco.labels.graphqlHeaders = '[["bad name","x"]]';
    c.sites.costco.urls.graphql = 'https://graphql.example.net/q';
  });
  assert.equal(S().urls.graphql, 'https://graphql.example.net/q');
  assert.deepEqual(costcoGraphqlRequest(S()), bundled);
  await useConfig(c => {
    c.sites.costco.labels.graphqlHeaders = '[["x-one","{token}"]]';
    c.sites.costco.urls.graphql = 'https://ecom-api.costco.com/ebusiness/order/v2/orders/graphql';
  });
  assert.deepEqual(costcoGraphqlRequest(S()), { url: 'https://ecom-api.costco.com/ebusiness/order/v2/orders/graphql', headers: [['x-one', '{token}']] });
});

test('no GraphQL address: the in-page call fails without sending anything', async () => {
  const r = await recordCall(() => inPageCostcoGraphql('', [['a', 'b']], 't', 'c', '{}'));
  assert.deepEqual(r.result, { ok: false, status: 0, text: 'no GraphQL address' });
  assert.deepEqual(r.calls, []);
});

// ── the order page's date filter ──

async function legacyCycleDateFilter(sinceDate: string): Promise<number> {
  const MONTHS: Record<string, number> = {
    january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  };

  const since = new Date(sinceDate);

  const sel = document.getElementById('Showing') as HTMLSelectElement | null;
  if (!sel) { console.log('[CST-MAIN] date select not found'); return 0; }

  // "Last 3 Months" is already loaded on page load — start from index 1
  let clicked = 0;
  for (let i = 1; i < sel.options.length; i++) {
    const text = sel.options[i].text.trim(); // e.g. "2025 September - November"
    const m = text.match(/^(\d{4})\s+(\w+)\s*-\s*(\w+)$/);
    if (!m) continue;

    const year = parseInt(m[1]);
    const endMonthIdx = MONTHS[m[3].toLowerCase()];
    if (endMonthIdx === undefined) continue;

    // The period ends on the last day of endMonth in year
    const periodEnd = new Date(year, endMonthIdx + 1, 0); // last day of endMonth
    if (periodEnd < since) break; // periods are newest-first, stop when past sinceDate

    const before = (window as unknown as Record<string, unknown>).__costcoAllOrders as unknown[] | undefined;
    const beforeLen = before?.length ?? 0;

    sel.value = sel.options[i].value || text;
    sel.dispatchEvent(new Event('change', { bubbles: true }));
    console.log('[CST-MAIN] selected date period:', text);
    clicked++;

    // Wait up to 8s for the interceptor to capture a new page
    await new Promise<void>(resolve => {
      let waited = 0;
      const interval = setInterval(() => {
        waited += 200;
        const current = (window as unknown as Record<string, unknown>).__costcoAllOrders as unknown[] | undefined;
        if ((current?.length ?? 0) > beforeLen || waited >= 8000) {
          clearInterval(interval);
          resolve();
        }
      }, 200);
    });

    await new Promise(r => setTimeout(r, 400)); // brief pause between selections
  }

  console.log('[CST-MAIN] date cycling done, clicked', clicked, 'periods');
  return clicked;
}

function fakeFilterPage(texts: string[]) {
  const g = globalThis as Any;
  const selected: string[] = [];
  g.window = g;
  g.__costcoAllOrders = [];
  const sel = {
    options: texts.map((text, i) => ({ text, value: text.startsWith('2026 June') ? '' : `v${i}` })),
    value: '',
    dispatchEvent(_e: Event) { selected.push(this.value); g.__costcoAllOrders.push({}); return true; },
  };
  g.document = {
    getElementById: (id: string) => (id === 'Showing' ? sel : null),
    querySelector: (s: string) => (s === '#Showing' ? sel : null),
  };
  return selected;
}

const PERIODS = [
  'Last 3 Months',
  '2026 September - November',
  '2026 June - August',
  'Older orders',
  '2026 March - Smarch',
  '2026 March - May',
  '2025 December - February',
  '2025 September - November',
];

test('the date filter options are the old values', () => {
  assert.deepEqual(dateFilterOptions(S()), {
    selector: '#Showing',
    optionPattern: /^(\d{4})\s+(\w+)\s*-\s*(\w+)$/.source,
    waitMs: 8000,
    pollMs: 200,
    pauseMs: 400,
  });
});

test('the date filter selects the same periods as before', async () => {
  const oldSel = fakeFilterPage(PERIODS);
  const oldCount = await legacyCycleDateFilter('2026-04-15');
  const newSel = fakeFilterPage(PERIODS);
  const newCount = await inPageCycleDateFilter('2026-04-15', dateFilterOptions(S()));
  assert.equal(newCount, oldCount);
  assert.deepEqual(newSel, oldSel);
  assert.deepEqual(newSel, ['v1', '2026 June - August', 'v5']);

  fakeFilterPage([]);
  (globalThis as Any).document = { getElementById: () => null, querySelector: () => null };
  assert.equal(await legacyCycleDateFilter('2026-04-15'), 0);
  assert.equal(await inPageCycleDateFilter('2026-04-15', dateFilterOptions(S())), 0);
});

// ── the MAIN-world interceptor ──

test('the capture config is the old constants, and only a complete one is taken from the page', () => {
  const cfg = captureConfig(S());
  assert.deepEqual(cfg, {
    apiHost: 'ecom-api.costco.com',
    graphqlPath: 'order/v1/orders/graphql',
    authHeader: 'costco-x-authorization',
    clientIdHeader: 'costco-x-wcs-clientid',
    orderListKey: 'getOnlineOrders',
    orderDetailsKey: 'getOrderDetails',
    receiptsKey: 'receiptsWithCounts',
    orderNumberField: 'orderNumber',
    receiptIdField: 'transactionBarcode',
  });
  assert.deepEqual(readCaptureConfig(JSON.parse(JSON.stringify(cfg))), cfg);
  assert.equal(readCaptureConfig({ ...cfg, authHeader: 'X-Auth' })?.authHeader, 'x-auth');
  assert.equal(readCaptureConfig({ ...cfg, receiptsKey: '' }), null);
  assert.equal(readCaptureConfig({ ...cfg, receiptsKey: 5 }), null);
  assert.equal(readCaptureConfig({ ...cfg, apiHost: 'x'.repeat(201) }), null);
  const missing: Any = { ...cfg };
  delete missing.orderListKey;
  assert.equal(readCaptureConfig(missing), null);
  assert.equal(readCaptureConfig(null), null);
  assert.equal(readCaptureConfig('cfg'), null);
});

function legacyPickAuth(url: string, headers: Record<string, string>) {
  if (!url.includes('ecom-api.costco.com')) return null;
  const auth = headers['costco-x-authorization'] ?? headers['authorization'] ?? '';
  const clientId = headers['costco-x-wcs-clientid'] ?? '';
  if (auth.startsWith('Bearer ') && clientId) return { token: auth.slice(7), clientId, allHeaders: { ...headers } };
  return null;
}

test('auth capture matches the old header checks', () => {
  const cfg = captureConfig(S());
  const API = 'https://ecom-api.costco.com/ebusiness/order/v1/orders/graphql';
  const cases: [string, Record<string, string>][] = [
    [API, { 'costco-x-authorization': 'Bearer abc', 'costco-x-wcs-clientid': 'cid' }],
    [API, { authorization: 'Bearer def', 'costco-x-wcs-clientid': 'cid' }],
    [API, { 'costco-x-authorization': 'Bearer abc' }],
    [API, { 'costco-x-authorization': 'Basic abc', 'costco-x-wcs-clientid': 'cid' }],
    ['https://www.costco.com/x', { 'costco-x-authorization': 'Bearer abc', 'costco-x-wcs-clientid': 'cid' }],
  ];
  for (const [u, h] of cases) assert.deepEqual(pickAuth(u, h, cfg), legacyPickAuth(u, h), JSON.stringify(h));
  assert.equal(isGraphqlUrl(API, cfg), true);
  assert.equal(isGraphqlUrl('https://ecom-api.costco.com/ebusiness/order/v1/other', cfg), false);
});

// The old interceptor's capture, on a plain object standing in for window.
function legacyCapture(w: Any, data: Any) {
  try {
    const od = data?.data?.getOrderDetails;
    if (od) {
      const byNumber = w.__costcoOrderDetails ?? {};
      for (const o of Array.isArray(od) ? od : [od]) {
        const key = String(o?.orderNumber ?? '').replace(/\D/g, '');
        if (key) byNumber[key] = o;
      }
      w.__costcoOrderDetails = byNumber;
    }
  } catch { /* never break the page */ }
  try {
    const pages = data?.data?.getOnlineOrders;
    if (pages != null) {
      w.__costcoListSeen = true;
      if (Array.isArray(pages)) {
        const existing = w.__costcoAllOrders ?? [];
        for (const page of pages) existing.push(page);
        w.__costcoAllOrders = existing;
      }
    }
  } catch { /* never break the page */ }
  const rc = data?.data?.receiptsWithCounts;
  if (rc) {
    const receipts = rc.receipts ?? [];
    const list = w.__costcoReceiptList ?? [];
    const details = w.__costcoReceiptDetails ?? {};
    if (receipts.length > 1) {
      for (const r of receipts) {
        if (r.transactionBarcode && !list.find((x: Any) => x.transactionBarcode === r.transactionBarcode)) list.push(r);
      }
    } else if (receipts.length === 1 && receipts[0]?.transactionBarcode) {
      const r = receipts[0];
      const bc = r.transactionBarcode;
      const idx = list.findIndex((x: Any) => x.transactionBarcode === bc);
      if (idx >= 0) list[idx] = r; else list.push(r);
      details[bc] = r;
    }
    w.__costcoReceiptList = list;
    w.__costcoReceiptDetails = details;
  }
}

const RESPONSES: Any[] = [
  { data: { getOnlineOrders: [{ pageNumber: 1, totalNumberOfRecords: 2, bcOrders: [{ orderNumber: '000111222' }] }] } },
  { data: { getOnlineOrders: [] } },
  { data: { getOnlineOrders: { notAList: true } } },
  { data: { getOrderDetails: [{ orderNumber: '0001-11222' }, { orderNumber: 111223 }, { orderNumber: null }, null] } },
  { data: { getOrderDetails: { orderNumber: '000111224', status: 'Shipped' } } },
  { data: { receiptsWithCounts: { receipts: [{ transactionBarcode: '21000000000000000001', total: 1 }, { transactionBarcode: '21000000000000000002' }, { transactionBarcode: '' }] } } },
  { data: { receiptsWithCounts: { receipts: [{ transactionBarcode: '21000000000000000001', total: 2, items: [] }] } } },
  { data: { receiptsWithCounts: { receipts: [{ transactionBarcode: '21000000000000000003' }] } } },
  { data: { receiptsWithCounts: { receipts: [{ transactionBarcode: '21000000000000000002' }, { transactionBarcode: '21000000000000000004' }] } } },
  { data: { receiptsWithCounts: {} } },
  { data: { receiptsWithCounts: { receipts: [{ total: 9 }] } } },
  { data: null },
  null,
  { data: { getOnlineOrders: [{ pageNumber: 2, bcOrders: [] }], getOrderDetails: { orderNumber: '000111225' } } },
];

test('what the interceptor keeps from each response is what it kept before', () => {
  const cfg = captureConfig(S());
  const oldW: Any = {};
  const newW: Any = {};
  for (const r of RESPONSES) {
    legacyCapture(oldW, r);
    captureGraphqlResponse(newW, r, cfg);
    assert.deepEqual(newW, oldW, JSON.stringify(r));
  }
  assert.equal(newW.__costcoListSeen, true);
  assert.equal(newW.__costcoAllOrders.length, 2);
  assert.deepEqual(Object.keys(newW.__costcoOrderDetails).sort(), ['000111224', '000111225', '000111222', '111223'].sort());
  assert.equal(newW.__costcoReceiptList.length, 4);
  assert.deepEqual(Object.keys(newW.__costcoReceiptDetails).sort(), ['21000000000000000001', '21000000000000000003']);
});
