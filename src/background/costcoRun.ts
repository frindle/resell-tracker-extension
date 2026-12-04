import { captureDiag } from './diagCapture.ts';
import {
  costcoAppId, COSTCO_SIGN_IN_MESSAGE, COSTCO_TIMEOUT_MESSAGE, isCostcoUrl, judgeDeadline, judgeTab, mapOrderDetails, noDetailsMessage,
  type CostcoOrderDetails, type CostcoOrderRow, type CostcoOutcome, type TabLook,
} from '../lib/costcoCommand.ts';
import { getScrape } from '../lib/scrapeConfig.ts';
import { closePageWindow, openPageWindow, type OpenPage } from './pageWindow.ts';

// Costco commands that run with nobody at the browser. Each run opens its own
// background tab, always closes it, never waits without a limit, and says so
// plainly when Costco wants a sign-in (the person signs in to costco.com in
// this browser; the tracker backs its automatic sync off meanwhile).
//
// Costco's data is only readable from Costco's own in-page calls (a request we
// build ourselves is refused), so both commands let the page make its calls and
// read what the interceptor (content/costco-interceptor.ts) kept on `window`.

// Addresses and waits come from the scrape config (lib/scrapeConfig.ts), read
// at the moment they are used so a newer config applies to the next run.
const S = () => getScrape('costco');
const ordersUrl = () => S().urls.orders;
/** How long the page gets to show it is signed in before the run gives up. */
const readyWaitMs = () => S().timeoutsMs.readyWaitMs;
/** The whole list sync, from tab open to report. */
const syncTimeoutMs = () => S().timeoutsMs.syncTimeoutMs;
/** One order's details page. */
const detailWaitMs = () => S().timeoutsMs.detailWaitMs;
/** All order lookups in one command. */
const ordersTimeoutMs = () => S().timeoutsMs.ordersTimeoutMs;
const detailDelayMs = () => S().timeoutsMs.detailDelayMs;
const pollMs = () => S().timeoutsMs.pollMs;

const sleep = (ms: number) => new Promise<void>(r => setTimeout(r, ms));
const MAIN = 'MAIN' as const;

// One Costco run at a time. The flag is taken before the caller's first await,
// so two polls that fetched the same command cannot both start it. The caller
// releases it when the command is finished (all exit paths), not the run.
// Until the start-up sweep of a cut-short run is over, nothing may start: the
// sweep reads the same stored record a new run writes.
let active = false;
let sweeping = true;
let currentCommandId: number | null = null;

export function claimCostcoRun(commandId: number): boolean {
  if (active || sweeping) return false;
  active = true;
  currentCommandId = commandId;
  return true;
}
export function releaseCostcoRun(): void {
  active = false;
  currentCommandId = null;
}

// The browser stops an idle background worker after 30 seconds, which would
// strand the tab and leave the tracker's command "running". A run keeps the
// worker awake and records the run (command, tab, start time) so a restarted
// worker can close the tab and fail the command. Kept in local storage, not
// session storage, because session storage is wiped by a full browser restart.
const RUN_TAB_KEY = 'costcoRunTab';
const KEEPALIVE_MS = 20_000;
const store = () => chrome.storage.local;

type RunRecord = { commandId?: number | null; tabId?: number; windowId?: number; startedAt?: number };

// Session storage survives a worker restart but not a browser restart, so a marker kept there says the
// stored tab id still belongs to this browser session. After a browser restart ids are reused, and a
// stored one may name the person's own costco.com tab: such a record is dropped without closing anything.
const sessionStore = () => (chrome.storage.session as chrome.storage.StorageArea | undefined);

async function rememberRunTab(page: OpenPage) {
  const rec: RunRecord = { commandId: currentCommandId, tabId: page.tabId, windowId: page.windowId, startedAt: Date.now() };
  try { await store().set({ [RUN_TAB_KEY]: rec }); } catch { /* best-effort */ }
  try { await sessionStore()?.set({ [RUN_TAB_KEY]: rec.startedAt }); } catch { /* best-effort */ }
}
async function forgetRunTab() {
  try { await store().remove(RUN_TAB_KEY); } catch { /* best-effort */ }
  try { await sessionStore()?.remove(RUN_TAB_KEY); } catch { /* best-effort */ }
}
async function keepAwake<T>(work: () => Promise<T>): Promise<T> {
  const t = setInterval(() => { chrome.runtime.getPlatformInfo().catch(() => {}); }, KEEPALIVE_MS);
  try { return await work(); } finally { clearInterval(t); await forgetRunTab(); }
}

/**
 * On worker start: closes the Costco tab of a run the browser cut short and
 * returns that run's command id (so the caller can mark it failed). Runs may
 * not start until this is done.
 */
export async function closeOrphanCostcoTab(): Promise<number | null> {
  try {
    const got = await store().get(RUN_TAB_KEY);
    const rec = got[RUN_TAB_KEY] as RunRecord | undefined;
    if (!rec) return null;
    await store().remove(RUN_TAB_KEY);
    const mark = (await sessionStore()?.get(RUN_TAB_KEY).catch(() => undefined))?.[RUN_TAB_KEY];
    await sessionStore()?.remove(RUN_TAB_KEY).catch(() => {});
    // Only a tab this browser session opened (the marker matches this record), and only while it is still a
    // costco.com page. Only the tab is closed, never its window.
    if (typeof rec.tabId === 'number' && typeof rec.startedAt === 'number' && mark === rec.startedAt) {
      const tab = await chrome.tabs.get(rec.tabId).catch(() => null);
      if (tab && isCostcoUrl(tab.url)) await closePageWindow({ tabId: rec.tabId });
    }
    return typeof rec.commandId === 'number' ? rec.commandId : null;
  } catch { return null; } finally { sweeping = false; }
}

/** Open pages by tab id, so the run closes the window its page came in. */
const pages = new Map<number, OpenPage>();

async function openTab(): Promise<number> {
  // A minimized, unfocused window of its own: a browser with no window open has no current window for a
  // plain tab ("No current window"), and the page should not pull focus from whatever is open.
  const page = await openPageWindow(ordersUrl());
  if (page.tabId == null) { await closePageWindow(page); throw new Error('could not open a tab'); }
  pages.set(page.tabId, page);
  await rememberRunTab(page);
  return page.tabId;
}

async function closeTab(tabId: number | undefined) {
  if (tabId == null) return;
  // The page as it is now, kept for the failure report if this run ends badly (a success never reads it).
  await captureDiag(tabId);
  const page = pages.get(tabId) ?? { tabId };
  pages.delete(tabId);
  await closePageWindow(page);
}

async function inPage<T>(tabId: number, func: (...a: never[]) => T, args: unknown[] = []): Promise<T | null> {
  try {
    const r = await chrome.scripting.executeScript({ target: { tabId }, world: MAIN, func: func as never, args: args as never });
    return (r[0]?.result as T) ?? null;
  } catch { return null; }
}

async function look(tabId: number): Promise<TabLook> {
  let url = '';
  try { url = (await chrome.tabs.get(tabId)).url ?? ''; } catch { /* tab gone */ }
  const state = await inPage(tabId, () => {
    const w = window as unknown as Record<string, unknown>;
    return {
      hasAuth: !!w.__costcoAuth,
      orderPages: ((w.__costcoAllOrders as unknown[]) ?? []).length,
      listSeen: !!w.__costcoListSeen,
    };
  });
  return { url, hasAuth: !!state?.hasAuth, orderPages: state?.orderPages ?? 0, listSeen: !!state?.listSeen };
}

/**
 * Waits for Costco's own app to show it is signed in (it loads the order list,
 * which may be empty). Past the deadline only a sign-in address means signed
 * out; any other page is just slow, which must not make the tracker back off.
 */
async function waitReady(tabId: number, timeoutMs = readyWaitMs()): Promise<'ready' | 'signed-out' | 'timeout'> {
  const end = Date.now() + timeoutMs;
  while (Date.now() < end) {
    const verdict = judgeTab(await look(tabId));
    if (verdict !== 'wait') return verdict;
    await sleep(pollMs());
  }
  const last = await look(tabId);
  // The list may have arrived during that last look.
  return judgeTab(last) === 'ready' ? 'ready' : judgeDeadline(last);
}

// ── SYNC_COSTCO: the content script does the sync; this waits for its report ──

const waiting = new Map<number, (o: CostcoOutcome) => void>();

/** Called for every SYNC_DONE / SYNC_ERROR the background hears. Ignores tabs that are not ours. */
export function noteCostcoMessage(tabId: number | undefined, message: { type?: string; result?: unknown; error?: unknown }): void {
  if (tabId == null) return;
  const settle = waiting.get(tabId);
  if (!settle) return;
  if (message.type === 'SYNC_DONE') settle({ kind: 'done', result: (message.result ?? {}) as Record<string, unknown> });
  else if (message.type === 'SYNC_ERROR') settle({ kind: 'error', message: String(message.error ?? 'run failed') });
}

chrome.tabs.onRemoved.addListener(tabId => {
  waiting.get(tabId)?.({ kind: 'error', message: 'tab closed before scan finished' });
});

function expectReport(tabId: number, timeoutMs: number): Promise<CostcoOutcome> {
  return new Promise(resolve => {
    const timer = setTimeout(() => finish({ kind: 'error', message: 'Costco sync timed out' }), timeoutMs);
    function finish(o: CostcoOutcome) {
      clearTimeout(timer);
      waiting.delete(tabId);
      resolve(o);
    }
    waiting.set(tabId, finish);
  });
}

/** The list sync (SYNC_COSTCO). Resolves to an outcome; never throws, never hangs. */
export function runCostcoSync(): Promise<CostcoOutcome> {
  return keepAwake(syncOnce);
}

async function syncOnce(): Promise<CostcoOutcome> {
  let tabId: number | undefined;
  try {
    tabId = await openTab();
    const ready = await waitReady(tabId);
    if (ready === 'timeout') return { kind: 'timeout', message: COSTCO_TIMEOUT_MESSAGE };
    if (ready !== 'ready') return { kind: 'error', message: COSTCO_SIGN_IN_MESSAGE };
    const report = expectReport(tabId, syncTimeoutMs());
    const alive = await chrome.tabs.sendMessage(tabId, { type: 'PING' }).catch(() => null);
    if (!alive) await chrome.scripting.executeScript({ target: { tabId }, files: ['content/costco.js'] });
    await chrome.tabs.sendMessage(tabId, { type: 'START_SYNC', platform: 'Costco' });
    return await report;
  } catch (e) {
    return { kind: 'error', message: String(e).slice(0, 200) };
  } finally {
    if (tabId != null) waiting.delete(tabId);
    await closeTab(tabId);
  }
}

// ── SYNC_COSTCO_ORDER: details for named orders, read off the page's own calls ──

export type OrdersRead =
  | { kind: 'rows'; rows: CostcoOrderRow[]; timedOut: number; skipped: number; deferred: number }
  | { kind: 'error'; message: string };

/**
 * Opens each order's details page (by changing the page's own route, so
 * Costco's app asks for it) and reads the getOrderDetails answer the
 * interceptor kept. Same job as the sidecar's syncCostcoOrders.
 */
export function readCostcoOrders(orderNumbers: readonly string[]): Promise<OrdersRead> {
  return keepAwake(() => readOnce(orderNumbers));
}

async function readOnce(orderNumbers: readonly string[]): Promise<OrdersRead> {
  let tabId: number | undefined;
  try {
    tabId = await openTab();
    const ready = await waitReady(tabId);
    if (ready === 'timeout') return { kind: 'error', message: COSTCO_TIMEOUT_MESSAGE };
    if (ready !== 'ready') return { kind: 'error', message: COSTCO_SIGN_IN_MESSAGE };
    // Runs in the page: the pattern's source goes in as an argument (nothing is closed over).
    const appId = (await inPage(tabId, ((src: string) => {
      const m = new RegExp(src).exec(location.hash || '');
      return m ? m[1] : null;
    }) as never, [S().patterns.appIdHash])) || costcoAppId();

    const deadline = Date.now() + ordersTimeoutMs();
    const rows: CostcoOrderRow[] = [];
    let timedOut = 0;
    let skipped = 0;
    // Orders never tried because the overall time ran out; the tracker re-queues missing details itself.
    let deferred = 0;
    for (let i = 0; i < orderNumbers.length; i++) {
      if (Date.now() >= deadline) { deferred = orderNumbers.length - i; break; }
      if (i > 0) await sleep(detailDelayMs());
      const n = orderNumbers[i];
      await inPage(tabId, ((h: string) => { location.hash = h; }) as never, [S().urls.orderDetailHash.replace('{appId}', () => String(appId)).replace('{orderNumber}', () => n)]);
      const found = await waitForDetails(tabId, n);
      if (found === 'signed-out') return { kind: 'error', message: COSTCO_SIGN_IN_MESSAGE };
      if (!found) { timedOut++; continue; }
      const row = mapOrderDetails(found);
      if (row) rows.push(row); else skipped++;
    }
    if (!rows.length && timedOut) return { kind: 'error', message: noDetailsMessage(timedOut, skipped, deferred) };
    return { kind: 'rows', rows, timedOut, skipped, deferred };
  } catch (e) {
    return { kind: 'error', message: String(e).slice(0, 200) };
  } finally {
    await closeTab(tabId);
  }
}

async function waitForDetails(tabId: number, orderNumber: string): Promise<CostcoOrderDetails | 'signed-out' | null> {
  const end = Date.now() + detailWaitMs();
  while (Date.now() < end) {
    const o = await inPage(tabId, ((k: string) => ((window as unknown as Record<string, Record<string, unknown>>).__costcoOrderDetails ?? {})[k] ?? null) as never, [orderNumber]);
    if (o) return o as CostcoOrderDetails;
    if (judgeTab(await look(tabId)) === 'signed-out') return 'signed-out';
    await sleep(pollMs());
  }
  return null;
}
