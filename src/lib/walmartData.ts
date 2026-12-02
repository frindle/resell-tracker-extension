// Reads a Walmart order out of the order page's __NEXT_DATA__ JSON. Every path
// and key is scrape-config data (walmart labels): nextDataOrderPath,
// groupsKeyPrefix, groupAddressPath, groupItemNamePath, grandTotalPath, and the
// script-block markers that say a <script> may hold order JSON.
import { readPath, type ResolvedScrape } from './scrapeConfig.ts';

type Rec = Record<string, unknown>;

/** The order object in parsed __NEXT_DATA__, or null. */
export function nextDataOrder(nd: unknown, S: ResolvedScrape): Rec | null {
  return (readPath(nd, S.labels.nextDataOrderPath ?? '') as Rec | undefined) ?? null;
}

/** The first fulfilment group (under the versioned key, e.g. groups_2101), or null. */
export function firstGroup(order: Rec, S: ResolvedScrape): Rec | null {
  const groupsKey = Object.keys(order).find(k => k.startsWith(S.labels.groupsKeyPrefix));
  return groupsKey ? (order[groupsKey] as unknown[])?.[0] as Rec : null;
}

/** The group's delivery address line, or ''. */
export function groupAddress(group: Rec | null, S: ResolvedScrape): string {
  const a = readPath(group, S.labels.groupAddressPath ?? '');
  return a ? String(a) : '';
}

/** The group's first item name, if any. */
export function groupItemName(group: Rec | null, S: ResolvedScrape): string | undefined {
  return readPath(group, S.labels.groupItemNamePath ?? '') as string | undefined;
}

/** The order's grand total, or null when it has none. */
export function orderGrandTotal(order: Rec, S: ResolvedScrape): number | null {
  const v = readPath(order, S.labels.grandTotalPath ?? '');
  return v != null ? Number(v) : null;
}

/** A <script> block worth parsing: it mentions one of the order markers. */
export function hasOrderMarker(script: string, S: ResolvedScrape): boolean {
  return S.list('scriptMarkers').some(m => script.includes(m));
}
