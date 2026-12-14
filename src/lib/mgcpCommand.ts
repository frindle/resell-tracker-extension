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

/** An Amazon eGift page (the owner's signed-in Amazon shows the code): https, www.amazon.com, /gc/n/<id>, no credentials. */
export function isAmazonGiftLink(raw: unknown): boolean {
  if (typeof raw !== 'string') return false;
  let u: URL;
  try { u = new URL(raw); } catch { return false; }
  return u.protocol === 'https:' && u.hostname.toLowerCase() === 'www.amazon.com' && /^\/gc\/n\/[A-Za-z0-9_-]{6,64}$/.test(u.pathname) && !u.username && !u.password;
}

export type PendingLink = { id: number; link: string; merchant?: string; value?: number };

/** The pending links in a GET /api/extension/mgcp reply (an Amazon link also carries its brand and face value). */
export function pendingMgcpLinks(body: unknown): PendingLink[] {
  const links = (body as { links?: unknown } | null)?.links;
  if (!Array.isArray(links)) return [];
  const out: PendingLink[] = [];
  for (const l of links as { id?: unknown; status?: unknown; link?: unknown; merchant?: unknown; value?: unknown }[]) {
    if (l && l.status === 'pending' && Number.isInteger(l.id) && typeof l.link === 'string') {
      out.push({ id: l.id as number, link: l.link, ...(typeof l.merchant === 'string' && typeof l.value === 'number' ? { merchant: l.merchant, value: l.value } : {}) });
    }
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

/** Failure codes of an Amazon capture (with the shared 'page-timeout', 'error-tab', 'link-rejected', 'save-http-N'). */
export const AMAZON_FAILURES = ['amazon-signed-out', 'no-code-found', 'no-card-info'] as const;

// Labels read on the eGift page, in priority order.
const NUMBER_LABELS = ['Gift Card Number', 'Card Number', 'Claim Code'];
const PIN_LABELS = ['PIN', 'Access Number'];
const ALL_LABELS = [...NUMBER_LABELS, ...PIN_LABELS].map(l => l.toLowerCase());

function labelled(lines: string[], label: string): string | null {
  const re = new RegExp(`^${label}\\b\\s*[:#]?\\s*(.*)$`, 'i');
  for (let i = 0; i < lines.length; i++) {
    const m = re.exec(lines[i]);
    if (!m) continue;
    // The value is after the label on its line, else the next line; it must look like a code (digits in it, not another label).
    for (const v of [m[1].trim(), (lines[i + 1] ?? '').trim()]) {
      if (v && /^(?=.*\d)[A-Za-z0-9][A-Za-z0-9 -]{3,39}$/.test(v) && !ALL_LABELS.includes(v.toLowerCase())) return v;
      if (v) break;
    }
  }
  return null;
}

/** Card number and PIN read by their labels from the page text; null (never a guess) when no card number is labelled. */
export function parseAmazonGiftPage(text: string): { cardNumber: string; pin: string | null } | null {
  const lines = String(text ?? '').split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const number = NUMBER_LABELS.map(l => labelled(lines, l)).find(Boolean);
  if (!number) return null;
  const pin = PIN_LABELS.map(l => labelled(lines, l)).find(Boolean);
  return { cardNumber: number.replace(/\s+/g, ''), pin: pin ? pin.replace(/\s+/g, '') : null };
}
