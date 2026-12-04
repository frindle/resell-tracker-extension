import { siteForHost } from './groupLinks.ts';

// "Use a portal here": a small banner on a retailer site the tracker has a portal rate for. This file is the
// pure part (what counts as a retailer, when the banner stays away, the per-host rate cache, the 24 hour
// "Not now"). The content script (src/content/portal-nudge.ts) only draws the banner and reports clicks; it
// reads nothing from the retailer page except the address and the referrer the browser already shows it.

export const PORTAL_NUDGE_KEY = 'portalNudge';
export const NUDGE_CACHE_KEY = 'portalNudgeCache';
export const NUDGE_SNOOZE_KEY = 'portalNudgeSnooze';
export const NUDGE_SKIP_TABS_KEY = 'portalNudgeSkipTabs';

export const CACHE_TTL_MS = 6 * 60 * 60 * 1000;
/** A failed lookup (tracker down, bad answer) is not asked again at once; a 404 is a real answer and keeps the full TTL. */
export const ERROR_TTL_MS = 10 * 60 * 1000;
export const SNOOZE_MS = 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 200;

/** Retailers the banner can run on. Only these sites ever get the script or the optional host permission. */
export const RETAILER_DOMAINS = [
  'amazon.com', 'walmart.com', 'target.com', 'bestbuy.com', 'homedepot.com', 'lowes.com', 'costco.com',
  'staples.com', 'officedepot.com', 'macys.com', 'kohls.com', 'newegg.com', 'dell.com', 'samsclub.com',
  'bhphotovideo.com', 'gamestop.com',
];

export function originsForRetailers(domains: string[] = RETAILER_DOMAINS): string[] {
  return domains.flatMap(d => [`https://*.${d}/*`, `https://${d}/*`]);
}

const hostIs = (host: string, domain: string) => host === domain || host.endsWith('.' + domain);

export function retailerForHost(hostname: string, domains: string[] = RETAILER_DOMAINS): string | null {
  const h = hostname.toLowerCase();
  return domains.find(d => hostIs(h, d)) ?? null;
}

/** The key a site's cache and snooze entries are kept under: lower-case, no leading "www.". */
export function siteKey(hostname: string): string {
  return hostname.toLowerCase().replace(/^www\./, '');
}

// ── When the banner stays away ───────────────────────────────────────────────

/** Query parameters the affiliate networks add to a retailer address on a portal click. */
const CLICK_PARAMS = [
  'irclickid', 'ranmid', 'raneaid', 'ransiteid', 'cjevent', 'cjdata', 'awc', 'clickid', 'sscid', 'afsrc',
  'tduid', 'ef_id', 'mbid', 'pjatid', 'pjid',
];
/** Portal sites a visit can come from. A tab that arrives from one already has its click. */
const PORTAL_DOMAINS = [
  'rakuten.com', 'ebates.com', 'topcashback.com', 'befrugal.com', 'capitaloneshopping.com', 'retailmenot.com',
  'upromise.com', 'mypoints.com', 'swagbucks.com', 'ibotta.com', 'fatwallet.com', 'cashbackmonitor.com',
];

export interface SuppressInput {
  /** The retailer page's address. */
  url: string;
  /** document.referrer ('' when none). */
  referrer: string;
  trackerHost?: string;
  /** The tab was opened from the tracker's /go page or a rewritten buying-group link. */
  skipTab?: boolean;
}

export type SuppressReason = 'opened-via-link' | 'from-tracker' | 'from-group-site' | 'from-portal' | 'click-params';

/** Why the banner must not show here, or null when it may. A reason other than null also marks the tab (the whole visit is a portal visit). */
export function suppressReason(i: SuppressInput): SuppressReason | null {
  if (i.skipTab) return 'opened-via-link';
  let ref: string | null = null;
  try { ref = i.referrer ? new URL(i.referrer).hostname.toLowerCase() : null; } catch { ref = null; }
  if (ref) {
    if (i.trackerHost && ref === i.trackerHost.toLowerCase()) return 'from-tracker';
    if (siteForHost(ref)) return 'from-group-site';
    if (PORTAL_DOMAINS.some(d => hostIs(ref!, d))) return 'from-portal';
  }
  try {
    const u = new URL(i.url);
    for (const k of u.searchParams.keys()) if (CLICK_PARAMS.includes(k.toLowerCase())) return 'click-params';
  } catch { /* an unparsable address has no params */ }
  return null;
}

// ── The tracker's answer ─────────────────────────────────────────────────────

export interface ForHost { merchant: string; portal: string; rate: string }

/** GET /api/portal-rates/for-host -> {merchant, best:{portal, rate, clickUrl|null}, goUrl, asOf}; anything else is no rate. */
export function parseForHost(body: unknown): ForHost | null {
  const b = (body && typeof body === 'object' ? body : {}) as { merchant?: unknown; best?: { portal?: unknown; rate?: unknown } | null };
  const portal = typeof b.best?.portal === 'string' ? b.best.portal.trim() : '';
  const rate = typeof b.best?.rate === 'string' ? b.best.rate.trim() : (typeof b.best?.rate === 'number' ? String(b.best.rate) : '');
  if (!portal || !rate) return null;
  return { merchant: typeof b.merchant === 'string' ? b.merchant : '', portal: portal.slice(0, 60), rate: rate.slice(0, 30) };
}

export interface CacheEntry { at: number; ttl: number; value: ForHost | null }
export type ForHostCache = Record<string, CacheEntry>;

export interface ForHostDeps {
  now: () => number;
  readCache: () => Promise<ForHostCache>;
  writeCache: (c: ForHostCache) => Promise<void>;
  /** The tracker's answer: status and parsed body (null when none). Throws when the tracker cannot be reached. */
  fetchForHost: (host: string) => Promise<{ status: number; body: unknown }>;
}

/** The best portal rate for a host: cached 6 hours (404s too), failures 10 minutes. Never throws. */
export async function lookupForHost(host: string, d: ForHostDeps): Promise<ForHost | null> {
  const key = siteKey(host);
  const now = d.now();
  let cache: ForHostCache = {};
  try { cache = await d.readCache(); } catch { /* an unreadable cache is an empty one */ }
  const hit = cache[key];
  if (hit && now - hit.at < hit.ttl) return hit.value;
  let value: ForHost | null = null;
  let ttl = CACHE_TTL_MS;
  try {
    const r = await d.fetchForHost(key);
    if (r.status === 200) value = parseForHost(r.body);
    else if (r.status !== 404) ttl = ERROR_TTL_MS;
  } catch { ttl = ERROR_TTL_MS; }
  const next: ForHostCache = {};
  for (const [k, e] of Object.entries(cache)) if (now - e.at < e.ttl) next[k] = e;
  next[key] = { at: now, ttl, value };
  const keys = Object.keys(next);
  if (keys.length > MAX_ENTRIES) for (const k of keys.sort((a, b) => next[a].at - next[b].at).slice(0, keys.length - MAX_ENTRIES)) delete next[k];
  try { await d.writeCache(next); } catch { /* best-effort */ }
  return value;
}

// ── "Not now" ────────────────────────────────────────────────────────────────

export type Snoozes = Record<string, number>;

export function isSnoozed(s: Snoozes, host: string, now: number): boolean {
  return (s[siteKey(host)] ?? 0) > now;
}

/** The snoozes with `host` hidden for 24 hours from `now`; spent ones dropped. */
export function snoozeHost(s: Snoozes, host: string, now: number): Snoozes {
  const out: Snoozes = {};
  for (const [k, until] of Object.entries(s)) if (until > now) out[k] = until;
  out[siteKey(host)] = now + SNOOZE_MS;
  return out;
}

// ── Putting it together ──────────────────────────────────────────────────────

export interface NudgeDeps extends ForHostDeps {
  enabled: () => Promise<boolean>;
  trackerHost: () => Promise<string | undefined>;
  isSkipTab: (tabId: number) => Promise<boolean>;
  markSkipTab: (tabId: number) => Promise<void>;
  readSnoozes: () => Promise<Snoozes>;
}

export type NudgeAnswer = { show: false } | { show: true; host: string; portal: string; rate: string };

/**
 * What a retailer page's content script is told. `pageUrl` is the address of the tab the browser reports (not
 * what the page says), `referrer` is the page's document.referrer. Never throws; every doubt is "don't show".
 */
export async function decideNudge(
  req: { tabId: number | undefined; pageUrl: string | undefined; referrer: string },
  d: NudgeDeps,
): Promise<NudgeAnswer> {
  const no: NudgeAnswer = { show: false };
  try {
    if (req.tabId == null || !req.pageUrl) return no;
    let host: string;
    try { const u = new URL(req.pageUrl); if (u.protocol !== 'https:') return no; host = u.hostname.toLowerCase(); } catch { return no; }
    if (!retailerForHost(host)) return no;
    if (!(await d.enabled())) return no;
    const reason = suppressReason({ url: req.pageUrl, referrer: req.referrer, trackerHost: await d.trackerHost(), skipTab: await d.isSkipTab(req.tabId) });
    if (reason) { await d.markSkipTab(req.tabId); return no; }
    if (isSnoozed(await d.readSnoozes(), host, d.now())) return no;
    const found = await lookupForHost(host, d);
    return found ? { show: true, host: siteKey(host), portal: found.portal, rate: found.rate } : no;
  } catch { return no; }
}

/** The tracker's portal page for the page the person is on. */
export function nudgeGoUrl(trackerBase: string, pageUrl: string): string {
  return `${trackerBase.trim().replace(/\/+$/, '')}/go?url=${encodeURIComponent(pageUrl)}&src=ext`;
}
