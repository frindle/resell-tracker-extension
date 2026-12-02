// What the MAIN-world Costco interceptor keeps from the page's own API calls,
// as pure functions over the page's window object so tests can run them. The
// names it matches (API host, GraphQL path, header names, response keys) come
// from the capture config (scrape-config costco entries).
import type { CaptureConfig } from './costcoPage.ts';

type Rec = Record<string, unknown>;

export interface CapturedAuth { token: string; clientId: string; allHeaders: Record<string, string> }

/** The bearer token and client id on a request to the API host (header names lower case), or null. */
export function pickAuth(url: string, headers: Record<string, string>, cfg: CaptureConfig): CapturedAuth | null {
  if (!url.includes(cfg.apiHost)) return null;
  const auth = headers[cfg.authHeader] ?? headers['authorization'] ?? '';
  const clientId = headers[cfg.clientIdHeader] ?? '';
  if (auth.startsWith('Bearer ') && clientId) return { token: auth.slice(7), clientId, allHeaders: { ...headers } };
  return null;
}

/** A response worth reading: the API host's GraphQL endpoint. */
export function isGraphqlUrl(url: string, cfg: CaptureConfig): boolean {
  return url.includes(cfg.apiHost) && url.includes(cfg.graphqlPath);
}

// The order details page's own response (SYNC_COSTCO_ORDER reads it), keyed
// by order number digits. A query we send ourselves gets a 401 from Costco's
// bot checks, so only the page's own response is used.
function captureOrderDetails(w: Rec, data: unknown, cfg: CaptureConfig) {
  try {
    const od = ((data as Rec)?.data as Rec | undefined)?.[cfg.orderDetailsKey];
    if (!od) return;
    const byNumber = (w.__costcoOrderDetails as Rec) ?? {};
    for (const o of Array.isArray(od) ? od : [od]) {
      const key = String((o as Rec)?.[cfg.orderNumberField] ?? '').replace(/\D/g, '');
      if (key) byNumber[key] = o;
    }
    w.__costcoOrderDetails = byNumber;
  } catch { /* never break the page */ }
}

// The page's own order-list response. `__costcoListSeen` is set whenever the
// response arrives, even with an empty list, so the run can tell a signed-in
// account with no orders from a page that never loaded.
function captureOrderList(w: Rec, data: unknown, cfg: CaptureConfig, log: (...a: unknown[]) => void) {
  try {
    const pages = ((data as Rec)?.data as Rec | undefined)?.[cfg.orderListKey];
    if (pages == null) return;
    w.__costcoListSeen = true;
    if (Array.isArray(pages)) {
      const existing = (w.__costcoAllOrders as unknown[]) ?? [];
      for (const page of pages) existing.push(page);
      w.__costcoAllOrders = existing;
      log('[CST-INT] accumulated orders, total pages:', existing.length);
    }
  } catch { /* never break the page */ }
}

// Warehouse receipts: a list response adds new ids only; a one-receipt
// (detail) response replaces its list entry and is kept as the detail.
function captureReceipts(w: Rec, data: unknown, cfg: CaptureConfig, log: (...a: unknown[]) => void, tag: string) {
  const rc = ((data as Rec)?.data as Rec | undefined)?.[cfg.receiptsKey] as { receipts?: Rec[] } | undefined;
  if (!rc) return;
  const id = cfg.receiptIdField;
  const receipts = rc.receipts ?? [];
  const list = (w.__costcoReceiptList as Rec[]) ?? [];
  const details = (w.__costcoReceiptDetails as Record<string, Rec>) ?? {};
  if (receipts.length > 1) {
    for (const r of receipts) {
      if (r[id] && !list.find((x) => x[id] === r[id])) list.push(r);
    }
    log(`[CST-INT] ${tag}accumulated receipts, total:`, list.length);
  } else if (receipts.length === 1 && receipts[0]?.[id]) {
    const r = receipts[0];
    const bc = r[id] as string;
    const idx = list.findIndex((x) => x[id] === bc);
    if (idx >= 0) list[idx] = r; else list.push(r);
    details[bc] = r;
    log(`[CST-INT] ${tag}stored receipt detail for`, bc);
  }
  w.__costcoReceiptList = list;
  w.__costcoReceiptDetails = details;
}

/** Everything kept from one GraphQL response body (already parsed). `tag` only marks the log lines. */
export function captureGraphqlResponse(w: Rec, data: unknown, cfg: CaptureConfig, log: (...a: unknown[]) => void = () => {}, tag = ''): void {
  captureOrderDetails(w, data, cfg);
  captureOrderList(w, data, cfg, log);
  captureReceipts(w, data, cfg, log, tag);
}
