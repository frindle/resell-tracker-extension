import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCarrierItems } from './carrierRun.ts';

const FAST = { waitMs: 30, pollMs: 5, gapMinMs: 0, gapMaxMs: 0 };
const N = 'ABC1234567890';

/* Build a mock DOM body where the status label is hidden (display:none).
 * innerText  — excludes hidden elements, so no status word appears.
 * textContent — includes every text node, so the status word IS captured.
 */
function makeMockDoc(visibleText: string, hiddenStatus: string) {
  return {
    body: {
      get innerText(): string {
        return visibleText;
      },
      get textContent(): string {
        return visibleText + ' ' + hiddenStatus;
      }
    }
  };
}

/* Install a chrome stub whose executeScript actually calls readPage,
 * so we exercise the real readPage function (not a bypass).
 */
function setupChrome(mockDoc: unknown) {
  (globalThis as any).document = mockDoc;

  const log = {
    removedTabs: [] as number[],
    removedWindows: [] as number[],
    windowOpts: [] as any[],
    tabOpts: [] as any[],
    store: {} as Record<string, unknown>,
    reads: 0,
  };

  const area = {
    get: async (k: string) => (k in log.store ? { [k]: log.store[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.store, o); },
    remove: async (k: string) => { delete log.store[k]; },
  };

  (globalThis as any).chrome = {
    runtime: { getPlatformInfo: async () => ({}) },
    storage: { session: area, local: area },
    windows: {
      create: async (o: any) => {
        log.windowOpts.push(o);
        return { id: 3, tabs: [{ id: 7 }] };
      },
      remove: async (id: number) => { log.removedWindows.push(id); },
    },
    tabs: {
      create: async (o: any) => { log.tabOpts.push(o); return { id: 7 }; },
      get: async () => ({ id: 7, title: 'FedEx Tracking', url: 'https://www.fedex.com/' }),
      remove: async (id: number) => { log.removedTabs.push(id); },
    },
    scripting: {
      executeScript: async ({ func, args }: any) => {
        const max = args?.[0] ?? Infinity;
        const result = (func as Function).call({}, max);
        log.reads++;
        return [{ result }];
      },
    },
  };
  return log;
}

test('readPage captures hidden "Delivered" text via textContent', async () => {
  const item = { carrier: 'fedex' as const, trackingNumber: N };
  /* NOTE: this text intentionally avoids all DEFAULT_STATUS_WORDS and RESULT_MARKERS
   * (delivered, in transit, out for delivery, on the way, exception, delivery exception,
   *  label created, shipment created, pending, delayed, picked up, arriving,
   *  obtain proof of delivery, how was your delivery, signed for by).
   * Only the HIDDEN "Delivered" should satisfy the ready regex.
   */
  const visible = 'Tracking number ABC1234567890  Estimated delivery Friday 1/02/2026  A.TESTER';
  const mockDoc = makeMockDoc(visible, 'Delivered');
  const log = setupChrome(mockDoc);

  const post = async () => ({ ok: true, status: 200 });
  const out = await runCarrierItems([item], post, ['delivered'], FAST);

  /* Current code: readPage uses innerText → no "delivered" found → timeout → out.ok === false
   * After fix:    readPage uses textContent → "delivered" found → success → out.ok === true
   */
  assert.ok(out.ok, `expected ok:true but got ${JSON.stringify(out)}`);
  assert.strictEqual(out.done, 1);
  assert.strictEqual(out.failed, 0);
});

test('readPage captures hidden "In Transit" text via textContent', async () => {
  const item = { carrier: 'fedex' as const, trackingNumber: N };
  /* Same rule: avoid all DEFAULT_STATUS_WORDS and RESULT_MARKERS.
   * Only the HIDDEN "In Transit" should satisfy the ready regex.
   */
  const visible = 'Tracking number ABC1234567890  Estimated delivery Friday 1/02/2026  A.TESTER';
  const mockDoc = makeMockDoc(visible, 'In Transit');
  const log = setupChrome(mockDoc);

  const post = async () => ({ ok: true, status: 200 });
  const out = await runCarrierItems([item], post, ['in transit'], FAST);

  /* Current code: readPage uses innerText → no "in transit" found → timeout → out.ok === false
   * After fix:    readPage uses textContent → "in transit" found → success → out.ok === true
   */
  assert.ok(out.ok, `expected ok:true but got ${JSON.stringify(out)}`);
  assert.strictEqual(out.done, 1);
  assert.strictEqual(out.failed, 0);
});
