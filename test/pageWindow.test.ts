// The shared minimized-window helpers (src/background/pageWindow.ts) on a stubbed chrome. Every value is made up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asPage, closePageWindow, forgetPages, openPageWindow, recalledPages, rememberPages } from '../src/background/pageWindow.ts';

const noRunIds = (o: Record<string, unknown>) => Object.fromEntries(Object.entries(o).filter(([k]) => k !== 'runPageIds'));
function stub(opts: { windowFails?: boolean; noWindows?: boolean } = {}) {
  const log = { windowOpts: [] as any[], tabOpts: [] as any[], removedWindows: [] as number[], removedTabs: [] as number[], store: {} as Record<string, unknown> };
  const area = {
    get: async (k: string) => (k in log.store ? { [k]: log.store[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.store, o); },
    remove: async (k: string) => { delete log.store[k]; },
  };
  (globalThis as any).chrome = {
    storage: { session: area, local: area },
    windows: opts.noWindows ? undefined : {
      create: async (o: any) => { log.windowOpts.push(o); if (opts.windowFails) throw new Error('No current window'); return { id: 3, tabs: [{ id: 7 }] }; },
      remove: async (id: number) => { log.removedWindows.push(id); },
    },
    tabs: {
      create: async (o: any) => { log.tabOpts.push(o); return { id: 9 }; },
      remove: async (id: number) => { log.removedTabs.push(id); },
    },
  };
  return log;
}

test('a page opens minimized and unfocused in a window of its own, and closing removes only its tab', async () => {
  const log = stub();
  const page = await openPageWindow('https://shop.example.com/a');
  assert.deepEqual(page, { windowId: 3, tabId: 7 });
  assert.deepEqual(log.windowOpts, [{ url: 'https://shop.example.com/a', state: 'minimized', focused: false }]);
  assert.deepEqual(log.tabOpts, []);
  await closePageWindow(page);
  assert.deepEqual(log.removedWindows, [], 'the window is never closed as a whole; the browser closes it when empty');
  assert.deepEqual(log.removedTabs, [7]);
});

test('a browser that refuses the window (or has none) gets a background tab, closed as a tab', async () => {
  for (const o of [{ windowFails: true }, { noWindows: true }]) {
    const log = stub(o);
    const page = await openPageWindow('https://shop.example.com/a');
    assert.deepEqual(page, { tabId: 9 });
    assert.deepEqual(log.tabOpts, [{ url: 'https://shop.example.com/a', active: false }]);
    await closePageWindow(page);
    assert.deepEqual(log.removedTabs, [9]);
    assert.deepEqual(log.removedWindows, []);
  }
});

test('a window created without its tab list still yields the tab id', async () => {
  stub();
  (globalThis as any).chrome.windows.create = async () => ({ id: 3 });
  (globalThis as any).chrome.tabs.query = async (q: any) => (q.windowId === 3 ? [{ id: 11 }] : []);
  assert.deepEqual(await openPageWindow('https://shop.example.com/a'), { windowId: 3, tabId: 11 });
});

test('open pages are recorded under a key, read back, and forgotten; stored junk is not trusted', async () => {
  const log = stub();
  await rememberPages('planRunPages', [{ tabId: 7, windowId: 3 }]);
  assert.deepEqual(await recalledPages('planRunPages'), [{ tabId: 7, windowId: 3 }]);
  await forgetPages('planRunPages');
  assert.equal(await recalledPages('planRunPages'), undefined);
  assert.deepEqual(noRunIds(log.store), {});
  assert.deepEqual(asPage({ tabId: '7', windowId: 3 }), { tabId: undefined, windowId: 3 });
  assert.deepEqual(asPage(null), { tabId: undefined, windowId: undefined });
});

test('pages a run opens (tab and window) are known as run pages, and unrelated ones are not', async () => {
  const { isRunPage, markRunPage } = await import('../src/background/pageWindow.ts');
  const log = stub();
  const page = await openPageWindow('https://shop.example.com/a');
  assert.equal(await isRunPage(page.tabId, undefined), true);
  assert.equal(await isRunPage(undefined, page.windowId), true, 'any tab in a run window');
  assert.equal(await isRunPage(555, 556), false);
  await markRunPage({ tabId: 321 });
  assert.equal(await isRunPage(321, undefined), true);
  assert.ok(log.store.runPageIds, 'persisted for a restarted worker');
});

test('a page with a window id but no tab id is closed by its window', async () => {
  const log = stub();
  await closePageWindow({ windowId: 3 });
  assert.deepEqual(log.removedWindows, [3]);
  assert.deepEqual(log.removedTabs, []);
});

test('a restarted worker keeps the older run pages when it marks a new one', async () => {
  const log = stub();
  const a = await import('../src/background/pageWindow.ts?first');
  await a.markRunPage({ tabId: 111, windowId: 112 });
  const b = await import('../src/background/pageWindow.ts?second'); // fresh module state: empty lists
  await b.markRunPage({ tabId: 221 });
  assert.deepEqual((log.store.runPageIds as any).tabs, [111, 221]);
  assert.equal(await b.isRunPage(111, undefined), true);
  assert.equal(await b.isRunPage(undefined, 112), true);
});
