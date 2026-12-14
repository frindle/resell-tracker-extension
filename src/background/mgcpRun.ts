// SCRAPE_MGCP: the owner's Chrome takes over an Uber eGift link the server-side browser could not
// open (a bot check). For each pending link: open it in a visible tab, click "Open Gift Card", follow
// the card tab, and wait for the card to show. Any bot check is cleared by the owner by hand in that
// tab (it is brought forward); nothing here solves or clicks inside one. Never clicks "Redeem".
// Then it reads the card, photographs the page down to the PIN and posts it to the tracker.
// Amazon eGift links (/gc/n/<id>, behind the owner's Amazon login) take the other path, captureAmazon: open, read the
// labelled card number and PIN, photograph the page down to them. It clicks NOTHING (never Redeem or "Apply to your balance").
// Numbers, PINs and links are never logged or reported: the result is counts and fixed codes only.

import { isAllowedMgcpLink, isAmazonGiftLink, pendingMgcpLinks, parseUberCard, parseAmazonGiftPage, type UberCardText, type PendingLink } from '../lib/mgcpCommand';
import { cardCamera } from './egiftShot';
import { realClickAt } from './realClick';
import { bringToFront } from './tabFront';
import { closePageWindow, openVisibleTab, type OpenPage } from './pageWindow';

const WAIT_MS = 15 * 60_000;
const POLL_MS = 1500;
const OPEN_WAIT_MS = 60_000;
const FRONT_AFTER_MS = 20_000;
const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

let running = false;
export function mgcpRunActive(): boolean { return running; }

/** Page script: the exact "Open Gift Card" control's centre (clicked from outside, or here when `click`). Never "Redeem". */
function findOpen(click: boolean): { ok: boolean; x?: number; y?: number } {
  const el = Array.from(document.querySelectorAll<HTMLElement>('button, a, [role="button"], div, span'))
    .find(e => /^\s*(?:Open Gift Card|View my eGift)\s*$/.test(e.textContent || '') && e.children.length === 0);
  if (!el) return { ok: false };
  if (click) { el.click(); return { ok: true }; }
  el.scrollIntoView({ block: 'center' });
  const r = el.getBoundingClientRect();
  return { ok: true, x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

/** Page script: the card page's fields, or null until #cardNumber2 is there. */
function readUber(): UberCardText | null {
  const text = (s: string) => (document.querySelector<HTMLElement>(s)?.innerText || '').trim();
  const number = text('#cardNumber2');
  return number ? { number, pin: text('#pinContainer'), value: text('#value'), title: document.title } : null;
}

async function run<T>(tabId: number, func: (...a: never[]) => T, args: unknown[] = []): Promise<T | null> {
  try { return ((await chrome.scripting.executeScript({ target: { tabId }, func: func as never, args: args as never }))[0]?.result as T) ?? null; } catch { return null; }
}

async function clickOpen(tabId: number): Promise<boolean> {
  const loc = await run(tabId, findOpen as never, [false]) as ReturnType<typeof findOpen> | null;
  if (!loc?.ok) return false;
  if (loc.x != null && loc.y != null && await realClickAt(tabId, loc.x, loc.y)) return true;
  return !!(await run(tabId, findOpen as never, [true]) as ReturnType<typeof findOpen> | null)?.ok;
}

async function patchLink(base: string, headers: Record<string, string>, orderId: number, linkId: number, status: 'failed') {
  await fetch(`${base}/api/extension/mgcp`, { method: 'PATCH', headers: { 'Content-Type': 'application/json', ...headers }, body: JSON.stringify({ orderId, linkId, status }) }).catch(() => {});
}

const AMAZON_WAIT_MS = 60_000;

/** Page script: the page text, and whether it is a sign-in page. */
function readAmazon(): { text: string; signIn: boolean } {
  return { text: (document.body?.innerText || '').slice(0, 50_000), signIn: /\/ap\/(?:signin|cvf)|\/signin/.test(location.pathname) || !!document.querySelector('form[name="signIn"], #ap_email') };
}

/** Page script: tags the lowest element showing the card number or PIN, so the photo can end there. */
function markEnd(values: string[]): boolean {
  const norm = (t: string) => t.replace(/\s+/g, '');
  let best: Element | null = null;
  for (const el of Array.from(document.body.querySelectorAll('*'))) {
    if (el.children.length || !values.includes(norm(el.textContent || ''))) continue;
    if (!best || el.getBoundingClientRect().bottom > best.getBoundingClientRect().bottom) best = el;
  }
  best?.setAttribute('data-rt-end', '1');
  return !!best;
}

/** One Amazon eGift link; returns null when saved, else a fixed failure code. Reads only: no click. */
async function captureAmazon(base: string, headers: Record<string, string>, orderId: number, p: PendingLink): Promise<string | null> {
  if (!p.merchant || !p.value) return 'no-card-info';
  let page: OpenPage | undefined;
  let cam: ReturnType<typeof cardCamera> | undefined;
  try {
    page = await openVisibleTab(p.link);
    const tabId = page.tabId;
    if (tabId == null) return 'error-tab';
    let parsed: ReturnType<typeof parseAmazonGiftPage> = null;
    let signedOut = false;
    for (const end = Date.now() + AMAZON_WAIT_MS; Date.now() < end && !parsed; await sleep(POLL_MS)) {
      const r = await run(tabId, readAmazon);
      if (!r) continue;
      parsed = parseAmazonGiftPage(r.text);
      signedOut = r.signIn;
      if (signedOut) break;
    }
    if (!parsed) return signedOut ? 'amazon-signed-out' : 'no-code-found';
    await run(tabId, markEnd as never, [[parsed.cardNumber, ...(parsed.pin ? [parsed.pin] : [])]]);
    cam = cardCamera(tabId);
    const shot = await cam.shoot('body', '[data-rt-end]');
    const form = new FormData();
    form.set('orderId', String(orderId));
    form.set('linkId', String(p.id));
    form.set('merchant', p.merchant);
    form.set('value', String(p.value));
    form.set('cardNumber', parsed.cardNumber);
    if (parsed.pin) form.set('pin', parsed.pin);
    if (shot) form.set('barcode', new Blob([Uint8Array.from(atob(shot), ch => ch.charCodeAt(0))], { type: 'image/jpeg' }), 'card.jpg');
    const res = await fetch(`${base}/api/extension/mgcp`, { method: 'POST', headers, body: form });
    return res.ok ? null : `save-http-${res.status}`;
  } catch {
    return 'error';
  } finally {
    await cam?.close().catch(() => {});
    if (page) await closePageWindow(page);
  }
}

/** One link; returns null when saved, else a fixed failure code. */
async function captureOne(base: string, headers: Record<string, string>, orderId: number, linkId: number, link: string): Promise<string | null> {
  let page: OpenPage | undefined;
  const cam: Array<ReturnType<typeof cardCamera>> = [];
  try {
    page = await openVisibleTab(link);
    const tabId = page.tabId;
    if (tabId == null) return 'error-tab';
    // The gift link page, then the click that opens the card (usually in a new tab).
    let clicked = false;
    for (const end = Date.now() + OPEN_WAIT_MS; Date.now() < end && !clicked; await sleep(POLL_MS)) clicked = await clickOpen(tabId);
    if (!clicked) return 'no-open-button';
    let card: UberCardText | null = null;
    let cardTab = tabId;
    const start = Date.now();
    let fronted = false;
    while (Date.now() - start < WAIT_MS && !card) {
      await sleep(POLL_MS);
      const kids = (await chrome.tabs.query({})).filter(t => t.openerTabId === tabId && t.id != null).map(t => t.id as number);
      for (const id of [...kids, tabId]) {
        card = await run(id, readUber);
        if (card) { cardTab = id; break; }
      }
      // The owner clears any check by hand: bring the newest tab forward once.
      if (!card && !fronted && Date.now() - start > FRONT_AFTER_MS) { fronted = true; await bringToFront(kids[kids.length - 1] ?? tabId, page.windowId).catch(() => {}); }
    }
    if (!card) return 'page-timeout';
    const parsed = parseUberCard(card);
    if (!parsed) return 'card-unparsed';
    const c = cardCamera(cardTab);
    cam.push(c);
    const shot = await c.shoot('body', '#pinContainer');
    const form = new FormData();
    form.set('orderId', String(orderId));
    form.set('linkId', String(linkId));
    form.set('merchant', parsed.merchant);
    form.set('value', String(parsed.value));
    form.set('cardNumber', parsed.cardNumber);
    if (parsed.pin) form.set('pin', parsed.pin);
    if (shot) form.set('barcode', new Blob([Uint8Array.from(atob(shot), ch => ch.charCodeAt(0))], { type: 'image/jpeg' }), 'card.jpg');
    // headers carry no Content-Type here: fetch sets the multipart boundary itself.
    const res = await fetch(`${base}/api/extension/mgcp`, { method: 'POST', headers, body: form });
    return res.ok ? null : `save-http-${res.status}`;
  } catch {
    return 'error';
  } finally {
    for (const c of cam) await c.close().catch(() => {});
    if (page) {
      const kids = page.tabId != null ? (await chrome.tabs.query({}).catch(() => [])).filter(t => t.openerTabId === page!.tabId && t.id != null) : [];
      for (const t of kids) await chrome.tabs.remove(t.id as number).catch(() => {});
      await closePageWindow(page);
    }
  }
}

export async function runMgcpOrder(base: string, headers: Record<string, string>, orderId: number): Promise<{ status: 'done' | 'failed'; result: Record<string, unknown> }> {
  if (running) return { status: 'failed', result: { error: 'run-busy' } };
  running = true;
  try {
    const res = await fetch(`${base}/api/extension/mgcp?orderId=${orderId}`, { headers, cache: 'no-store' });
    if (!res.ok) return { status: 'failed', result: { error: `info-http-${res.status}` } };
    const links = pendingMgcpLinks(await res.json().catch(() => null));
    let saved = 0;
    const failures: string[] = [];
    for (const p of links) {
      const { id, link } = p;
      const why = isAmazonGiftLink(link) ? await captureAmazon(base, headers, orderId, p)
        : isAllowedMgcpLink(link) ? await captureOne(base, headers, orderId, id, link) : 'link-rejected';
      if (!why) { saved++; continue; }
      failures.push(why);
      await patchLink(base, headers, orderId, id, 'failed');
    }
    const failed = failures.length;
    return { status: failed ? 'failed' : 'done', result: { saved, failed, total: links.length, ...(failed ? { error: failures[0], failures } : {}) } };
  } catch {
    return { status: 'failed', result: { error: 'error' } };
  } finally {
    running = false;
  }
}
