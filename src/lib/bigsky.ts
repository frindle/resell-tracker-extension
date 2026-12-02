// Big Sky Buyers: the two tRPC lists the sync reads with the signed-in
// session, and the grouping it sends to the tracker. The address template,
// procedure names, batch input, result path and field names are scrape-config
// data (the bigsky entry); requests stay on bigskybuyers.com (url() checks).
import { readPath, type ResolvedScrape } from './scrapeConfig.ts';

export const BIGSKY_DOMAIN = 'bigskybuyers.com';

export interface SyncGroup {
  trackingNumber: string;
  itemDescription: string;
  salePrice: number;
  scanDate: string;
  paymentDate: string | null;
}

type Rec = Record<string, unknown>;
type FetchFn = (url: string, init: RequestInit) => Promise<{ ok: boolean; status: number; json(): Promise<unknown> }>;

/** The address of one batched tRPC query (urls.trpc with the procedure and the encoded batch input). */
export function trpcUrl(S: ResolvedScrape, procedureLabel: string): string {
  return S.url('trpc', BIGSKY_DOMAIN, {
    procedure: S.labels[procedureLabel] ?? '',
    input: encodeURIComponent(S.labels.batchInput ?? ''),
  });
}

/** One tRPC list, read with the page's session (credentials included). Throws on an error status or a shape it does not know. */
export async function fetchTrpcList(S: ResolvedScrape, procedureLabel: string, fetchFn: FetchFn): Promise<Rec[]> {
  const url = trpcUrl(S, procedureLabel);
  if (!url) throw new Error('BigSky tRPC address is not on bigskybuyers.com');
  const res = await fetchFn(url, { credentials: 'include' });
  if (!res.ok) throw new Error(`BigSky tRPC error ${res.status}`);
  const json = await res.json();
  const items = readPath(json, S.labels.resultPath ?? '');
  if (!Array.isArray(items)) throw new Error('Unexpected BigSky tRPC response shape');
  return items as Rec[];
}

function normalize(n: string): string {
  return n.replace(/\D/g, '');
}

/** Scan rows grouped by tracking number (digits only): summed line totals, the latest payment date. */
export function groupByTracking(items: Rec[], S: ResolvedScrape): SyncGroup[] {
  const L = S.labels;
  const map = new Map<string, SyncGroup>();
  for (const item of items) {
    const trackingNumber = item[L.scanTrackingField] as string;
    const paymentDate = item[L.scanPaidField] as string | null;
    const key = normalize(trackingNumber) || trackingNumber;
    if (!map.has(key)) {
      map.set(key, {
        trackingNumber,
        itemDescription: item[L.scanItemField] as string,
        salePrice: 0,
        scanDate: item[L.scanDateField] as string,
        paymentDate,
      });
    }
    const g = map.get(key)!;
    g.salePrice += parseFloat(item[L.scanTotalField] as string) || 0;
    // Use latest paymentDate
    if (paymentDate && (!g.paymentDate || paymentDate > g.paymentDate)) g.paymentDate = paymentDate;
  }
  return Array.from(map.values());
}

/** The tracking numbers of the submitted-but-not-checked-in rows. */
export function notCheckedInNumbers(rows: Rec[], S: ResolvedScrape): string[] {
  return rows.map(r => r[S.labels.notCheckedInTrackingField] as string);
}
