import { cbmPortalUrl, cbmStoreUrl } from './cbmParse.ts';
import { isTrackingHost, siteForHost } from './groupLinks.ts';
import type { ResolvedScrape } from './scrapeConfig.ts';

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

/** `link` is '' only when no address could be built. */
export interface PickerRow { portal: string; rate: string; note: string; link: string }
/** `updated` is the newest rate's age; `storeLink` the merchant's page on Cashback Monitor ('' when none). */
export interface PickerData { merchant: string; updated: string; storeLink: string; rows: PickerRow[] }

/** "1% (10%*)" -> "1%" and a plain note. Cashback Monitor's marks: * = a rate for some members only, ** = the most one order pays. */
export function splitRate(text: string): { rate: string; note: string } {
  const m = text.match(/^(.*\S)\s*\(([^()*]+)(\*{0,2})\)$/);
  if (!m) return { rate: text, note: '' };
  const [, rate, inner, stars] = m;
  return { rate, note: stars === '**' ? `${inner} max per order` : stars ? `${inner} for new or subscribed members` : inner };
}

export function rateAge(ratesAt: unknown, now: number): string {
  const t = typeof ratesAt === 'string' ? Date.parse(ratesAt) : NaN;
  if (isNaN(t)) return 'age unknown';
  const d = Math.floor((now - t) / 86_400_000);
  return d <= 0 ? 'today' : d === 1 ? '1 day old' : `${d} days old`;
}

const str = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : typeof v === 'number' ? String(v) : '');

const httpLink = (v: unknown): string => {
  try { const u = new URL(String(v)); return u.protocol === 'https:' || u.protocol === 'http:' ? u.toString() : ''; } catch { return ''; }
};

/**
 * GET /api/portal-rates/for-host -> {merchant, rates:[{portal, rate, clickUrl, ratesAt}]}. Only the tracker's own list
 * (already best first, ignored portals dropped) is shown, without rates of zero; an old tracker without `rates` shows
 * nothing. A saved link wins; every other portal gets Cashback Monitor's link to it.
 */
export function parsePickerData(body: unknown, now: number, S: ResolvedScrape): PickerData | null {
  const b = (body && typeof body === 'object' ? body : {}) as { merchant?: unknown; rates?: unknown };
  if (!Array.isArray(b.rates)) return null;
  const merchant = str(b.merchant, 80);
  const kept = b.rates.map(r => {
    const x = (r && typeof r === 'object' ? r : {}) as Record<string, unknown>;
    return { portal: str(x.portal, 60), text: str(x.rate, 40), clickUrl: x.clickUrl, ratesAt: x.ratesAt };
  }).filter(r => r.portal && /[1-9]/.test(r.text)).slice(0, 20);
  if (!kept.length) return null;
  const newest = kept.map(r => r.ratesAt).filter(t => typeof t === 'string' && !isNaN(Date.parse(t))).sort((x, y) => Date.parse(y as string) - Date.parse(x as string))[0];
  const updated = rateAge(newest, now);
  const rows = kept.map(r => {
    const { rate, note } = splitRate(r.text);
    const age = rateAge(r.ratesAt, now);
    return {
      portal: r.portal, rate,
      note: [note, age === updated ? '' : age].filter(Boolean).join(', '),
      link: httpLink(r.clickUrl) || cbmPortalUrl(r.portal, merchant, S),
    };
  });
  return { merchant, updated, storeLink: cbmStoreUrl(merchant, S), rows };
}
