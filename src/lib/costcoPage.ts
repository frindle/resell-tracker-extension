// Costco pieces that run inside the page (MAIN world) and the scrape-config
// data they are handed. The in-page functions are passed to
// chrome.scripting.executeScript as `func`, so each one is self-contained:
// it may use only its arguments and page globals.
import { BUNDLED_SCRAPE_CONFIG, type ResolvedScrape } from './scrapeConfig.ts';

/** Every Costco address the extension calls is on this domain (a config edit cannot move one elsewhere). */
export const COSTCO_DOMAIN = 'costco.com';

/** Request headers in order, as [name, value]; values may hold {token}, {clientId} and {uuid}. */
export type HeaderTemplate = [string, string][];

const HEADER_NAME = /^[A-Za-z0-9!#$%&'*+.^_`|~-]{1,100}$/;

/** A JSON list of [name, value] pairs, or null when it is not one. */
export function parseHeaderTemplate(src: string | undefined): HeaderTemplate | null {
  if (!src) return null;
  let raw: unknown;
  try { raw = JSON.parse(src); } catch { return null; }
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 30) return null;
  const out: HeaderTemplate = [];
  for (const pair of raw) {
    if (!Array.isArray(pair) || pair.length !== 2) return null;
    const [name, value] = pair;
    if (typeof name !== 'string' || typeof value !== 'string' || !HEADER_NAME.test(name) || value.length > 500 || /[\r\n]/.test(value)) return null;
    out.push([name, value]);
  }
  return out;
}

/** Where and how the order-list GraphQL call is sent (the config's values, else the bundled ones). */
export function costcoGraphqlRequest(S: ResolvedScrape): { url: string; headers: HeaderTemplate } {
  const headers = parseHeaderTemplate(S.labels.graphqlHeaders)
    ?? parseHeaderTemplate(BUNDLED_SCRAPE_CONFIG.sites.costco?.labels.graphqlHeaders)
    ?? [];
  return { url: S.url('graphql', COSTCO_DOMAIN), headers };
}

/**
 * Runs in the page's MAIN world: XHR like Costco's own app (fetch gets 401, XHR gets 200).
 * Headers are set in the template's order with {token}, {clientId} and {uuid} filled in.
 */
export function inPageCostcoGraphql(url: string, headers: [string, string][], token: string, clientId: string, body: string): Promise<{ ok: boolean; status: number; text: string }> {
  return new Promise(resolve => {
    if (!url) { resolve({ ok: false, status: 0, text: 'no GraphQL address' }); return; }
    const xhr = new XMLHttpRequest();
    xhr.open('POST', url);
    let uuid = '';
    const fill = (v: string) => v.replace(/\{(token|clientId|uuid)\}/g, (_m, k: string) => {
      if (k === 'token') return token;
      if (k === 'clientId') return clientId;
      if (!uuid) uuid = crypto.randomUUID();
      return uuid;
    });
    for (const [name, value] of headers) xhr.setRequestHeader(name, fill(value));
    xhr.onload = () => resolve({ ok: xhr.status < 400, status: xhr.status, text: xhr.responseText });
    xhr.onerror = () => resolve({ ok: false, status: 0, text: 'network error' });
    xhr.send(body);
  });
}

export interface DateFilterOptions {
  selector: string;
  optionPattern: string;
  waitMs: number;
  pollMs: number;
  pauseMs: number;
}

/** The date-filter data for inPageCycleDateFilter, from the config. */
export function dateFilterOptions(S: ResolvedScrape): DateFilterOptions {
  return {
    selector: S.selectors.dateFilter ?? '',
    optionPattern: S.regex('dateFilterOption').source,
    waitMs: S.timeoutsMs.dateFilterWaitMs ?? 8000,
    pollMs: Math.max(1, S.timeoutsMs.dateFilterPollMs ?? 200),
    pauseMs: S.timeoutsMs.dateFilterPauseMs ?? 400,
  };
}

/**
 * Runs in the page's MAIN world: selects each date period in the orders page's
 * filter back to sinceDate, waiting for the interceptor to capture each page
 * (window.__costcoAllOrders grows) before moving on. Returns how many were selected.
 */
export async function inPageCycleDateFilter(sinceDate: string, o: DateFilterOptions): Promise<number> {
  const MONTHS: Record<string, number> = {
    january: 0, february: 1, march: 2, april: 3, may: 4, june: 5,
    july: 6, august: 7, september: 8, october: 9, november: 10, december: 11,
  };

  const since = new Date(sinceDate);

  let sel: HTMLSelectElement | null = null;
  let optionRe: RegExp;
  try {
    sel = document.querySelector(o.selector) as HTMLSelectElement | null;
    optionRe = new RegExp(o.optionPattern);
  } catch { console.log('[CST-MAIN] bad date filter config'); return 0; }
  if (!sel || !sel.options) { console.log('[CST-MAIN] date select not found'); return 0; }

  // The first period is already loaded on page load — start from index 1
  let clicked = 0;
  for (let i = 1; i < sel.options.length; i++) {
    const text = sel.options[i].text.trim(); // e.g. "2025 September - November"
    const m = text.match(optionRe);
    if (!m) continue;

    const year = parseInt(m[1]);
    const endMonthIdx = MONTHS[(m[3] ?? '').toLowerCase()];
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

    // Wait for the interceptor to capture a new page
    await new Promise<void>(resolve => {
      let waited = 0;
      const interval = setInterval(() => {
        waited += o.pollMs;
        const current = (window as unknown as Record<string, unknown>).__costcoAllOrders as unknown[] | undefined;
        if ((current?.length ?? 0) > beforeLen || waited >= o.waitMs) {
          clearInterval(interval);
          resolve();
        }
      }, o.pollMs);
    });

    await new Promise(r => setTimeout(r, o.pauseMs)); // brief pause between selections
  }

  console.log('[CST-MAIN] date cycling done, clicked', clicked, 'periods');
  return clicked;
}

// ── The interceptor's data (MAIN world, document_start) ──

/** What the MAIN-world interceptor matches and reads. Header names are lower case. */
export interface CaptureConfig {
  apiHost: string;
  graphqlPath: string;
  authHeader: string;
  clientIdHeader: string;
  orderListKey: string;
  orderDetailsKey: string;
  receiptsKey: string;
  /** The order number's field in an order-details record (the key it is stored under). */
  orderNumberField: string;
  /** A receipt's id field (list entries and details are matched on it). */
  receiptIdField: string;
}

const CAPTURE_KEYS: (keyof CaptureConfig)[] = ['apiHost', 'graphqlPath', 'authHeader', 'clientIdHeader', 'orderListKey', 'orderDetailsKey', 'receiptsKey', 'orderNumberField', 'receiptIdField'];

/** Asks the isolated-world bridge to post the capture config again (the interceptor may start after its first post). */
export const CAPTURE_CONFIG_REQUEST = '__rtCostcoCaptureConfigRequest';

/** The message key the isolated-world bridge posts the capture config under. */
export const CAPTURE_CONFIG_MESSAGE = '__rtCostcoCaptureConfig';

export function captureConfig(S: ResolvedScrape): CaptureConfig {
  return {
    apiHost: S.urls.apiHost ?? '',
    graphqlPath: S.urls.graphqlPath ?? '',
    authHeader: (S.labels.authHeader ?? '').toLowerCase(),
    clientIdHeader: (S.labels.clientIdHeader ?? '').toLowerCase(),
    orderListKey: S.labels.orderListKey ?? '',
    orderDetailsKey: S.labels.orderDetailsKey ?? '',
    receiptsKey: S.labels.receiptsKey ?? '',
    orderNumberField: S.labels.detailOrderNumberField ?? '',
    receiptIdField: S.labels.receiptIdField ?? '',
  };
}

/** A capture config posted to the page, or null unless every field is a short non-empty string. */
export function readCaptureConfig(raw: unknown): CaptureConfig | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as Record<string, unknown>;
  const out = {} as CaptureConfig;
  for (const k of CAPTURE_KEYS) {
    const v = r[k];
    if (typeof v !== 'string' || !v || v.length > 200) return null;
    out[k] = k === 'authHeader' || k === 'clientIdHeader' ? v.toLowerCase() : v;
  }
  return out;
}
