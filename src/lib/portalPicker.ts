import { isTrackingHost, siteForHost } from './groupLinks.ts';

// The portal picker: a small overlay on the merchant tab the extension opened from a buying-group deal click.
// This file is the pure part (which tabs get it, reading the tracker's answer). Nothing here runs on ordinary
// browsing: only tabs the group-link click opened are ever marked.

export const GROUP_TABS_KEY = 'groupDealTabs';
/** A marked tab that has not finished loading within this long is forgotten. */
export const GROUP_TAB_TTL_MS = 10 * 60 * 1000;

export type GroupTabs = Record<string, number>;

/** The marks still alive at `now`. */
export function liveGroupTabs(tabs: GroupTabs | undefined, now: number): GroupTabs {
  const out: GroupTabs = {};
  for (const [k, at] of Object.entries(tabs ?? {})) if (now - at < GROUP_TAB_TTL_MS) out[k] = at;
  return out;
}

/** Whether a marked tab that finished loading `url` gets the picker: https, not a tracking page, not a group or tracker page. */
export function pickerDue(markedAt: number | undefined, url: string | undefined, now: number, trackerHost?: string): boolean {
  if (markedAt === undefined || now - markedAt >= GROUP_TAB_TTL_MS || !url) return false;
  let u: URL;
  try { u = new URL(url); } catch { return false; }
  if (u.protocol !== 'https:') return false;
  const h = u.hostname.toLowerCase();
  return !isTrackingHost(h) && !siteForHost(h) && !(trackerHost && h === trackerHost.toLowerCase());
}

export interface PickerRow { portal: string; rate: string; link: string | null; age: string }
export interface PickerData { merchant: string; rows: PickerRow[] }

export function rateAge(ratesAt: unknown, now: number): string {
  const t = typeof ratesAt === 'string' ? Date.parse(ratesAt) : NaN;
  if (isNaN(t)) return 'age unknown';
  const d = Math.floor((now - t) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? '1 day old' : `${d} days old`;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');

/** GET /api/portal-rates/for-host -> {merchant, rates:[{portal, rate, clickUrl, ratesAt}]}. Only the tracker's own list (already best first, ignored portals dropped) is shown; an old tracker without `rates` gives null. */
export function parsePickerData(body: unknown, now: number): PickerData | null {
  const b = (body && typeof body === 'object' ? body : {}) as { merchant?: unknown; rates?: unknown };
  if (!Array.isArray(b.rates)) return null;
  const rows: PickerRow[] = [];
  for (const r of b.rates.slice(0, 20)) {
    const x = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    const portal = str(x.portal, 60), rate = str(x.rate, 30);
    if (!portal || !rate) continue;
    let link: string | null = null;
    try { const u = new URL(String(x.clickUrl)); if (u.protocol === 'https:' || u.protocol === 'http:') link = u.toString(); } catch { /* no saved link */ }
    rows.push({ portal, rate, link, age: rateAge(x.ratesAt, now) });
  }
  return rows.length ? { merchant: str(b.merchant, 80), rows } : null;
}
