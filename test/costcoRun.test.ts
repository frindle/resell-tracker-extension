// The Costco run's page handling on a stubbed chrome: a browser with no window open (tabs.create fails with
// "No current window"), the window removed at the end, and the sweep after a restart. Every value is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';

type Log = { windowOpts: any[]; tabOpts: any[]; removedWindows: number[]; removedTabs: number[]; store: Record<string, unknown> };

function stub(tabUrl = 'https://www.costco.com/LogonForm'): Log {
  const log: Log = { windowOpts: [], tabOpts: [], removedWindows: [], removedTabs: [], store: {} };
  const area = {
    get: async (k: string) => (k in log.store ? { [k]: log.store[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.store, o); },
    remove: async (k: string) => { delete log.store[k]; },
  };
  (globalThis as any).chrome = {
    runtime: { getPlatformInfo: async () => ({}) },
    storage: { session: area, local: area },
    windows: {
      create: async (o: any) => { log.windowOpts.push(o); return { id: 3, tabs: [{ id: 7 }] }; },
      remove: async (id: number) => { log.removedWindows.push(id); },
    },
    tabs: {
      // No current window: a plain tab cannot be made.
      create: async (o: any) => { log.tabOpts.push(o); throw new Error('No current window'); },
      get: async () => ({ id: 7, windowId: 3, url: tabUrl }),
      remove: async (id: number) => { log.removedTabs.push(id); },
      onRemoved: { addListener: () => {} },
    },
    scripting: { executeScript: async () => [{ result: null }] },
  };
  return log;
}

stub();
const run = await import('../src/background/costcoRun.ts');

test('with no current window the run still opens its page, in a minimized window', async () => {
  const log = stub();
  const out = await run.runCostcoSync();
  // The stub's page is a sign-in address: the run reads that and ends.
  assert.equal(out.kind, 'error');
  assert.equal(log.windowOpts.length, 1);
  assert.equal(log.windowOpts[0].state, 'minimized');
  assert.equal(log.windowOpts[0].focused, false);
  assert.match(log.windowOpts[0].url, /^https:\/\/www\.costco\.com\//);
  assert.deepEqual(log.tabOpts, [], 'no plain tab is attempted');
});

test('the window is removed at the end and the record cleared', async () => {
  const log = stub();
  await run.runCostcoSync();
  assert.deepEqual(log.removedWindows, [3]);
  assert.deepEqual(log.store, {});
});

test('a sweep after a restart closes a remembered window, for a costco.com page only', async () => {
  const log = stub();
  log.store.costcoRunTab = { commandId: 9, tabId: 7, windowId: 3, startedAt: 1 };
  assert.equal(await run.closeOrphanCostcoTab(), 9);
  assert.deepEqual(log.removedWindows, [3]);
  assert.deepEqual(log.store, {});

  const other = stub('https://example.com/');
  other.store.costcoRunTab = { commandId: 10, tabId: 7, windowId: 3, startedAt: 1 };
  assert.equal(await run.closeOrphanCostcoTab(), 10);
  assert.deepEqual(other.removedWindows, []);
  assert.deepEqual(other.removedTabs, []);
});
