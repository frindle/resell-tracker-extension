import { extractDestParam, scrubUrl } from './scrubLink.ts';
import { aftershipTarget } from './carrierLink.ts';

// Buying-group sites whose outbound deal links go straight to the clean merchant page. The content script only rewrites where a click goes: it reads no
// page data (Cash Out Kings' terms forbid scraping).

export type GroupKey = 'bfmr' | 'bg' | 'bigsky' | 'cok';

export interface GroupSite {
  key: GroupKey;
  label: string;
  /** Registrable domain; this and its subdomains are "the group's own site". */
  domain: string;
  note?: string;
}

export const GROUP_SITES: GroupSite[] = [
  { key: 'bfmr', label: 'BFMR', domain: 'bfmr.com' },
  { key: 'bg', label: 'BuyingGroup', domain: 'buyinggroup.com' },
  { key: 'bigsky', label: 'Big Sky Buyers', domain: 'bigskybuyers.com' },
  { key: 'cok', label: 'Cash Out Kings', domain: 'thecashoutkings.com', note: 'Only redirects your clicks; reads and sends nothing from the page.' },
];

export const GROUP_LINKS_KEY = 'groupLinkSites';
export type GroupLinkSettings = Partial<Record<GroupKey, boolean>>;

/** Every site is off until switched on in Settings (that also asks for the site permission). */
export function isGroupEnabled(s: GroupLinkSettings | undefined, key: GroupKey): boolean {
  return s?.[key] === true;
}

export function originsForGroup(site: GroupSite): string[] {
  return [`https://*.${site.domain}/*`, `https://${site.domain}/*`];
}

export function siteForHost(hostname: string): GroupSite | null {
  const h = hostname.toLowerCase();
  return GROUP_SITES.find(s => h === s.domain || h.endsWith('.' + s.domain)) ?? null;
}

// Social / chat / support links on the group sites are not deals.
const NON_DEAL_DOMAINS = [
  'facebook.com', 'twitter.com', 'x.com', 'instagram.com', 'youtube.com', 'discord.com', 'discord.gg',
  'tiktok.com', 'linkedin.com', 't.me', 'telegram.org', 'reddit.com',
  'paypal.com', 'stripe.com', 'zendesk.com', 'intercom.io', 'cloudflare.com', 'recaptcha.net',
];

function hostIs(host: string, domain: string): boolean {
  return host === domain || host.endsWith('.' + domain);
}

// Package tracking is not a deal: these links are never scrubbed or sent to the tracker.
const TRACKING_DOMAINS = [
  'aftership.com', 'ups.com', 'usps.com', 'fedex.com', 'dhl.com', 'ontrac.com', 'lasership.com', 'lso.com',
  '17track.net', 'parcelsapp.com', 'narvar.com', 'route.com', 'parcelmonitor.com', 'track.amazon.com',
  'pitneybowes.com', 'pkgtrack.com', 'ordertracking.com',
];

export function isTrackingHost(host: string): boolean {
  const h = host.toLowerCase();
  return TRACKING_DOMAINS.some(d => hostIs(h, d));
}

function isDealHost(host: string, trackerHost?: string): boolean {
  if (isTrackingHost(host)) return false;
  if (trackerHost && host === trackerHost.toLowerCase()) return false;
  if (GROUP_SITES.some(s => hostIs(host, s.domain))) return false;
  return !NON_DEAL_DOMAINS.some(d => hostIs(host, d));
}

/**
 * True for an http(s) link that leaves the group's own site and is not obviously social or support.
 * A same-site link also counts when it wraps a retailer URL in a destination param (e.g. /out?url=https://...).
 */
export function isOutboundDealLink(href: string, site: GroupSite, trackerHost?: string): boolean {
  let u: URL;
  try { u = new URL(href); } catch { return false; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return false;
  const host = u.hostname.toLowerCase();
  if (hostIs(host, site.domain)) {
    const dest = extractDestParam(u);
    if (!dest) return false;
    try { return isDealHost(new URL(dest).hostname.toLowerCase(), trackerHost); } catch { return false; }
  }
  return isDealHost(host, trackerHost);
}

/** True for a link to a tracking page (any carrier or aggregator), on or off the group site. */
export function isTrackingLink(href: string): boolean {
  try { return isTrackingHost(new URL(href).hostname); } catch { return false; }
}

/** An AfterShip link whose number matches a carrier: that carrier's tracking page. Anything else: null (leave the link alone). */
export function trackingRewrite(href: string): string | null {
  try {
    const h = new URL(href).hostname.toLowerCase();
    return h === 'aftership.com' || h.endsWith('.aftership.com') ? aftershipTarget(href) : null;
  } catch { return null; }
}

// Shorteners whose target only the network knows; the tracker resolves them.
const SHORTLINK_HOSTS = new Set(['ftc.cash', 'amzn.to', 'a.co', 'bit.ly', 'tinyurl.com']);

/** The scrubbed merchant link for a clicked deal link, and whether the tracker must resolve it (still a shortener after the local scrub). */
export function dealDestination(href: string): { url: string; resolve: boolean } {
  const url = scrubUrl(href) ?? href;
  let host = '';
  try { host = new URL(url).hostname.toLowerCase(); } catch { /* not a url */ }
  return { url, resolve: SHORTLINK_HOSTS.has(host) };
}
