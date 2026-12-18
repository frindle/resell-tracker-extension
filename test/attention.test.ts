// Clamshell bot-check notice: body shape, hostname only, and a failing fetch never throws.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { notifyAttention, clearAttention } from '../src/background/attention.ts';
import { bringToFront } from '../src/background/tabFront.ts';

function stub(rect: unknown, fetchImpl: (u: string, o: any) => Promise<unknown>) {
  (globalThis as any).chrome = {
    tabs: { get: async () => ({ id: 7, url: 'https://www.Example.com/gift/ABC123?code=secret' }) },
    scripting: { executeScript: async () => [{ result: rect }] },
  };
  (globalThis as any).fetch = fetchImpl;
}

test('posts source, host only and the rect when found', async () => {
  const calls: any[] = [];
  stub({ x: 10, y: 20, w: 300, h: 80 }, async (u, o) => { calls.push({ u, o }); return { status: 202 }; });
  await notifyAttention(7);
  assert.equal(calls[0].u, 'http://127.0.0.1:5931/attention');
  assert.equal(calls[0].o.method, 'POST');
  assert.equal(calls[0].o.headers['Content-Type'], 'application/json');
  assert.deepEqual(JSON.parse(calls[0].o.body), { source: 'resell-tracker-extension', host: 'www.example.com', rect: { x: 10, y: 20, w: 300, h: 80 } });
  assert.ok(!calls[0].o.body.includes('secret') && !calls[0].o.body.includes('gift'));
});

test('rect is left out when no challenge element; clear posts only the source', async () => {
  const calls: any[] = [];
  stub(null, async (u, o) => { calls.push({ u, ct: o.headers['Content-Type'], body: JSON.parse(o.body) }); return {}; });
  await notifyAttention(7);
  await clearAttention();
  assert.deepEqual(calls[0].body, { source: 'resell-tracker-extension', host: 'www.example.com' });
  assert.equal(calls[1].u, 'http://127.0.0.1:5931/attention/clear');
  assert.deepEqual([calls[0].ct, calls[1].ct], ['application/json', 'application/json']);
  assert.deepEqual(calls[1].body, { source: 'resell-tracker-extension' });
});

test('a rejected fetch does not throw', async () => {
  stub(null, async () => { throw new Error('ECONNREFUSED'); });
  await notifyAttention(7);
  await clearAttention();
});

test('clear waits for a slow notify, so it always lands after it', async () => {
  const order: string[] = [];
  stub(null, async (u) => { order.push(u.endsWith('/clear') ? 'clear' : 'notify'); return {}; });
  (globalThis as any).chrome.tabs.get = async () => { await new Promise(r => setTimeout(r, 30)); return { id: 7, url: 'https://a.example.com/x' }; };
  void notifyAttention(7);
  await clearAttention();
  assert.deepEqual(order, ['notify', 'clear']);
});

test('bringToFront posts only after the window is restored and focused', async () => {
  const order: string[] = [];
  const g = globalThis as any;
  g.chrome = {
    tabs: { update: async () => ({ id: 7, windowId: 3 }), get: async () => ({ id: 7, url: 'https://a.example.com/x' }) },
    windows: { update: async () => { await new Promise(r => setTimeout(r, 10)); order.push('window'); return {}; }, get: async () => ({ state: 'minimized' }) },
    scripting: { executeScript: async () => [{ result: { x: 1, y: 2, w: 3, h: 4 } }] },
  };
  g.fetch = async (_u: string, o: any) => { order.push(JSON.parse(o.body).rect ? 'post+rect' : 'post'); return {}; };
  await bringToFront(7, 3);
  await clearAttention(); // settles after the notify
  assert.deepEqual(order.slice(0, 2), ['window', 'post+rect']);
});
