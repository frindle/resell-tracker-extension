import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCarrierItems, looksBlocked, looksBlockedPage, noResultNote, safeTitle, safeError, joinNotes, closeOrphanCarrierPage } from '../src/background/carrierRun.ts';

const FAST = { waitMs: 30, pollMs: 5, gapMinMs: 0, gapMaxMs: 0 };
const N = 'ABC1234567890';
const item = { carrier: 'fedex' as const, trackingNumber: N };
const body = (text: string, title = 'FedEx Tracking') => ({ text, title });
// The words the tracker sends today (CARRIER_STATUS_WORDS before the FedEx markers were added).
const TRACKER_WORDS = ['delivered', 'in transit', 'out for delivery', 'on the way', 'exception', 'delivery exception', 'label created', 'shipment created', 'pending', 'delayed', 'picked up', 'arriving'];

// Made-up text in the shape of FedEx's result page for a delivered package: the "Delivered" label is hidden
// (display:none), so innerText has no status word.
const FEDEX_DELIVERED = [
  'Skip to main content', 'Shipping', 'Tracking', '#', '000000000000', 'Friday', '1/02/2026 at 1:35 pm',
  'Signed for by: A.TESTER', 'FROM', 'SPRINGFIELD, ZZ US', 'TO', 'SHELBYVILLE, ZZ US', 'View more details',
  'How was your delivery?', 'Report missing package', 'Obtain proof of delivery',
  'Our Company', 'Terms of Use', 'Privacy & Security', 'Your Privacy Choices',
].join('\n');
const FEDEX_NOT_FOUND = 'Tracking\nWe can’t find that tracking number. Please check with the shipper to make sure it’s the correct one.\nYour Privacy Choices';
const FEDEX_DUPLICATE = 'Tracking\nDuplicate results found\nMore than one shipment was found with the following tracking number(s). Please click on the tracking number(s) below to find your shipment.';

type Stub = {
  page?: { text: string; title: string };
  pages?: string[];
  tabs?: 'gone' | 'error' | 'ok';
  createFails?: unknown;
  windowFails?: unknown;
  noWindows?: boolean;
  scriptThrows?: boolean;
};
// The registry of run pages (runPageIds) is not part of what these tests check.
const noRunIds = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'runPageIds'));
type Log = { removedTabs: number[]; removedWindows: number[]; windowOpts: any[]; tabOpts: any[]; store: Record<string, unknown>; reads: number };

function stub(opts: Stub): Log {
  const log: Log = { removedTabs: [], removedWindows: [], windowOpts: [], tabOpts: [], store: {}, reads: 0 };
  const area = {
    get: async (k: string) => (k in log.store ? { [k]: log.store[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.store, o); },
    remove: async (k: string) => { delete log.store[k]; },
  };
  (globalThis as any).chrome = {
    runtime: { getPlatformInfo: async () => ({}) },
    storage: { session: area, local: area },
    windows: opts.noWindows ? undefined : {
      create: async (o: any) => { log.windowOpts.push(o); if (opts.windowFails) throw opts.windowFails; return { id: 3, tabs: [{ id: 7 }] }; },
      remove: async (id: number) => { log.removedWindows.push(id); },
    },
    tabs: {
      create: async (o: any) => { log.tabOpts.push(o); if (opts.createFails) throw opts.createFails; return { id: 7 }; },
      get: async () => {
        if (opts.tabs === 'gone') throw new Error('No tab');
        return { id: 7, title: opts.page?.title, url: opts.tabs === 'error' ? 'chrome-error://chromewebdata/' : 'https://www.fedex.com/' };
      },
      remove: async (id: number) => { log.removedTabs.push(id); },
    },
    scripting: {
      executeScript: async () => {
        if (opts.scriptThrows) throw new Error('x');
        const text = opts.pages ? opts.pages[Math.min(log.reads, opts.pages.length - 1)] : opts.page?.text ?? '';
        log.reads++;
        return [{ result: { text } }];
      },
    },
  };
  return log;
}
const ok = async () => ({ ok: true, status: 200 });

test('reads a page in a minimized, unfocused window and closes the window', async () => {
  const log = stub({ page: body('Status: Delivered') });
  const out = await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.deepEqual(out, { ok: true, done: 1, failed: 0, lastNote: '' });
  assert.equal(log.windowOpts.length, 1);
  assert.equal(log.windowOpts[0].state, 'minimized');
  assert.equal(log.windowOpts[0].focused, false);
  assert.match(log.windowOpts[0].url, /^https:\/\/www\.fedex\.com\/fedextrack\/\?trknbr=/);
  assert.deepEqual(log.tabOpts, [], 'no plain tab: a browser with no window open has nowhere to put one');
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, [], 'only the run\'s tab is removed; the browser closes the empty window');
  assert.deepEqual(noRunIds(log.store), {}, 'the open-page record is cleared');
});

test('the window is closed on every failure too', async () => {
  let log = stub({ page: body('Loading', 'FedEx') });
  await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, [], 'only the run\'s tab is removed; the browser closes the empty window');
  log = stub({ page: body('delivered') });
  await runCarrierItems([item], async () => { throw new Error('boom'); }, ['delivered'], FAST);
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, [], 'only the run\'s tab is removed; the browser closes the empty window');
  log = stub({ page: body(FEDEX_NOT_FOUND) });
  await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, [], 'only the run\'s tab is removed; the browser closes the empty window');
});

test('falls back to a background tab when the window cannot be made, and closes the tab', async () => {
  const log = stub({ page: body('Delivered'), windowFails: new Error('Invalid value for state') });
  const out = await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.equal(out.ok, true);
  assert.deepEqual(log.tabOpts.map(o => o.active), [false]);
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, []);
  const log2 = stub({ page: body('Delivered'), noWindows: true });
  assert.equal((await runCarrierItems([item], ok, ['delivered'], FAST)).ok, true);
  assert.deepEqual(log2.removedTabs, [7]);
});

test('an error keeps its message: no current window', async () => {
  stub({ windowFails: new Error('No current window'), createFails: new Error('No current window') });
  const out = await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.equal(out.ok, false);
  assert.equal(out.lastNote, 'fedex error Error: No current window');
});

test('error messages lose URLs, query strings and tracking numbers', async () => {
  stub({ windowFails: new Error('x'), createFails: new TypeError(`Cannot open "https://www.fedex.com/fedextrack/?trknbr=${N}" for ${N} (id 123456789012)`) });
  const out = await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.equal(out.lastNote, 'fedex error TypeError: Cannot open <url> for # (id #)');
  assert.ok(!out.lastNote.includes('trknbr') && !out.lastNote.includes(N) && !out.lastNote.includes('1234'));
});

test('FedEx delivered page (status label hidden) is read and posted with the tracker\'s current words', async () => {
  stub({ page: body(FEDEX_DELIVERED, 'Detailed Tracking') });
  const posted: Record<string, unknown>[] = [];
  const out = await runCarrierItems([item], async b => { posted.push(b); return { ok: true, status: 200 }; }, TRACKER_WORDS, FAST);
  assert.deepEqual(out, { ok: true, done: 1, failed: 0, lastNote: '' });
  assert.equal(posted.length, 1);
  assert.equal(posted[0].text, FEDEX_DELIVERED);
  assert.equal(posted[0].carrier, 'fedex');
});

test('the privacy-choices footer alone is not a bot page', async () => {
  stub({ page: body('Tracking\nLoading\nYour Privacy Choices\nWe use cookies', 'Detailed Tracking') });
  const out = await runCarrierItems([item], ok, TRACKER_WORDS, FAST);
  assert.equal(out.lastNote, "fedex timed out, title 'Detailed Tracking'");
});

test('not found and several shipments stop the wait, say why and post nothing', async () => {
  let posts = 0;
  const post = async () => { posts++; return { ok: true, status: 200 }; };
  let log = stub({ page: body(FEDEX_NOT_FOUND) });
  let out = await runCarrierItems([item], post, TRACKER_WORDS, { ...FAST, waitMs: 5000 });
  assert.equal(out.lastNote, 'fedex page says number not found (or lookup refused)');
  assert.equal(log.reads, 2, 'two reads in a row, then stop');
  log = stub({ page: body(FEDEX_DUPLICATE + '\nDelivered') });
  out = await runCarrierItems([item], post, TRACKER_WORDS, { ...FAST, waitMs: 5000 });
  assert.equal(out.lastNote, 'fedex page lists several shipments for this number');
  assert.equal(posts, 0);
});

test('a not-found message shown for a moment while loading is not taken as the answer', async () => {
  stub({ pages: [FEDEX_NOT_FOUND, 'Loading', FEDEX_DELIVERED] });
  const out = await runCarrierItems([item], ok, TRACKER_WORDS, { ...FAST, waitMs: 5000 });
  assert.equal(out.ok, true);
});

test('timeout names the carrier and the title, and flags a bot page', async () => {
  stub({ page: body('Access Denied. Reference #123', 'Access Denied') });
  const out = await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.equal(out.ok, false);
  assert.equal(out.lastNote, "fedex timed out, title 'Access Denied' (looks like a bot/consent page)");
  assert.ok(!out.lastNote.includes('Reference'));
  stub({ page: body('Please verify you are a human', 'FedEx') });
  assert.equal((await runCarrierItems([item], ok, ['delivered'], FAST)).lastNote, "fedex timed out, title 'FedEx' (looks like a bot/consent page)");
});

test('plain timeout has no bot flag; title never carries the tracking number or page text', async () => {
  stub({ page: body('Loading secret body text', `Tracking ${N} | FedEx`) });
  const out = await runCarrierItems([item], ok, ['delivered'], FAST);
  assert.equal(out.lastNote, "fedex timed out, title 'Tracking | FedEx'");
  assert.ok(!out.lastNote.includes(N) && !out.lastNote.includes('secret'));
});

test('closed tab, load error', async () => {
  stub({ page: body(''), tabs: 'gone' });
  assert.equal((await runCarrierItems([item], ok, ['delivered'], FAST)).lastNote, 'fedex tab closed');
  stub({ page: body(''), tabs: 'error' });
  assert.equal((await runCarrierItems([item], ok, ['delivered'], FAST)).lastNote, 'fedex failed to load');
});

test('non-2xx post reports its status; a throwing post reports the error and its message', async () => {
  stub({ page: body('delivered') });
  let out = await runCarrierItems([item], async () => ({ ok: false, status: 503 }), ['delivered'], FAST);
  assert.equal(out.lastNote, 'fedex tracker answered 503');
  out = await runCarrierItems([item], async () => { throw new TypeError('Failed to fetch'); }, ['delivered'], FAST);
  assert.equal(out.lastNote, 'fedex error TypeError: Failed to fetch');
});

test('several items give one note each, counted, under 200 chars', async () => {
  stub({ page: body('x', 'Access Denied') });
  const items = [item, { carrier: 'ups' as const, trackingNumber: N }, item];
  const out = await runCarrierItems(items, ok, ['delivered'], FAST);
  assert.equal(out.failed, 3);
  assert.equal(out.lastNote.split('; ').length, 3);
  assert.ok(out.lastNote.length <= 200);
});

test('a window left by a run the browser cut short is closed on worker start', async () => {
  const log = stub({});
  log.store.carrierRunPage = { windowId: 9, tabId: 11 };
  await closeOrphanCarrierPage();
  assert.deepEqual(log.removedTabs, [11]);
  assert.deepEqual(log.removedWindows, []);
  assert.deepEqual(noRunIds(log.store), {});
  const log2 = stub({});
  await closeOrphanCarrierPage();
  assert.deepEqual(log2.removedWindows, []);
});

test('helpers', () => {
  assert.equal(looksBlocked('Please verify you are human'), true);
  assert.equal(looksBlocked('Cookie consent'), true);
  assert.equal(looksBlocked('Tracking results'), false);
  assert.equal(looksBlockedPage('Track\nYour Privacy Choices\nCookie settings\nconsent'), false);
  assert.equal(looksBlockedPage('Access Denied'), true);
  assert.equal(noResultNote('Tracking\nDelivered'), null);
  assert.equal(safeTitle(undefined, N), '');
  assert.equal(joinNotes(['a'.repeat(300)]).length, 200);
  assert.equal(safeError(new Error('No current window'), N), 'Error: No current window');
  assert.equal(safeError(new RangeError(''), N), 'RangeError');
  assert.equal(safeError('Is this ok?', N), 'string: Is this ok?');
  assert.equal(safeError(new Error('see www.example.com/a and /p?q=1'), N), 'Error: see <url> and <url>');
  assert.ok(safeError(new Error('y'.repeat(500)), N).length <= 80);
});
