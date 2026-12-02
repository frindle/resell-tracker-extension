// TRACK_CARRIER: reads the public FedEx / UPS tracking page for each number the tracker asked about and posts
// the page's visible text to the tracker, which works out the status and delivery date. One page at a time in
// a minimized window of its own, closed when the page is read (or on any failure), with a random pause between
// pages. The text is never logged here.

import { captureDiag } from './diagCapture.ts';

export type CarrierName = 'fedex' | 'ups';
export type CarrierItem = { carrier: CarrierName; trackingNumber: string };

const MAX_ITEMS = 5;
const MAX_TEXT = 200_000;
const POLL_MS = 2000;
const WAIT_MS = 40_000;
const GAP_MIN_MS = 5000;
const GAP_MAX_MS = 15_000;
const KEEPALIVE_MS = 20_000;

// A status word on the page means the tracking result has rendered (the pages fill in after load).
// The tracker sends its own list in the payload so both sides agree; this is the fallback for an older tracker.
const DEFAULT_STATUS_WORDS: readonly string[] = ['delivered', 'in transit', 'out for delivery', 'on the way', 'exception', 'delivery exception', 'label created', 'shipment created', 'pending', 'delayed', 'picked up', 'arriving'];

// Also mean the result has rendered, whatever list the tracker sends. FedEx's page for a delivered package keeps
// its "Delivered" label hidden (display:none), so its visible text has no status word at all: only the day and
// time, "Signed for by", "How was your delivery?" and "Obtain proof of delivery".
const RESULT_MARKERS: readonly string[] = ['obtain proof of delivery', 'how was your delivery', 'signed for by'];

// Pages that answer without a result. The run stops waiting and says which. FedEx shows "can't find" for an
// unknown number and also when it refuses the lookup.
const NO_RESULT: readonly { re: RegExp; note: string }[] = [
  { re: /\bwe can.?t find that tracking number\b/i, note: 'page says number not found (or lookup refused)' },
  { re: /\bduplicate results found\b|\bmore than one shipment was found\b/i, note: 'page lists several shipments for this number' },
];

function statusRegex(words: readonly string[]): RegExp {
  const esc = words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`\\b(${esc.join('|')})\\b`, 'i');
}

let running = false;
export function carrierRunActive(): boolean { return running; }

function pageUrl(item: CarrierItem): string {
  const n = encodeURIComponent(item.trackingNumber);
  return item.carrier === 'fedex'
    ? `https://www.fedex.com/fedextrack/?trknbr=${n}`
    : `https://www.ups.com/track?tracknum=${n}`;
}

/** Items from the command payload that are safe to open: known carrier, plain tracking number, at most five. */
export function parseCarrierPayload(raw: string | null, userId: string | undefined): { items: CarrierItem[]; statusWords: string[] } | { error: string } {
  let p: { userId?: unknown; items?: unknown; statusWords?: unknown };
  try { p = JSON.parse(raw ?? 'null') as typeof p; } catch { return { error: 'bad payload' }; }
  if (!p || !Array.isArray(p.items)) return { error: 'bad payload' };
  if (userId && p.userId != null && String(p.userId) !== String(userId)) return { error: 'command is for another user' };
  const items: CarrierItem[] = [];
  for (const it of p.items.slice(0, MAX_ITEMS)) {
    const c = (it as { carrier?: unknown })?.carrier;
    const n = String((it as { trackingNumber?: unknown })?.trackingNumber ?? '').replace(/\s+/g, '').toUpperCase();
    if ((c === 'fedex' || c === 'ups') && /^[A-Z0-9]{8,40}$/.test(n)) items.push({ carrier: c, trackingNumber: n });
  }
  const sent = Array.isArray(p.statusWords)
    ? p.statusWords.filter((w): w is string => typeof w === 'string' && w.length > 0 && w.length <= 40).slice(0, 40)
    : [];
  const statusWords = sent.length ? sent : [...DEFAULT_STATUS_WORDS];
  return items.length ? { items, statusWords } : { error: 'no usable items' };
}

// Runs inside the tracking page.
function readPage(max: number): { text: string } {
  return { text: (document.body?.innerText ?? '').slice(0, max) };
}

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));

// Wording of a bot check or an access-denied page.
const BOT_WORDS = ['access denied', 'unusual traffic', 'verify you are', 'confirm you are', 'are you a robot', 'captcha', 'forbidden', 'you have been blocked'];
// Words of a cookie or consent wall. Only a title counts: ordinary pages carry them in a banner or the footer
// (every FedEx page ends with "Your Privacy Choices"), so in the page text they say nothing.
const TITLE_ONLY_WORDS = ['blocked', 'cookie', 'consent', 'privacy choices'];
const MAX_NOTE = 200;
const MAX_REASON = 100;
const MAX_ERROR = 80;

/** True when a tab title names a bot check, consent or access-denied wall. */
export function looksBlocked(title: string): boolean {
  const t = title.toLowerCase();
  return BOT_WORDS.some(w => t.includes(w)) || TITLE_ONLY_WORDS.some(w => t.includes(w));
}

/** True when the page text reads like a bot check or access-denied page. Only this boolean leaves the page. */
export function looksBlockedPage(text: string): boolean {
  const t = text.toLowerCase();
  return BOT_WORDS.some(w => t.includes(w));
}

/** Why the page answered without a result ("not found", several shipments), or null. */
export function noResultNote(text: string): string | null {
  return NO_RESULT.find(n => n.re.test(text))?.note ?? null;
}

/** The tab title, trimmed and without the tracking number, so it can go into a note. Nothing else of the page is kept. */
export function safeTitle(title: string | undefined, trackingNumber: string): string {
  const t = (title ?? '').split(trackingNumber).join('').replace(/[\r\n\t']+/g, ' ').replace(/\s+/g, ' ').trim();
  return t.slice(0, 40);
}

/**
 * An error's type and message, short and safe for a note: URLs (and anything with a query string), the tracking
 * number and other long numbers or ids are taken out. "Error: No current window" stays readable.
 */
export function safeError(e: unknown, trackingNumber: string): string {
  const name = e instanceof Error && e.name ? e.name : typeof e;
  const raw = e instanceof Error ? e.message : typeof e === 'string' ? e : '';
  let msg = String(raw ?? '');
  if (trackingNumber) msg = msg.split(trackingNumber).join('#');
  msg = msg
    .replace(/\b[a-z][a-z0-9+.-]*:\/\/\S*/gi, '<url>')
    .replace(/\bwww\.\S+/gi, '<url>')
    .replace(/\S*\?\S*[=&]\S*/g, '<url>')
    .replace(/(?<![a-z0-9])(?=[a-z0-9_-]*\d)[a-z0-9_-]{8,}(?![a-z0-9])/gi, '#')
    .replace(/[\r\n\t"'`]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return (msg && msg !== name ? `${name}: ${msg}` : name).slice(0, MAX_ERROR);
}

/** Joins per-item reasons into one short note. */
export function joinNotes(notes: readonly string[]): string {
  return notes.join('; ').slice(0, MAX_NOTE);
}

export type ReadResult = { ok: true } | { ok: false; reason: string };
export type PostResult = { ok: boolean; status: number };
export type CarrierOpts = { waitMs?: number; pollMs?: number; gapMinMs?: number; gapMaxMs?: number };
type OpenPage = { tabId?: number; windowId?: number };
type PageRead = { kind: 'ready'; text: string } | { kind: 'none'; note: string } | { kind: 'timeout'; blocked: boolean };

// The open page is recorded so a worker the browser restarted mid-run can still close it.
const PAGE_KEY = 'carrierRunPage';
const store = () => chrome.storage.session ?? chrome.storage.local;

async function rememberPage(page: OpenPage): Promise<void> {
  try { await store().set({ [PAGE_KEY]: page }); } catch { /* best-effort */ }
}

async function closePage(page: OpenPage): Promise<void> {
  if (page.windowId != null) await chrome.windows.remove(page.windowId).catch(() => {});
  else if (page.tabId != null) await chrome.tabs.remove(page.tabId).catch(() => {});
  try { await store().remove(PAGE_KEY); } catch { /* best-effort */ }
}

/** On worker start: closes the window (or tab) of a run the browser cut short. */
export async function closeOrphanCarrierPage(): Promise<void> {
  if (running) return;
  try {
    const got = await store().get(PAGE_KEY);
    const rec = got?.[PAGE_KEY] as OpenPage | undefined;
    // A run that started meanwhile has written its own page there.
    if (!rec || running) return;
    await closePage({
      windowId: typeof rec.windowId === 'number' ? rec.windowId : undefined,
      tabId: typeof rec.tabId === 'number' ? rec.tabId : undefined,
    });
  } catch { /* best-effort */ }
}

/**
 * Opens the page in a new minimized, unfocused window. A browser left running with every window closed (a Mac
 * overnight) has nowhere to put a plain tab: tabs.create fails at once with "No current window". A new window
 * needs none. A window manager that refuses a minimized window gets a background tab instead.
 */
async function openPage(url: string): Promise<OpenPage> {
  try {
    const win = await chrome.windows.create({ url, state: 'minimized', focused: false });
    if (win?.id != null) return { windowId: win.id, tabId: win.tabs?.[0]?.id };
  } catch { /* a background tab below */ }
  const tab = await chrome.tabs.create({ url, active: false });
  return { tabId: tab?.id };
}

async function readWhenReady(tabId: number, ready: RegExp, waitMs: number, pollMs: number): Promise<PageRead> {
  const deadline = Date.now() + waitMs;
  let blocked = false;
  let lastNone: string | null = null;
  while (Date.now() < deadline) {
    await sleep(pollMs);
    try {
      const res = await chrome.scripting.executeScript({ target: { tabId }, func: readPage, args: [MAX_TEXT] });
      const text = res[0]?.result?.text ?? '';
      // Taken as the answer only when two reads in a row show it, so a message shown for a moment while the
      // page loads is not. A page listing several shipments is never posted as one.
      const none = noResultNote(text);
      if (none) {
        if (none === lastNone) return { kind: 'none', note: none };
        lastNone = none;
        continue;
      }
      lastNone = null;
      if (ready.test(text)) return { kind: 'ready', text };
      if (looksBlockedPage(text)) blocked = true;
    } catch { /* page still loading or navigating: try again */ }
  }
  return { kind: 'timeout', blocked };
}

/** Why a page that never showed a status could not be read: tab gone, load error, or timed out (with its title). */
async function timeoutReason(tabId: number, item: CarrierItem, blocked: boolean): Promise<string> {
  let tab: chrome.tabs.Tab;
  try { tab = await chrome.tabs.get(tabId); } catch { return `${item.carrier} tab closed`; }
  if ((tab.url ?? '').startsWith('chrome-error:')) return `${item.carrier} failed to load`;
  const title = safeTitle(tab.title, item.trackingNumber);
  const wall = blocked || looksBlocked(title);
  return `${item.carrier} timed out${title ? `, title '${title}'` : ', no title'}${wall ? ' (looks like a bot/consent page)' : ''}`;
}

async function readOne(item: CarrierItem, ready: RegExp, post: (body: Record<string, unknown>) => Promise<PostResult>, opts: Required<Pick<CarrierOpts, 'waitMs' | 'pollMs'>>): Promise<ReadResult> {
  const url = pageUrl(item);
  let page: OpenPage = {};
  try {
    page = await openPage(url);
    await rememberPage(page);
    const tabId = page.tabId;
    if (tabId == null) return { ok: false, reason: `${item.carrier} tab failed to open` };
    const read = await readWhenReady(tabId, ready, opts.waitMs, opts.pollMs);
    if (read.kind === 'none') return { ok: false, reason: `${item.carrier} ${read.note}` };
    if (read.kind === 'timeout') { await captureDiag(tabId); return { ok: false, reason: await timeoutReason(tabId, item, read.blocked) }; }
    const r = await post({ carrier: item.carrier, trackingNumber: item.trackingNumber, url, text: read.text });
    if (!r.ok) await captureDiag(tabId);
    return r.ok ? { ok: true } : { ok: false, reason: `${item.carrier} tracker answered ${r.status}` };
  } catch (e) {
    await captureDiag(page.tabId);
    return { ok: false, reason: `${item.carrier} error ${safeError(e, item.trackingNumber)}`.slice(0, MAX_REASON) };
  } finally {
    await closePage(page);
  }
}

/**
 * Runs the whole command. `post` sends one page to the tracker and says whether it was accepted.
 * Returns the counts to report back to the tracker; `ok` is false when nothing could be read. `lastNote` holds
 * the short per-item failure reasons (carrier, outcome, tab title, error message): never page text, URLs or
 * tracking numbers.
 */
export async function runCarrierItems(
  items: readonly CarrierItem[],
  post: (body: Record<string, unknown>) => Promise<PostResult>,
  statusWords: readonly string[] = DEFAULT_STATUS_WORDS,
  opts: CarrierOpts = {},
): Promise<{ ok: boolean; done: number; failed: number; lastNote: string }> {
  const ready = statusRegex([...(statusWords.length ? statusWords : DEFAULT_STATUS_WORDS), ...RESULT_MARKERS]);
  if (running) return { ok: false, done: 0, failed: items.length, lastNote: 'another carrier run is active' };
  running = true;
  // A background worker with nothing happening is stopped after about 30 seconds, which would end the run.
  const keep = setInterval(() => { chrome.runtime.getPlatformInfo().catch(() => {}); }, KEEPALIVE_MS);
  let done = 0;
  let failed = 0;
  const notes: string[] = [];
  const read = { waitMs: opts.waitMs ?? WAIT_MS, pollMs: opts.pollMs ?? POLL_MS };
  const gapMin = opts.gapMinMs ?? GAP_MIN_MS;
  const gapMax = opts.gapMaxMs ?? GAP_MAX_MS;
  try {
    for (let i = 0; i < items.length; i++) {
      if (i > 0) await sleep(gapMin + Math.random() * (gapMax - gapMin));
      const r = await readOne(items[i], ready, post, read);
      if (r.ok) done++; else { failed++; notes.push(r.reason); }
    }
  } finally {
    clearInterval(keep);
    running = false;
  }
  return { ok: done > 0, done, failed, lastNote: joinNotes(notes) };
}
