// The Costco run's page handling on a stubbed chrome: a browser with no window open (tabs.create fails with
// "No current window"), the window removed at the end, and the sweep after a restart. Every value is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// The registry of run pages (runPageIds) is not part of what these tests check.
const noRunIds = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'runPageIds'));
type Log = { windowOpts: any[]; tabOpts: any[]; removedWindows: number[]; removedTabs: number[]; store: Record<string, unknown>; session: Record<string, unknown> };

function stub(tabUrl = 'https://www.costco.com/LogonForm'): Log {
  const log: Log = { windowOpts: [], tabOpts: [], removedWindows: [], removedTabs: [], store: {}, session: {} };
  const area = {
    get: async (k: string) => (k in log.store ? { [k]: log.store[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.store, o); },
    remove: async (k: string) => { delete log.store[k]; },
  };
  const sess = {
    get: async (k: string) => (k in log.session ? { [k]: log.session[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.session, o); },
    remove: async (k: string) => { delete log.session[k]; },
  };
  (globalThis as any).chrome = {
    runtime: { getPlatformInfo: async () => ({}) },
    storage: { session: sess, local: area },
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

test('only the own tab of the run is removed at the end, never the window, and the records are cleared', async () => {
  const log = stub();
  await run.runCostcoSync();
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, []);
  assert.deepEqual(noRunIds(log.store), {});
  assert.deepEqual(noRunIds(log.session), {});
});

test('a sweep in the same browser session closes only the remembered tab, for a costco.com page only', async () => {
  const log = stub();
  log.store.costcoRunTab = { commandId: 9, tabId: 7, windowId: 3, startedAt: 1 };
  log.session.costcoRunTab = 1;
  assert.equal(await run.closeOrphanCostcoTab(), 9);
  assert.deepEqual(log.removedTabs, [7]);
  assert.deepEqual(log.removedWindows, []);
  assert.deepEqual(noRunIds(log.store), {});

  const other = stub('https://example.com/');
  other.store.costcoRunTab = { commandId: 10, tabId: 7, windowId: 3, startedAt: 1 };
  other.session.costcoRunTab = 1;
  assert.equal(await run.closeOrphanCostcoTab(), 10);
  assert.deepEqual(other.removedWindows, []);
  assert.deepEqual(other.removedTabs, []);
});

test('after a browser restart (no session marker) the stored ids are dropped, nothing is closed', async () => {
  // The id now names the person's own costco.com tab.
  const log = stub();
  log.store.costcoRunTab = { commandId: 11, tabId: 7, windowId: 3, startedAt: 1 };
  assert.equal(await run.closeOrphanCostcoTab(), 11);
  assert.deepEqual(log.removedTabs, []);
  assert.deepEqual(log.removedWindows, []);
  assert.deepEqual(noRunIds(log.store), {});

  const stale = stub();
  stale.store.costcoRunTab = { commandId: 12, tabId: 7, startedAt: 2 };
  stale.session.costcoRunTab = 1;
  await run.closeOrphanCostcoTab();
  assert.deepEqual(stale.removedTabs, [], 'a marker from another run does not match');
});
