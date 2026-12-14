// SCRAPE_MGCP (Uber eGift cards): the pure parts, for tests. The tab-driving code is in
// src/background/mgcpRun.ts. Card numbers, PINs and the link (it is a secret) never go in a
// result, error or log.

/** Uber's gift link page; the card page itself (egift.activationspot.com) is reached from it by a click. */
const HOSTS = ['uber.com', 'www.uber.com'];

/** Same rules as the tracker's parseMgcpLink for Uber: https, exact host, no credentials, a query token. */
export function isAllowedMgcpLink(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  return u.protocol === 'https:' && HOSTS.includes(u.hostname.toLowerCase()) && u.pathname === '/gifts/redeem'
    && !u.username && !u.password && u.search.length > 1;
}

/** The pending links in a GET /api/extension/mgcp reply. */
export function pendingMgcpLinks(body: unknown): { id: number; link: string }[] {
  const links = (body as { links?: unknown } | null)?.links;
  if (!Array.isArray(links)) return [];
  const out: { id: number; link: string }[] = [];
  for (const l of links as { id?: unknown; status?: unknown; link?: unknown }[]) {
    if (l && l.status === 'pending' && Number.isInteger(l.id) && typeof l.link === 'string') out.push({ id: l.id as number, link: l.link });
  }
  return out;
}

/** What the card page's elements read: #cardNumber2, #pinContainer, #value and the document title. */
export type UberCardText = { number: string; pin: string; value: string; title: string };

/** Merchant (title minus a trailing "eGift Card", like the sidecar's uberCardMeta), value, number and PIN; null if any is missing. */
export function parseUberCard(t: UberCardText): { merchant: string; value: number; cardNumber: string; pin: string | null } | null {
  const m = /^\s*(?:one\s*4\s*all\s+)?(.+?)\s+e-?gift\s*card\s*$/i.exec(String(t.title || ''));
  const merchant = m ? m[1].replace(/\s+/g, ' ').trim() : '';
  const value = Number(String(t.value || '').replace(/[^0-9.]/g, ''));
  const cardNumber = String(t.number || '').replace(/\s+/g, '');
  const pin = String(t.pin || '').replace(/^\s*pin\s*:?/i, '').replace(/\s+/g, '') || null;
  return merchant && cardNumber && Number.isFinite(value) && value > 0 ? { merchant, value, cardNumber, pin } : null;
}
