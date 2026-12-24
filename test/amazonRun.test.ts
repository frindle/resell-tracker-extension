// The Amazon run against a fake chrome: what is left behind when its tab is closed, or the worker dies, at a check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { build } from 'esbuild';

const session: Record<string, unknown> = {};
const removed: number[] = [];
let onRemoved: (tabId: number) => void = () => {};
const area = (data: Record<string, unknown>) => ({
  get: async (k: string) => ({ [k]: data[k] }),
  set: async (v: Record<string, unknown>) => { Object.assign(data, v); },
  remove: async (k: string) => { delete data[k]; },
});
// Anything not named here answers undefined.
const anything: unknown = new Proxy(function () {}, { get: (_t, k) => (k === 'then' ? undefined : anything), apply: () => Promise.resolve(undefined) });
const withRest = (o: object) => new Proxy(o, { get: (t, k) => (k in t ? (t as Record<PropertyKey, unknown>)[k] : anything) });
(globalThis as Record<string, unknown>).chrome = withRest({
  storage: withRest({ session: area(session), local: area({}) }),
  windows: withRest({ create: async () => ({ id: 3, tabs: [{ id: 7 }] }) }),
  tabs: withRest({ remove: async (id: number) => { removed.push(id); }, onRemoved: { addListener: (f: typeof onRemoved) => { onRemoved = f; } } }),
});

// Two copies of the module: the worker that runs, and the one the browser starts after it died.
const out = await build({ entryPoints: ['src/background/amazonRun.ts'], bundle: true, format: 'esm', write: false });
const load = (n: number) => import(`data:text/javascript,${encodeURIComponent(`${out.outputFiles[0].text}\n//${n}`)}`);
const settle = () => new Promise(r => setTimeout(r, 20));
const visits = [{ orderNumber: '111-1111111-1111111', stages: [] }];

test('a check tab survives a worker restart, and closing it ends the run as blocked', async () => {
  const worker = await load(1);
  const closeTab = onRemoved;
  const run = worker.startVisitRun(visits);
  await settle();
  assert.deepEqual(session.amazonRunTab, { tabId: 7, windowId: 3 });
  worker.notifyOutcome(7, { kind: 'blocked' });
  await settle();
  await (await load(2)).closeOrphanRunTab();
  assert.deepEqual(removed, []);
  closeTab(7);
  assert.equal((await run).status, 'blocked');
});

test('a tab closed on a normal page is an error', async () => {
  const worker = await load(3);
  const run = worker.startVisitRun(visits);
  await settle();
  onRemoved(7);
  const r = await run;
  assert.equal(r.status, 'error');
  assert.match(r.message, /tab closed/);
});
