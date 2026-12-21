// plan2Driver records child tabs for the orphan sweep; planDriver shows adopted and portal tabs. Stubbed chrome, made-up ids.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';

// The drivers import their siblings without an extension (the bundler resolves those); give node the same resolution.
register('data:text/javascript,' + encodeURIComponent(`
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
export async function resolve(spec, ctx, next) {
  if (spec.startsWith('.') && !/\\.[a-z]+$/.test(spec) && ctx.parentURL) {
    const u = new URL(spec + '.ts', ctx.parentURL);
    if (existsSync(fileURLToPath(u))) return next(u.href, ctx);
  }
  return next(spec, ctx);
}`), import.meta.url);
const { chromeDriver2, closeOrphanPlanPages } = await import('../src/background/plan2Driver.ts');
const { chromeDriver } = await import('../src/background/planDriver.ts');

function stub(winState = 'minimized') {
  const log = { store: {} as Record<string, any>, removedTabs: [] as number[], win: [] as any[], active: [] as number[], created: null as null | ((t: any) => void), updated: null as null | ((id: number, info: any) => void) };
  const area = {
    get: async (k: string) => (k in log.store ? { [k]: log.store[k] } : {}),
    set: async (o: Record<string, unknown>) => { Object.assign(log.store, o); },
    remove: async (k: string) => { delete log.store[k]; },
  };
  const tabs: Record<number, any> = { 7: { id: 7, windowId: 3, url: 'https://shop.example.com/' }, 8: { id: 8, windowId: 4, openerTabId: 7, url: 'https://shop.example.com/x' } };
  (globalThis as any).chrome = {
    storage: { session: area, local: area },
    runtime: { getPlatformInfo: async () => ({}), getManifest: () => ({ version: '9.9.9' }) },
    windows: {
      create: async () => ({ id: 3, tabs: [{ id: 7 }] }),
      update: async (id: number, o: any) => { log.win.push({ id, ...o }); return {}; },
      get: async (id: number) => ({ id, state: winState }),
      remove: async () => {},
    },
    tabs: {
      remove: async (id: number) => { log.removedTabs.push(id); },
      get: async (id: number) => tabs[id],
      update: async (id: number, o: any) => { if (o.active) log.active.push(id); return tabs[id]; },
      onCreated: { addListener: (f: any) => { log.created = f; }, removeListener: () => {} },
      onUpdated: { addListener: (f: any) => { log.updated = f; }, removeListener: () => {} },
    },
  };
  return { log, tabs };
}

test('a child tab a page opens is recorded, so the orphan sweep closes it too', async () => {
  const { log, tabs } = stub();
  const d = chromeDriver2('https://t.example.com', {}, fetch, ['shop.example.com']);
  await d.open('https://shop.example.com/');
  log.created!(tabs[8]);
  await new Promise(r => setTimeout(r, 5));
  assert.deepEqual(log.store.planRunPages.map((p: any) => p.tabId).sort(), [7, 8]);
  await closeOrphanPlanPages();
  assert.deepEqual(log.removedTabs.sort(), [7, 8]);
  await d.closeAll();
});

test('showTab brings up an adopted tab and a portal tab in a minimized window', async () => {
  const { log, tabs } = stub();
  const d = chromeDriver('https://t.example.com', {}, ['shop.example.com']);
  const own = await d.open('https://shop.example.com/');
  d.watch(own);
  log.created!(tabs[8]);
  await d.showTab!(8);
  assert.deepEqual(log.active, [8]);
  assert.deepEqual(log.win, [{ id: 4, focused: true, state: 'normal' }]);
  tabs[9] = { id: 9, windowId: 4 };
  d.adopt(9);
  await d.showTab!(9);
  assert.deepEqual(log.active, [8, 9]);
  await d.showTab!(99);
  assert.deepEqual(log.active, [8, 9]);
  await d.closeAll();
});

test('followTab: a tab created blank, even with an opener that is not ours, is adopted once it reaches a plan host other than the clicked page', async () => {
  const { log, tabs } = stub();
  const d = chromeDriver2('https://t.example.com', {}, fetch, ['shop.example.com', 'pay.example.com']);
  const own = await d.open('https://shop.example.com/');
  const since = Date.now();
  // Created empty, with an opener this run does not know: not adopted yet, and not forgotten.
  tabs[10] = { id: 10, windowId: 5, openerTabId: 99, url: '' };
  log.created!(tabs[10]);
  assert.equal(await d.followTab!(own, since, 0), null);
  // A redirect through the clicked page's own host is still not the issuer.
  tabs[10].url = 'https://shop.example.com/redirect?t=secret';
  log.updated!(10, { url: tabs[10].url });
  assert.equal(await d.followTab!(own, since, 0), null);
  tabs[10].url = 'https://pay.example.com/card?t=secret';
  log.updated!(10, { url: tabs[10].url });
  assert.equal(await d.followTab!(own, since, 0), 10);
  const n = d.notes!();
  assert.equal(n, 'v9.9.9 click=none tabs=c:blank,u:shop.example.com,u:pay.example.com');
  assert.ok(!n.includes('secret') && !n.includes('/card'));
  await d.closeAll();
});

test('click with follow: brings the tab forward, retries the real click once, and notes show the DOM fallback and why', async () => {
  const { log } = stub();
  const c = (globalThis as any).chrome;
  let attaches = 0;
  c.debugger = { attach: async () => { attaches++; throw new Error('Cannot attach to this target'); }, detach: async () => {}, onDetach: { addListener: () => {} } };
  c.scripting = { executeScript: async () => [{ result: { status: 'ok', tag: 'button', x: 5, y: 5 } }] };
  const d = chromeDriver2('https://t.example.com', {}, fetch, ['shop.example.com']);
  const tab = await d.open('https://shop.example.com/');
  assert.equal(await d.click(tab, { clickable: 'Go', follow: true }, ''), 'ok');
  assert.equal(attaches, 2);
  assert.deepEqual(log.active, [7]);
  assert.equal(d.notes!(), 'v9.9.9 click=button/dom:Cannot attach to this target tabs=none');
  assert.equal(await d.click(tab, { clickable: 'Go' }, ''), 'ok');
  assert.equal(attaches, 3);
  assert.deepEqual(log.active, [7]);
  await d.closeAll();
});
